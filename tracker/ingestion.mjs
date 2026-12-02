import { snapshot } from "./adapters.mjs";
import { body, request, requireOK, retryAfter, robotsAllows, SourceError } from "./http.mjs";
import { normalise, plain, reviewCandidate } from "./listings.mjs";
import { sources, sourceById, firmById } from "./registry.mjs";

const minute = 60_000, hour = 60 * minute, day = 24 * hour;
const slotLength = 15 * minute;
const absenceWindow = 12 * hour;
const nextSlot = (now, interval) => Math.floor(now / slotLength) * slotLength + Math.ceil(interval / 15) * slotLength;
export const sourceBudget = 16;
export const linkBudget = 4;
const bind = (db, sql, ...values) => db.prepare(sql).bind(...values);
const changed = result => result.meta.changes > 0;

async function checkRobots(db, rawUrl, clock, fetcher, metrics) {
  const url = new URL(rawUrl);
  const now = clock();
  let rule = await bind(db, "SELECT rules,expires,next_at FROM robots WHERE origin=?", url.origin).first();
  if (!rule || now >= rule.expires) {
    metrics.requests++;
    const response = await request(url.origin + "/robots.txt", {}, fetcher);
    let rules = "";
    if (response.status !== 404 && response.status !== 410) {
      requireOK(response);
      if (response.status !== 204 && !response.headers.get("content-type")?.includes("text/plain")) throw new SourceError("robots_format");
      rules = await body(response, 64_000);
    }
    rule = { rules, expires: now + day, next_at: 0 };
    await bind(db, `INSERT INTO robots(origin,rules,expires) VALUES(?,?,?)
      ON CONFLICT(origin) DO UPDATE SET rules=excluded.rules,expires=excluded.expires`, url.origin, rules, rule.expires).run();
  }
  const { allow, delay } = robotsAllows(rule.rules, url);
  if (!allow) throw new SourceError("robots_disallowed");
  if (rule.next_at > now) throw new SourceError("host_cooldown", Math.min(day, rule.next_at - now));
  if (delay > 0) {
    const result = await bind(db, "UPDATE robots SET next_at=? WHERE origin=? AND next_at<=?",
      now + delay * 1000, url.origin, now).run();
    if (!changed(result)) throw new SourceError("crawl_delay", Math.max(1000, delay * 1000));
  }
}

export function backoff(interval, failures, retry = 0) {
  return Math.max(retry, Math.min(day, interval * minute * 2 ** Math.min(failures, 8)));
}

function spread(id, interval) {
  let n = 0;
  for (const char of id) n = (n * 31 + char.charCodeAt(0)) >>> 0;
  return n % (interval * minute);
}

async function configure(db, now) {
  const config = JSON.stringify(sources.map(s => ({ id: s.id, firm: s.firm, interval: s.interval, enabled: s.enabled === false ? 0 : 1, due: now + spread(s.id, s.interval) })));
  await bind(db, `INSERT INTO source_health(id,firm,interval_minutes,enabled,next_at)
    SELECT value->>'id',value->>'firm',value->>'interval',value->>'enabled',value->>'due' FROM json_each(?) WHERE true
    ON CONFLICT(id) DO UPDATE SET firm=excluded.firm,interval_minutes=excluded.interval_minutes
    WHERE firm<>excluded.firm OR interval_minutes<>excluded.interval_minutes`, config).run();
}

export async function schedule(env, at = Date.now()) {
  const db = env.TRACKER_DB;
  const slot = Math.floor(at / slotLength);
  const gate = await bind(db, `INSERT INTO scheduler(key,value) VALUES('cron',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE excluded.value>value`, slot).run();
  if (!changed(gate)) return 0;
  await configure(db, at);
  const enabled = JSON.stringify(sources.map(source => source.id));
  const result = await db.batch([
    bind(db, `SELECT id FROM (
      SELECT id,next_at,ROW_NUMBER() OVER (PARTITION BY firm ORDER BY next_at,id) AS rank
      FROM source_health WHERE enabled=1 AND next_at<=? AND lease_until<=?
        AND id IN (SELECT value FROM json_each(?))
      ) WHERE rank=1 ORDER BY next_at,id LIMIT ?`, at, at, enabled, sourceBudget),
    bind(db, `SELECT source,external FROM observation WHERE next_link<=? AND EXISTS (SELECT 1 FROM source_health h WHERE h.id=observation.source AND h.enabled=1) AND state IN ('open','soon')
      AND source IN (SELECT value FROM json_each(?)) ORDER BY next_link LIMIT ?`, at, enabled, linkBudget),
    bind(db, "SELECT value FROM scheduler WHERE key='audit'"),
  ]);
  const messages = [
    ...result[0].results.map(({ id }) => ({ kind: "source", id })),
    ...result[1].results.map(({ source, external }) => ({ kind: "link", id: source, external })),
  ];
  if (result[2].results[0]?.value !== Math.floor(at / day)) messages.push({ kind: "audit", day: Math.floor(at / day) });
  if (messages.length) await env.TRACKER_CHECKS.sendBatch(messages.map(message => ({ body: message, contentType: "json" })));
  return messages.length;
}

function candidateRows(jobs, source, now) {
  const candidates = [], review = [];
  for (const raw of jobs) {
    // Short negative prefilter before decoding large descriptions. Non-title signal is retained.
    if (!/intern|summer|insight|spring|discover|explor|futurefocus|students?|programme|event|open day/i.test(raw.title) &&
        !/(?:this|our|the) (?:one.day |[1-5].day )?(?:spring week|insight (?:program|day|experience)|discovery (?:day|program))/i.test(raw.description)) continue;
    const listing = normalise(raw, now);
    if (!listing) {
      if (review.length < 30 && reviewCandidate(raw.title, raw.description)) review.push({ title: plain(raw.title, 220), url: raw.url });
      continue;
    }
    const { external, url, fingerprint, state, ...payload } = listing;
    candidates.push({ checkLink: canCheckLink(source, url) ? 1 : 0, id: `${source.id}:${external}`, external, url, fingerprint, state, payload: JSON.stringify(payload) });
  }
  return { candidates, review };
}

async function storeSnapshot(db, source, job, token, result, candidates, review, now, duration, requests) {
  // All observation changes, transitions and validators become visible in a single D1 transaction.
  // Prefer a saved source identity, then an exact URL or a unique cross-board cycle/title/location match.
  const candidate = JSON.stringify(candidates);
  if (candidate.length > 700_000) throw new SourceError("candidate_limit");
  const guard = "(SELECT lease FROM source_health WHERE id=?)=?";
  const q = (sql, ...values) => bind(db, sql, ...values);
  const matched = q(`WITH incoming AS (SELECT value AS row FROM json_each(?))
    SELECT row->>'external' AS external,
      COALESCE((SELECT opportunity FROM observation WHERE source=? AND external=row->>'external'),
        (SELECT CASE WHEN COUNT(DISTINCT ob.opportunity)=1 THEN MIN(ob.opportunity) END
          FROM observation ob JOIN opportunity op ON op.id=ob.opportunity
          WHERE ob.url=row->>'url' AND op.firm=? AND ob.source<>?),
        (SELECT CASE WHEN COUNT(DISTINCT ob.opportunity)=1 THEN MIN(ob.opportunity) END
          FROM observation ob JOIN opportunity op ON op.id=ob.opportunity
          WHERE ob.fingerprint=row->>'fingerprint' AND op.firm=? AND ob.source<>?
            AND NOT EXISTS (SELECT 1 FROM observation sibling WHERE sibling.opportunity=ob.opportunity AND sibling.source=?)
            AND (SELECT COUNT(*) FROM incoming sibling WHERE sibling.row->>'fingerprint'=row->>'fingerprint')=1
        ), row->>'id') AS id FROM incoming`, candidate, source.id, source.firm, source.id, source.firm, source.id, source.id);
  const matches = await matched.all();
  const ids = new Map(matches.results.map(({ external, id }) => [external, id]));
  const observations = JSON.stringify(candidates.map(row => ({ ...row, id: ids.get(row.external) })));
  const statements = [
    q(`UPDATE source_health SET new_count=(SELECT COUNT(*) FROM json_each(?) AS j
      WHERE NOT EXISTS (SELECT 1 FROM opportunity WHERE id=j.value->>'id'))
      WHERE id=? AND lease=?`, observations, source.id, token),
    q(`INSERT OR IGNORE INTO opportunity(id,firm,created_at)
      SELECT value->>'id',?,? FROM json_each(?) WHERE ${guard}`, source.firm, now, observations, source.id, token),
    q(`INSERT INTO observation(source,external,opportunity,priority,url,fingerprint,payload,state,seen_at,next_link)
      SELECT ?,value->>'external',value->>'id',?,value->>'url',value->>'fingerprint',
        value->>'payload',value->>'state',?,CASE WHEN value->>'state' IN ('open','soon') AND value->>'checkLink'=1 THEN ? END
      FROM json_each(?) WHERE ${guard}
      ON CONFLICT(source,external) DO UPDATE SET
        priority=excluded.priority,url=excluded.url,fingerprint=excluded.fingerprint,payload=excluded.payload,
        state=excluded.state, seen_at=excluded.seen_at, changed_at=excluded.seen_at, missing_since=NULL,
        next_link=CASE WHEN excluded.state='closed' THEN NULL
          WHEN observation.url<>excluded.url OR observation.next_link IS NULL THEN excluded.next_link
          ELSE observation.next_link END,
        link_status=CASE WHEN observation.url=excluded.url THEN observation.link_status END,
        link_checked=CASE WHEN observation.url=excluded.url THEN observation.link_checked END
      WHERE excluded.payload<>observation.payload OR excluded.priority<>observation.priority OR
        excluded.state<>observation.state OR excluded.url<>observation.url OR observation.missing_since IS NOT NULL OR ?`,
    source.id, source.priority, now, now + spread(source.id, 360), observations, source.id, token, source.exhaustive ? 0 : 1),
  ];
  if (source.exhaustive) {
    statements.push(q(`UPDATE observation SET missing_since=COALESCE(missing_since,?),
      state=CASE WHEN missing_since<=? THEN 'closed' ELSE state END,
      seen_at=CASE WHEN missing_since<=? THEN ? ELSE seen_at END,
      changed_at=CASE WHEN missing_since<=? THEN ? ELSE changed_at END,
      next_link=CASE WHEN missing_since<=? THEN NULL ELSE next_link END
      WHERE source=? AND state<>'closed' AND ${guard}
        AND external NOT IN (SELECT value->>'external' FROM json_each(?))`,
    now, now - absenceWindow, now - absenceWindow, now, now - absenceWindow, now, now - absenceWindow, source.id, source.id, token, observations));
  }
  statements.push(q(`UPDATE source_health SET succeeded=?, snapshot_at=?, next_at=?, lease=NULL, lease_until=0,
    failures=0,error=NULL,etag=?,modified=?,detected=?,accepted=?,duration_ms=?,requests=?,
    anomaly_since=NULL,anomaly_count=NULL,review=?,cursor=? WHERE id=? AND lease=?`,
  now, now, nextSlot(now, job.interval_minutes), result.etag?.slice(0, 250) || null, result.modified?.slice(0, 80) || null,
  result.count, candidates.length, duration, requests, JSON.stringify(review), result.cursor ?? null, source.id, token));
  const writes = await db.batch(statements);
  const metrics = [matches, ...writes].reduce((total, entry) => ({
    read: total.read + (entry.meta.rows_read || 0), written: total.written + (entry.meta.rows_written || 0),
  }), { read: 0, written: 0 });
  await q("UPDATE source_health SET rows_read=?,rows_written=? WHERE id=? AND succeeded=?",
    metrics.read, metrics.written, source.id, now).run();
}

export async function checkSource(db, source, clock = Date.now, fetcher = fetch) {
  const start = clock(), token = crypto.randomUUID();
  const job = await bind(db, `UPDATE source_health SET attempted=?,lease=?,lease_until=?
    WHERE id=? AND enabled=1 AND next_at<=? AND lease_until<=?
    AND NOT EXISTS (SELECT 1 FROM source_health other WHERE other.firm=? AND other.id<>? AND other.lease_until>?)
    RETURNING *`, start, token, start + 12 * minute, source.id, start, start, source.firm, source.id, start).first();
  if (!job) return false;
  const metrics = { requests: 0 };
  try {
    const pending = job.anomaly_since || await bind(db, "SELECT 1 FROM observation WHERE source=? AND missing_since IS NOT NULL AND state<>'closed' LIMIT 1", source.id).first();
    const result = await snapshot(source, pending ? {} : job, (...args) => {
      metrics.requests++;
      return fetcher(...args);
    }, url => checkRobots(db, url, clock, fetcher, metrics));
    const now = clock();
    if (result.unchanged) {
      await bind(db, `UPDATE source_health SET succeeded=?,next_at=?,lease=NULL,lease_until=0,
        failures=0,error=NULL,new_count=0,duration_ms=?,requests=? WHERE id=? AND lease=?`,
      now, nextSlot(now, job.interval_minutes), now - start, metrics.requests, source.id, token).run();
      return true;
    }
    const { candidates, review } = candidateRows(result.jobs, source, now);
    const drop = source.exhaustive && ((job.detected >= 4 && result.count < job.detected * 0.55) ||
      (job.accepted >= 4 && candidates.length < job.accepted * 0.55));
    if (drop && (!job.anomaly_since || job.anomaly_count !== result.count || now - job.anomaly_since < absenceWindow)) {
      await bind(db, `UPDATE source_health SET anomaly_since=?,anomaly_count=?,error='count_drop',
        failures=failures+1,next_at=?,lease=NULL,lease_until=0,duration_ms=?,requests=? WHERE id=? AND lease=?`,
      job.anomaly_count === result.count ? job.anomaly_since ?? now : now, result.count,
      now + Math.max(job.interval_minutes * minute, hour), now - start, metrics.requests, source.id, token).run();
      console.warn(JSON.stringify({ event: "tracker_source_failure", source: source.id, code: "count_drop" }));
      return false;
    }
    await storeSnapshot(db, source, job, token, result, candidates, review, now, now - start, metrics.requests);
    return true;
  } catch (e) {
    const now = clock(), code = e instanceof SourceError ? e.code : "database_or_runtime";
    if (code === "rate_limit" && e.retry > 0) {
      await bind(db, "UPDATE robots SET next_at=MAX(next_at,?) WHERE origin=?", now + e.retry, new URL(source.url).origin).run();
    }
    await bind(db, `UPDATE source_health SET failures=failures+1,error=?,duration_ms=?,requests=?,next_at=?,
      lease=NULL,lease_until=0 WHERE id=? AND lease=?`, code, now - start, metrics.requests,
    now + backoff(job.interval_minutes, job.failures + 1, e.retry || 0), source.id, token).run();
    console.warn(JSON.stringify({ event: "tracker_source_failure", source: source.id, code }));
    return false;
  }
}

export function canCheckLink(source, value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.search || url.hash) return false;
    if (source.adapter === "deshaw-campus") return false; // The application portal's automation policy was not established.
    if (url.origin !== new URL(source.evidence).origin) return false;
    const token = source.id.split(":")[1].toLowerCase();
    const path = url.pathname.toLowerCase().split("/");
    if (path[1] !== token) return false;
    if (source.adapter === "workable") return path.length === 4 && path[2] === "j" && /^[a-z0-9]{8,16}$/.test(path[3]);
    if (source.adapter === "greenhouse") return path.length === 4 && path[2] === "jobs" && /^\d+$/.test(path[3]);
    return path.length === 4 && /^[\da-f-]{36}$/.test(path[2]) &&
      (source.adapter === "lever" ? path[3] === "apply" : path[3] === "application");
  } catch { return false; }
}

export async function checkLink(db, source, external, clock = Date.now, fetcher = fetch) {
  const now = clock();
  const row = await bind(db, `UPDATE observation SET next_link=? WHERE source=? AND external=?
    AND next_link<=? AND state IN ('open','soon') RETURNING url,link_status`,
  now + 15 * minute, source.id, external, now).first();
  if (!row) return false;
  let status = "unsupported", retry = 0;
  if (canCheckLink(source, row.url)) {
    try {
      await checkRobots(db, row.url, clock, fetcher, { requests: 0 });
      let response = await request(row.url, { method: "HEAD" }, fetcher);
      if (response.status === 405 || response.status === 501) response = await request(row.url, {}, fetcher);
      retry = retryAfter(response.headers.get("retry-after"), now);
      status = response.ok ? "reachable" : response.status === 404 || response.status === 410 ?
        (["missing_once", "broken"].includes(row.link_status) ? "broken" : "missing_once") :
        response.status >= 300 && response.status < 400 ? "redirect" : "unavailable";
      await response.body?.cancel();
    } catch (e) {
      status = e.code === "robots_disallowed" ? "restricted" : "unavailable";
      retry = e.retry || 0;
    }
  }
  await bind(db, `UPDATE observation SET link_status=?,link_checked=?,next_link=?
    WHERE source=? AND external=? AND url=? AND next_link=?`, status, now,
  ["unsupported", "restricted"].includes(status) ? now + day : now + Math.max(6 * hour, Math.min(day, retry || 0)),
  source.id, external, row.url, now + 15 * minute).run();
  return true;
}

export async function audit(db, now = Date.now()) {
  const stamp = Math.floor(now / day);
  const firms = JSON.stringify([...firmById].map(([id, firm]) => ({ id, name: firm.name })));
  const configured = JSON.stringify(sources.map(source => source.id));
  const q = (sql, ...values) => bind(db, sql, ...values);
  await db.batch([
    q("DELETE FROM coverage"),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT CASE WHEN COUNT(h.id)=0 THEN 'no_source' ELSE 'partial_coverage' END,
        f.value->>'id', f.value->>'name', ?
      FROM json_each(?) f LEFT JOIN source_health h ON h.firm=f.value->>'id'
        AND h.enabled=1 AND h.id IN (SELECT value FROM json_each(?))
      GROUP BY f.value->>'id'`, now, firms, configured),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'source_health',id,COALESCE(error,'stale'),? FROM source_health
      WHERE enabled=1 AND id IN (SELECT value FROM json_each(?))
        AND (succeeded IS NULL OR succeeded<? OR error IS NOT NULL)`, now, configured, now - day),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'broken_link',source||':'||external,url,? FROM observation WHERE link_status='broken' AND state<>'closed'`, now),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'unverified_listing',source||':'||external,url,? FROM observation ob
        LEFT JOIN source_health h ON h.id=ob.source
        WHERE ob.state<>'closed' AND (missing_since IS NOT NULL OR
          COALESCE(h.succeeded,ob.seen_at)<?)`, now, now - day),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'possible_duplicate',op.firm||':'||ob.fingerprint,COUNT(DISTINCT opportunity)||' IDs',?
      FROM observation ob JOIN opportunity op ON op.id=ob.opportunity WHERE ob.fingerprint IS NOT NULL
      GROUP BY op.firm,ob.fingerprint HAVING COUNT(DISTINCT opportunity)>1`, now),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'classification_review',id,review,? FROM source_health WHERE enabled=1 AND review IS NOT NULL AND review<>'[]'`, now),
    q(`UPDATE observation SET state='closed',changed_at=?,next_link=NULL WHERE state<>'closed'
      AND payload->>'deadlineAt' <= ? AND payload->>'deadlineKind'='fixed' AND missing_since IS NULL`, now, now),
    q("DELETE FROM report WHERE submitted<?", now - 90 * day),
    q("DELETE FROM report_quota WHERE period<?", stamp - 2),
    q("INSERT INTO scheduler(key,value) VALUES('audit',?) ON CONFLICT(key) DO UPDATE SET value=MAX(value,excluded.value)", stamp),
  ]);
}

export async function processCheck(db, message) {
  if (message.kind === "audit") {
    const at = Date.now();
    const current = Math.floor(at / day);
    if (message.day === current && (await bind(db, "SELECT value FROM scheduler WHERE key='audit'").first())?.value !== current) await audit(db, at);
    return;
  }
  const source = sourceById.get(message.id);
  if (!source) return;
  if (message.kind === "source") await checkSource(db, source);
  if (message.kind === "link" && typeof message.external === "string") await checkLink(db, source, message.external);
}
