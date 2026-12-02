import { snapshot } from "./adapters.mjs";
import { body, request, requireOK, retryAfter, robotsAllows, SourceError } from "./http.mjs";
import { normalise, plain, reviewCandidate } from "./listings.mjs";
import { sources, sourceById, firmById } from "./registry.mjs";

const minute = 60_000, hour = 60 * minute, day = 24 * hour;
const slotLength = 15 * minute;
const absenceWindow = 12 * hour;
const nextSlot = (now, interval) => Math.floor(now / slotLength) * slotLength + Math.ceil(interval / 15) * slotLength;
export const dispatchBudget = 20;
export const sourceBudget = 17;
const linkReserve = 3;
const linkMax = 10;

function registryPolicy(source) {
  return source.enabled === false ? source.blocked || "disabled" : "enabled";
}

const observationPriority = source => source.relevance || 1;

export function nextInterval(source, job, now, changed = false, count = job.accepted, timeSensitive = false) {
  const peak = source.peakMonths?.includes(new Date(now).getUTCMonth() + 1);
  const recentChange = changed || job.last_change && now - job.last_change < 3 * day;
  if (recentChange || peak || timeSensitive || (observationPriority(source) >= 3 && count > 0)) return job.interval_minutes;
  if (!count) return Math.min(360, job.interval_minutes * 3);
  return Math.min(240, job.interval_minutes * 2);
}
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

export async function configure(db, now, registry = sources) {
  const config = JSON.stringify(registry.map(source => ({
    id: source.id, firm: source.firm, interval: source.interval, policy: registryPolicy(source),
    revision: [source.adapter, source.url, source.exhaustive ? 1 : 0, source.applyOrigin || "", source.applyPath || ""].join("|"),
    due: now + spread(source.id, source.interval),
  })));
  await db.batch([
    bind(db, `INSERT INTO source_health(id,firm,interval_minutes,registry_state,revision,next_at)
      SELECT value->>'id',value->>'firm',value->>'interval',value->>'policy',value->>'revision',value->>'due'
      FROM json_each(?) WHERE true
      ON CONFLICT(id) DO UPDATE SET firm=excluded.firm,interval_minutes=excluded.interval_minutes,
        next_at=CASE WHEN registry_state<>excluded.registry_state OR revision IS NOT excluded.revision
          THEN excluded.next_at ELSE MIN(next_at,excluded.next_at) END,
        paused_until=CASE WHEN registry_state<>excluded.registry_state OR revision IS NOT excluded.revision
          THEN 0 ELSE paused_until END,
        failures=CASE WHEN registry_state<>excluded.registry_state OR revision IS NOT excluded.revision
          THEN 0 ELSE failures END,
        error=CASE WHEN registry_state<>excluded.registry_state OR revision IS NOT excluded.revision
          THEN NULL ELSE error END,
        lease=CASE WHEN registry_state<>excluded.registry_state OR revision IS NOT excluded.revision
          THEN NULL ELSE lease END,
        lease_until=CASE WHEN registry_state<>excluded.registry_state OR revision IS NOT excluded.revision
          THEN 0 ELSE lease_until END,
        etag=CASE WHEN revision IS NOT excluded.revision THEN NULL ELSE etag END,
        modified=CASE WHEN revision IS NOT excluded.revision THEN NULL ELSE modified END,
        cursor=CASE WHEN revision IS NOT excluded.revision THEN NULL ELSE cursor END,
        registry_state=excluded.registry_state,revision=excluded.revision
      WHERE firm<>excluded.firm OR interval_minutes<>excluded.interval_minutes
        OR registry_state<>excluded.registry_state OR revision IS NOT excluded.revision`, config),
    bind(db,`UPDATE source_health SET registry_state='removed',lease=NULL,lease_until=0
      WHERE registry_state<>'removed' AND id NOT IN (SELECT value->>'id' FROM json_each(?))`, config),
  ]);
}

export async function schedule(env, at = Date.now()) {
  const db = env.TRACKER_DB;
  const slot = Math.floor(at / slotLength);
  const gate = await bind(db, `INSERT INTO scheduler(key,value) VALUES('cron',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE excluded.value>value`, slot).run();
  if (!changed(gate)) return 0;
  await configure(db, at);
  const active = JSON.stringify(sources.filter(source => registryPolicy(source) === "enabled")
    .map(source => ({ id: source.id, weight: observationPriority(source) })));
  const result = await db.batch([
    bind(db, `WITH due AS (
      SELECT h.id,h.firm,h.next_at,h.succeeded,
        next_at - 450000*(value->>'weight') - CASE WHEN last_change>=? THEN 900000 ELSE 0 END AS priority
      FROM source_health h JOIN json_each(?) ON h.id=value->>'id'
      WHERE h.registry_state='enabled' AND h.enabled=1 AND h.next_at<=? AND h.lease_until<=? AND h.paused_until<=?
      ), ranked AS (
        SELECT *,ROW_NUMBER() OVER (PARTITION BY firm ORDER BY priority,id) AS rank FROM due
      ) SELECT id FROM ranked WHERE rank=1 ORDER BY priority, COALESCE(succeeded,0),id LIMIT ?`,
    at - 3 * day, active, at, at, at, sourceBudget),
    bind(db, `SELECT source,external FROM observation ob WHERE next_link<=? AND state IN ('open','soon')
      AND EXISTS (SELECT 1 FROM source_health h WHERE h.id=ob.source AND h.enabled=1
        AND h.registry_state='enabled' AND h.paused_until<=?)
      AND source IN (SELECT value->>'id' FROM json_each(?))
      ORDER BY next_link LIMIT ?`, at, at, active, linkMax),
    bind(db, "SELECT key,value FROM scheduler WHERE key IN ('audit','audit-dispatch')"),
  ]);
  const audit = new Map(result[2].results.map(item => [item.key, item.value]));
  const needsAudit = audit.get("audit") !== Math.floor(at / day) &&
    at - (audit.get("audit-dispatch") ?? -day) >= 6 * hour;
  const linkCount = Math.min(linkMax, Math.max(linkReserve, dispatchBudget - Number(needsAudit) - result[0].results.length));
  const messages = [
    ...result[0].results.slice(0, dispatchBudget - Number(needsAudit) - linkReserve).map(({ id }) => ({ kind: "source", id })),
    ...result[1].results.slice(0, linkCount).map(({ source, external }) => ({ kind: "link", id: source, external })),
  ];
  if (needsAudit) messages.push({ kind: "audit", day: Math.floor(at / day) });
  if (messages.length) await env.TRACKER_CHECKS.sendBatch(messages.map(message => ({ body: message, contentType: "json" })));
  if (needsAudit) await bind(db, `INSERT INTO scheduler(key,value) VALUES('audit-dispatch',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value`, at).run();
  return messages.length;
}

async function timeSensitive(db, source, now) {
  const month = new Date(now).toISOString().slice(5, 7);
  return !!await bind(db, `SELECT 1 FROM observation WHERE source=? AND
    (substr(payload->>'opens',6,2)=? OR
      state='open' AND payload->>'deadlineAt'>? AND payload->>'deadlineAt'<=?) LIMIT 1`,
  source.id, month, now, now + 7 * day).first();
}

function candidateRows(jobs, source, now) {
  const candidates = [], review = [];
  for (const raw of jobs) {
    // Short negative prefilter before decoding large descriptions. Non-title signal is retained.
    if (!/intern|summer|insight|spring|discover|explor|futurefocus|launchpad|in focus|students?|programme|event|open day/i.test(raw.title) &&
        !/(?:this|our|the) (?:one.day |[1-5].day )?(?:spring week|insight (?:program|day|experience)|discovery (?:day|program))/i.test(raw.description)) continue;
    const listing = normalise(raw, now);
    if (!listing) {
      if (review.length < 30 && reviewCandidate(raw.title, raw.description)) review.push({ title: plain(raw.title, 220), url: raw.url });
      continue;
    }
    const { external, url, fingerprint, state, ...payload } = listing;
    const aliasUrl = source.applyOrigin && url.startsWith(source.applyOrigin + source.applyPath)
      ? new URL(url).origin + new URL(url).pathname.replace(/\/$/,"").replace(/\/apply$/,"") + "/apply" : null;
    candidates.push({ aliasUrl, checkLink: canCheckLink(source, url) ? 1 : 0, id: `${source.id}:${external}`, external, url, fingerprint, state, payload: JSON.stringify(payload) });
  }
  return { candidates, review };
}

async function storeSnapshot(db, source, job, token, result, candidates, review, now, duration, requests) {
  // All observation changes, transitions and validators become visible in a single D1 transaction.
  // Prefer a saved source identity, then an exact URL or a unique cross-board cycle/title/location match.
  const candidate = JSON.stringify(candidates);
  const sensitive = await timeSensitive(db, source, now);
  if (candidate.length > 700_000) throw new SourceError("candidate_limit");
  const guard = "(SELECT lease FROM source_health WHERE id=? AND enabled=1 AND registry_state='enabled')=?";
  const q = (sql, ...values) => bind(db, sql, ...values);
  const matched = q(`WITH incoming AS (SELECT value AS row FROM json_each(?))
    SELECT row->>'external' AS external,
      COALESCE((SELECT opportunity FROM observation WHERE source=? AND external=row->>'external'),
        (SELECT CASE WHEN COUNT(DISTINCT ob.opportunity)=1 THEN MIN(ob.opportunity) END
          FROM observation ob JOIN opportunity op ON op.id=ob.opportunity
          WHERE ob.url IN (row->>'url',row->>'aliasUrl') AND op.firm=? AND ob.source<>?),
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
    anomaly_since=NULL,anomaly_count=NULL,review=?,cursor=?,paused_until=0,
    last_change=CASE WHEN new_count>0 OR accepted IS NOT ? THEN ? ELSE last_change END
    WHERE id=? AND lease=? AND enabled=1 AND registry_state='enabled'`,
  now, now, nextSlot(now, nextInterval(source, job, now, job.accepted !== candidates.length, candidates.length, sensitive)), result.etag?.slice(0, 250) || null, result.modified?.slice(0, 80) || null,
  result.count, candidates.length, duration, requests, JSON.stringify(review), result.cursor ?? null, candidates.length, now, source.id, token));
  const writes = await db.batch(statements);
  const metrics = [matches, ...writes].reduce((total, entry) => ({
    read: total.read + (entry.meta.rows_read || 0), written: total.written + (entry.meta.rows_written || 0),
  }), { read: 0, written: 0 });
  await q("UPDATE source_health SET rows_read=?,rows_written=? WHERE id=? AND succeeded=?",
    metrics.read, metrics.written, source.id, now).run();
}

export async function checkSource(db, source, clock = Date.now, fetcher = fetch) {
  if (registryPolicy(source) !== "enabled") return false;
  const start = clock(), token = crypto.randomUUID();
  const job = await bind(db, `UPDATE source_health SET attempted=?,lease=?,lease_until=?
    WHERE id=? AND enabled=1 AND registry_state='enabled' AND next_at<=? AND lease_until<=? AND paused_until<=?
    AND NOT EXISTS (SELECT 1 FROM source_health other WHERE other.firm=? AND other.id<>? AND other.lease_until>?)
    RETURNING *`, start, token, start + 12 * minute, source.id, start, start, start, source.firm, source.id, start).first();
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
        failures=0,error=NULL,paused_until=0,new_count=0,duration_ms=?,requests=? WHERE id=? AND lease=?`,
      now, nextSlot(now, nextInterval(source, job, now, false, job.accepted, await timeSensitive(db, source, now))), now - start, metrics.requests, source.id, token).run();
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
    await bind(db, `UPDATE source_health SET failures=failures+1,error=?,duration_ms=?,requests=?,next_at=?,paused_until=?,
      lease=NULL,lease_until=0 WHERE id=? AND lease=?`, code, now - start, metrics.requests,
    now + backoff(job.interval_minutes, job.failures + 1, e.retry || 0),
    job.failures + 1 >= 5 ? now + Math.max(2 * day, e.retry || 0) : 0, source.id, token).run();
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
  if (registryPolicy(source) !== "enabled") return false;
  const now = clock();
  const row = await bind(db, `UPDATE observation SET next_link=? WHERE source=? AND external=?
    AND next_link<=? AND state IN ('open','soon')
    AND EXISTS (SELECT 1 FROM source_health h WHERE h.id=observation.source
      AND h.enabled=1 AND h.registry_state='enabled' AND h.paused_until<=?)
    RETURNING url,link_status,(payload->>'deadlineAt') AS deadline`,
  now + 15 * minute, source.id, external, now, now).first();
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
  ["unsupported", "restricted"].includes(status) ? now + day : now + Math.max(row.deadline && row.deadline - now < 7 * day ? 6 * hour : 24 * hour, Math.min(day, retry || 0)),
  source.id, external, row.url, now + 15 * minute).run();
  return true;
}

export async function audit(db, now = Date.now()) {
  const stamp = Math.floor(now / day);
  const firms = JSON.stringify([...firmById].map(([id, firm]) => ({
    id, name: firm.name, discovery: firm.discovery?.type || "existing-registry",
    permission: firm.portals?.filter(portal => portal.status === "permission").length || 0,
    technical: firm.portals?.filter(portal => portal.status === "technical").length || 0,
  })));
  const configured = JSON.stringify(sources.map(source => source.id));
  const q = (sql, ...values) => bind(db, sql, ...values);
  await db.batch([
    q("DELETE FROM coverage"),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT CASE WHEN COUNT(h.id)=0 THEN 'no_source' ELSE 'partial_coverage' END,
        f.value->>'id', f.value->>'name', ?
      FROM json_each(?) f LEFT JOIN source_health h ON h.firm=f.value->>'id'
        AND h.enabled=1 AND h.registry_state='enabled' AND h.id IN (SELECT value FROM json_each(?))
      GROUP BY f.value->>'id'`, now, firms, configured),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'coverage_summary','registry',json_object(
        'registered',COUNT(*), 'new',SUM(value->>'discovery'<>'existing-registry'),
        'trackerLeads',SUM(value->>'discovery' IN ('tracker-lead','tracker-and-independent')),
        'independent',SUM(value->>'discovery' IN ('independent','tracker-and-independent')),
        'enabledFirms',(SELECT COUNT(DISTINCT firm) FROM source_health WHERE registry_state='enabled' AND enabled=1),
        'successfullyPolledFirms',(SELECT COUNT(DISTINCT firm) FROM source_health WHERE registry_state='enabled' AND enabled=1 AND succeeded IS NOT NULL),
        'comprehensiveFirms',0,'permissionPortals',SUM(value->>'permission'),'technicalPortals',SUM(value->>'technical')
      ),? FROM json_each(?)`, now, firms),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'source_policy',id,
        CASE WHEN registry_state<>'enabled' THEN registry_state WHEN enabled=0 THEN 'administrator'
          ELSE 'automatic_pause' END,?
      FROM source_health WHERE registry_state<>'enabled' OR enabled=0 OR paused_until>?`, now, now),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'source_health',id,COALESCE(error,'stale'),? FROM source_health
      WHERE enabled=1 AND registry_state='enabled' AND id IN (SELECT value FROM json_each(?))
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
      SELECT 'classification_review',id,review,? FROM source_health WHERE enabled=1 AND registry_state='enabled' AND review IS NOT NULL AND review<>'[]'`, now),
    q(`UPDATE observation SET state='closed',changed_at=?,next_link=NULL WHERE state<>'closed'
      AND payload->>'deadlineAt' <= ? AND payload->>'deadlineKind'='fixed' AND missing_since IS NULL`, now, now),
    q("DELETE FROM report WHERE submitted<?", now - 90 * day),
    q("DELETE FROM report_quota WHERE period<?", stamp - 2),
    q("INSERT INTO scheduler(key,value) VALUES('audit',?) ON CONFLICT(key) DO UPDATE SET value=MAX(value,excluded.value)", stamp),
  ]);
}

export async function processCheck(db, message) {
  if (!message || typeof message !== "object") return;
  if (message.kind === "audit") {
    const at = Date.now();
    const current = Math.floor(at / day);
    if (message.day === current && (await bind(db, "SELECT value FROM scheduler WHERE key='audit'").first())?.value !== current) await audit(db, at);
    return;
  }
  const source = sourceById.get(message.id);
  if (!source || registryPolicy(source) !== 'enabled') return;
  if (message.kind === "source") await checkSource(db, source);
  if (message.kind === "link" && typeof message.external === "string" && /^[\w.:-]{1,150}$/.test(message.external)) await checkLink(db, source, message.external);
}
