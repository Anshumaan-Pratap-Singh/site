import { snapshot } from "./adapters.mjs";
import { noteCandidates } from "./discovery.mjs";
import { body, observeResponse, request, requireOK, retryAfter, robotsAllows, SourceError } from "./http.mjs";
import { normalise, plain, reviewCandidate } from "./listings.mjs";
import { sources, sourceById, firmById } from "./registry.mjs";
import { coverageRevision, diagnostic, originLease, originRelease, record, reserve } from "./operations.mjs";

const minute = 60_000, hour = 60 * minute, day = 24 * hour;
const slotLength = 15 * minute;
const absenceWindow = 12 * hour;
const nextSlot = (now, interval) => Math.floor(now / slotLength) * slotLength + Math.ceil(interval / 15) * slotLength;
export const dispatchBudget = 14;
export const sourceBudget = 12;
const linkReserve = 2;
const linkMax = 6;
const auditKeys = "SELECT key,value FROM scheduler WHERE key IN ('audit','audit-dispatch','audit-revision')";
const currentAudit = (rows, now) => {
  const values = new Map(rows.map(row=>[row.key,row.value]));
  return values.get("audit")===Math.floor(now/day) && values.get("audit-revision")===coverageRevision;
};

function registryPolicy(source) {
  return source.enabled === false ? source.blocked || "disabled" : "enabled";
}

function metered(db, clock, fetcher, metrics) {
  return async (url, init, phase) => {
    metrics.phase = phase;
    if (!await reserve(db, "external", 1, clock())) throw new SourceError("external_budget");
    if (metrics.phase === "detail" && !await reserve(db, "detail", 1, clock())) throw new SourceError("detail_budget");
    metrics.requests++;
    const response = await fetcher(url, init);
    metrics.status = response.status;
    if ([301,302,303,307,308].includes(response.status)) metrics.redirects = (metrics.redirects || 0) + 1;
    observeResponse(response, metrics);
    return response;
  };
}

async function attempt(db, source, start, end, metrics, error, extras = {}) {
  const detail = JSON.stringify(diagnostic(metrics, error, extras));
  await db.batch([
    bind(db, "UPDATE source_health SET diagnostics=? WHERE id=? AND attempted=?", detail, source.id, start),
    bind(db, "INSERT OR IGNORE INTO tracker_attempt VALUES(?,?,?,?,?,?)",
      source.id, start, error?.code || (error ? "internal_processing" : "success"), end - start, metrics.requests, detail),
  ]);
}

const permanentPolicyErrors = new Set(["robots_disallowed","authentication_required","restricted"]);
const deferralErrors = new Set(["host_cooldown","crawl_delay","external_budget","detail_budget"]);
const observationPriority = source => source.relevance || 1;

export function nextInterval(source, job, now, changed = false, count = job.accepted, timeSensitive = false) {
  const peak = source.peakMonths?.includes(new Date(now).getUTCMonth() + 1);
  const recentChange = changed || job.last_change && now - job.last_change < 3 * day;
  if (recentChange || peak || timeSensitive || (observationPriority(source) >= 3 && count > 0)) return job.interval_minutes;
  const limit = count ? 240 : 360;
  return Math.max(job.interval_minutes, Math.min(limit, job.interval_minutes * (count ? 2 : 3)));
}
const bind = (db, sql, ...values) => db.prepare(sql).bind(...values);
const changed = result => result.meta.changes > 0;

async function checkRobots(db, rawUrl, clock, fetcher, metrics) {
  const url = new URL(rawUrl);
  const now = clock();
  metrics.phase = "robots";
  let rule = await bind(db, "SELECT rules,expires,next_at FROM robots WHERE origin=?", url.origin).first();
  if (!rule || now >= rule.expires) {
    let target = new URL("/robots.txt", url);
    let response = await request(target, { phase: "robots", metrics }, fetcher);
    if ([301, 302, 307, 308].includes(response.status) && response.headers.has("location")) {
      const redirected = new URL(response.headers.get("location"), target);
      await response.body?.cancel();
      if (redirected.origin !== target.origin || redirected.pathname !== "/robots.txt" || redirected.search || redirected.hash)
        throw new SourceError("redirect_rejected", 0, { phase: "robots", status: response.status });
      throw new SourceError("redirect_loop", 0, { phase: "robots", status: response.status });
    }
    let rules = "";
    if (response.status !== 404 && response.status !== 410) {
      requireOK(response, "robots");
      if (response.status !== 204 && !response.headers.get("content-type")?.includes("text/plain")) throw new SourceError("robots_format");
      rules = await body(response, 64_000, metrics);
    }
    rule = { rules, expires: now + day, next_at: 0 };
    await bind(db, `INSERT INTO robots(origin,rules,expires) VALUES(?,?,?)
      ON CONFLICT(origin) DO UPDATE SET rules=excluded.rules,expires=excluded.expires`, url.origin, rules, rule.expires).run();
  }
  const { allow, delay } = robotsAllows(rule.rules, url);
  metrics.robots = allow ? "allowed" : "disallowed";
  if (!allow) throw new SourceError("robots_disallowed", 0, { phase: "robots" });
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
    revision: [source.adapter, source.url, source.exhaustive ? 1 : 0, source.applyOrigin || "", source.applyPath || "", ...(source.metadataFirst ? ["metadata-first"] : [])].join("|"),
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
          THEN CASE WHEN excluded.registry_state='enabled' THEN 0 ELSE failures END ELSE failures END,
        lease=CASE WHEN registry_state<>excluded.registry_state OR revision IS NOT excluded.revision
          THEN NULL ELSE lease END,
        lease_until=CASE WHEN registry_state<>excluded.registry_state OR revision IS NOT excluded.revision
          THEN 0 ELSE lease_until END,
        etag=CASE WHEN revision IS NOT excluded.revision THEN NULL ELSE etag END,
        modified=CASE WHEN revision IS NOT excluded.revision THEN NULL ELSE modified END,
        cursor=CASE WHEN revision IS NOT excluded.revision THEN NULL ELSE cursor END,
        metadata=CASE WHEN revision IS NOT excluded.revision THEN NULL ELSE metadata END,
        pending_until=CASE WHEN registry_state<>excluded.registry_state OR revision IS NOT excluded.revision THEN 0 ELSE pending_until END,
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
  await record(db, "cron-attempted", at);
  await configure(db, at);
  const active = JSON.stringify(sources.filter(source => registryPolicy(source) === "enabled")
    .map(source => ({ id: source.id, weight: observationPriority(source), adapter: source.adapter })));
  const result = await db.batch([
    bind(db, `WITH due AS (
      SELECT h.id,h.firm,h.next_at,h.succeeded,
        (SELECT m.id FROM tracker_manual m WHERE m.created<=? AND m.expires>? AND
          ((m.selector='all') OR (m.selector='failed' AND h.error IS NOT NULL) OR
            (m.selector='firm' AND m.value=h.firm) OR (m.selector='source' AND m.value=h.id) OR
            (m.selector='adapter' AND m.value=configured.value->>'adapter'))
          AND NOT EXISTS (SELECT 1 FROM tracker_manual_dispatch d WHERE d.request=m.id AND d.source=h.id)
          AND (SELECT COUNT(*) FROM tracker_manual_dispatch d WHERE d.request=m.id)<m.max_sources
          ORDER BY m.created LIMIT 1) AS manual,
        next_at - 450000*(configured.value->>'weight') - CASE WHEN last_change>=? THEN 900000 ELSE 0 END AS priority
      FROM source_health h JOIN json_each(?) configured ON h.id=configured.value->>'id'
      WHERE h.registry_state='enabled' AND h.enabled=1 AND h.next_at<=? AND h.lease_until<=? AND h.paused_until<=? AND h.pending_until<=?
      ), requested AS (
        SELECT *,ROW_NUMBER() OVER (PARTITION BY manual ORDER BY priority,id) AS request_rank FROM due
      ), eligible AS (
        SELECT r.id,r.firm,r.priority,r.succeeded, CASE WHEN r.request_rank<=m.max_sources-
          (SELECT COUNT(*) FROM tracker_manual_dispatch d WHERE d.request=m.id) THEN r.manual END AS manual
        FROM requested r LEFT JOIN tracker_manual m ON m.id=r.manual
      ), ranked AS (
        SELECT *,ROW_NUMBER() OVER (PARTITION BY firm ORDER BY manual IS NULL,priority,id) AS rank FROM eligible
      ) SELECT id,manual FROM ranked WHERE rank=1 ORDER BY manual IS NULL,priority,COALESCE(succeeded,0),id LIMIT ?`,
    at, at, at - 3 * day, active, at, at, at, at, sourceBudget),
    bind(db, `SELECT source,external FROM observation ob WHERE next_link<=? AND pending_until<=? AND state<>'closed'
      AND EXISTS (SELECT 1 FROM source_health h WHERE h.id=ob.source AND h.enabled=1
        AND h.registry_state='enabled' AND h.paused_until<=?)
      AND source IN (SELECT value->>'id' FROM json_each(?))
      ORDER BY next_link LIMIT ?`, at, at, at, active, linkMax),
    bind(db,auditKeys),
  ]);
  const audit = new Map(result[2].results.map(item => [item.key, item.value]));
  const needsAudit = !currentAudit(result[2].results,at) &&
    at - (audit.get("audit-dispatch") ?? -day) >= 6 * hour;
  const linkCount = Math.min(linkMax, Math.max(linkReserve, dispatchBudget - Number(needsAudit) - result[0].results.length));
  const messages = [
    ...result[0].results.slice(0, dispatchBudget - Number(needsAudit) - linkReserve).map(({ id }) => ({ kind: "source", id })),
    ...(needsAudit ? [{ kind:"audit",day:Math.floor(at/day) }] : []),
    ...result[1].results.slice(0, linkCount).map(({ source, external }) => ({ kind: "link", id: source, external })),
  ];
  const selected = [];
  for (const message of messages) {
    if (!await reserve(db, "dispatch", 1, at)) { await record(db, "dispatch-budget", at); break; }
    const until = at + 2 * slotLength;
    const reservation = message.kind === "source" ?
      await bind(db, "UPDATE source_health SET pending_until=? WHERE id=? AND pending_until<=?", until, message.id, at).run() :
      message.kind === "link" ? await bind(db, "UPDATE observation SET pending_until=? WHERE source=? AND external=? AND pending_until<=?",
        until, message.id, message.external, at).run() : null;
    if (!reservation || changed(reservation)) selected.push(message);
  }
  if (selected.length) {
    const hostOffsets = new Map();
    await env.TRACKER_CHECKS.sendBatch(selected.map(message => {
      if (message.kind==="audit") return {body:message,contentType:"json"};
      const source = sourceById.get(message.id);
      const host = new URL(message.kind==="source" ? source.url : source.evidence).hostname;
      const delaySeconds = (hostOffsets.get(host) || 0) * 12;
      hostOffsets.set(host,delaySeconds/12 + 1);
      return {body:message,contentType:"json",delaySeconds};
    }));
    const manual = new Map(result[0].results.filter(row => row.manual).map(row => [row.id, row.manual]));
    for (const { kind, id } of selected) {
      if (kind !== "source" || !manual.has(id)) continue;
      await bind(db, `INSERT OR IGNORE INTO tracker_manual_dispatch(request,source,dispatched)
        SELECT id,?,? FROM tracker_manual WHERE id=? AND
          (SELECT COUNT(*) FROM tracker_manual_dispatch WHERE request=id)<max_sources`, id, at, manual.get(id)).run();
    }
  }
  if (selected.some(message => message.kind === "audit")) await record(db, "audit-dispatch", at);
  await record(db, "cron-succeeded", at);
  return selected.length;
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
  // Only collapse a saved source identity or an unambiguous same-employer application URL.
  const candidate = JSON.stringify(candidates);
  const sensitive = await timeSensitive(db, source, now);
  if (candidate.length > 700_000) throw new SourceError("candidate_limit");
  const guard = "(SELECT lease FROM source_health WHERE id=? AND enabled=1 AND registry_state='enabled')=?";
  const q = (sql, ...values) => bind(db, sql, ...values);
  const matched = q(`WITH incoming AS (SELECT value AS row FROM json_each(?))
    SELECT row->>'external' AS external,saved.payload AS previous,
      CASE WHEN saved.opportunity IS NULL THEN NULL ELSE
        saved.payload<>row->>'payload' OR saved.url<>row->>'url' OR
        (row->>'state'<>'unknown' AND saved.state<>row->>'state') OR saved.review_required<>0 END AS revised,
      COALESCE((SELECT opportunity FROM observation WHERE source=? AND external=row->>'external'),
        (SELECT CASE WHEN COUNT(DISTINCT ob.opportunity)=1 THEN MIN(ob.opportunity) END
          FROM observation ob JOIN opportunity op ON op.id=ob.opportunity
          WHERE ob.url IN (row->>'url',row->>'aliasUrl') AND op.firm=? AND ob.source<>?
            AND ob.payload->>'kind'=json_extract(row->>'payload','$.kind')
            AND (ob.payload->>'cycle' IS NULL OR row->>'payload' IS NULL OR
              json_extract(row->>'payload','$.cycle') IS NULL OR ob.payload->>'cycle'=json_extract(row->>'payload','$.cycle'))
            AND (ob.payload->>'programmeDate' IS NULL OR json_extract(row->>'payload','$.programmeDate') IS NULL OR
              ob.payload->>'programmeDate'=json_extract(row->>'payload','$.programmeDate'))
            AND (SELECT COUNT(*) FROM incoming other WHERE other.row->>'url'=row->>'url')=1),
        row->>'id') AS id FROM incoming LEFT JOIN observation saved ON saved.source=? AND saved.external=row->>'external'`, candidate, source.id, source.firm, source.id, source.id);
  const matches = await matched.all();
  const identities = new Map(matches.results.map(match => [match.external,match]));
  const observations = JSON.stringify(candidates.map(row => {
    const match = identities.get(row.external);
    const previous = match?.previous && JSON.parse(match.previous);
    if (!previous?.legacyKeys?.length) return { ...row,id:match.id };
    const payload = JSON.parse(row.payload);
    payload.legacyKeys = [...new Set([...previous.legacyKeys,...payload.legacyKeys])].slice(0,30);
    return { ...row,id:match.id,payload:JSON.stringify(payload) };
  }));
  const statements = [
    q(`UPDATE source_health SET new_count=(SELECT COUNT(*) FROM json_each(?) AS j
      WHERE NOT EXISTS (SELECT 1 FROM opportunity WHERE id=j.value->>'id'))
      WHERE id=? AND lease=?`, observations, source.id, token),
    q(`INSERT OR IGNORE INTO opportunity(id,firm,created_at)
      SELECT value->>'id',?,? FROM json_each(?) WHERE ${guard}`, source.firm, now, observations, source.id, token),
    q(`INSERT INTO observation(source,external,opportunity,priority,url,fingerprint,payload,state,seen_at,next_link,confirmed_at)
      SELECT ?,value->>'external',value->>'id',?,value->>'url',value->>'fingerprint',
        value->>'payload',value->>'state',?,CASE WHEN value->>'state'<>'closed' AND value->>'checkLink'=1 THEN ? END,
        CASE WHEN value->>'state'<>'unknown' THEN ? END
      FROM json_each(?) WHERE ${guard}
      ON CONFLICT(source,external) DO UPDATE SET
        priority=excluded.priority,url=excluded.url,fingerprint=excluded.fingerprint,payload=excluded.payload,
        state=CASE WHEN excluded.state='unknown' AND observation.confirmed_at IS NOT NULL AND observation.missing_since IS NULL
          THEN observation.state ELSE excluded.state END,
        confirmed_at=COALESCE(excluded.confirmed_at,observation.confirmed_at),
        seen_at=excluded.seen_at, changed_at=CASE WHEN excluded.payload<>observation.payload OR
          (excluded.state<>'unknown' AND excluded.state<>observation.state) THEN excluded.seen_at ELSE observation.changed_at END,
        missing_since=NULL,absence_checked=NULL,review_required=0,
        next_link=CASE WHEN excluded.state='closed' THEN NULL
          WHEN observation.url<>excluded.url OR observation.next_link IS NULL THEN excluded.next_link
          ELSE observation.next_link END,
        link_status=CASE WHEN observation.url=excluded.url THEN observation.link_status END,
        link_checked=CASE WHEN observation.url=excluded.url THEN observation.link_checked END
      WHERE excluded.payload<>observation.payload OR excluded.priority<>observation.priority OR
        (excluded.state<>observation.state AND (excluded.state<>'unknown' OR observation.confirmed_at IS NULL)) OR
        excluded.url<>observation.url OR observation.missing_since IS NOT NULL OR observation.review_required<>0 OR
        excluded.confirmed_at IS NOT NULL AND (observation.confirmed_at IS NULL OR observation.confirmed_at<excluded.seen_at-86400000) OR
        observation.next_link IS NULL AND excluded.next_link IS NOT NULL OR ?`,
    source.id, source.priority, now, now + spread(source.id, 360), now, observations, source.id, token, source.exhaustive && !result.partial ? 0 : 1),
  ];
  if (result.jobs.length) {
    const present = JSON.stringify(result.jobs.map(row => String(row.id)));
    statements.push(q(`UPDATE observation SET review_required=1 WHERE source=? AND review_required=0 AND state<>'closed'
      AND ${guard} AND external IN (SELECT value FROM json_each(?))
      AND external NOT IN (SELECT value->>'external' FROM json_each(?))`,
    source.id, source.id, token, present, observations));
  }
  if (source.exhaustive && !result.partial && result.count > 0) {
    const present = JSON.stringify(result.jobs.map(row => String(row.id)));
    statements.push(q(`UPDATE observation SET missing_since=COALESCE(missing_since,?),
      state=CASE WHEN missing_since<=? THEN 'closed' ELSE state END,
      absence_checked=?, confirmed_at=CASE WHEN missing_since<=? THEN ? ELSE confirmed_at END,
      changed_at=CASE WHEN missing_since<=? THEN ? ELSE changed_at END,
      next_link=CASE WHEN missing_since<=? THEN NULL ELSE next_link END
      WHERE source=? AND state<>'closed' AND ${guard} AND (absence_checked IS NULL OR absence_checked<?)
        AND external NOT IN (SELECT value FROM json_each(?))`,
    now, now - absenceWindow, now, now - absenceWindow, now, now - absenceWindow, now, now - absenceWindow, source.id, source.id, token, now - slotLength, present));
  }
  statements.push(q(`UPDATE source_health SET succeeded=?, snapshot_at=?, next_at=?, lease=NULL, lease_until=0,
    failures=0,error=NULL,etag=?,modified=?,detected=?,accepted=?,duration_ms=?,requests=?,
    anomaly_since=NULL,anomaly_count=NULL,review=?,cursor=?,metadata=?,paused_until=0,pending_until=0,
    last_change=CASE WHEN new_count>0 OR (?=0 AND accepted IS NOT ?) THEN ? ELSE last_change END
    WHERE id=? AND lease=? AND enabled=1 AND registry_state='enabled'`,
  now, result.partial ? job.snapshot_at : now, nextSlot(now, result.more ? 30 : nextInterval(source, job, now, !result.partial && job.accepted !== candidates.length, candidates.length, sensitive)), result.etag?.slice(0, 250) || null, result.modified?.slice(0, 80) || null,
  result.count, result.partial ? Math.max(job.accepted || 0, candidates.length) : candidates.length, duration, requests,
  JSON.stringify(result.partial ? [...new Map([...JSON.parse(job.review || "[]"), ...review].map(item => [item.url,item])).values()].slice(-30) : review),
  result.cursor ?? null, result.metadata ?? null, Number(!!result.partial), candidates.length, now, source.id, token));
  const writes = await db.batch(statements);
  const metrics = [matches, ...writes].reduce((total, entry) => ({
    read: total.read + (entry.meta.rows_read || 0), written: total.written + (entry.meta.rows_written || 0),
  }), { read: 0, written: 0 });
  const health = await q(`UPDATE source_health SET rows_read=?,rows_written=? WHERE id=? AND succeeded=?
    RETURNING new_count`,metrics.read,metrics.written,source.id,now).first();
  const updated = matches.results.filter(row=>row.revised===1).length;
  return { inserted:health?.new_count ?? null,updated,unchanged:matches.results.filter(row=>row.revised===0).length,
    snapshotReads:metrics.read,snapshotWrites:metrics.written };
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
  const upstream = metered(db, clock, fetcher, metrics);
  try {
    if (!await reserve(db, "source", 1, start)) throw new SourceError("source_budget");
    const verify = async url => {
      if (!await originLease(db, new URL(url).origin, token, clock())) throw new SourceError("host_cooldown", minute);
      await checkRobots(db, url, clock, upstream, metrics);

    };
    const pending = job.anomaly_since || await bind(db, "SELECT 1 FROM observation WHERE source=? AND missing_since IS NOT NULL AND state<>'closed' LIMIT 1", source.id).first();
    const result = await snapshot(source, { ...job, checkedAt:start, ...(pending?{etag:null,modified:null}:{}) }, upstream, verify);
    const now = clock();
    if (result.unchanged) {
      await bind(db, `UPDATE source_health SET succeeded=?,snapshot_at=CASE WHEN snapshot_at IS NOT NULL THEN ? END,
        next_at=?,lease=NULL,lease_until=0,failures=0,error=NULL,paused_until=0,pending_until=0,
        new_count=0,duration_ms=?,requests=? WHERE id=? AND lease=?`,
      now, now, nextSlot(now, nextInterval(source, job, now, false, job.accepted, await timeSensitive(db, source, now))), now - start, metrics.requests, source.id, token).run();
      await attempt(db, source, start, now, metrics, null, { conditional: true });
      return true;
    }
    const { candidates, review } = candidateRows(result.jobs, source, now);
    if (source.exhaustive && !result.partial && !result.count && job.detected > 0)
      throw new SourceError("unexpected_empty_board");
    const drop = source.exhaustive && !result.partial && job.detected >= 4 && result.count < job.detected * 0.55;
    if (drop && (!job.anomaly_since || job.anomaly_count !== result.count || now - job.anomaly_since < absenceWindow)) {
      await bind(db, `UPDATE source_health SET anomaly_since=?,anomaly_count=?,error='count_drop',
        failures=failures+1,next_at=?,lease=NULL,lease_until=0,pending_until=0,duration_ms=?,requests=? WHERE id=? AND lease=?`,
      job.anomaly_count === result.count ? job.anomaly_since ?? now : now, result.count,
      now + Math.max(job.interval_minutes * minute, hour), now - start, metrics.requests, source.id, token).run();
      await attempt(db, source, start, now, metrics, new SourceError("count_drop"), { detected: result.count });
      return false;
    }
    const changes = await storeSnapshot(db, source, job, token, result, candidates, review, now, now - start, metrics.requests);
    try {
      await noteCandidates(db, source, result.jobs, now, result.publisherCandidates);
      await attempt(db, source, start, now, metrics, null, { detected: result.count,
        accepted: candidates.length, ambiguous: review.length, rejected: Math.max(0, result.jobs.length - candidates.length - review.length),
        partial: !!result.partial, continuation: !!result.more, ...changes });
    } catch {
      console.warn(JSON.stringify({event:"tracker_diagnostics_unavailable",source:source.id}));
    }
    return true;
  } catch (e) {
    const now = clock(), code = e instanceof SourceError ? e.code : "database_or_runtime";
    if (code === "rate_limit" && e.retry > 0) {
      await bind(db, "UPDATE robots SET next_at=MAX(next_at,?) WHERE origin=?", now + e.retry, new URL(source.url).origin).run();
    }
    const budget = code.endsWith("_budget");
    const defer = deferralErrors.has(code) || budget;
    const pause = permanentPolicyErrors.has(code) ? Number.MAX_SAFE_INTEGER : !defer && job.failures + 1 >= 5 ? now + Math.max(2 * day, e.retry || 0) : 0;
    const next = budget ? (Math.floor(now / day) + 1) * day : defer ? now + Math.max(minute, e.retry || 0) :
      now + backoff(job.interval_minutes, job.failures + 1, e.retry || 0);
    await bind(db, `UPDATE source_health SET failures=failures+?,error=?,duration_ms=?,requests=?,next_at=?,paused_until=?,
      lease=NULL,lease_until=0,pending_until=0 WHERE id=? AND lease=?`, Number(!defer), code, now - start, metrics.requests,
    next, pause, source.id, token).run();
    try {
      await attempt(db, source, start, now, metrics, e instanceof SourceError ? e : new SourceError(code),
        { reason: budget ? "utc_budget" : pause ? "automatic_pause" : defer ? "shared_host" : "backoff" });
    } catch {
      console.warn(JSON.stringify({event:"tracker_diagnostics_unavailable",source:source.id}));
    }
    return false;
  } finally {
    if (metrics.requests || metrics.phase) await originRelease(db, token, clock());
  }
}

export function canCheckLink(source, value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.search || url.hash) return false;
    if (source.programme || source.adapter === "deshaw-campus") return false;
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
  const row = await bind(db, `UPDATE observation SET next_link=?,pending_until=0 WHERE source=? AND external=?
    AND next_link<=? AND state<>'closed'
    AND EXISTS (SELECT 1 FROM source_health h WHERE h.id=observation.source
      AND h.enabled=1 AND h.registry_state='enabled' AND h.paused_until<=?)
    RETURNING url,link_status,(payload->>'deadlineAt') AS deadline`,
  now + 15 * minute, source.id, external, now, now).first();
  if (!row) return false;
  let status = "unsupported", retry = 0;
  const owner = crypto.randomUUID();
  const metrics = { requests: 0 };
  const upstream = metered(db, clock, fetcher, metrics);
  if (canCheckLink(source, row.url)) {
    try {
      if (!await reserve(db, "link", 1, now)) throw new SourceError("link_budget");
      if (!await originLease(db, new URL(row.url).origin, owner, now)) throw new SourceError("host_cooldown");
      await checkRobots(db, row.url, clock, upstream, metrics);
      let response = await request(row.url, { method: "HEAD", phase: "link", metrics }, upstream);
      if (response.status === 405 || response.status === 501) {
        await response.body?.cancel();
        await checkRobots(db, row.url, clock, upstream, metrics);
        response = await request(row.url, { phase: "link", metrics }, upstream);
      }
      retry = retryAfter(response.headers.get("retry-after"), now);
      status = response.ok ? "reachable" : response.status === 404 || response.status === 410 ?
        (["missing_once", "broken"].includes(row.link_status) ? "broken" : "missing_once") :
        response.status >= 300 && response.status < 400 ? "redirect" : "unavailable";
      await response.body?.cancel();
    } catch (e) {
      status = e.code === "robots_disallowed" ? "restricted" : "unavailable";
      retry = e.retry || 0;
      if (e.code === "host_cooldown" || e.code?.endsWith("_budget")) {
        await bind(db, "UPDATE observation SET next_link=? WHERE source=? AND external=? AND next_link=?",
          e.code === "host_cooldown" ? now + slotLength : (Math.floor(now/day)+1)*day,
          source.id, external, now + slotLength).run();
        return false;
      }
    } finally { await originRelease(db, owner, clock()); }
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
    markets:firm.markets || [],
  })));
  const configured = JSON.stringify(sources.map(source => source.id));
  const active = JSON.stringify(sources.filter(source=>registryPolicy(source)==="enabled").map(source=>source.id));
  const q = (sql, ...values) => bind(db, sql, ...values);
  await db.batch([
    q("DELETE FROM coverage"),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT CASE WHEN COUNT(h.id)=0 THEN 'no_source' ELSE 'partial_coverage' END,
        f.value->>'id', f.value->>'name', ?
      FROM json_each(?) f LEFT JOIN source_health h ON h.firm=f.value->>'id'
        AND h.enabled=1 AND h.registry_state='enabled' AND h.id IN (SELECT value FROM json_each(?))
      GROUP BY f.value->>'id'`, now, firms, active),
    q(`WITH enrolled AS (
      SELECT h.* FROM source_health h WHERE h.registry_state='enabled' AND h.enabled=1
        AND h.id IN (SELECT value FROM json_each(?))
    )
      INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'coverage_summary','registry',json_object(
        'registered',COUNT(*), 'new',SUM(value->>'discovery'<>'existing-registry'),
        'trackerLeads',SUM(value->>'discovery' IN ('tracker-lead','tracker-and-independent')),
        'independent',SUM(value->>'discovery' IN ('independent','tracker-and-independent')),
        'registeredSources',json_array_length(?),
        'enabledSources',(SELECT COUNT(*) FROM enrolled),
        'enabledFirms',(SELECT COUNT(DISTINCT firm) FROM enrolled),
        'everPolledFirms',(SELECT COUNT(DISTINCT firm) FROM enrolled WHERE succeeded IS NOT NULL),
        'successfullyPolledFirms',(SELECT COUNT(DISTINCT firm) FROM enrolled WHERE succeeded IS NOT NULL AND error IS NULL),
        'awaitingFirstCheck',(SELECT COUNT(*) FROM enrolled WHERE attempted IS NULL),
        'comprehensiveFirms',0,'permissionPortals',SUM(value->>'permission'),'technicalPortals',SUM(value->>'technical')
      ),? FROM json_each(?)`, active, configured, now, firms),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'missing_category',f.value->>'id'||':'||k.value, 'No programme evidence recorded within the audit window',?
      FROM json_each(?) f CROSS JOIN json_each('["Spring","Summer"]') k
      WHERE NOT EXISTS (SELECT 1 FROM opportunity o JOIN observation ob ON ob.opportunity=o.id
        WHERE o.firm=f.value->>'id' AND ob.payload->>'kind'=k.value AND ob.review_required=0 AND
          MAX(COALESCE(ob.confirmed_at,0),ob.seen_at)>=?)`,now,firms,now-400*day),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'missing_region',f.value->>'id'||':'||m.value,
        CASE WHEN EXISTS(SELECT 1 FROM source_health h WHERE h.firm=f.value->>'id' AND h.enabled=1 AND h.registry_state='enabled' AND h.id IN (SELECT value FROM json_each(?)))
        THEN 'Employer market recorded. Complete recruitment scope unverified.'
        ELSE 'Employer market recorded. No enabled recruitment route.' END,?
      FROM json_each(?) f CROSS JOIN json_each(f.value->'markets') m`,active,now,firms),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'source_policy',id,
        CASE WHEN registry_state<>'enabled' THEN registry_state WHEN enabled=0 THEN 'administrator'
          ELSE 'automatic_pause' END,?
      FROM source_health WHERE registry_state<>'enabled' OR enabled=0 OR paused_until>?`, now, now),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'source_health',id,COALESCE(error,CASE WHEN attempted IS NULL THEN 'awaiting_first_check' ELSE 'stale' END),? FROM source_health
      WHERE enabled=1 AND registry_state='enabled' AND id IN (SELECT value FROM json_each(?))
        AND (succeeded IS NULL OR succeeded<? OR error IS NOT NULL)`, now, configured, now - day),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'broken_link',source||':'||external,url,? FROM observation WHERE link_status='broken' AND state<>'closed'`, now),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'unverified_listing',source||':'||external,url,? FROM observation ob
        LEFT JOIN source_health h ON h.id=ob.source
        WHERE ob.state<>'closed' AND (ob.review_required=1 OR confirmed_at IS NULL OR missing_since IS NOT NULL OR
          COALESCE(h.succeeded,ob.seen_at)<?)`, now, now - day),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'possible_duplicate',op.firm||':'||ob.fingerprint,COUNT(DISTINCT opportunity)||' IDs',?
      FROM observation ob JOIN opportunity op ON op.id=ob.opportunity WHERE ob.fingerprint IS NOT NULL
      GROUP BY op.firm,ob.fingerprint HAVING COUNT(DISTINCT opportunity)>1`, now),
    q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'classification_review',id,review,? FROM source_health WHERE review IS NOT NULL AND review<>'[]'`, now),
    q(`UPDATE observation SET state='closed',changed_at=?,confirmed_at=?,next_link=NULL WHERE state<>'closed'
      AND payload->>'deadlineAt' <= ? AND payload->>'deadlinePrecision'='instant' AND payload->>'deadlineKind'='fixed' AND missing_since IS NULL`, now, now, now),
    q("DELETE FROM tracker_attempt WHERE attempted<?", now - 14 * day),
    q("DELETE FROM tracker_usage WHERE day<?", stamp - 35),
    q("DELETE FROM tracker_manual WHERE expires<?", now - 30 * day),
    q("DELETE FROM report WHERE submitted<?", now - 90 * day),
    q("DELETE FROM report_quota WHERE period<?", stamp - 2),
    q(`INSERT INTO scheduler(key,value) VALUES('audit',?),('audit-revision',?)
      ON CONFLICT(key) DO UPDATE SET value=MAX(value,excluded.value)`,stamp,coverageRevision),
  ]);
}

export async function processCheck(db, message, deliveryAttempt = 1) {
  if (!message || typeof message !== "object" || !["audit","source","link"].includes(message.kind)) return;
  const at = Date.now();
  if (!await reserve(db, "consume", 1, at)) { await record(db, "consume-budget", at); return; }
  if (deliveryAttempt > 1) await reserve(db, "retry", 1, at);
  if (message.kind === "audit") {
    const current = Math.floor(at / day);
    if (message.day !== current || currentAudit((await bind(db,auditKeys).all()).results,at)) return;
    const expires = at + 5 * minute;
    const lease = await bind(db, `INSERT INTO scheduler(key,value) VALUES('audit-lease',?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE value<=?`,expires,at).run();
    if (!changed(lease)) return;
    try {
      if (!currentAudit((await bind(db,auditKeys).all()).results,at) && await reserve(db,"audit",1,at)) await audit(db,at);
    } finally {
      await bind(db,"DELETE FROM scheduler WHERE key='audit-lease' AND value=?",expires).run();
    }
    return;
  }
  const source = sourceById.get(message.id);
  if (!source || registryPolicy(source) !== 'enabled') return;
  if (message.kind === "source") await checkSource(db, source);
  if (message.kind === "link" && typeof message.external === "string" && /^[\w.:-]{1,150}$/.test(message.external)) await checkLink(db, source, message.external);
}
