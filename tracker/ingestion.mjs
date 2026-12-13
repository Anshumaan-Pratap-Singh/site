import { snapshot } from "./adapters.mjs";
const LIVE_BOARDS = new Set(["greenhouse","lever","ashby","workable","workday","oracle","eightfold","recruitee","breezy","pinpoint","personio","smartrecruiters","radancy","phenom","wellsfargo"]);
import { noteCandidates } from "./discovery.mjs";
import { body, observeResponse, request, requireOK, retryAfter, robotsAllows, SourceError } from "./http.mjs";
import { normalise, plain, reviewCandidate } from "./listings.mjs";
import { sourceById, firmById } from "./registry.mjs";
import { allSources, ensureRoutes } from "./routes.mjs";
import { discoverFirm, dueFirm, event, requestRediscovery } from "./firm-discovery.mjs";
import { postingMax, recheckPosting } from "./postings.mjs";
import { coverageRevision, diagnostic, originLease, originRelease, originRetry, platformKey, platformGap, platformCooldown, platformLimitKey, platformLimitKeys, probeLimitedPlatforms, record, reserve } from "./operations.mjs";

const minute = 60_000, hour = 60 * minute, day = 24 * hour;
const slotLength = 15 * minute;
const absenceWindow = 12 * hour;
const nextSlot = (now, interval) => Math.floor(now / slotLength) * slotLength + Math.ceil(interval / 15) * slotLength;
export const dispatchBudget = 17;
export const sourceBudget = 14;
const linkReserve = 2;
const linkMax = 6;
// Extra due rows fetched so a rate-limited platform cannot crowd out other sources.
const platformSpare = 16;
const auditKeys = "SELECT key,value FROM scheduler WHERE key IN ('audit','audit-dispatch','audit-revision')";
const currentAudit = (rows, now) => {
  const values = new Map(rows.map(row=>[row.key,row.value]));
  return values.get("audit")===Math.floor(now/day) && values.get("audit-revision")===coverageRevision;
};

function registryPolicy(source) {
  return source.enabled === false ? source.blocked || "disabled" : "enabled";
}

// Reservations are taken in small blocks so a multi-request scan does not spend one
// D1 query per HTTP request (the Free plan allows 50 D1 queries per invocation).
// Unused units in a block stay counted, so budgets err on the conservative side.
const reservationBlock = 6;
export function metered(db, clock, fetcher, metrics) {
  const held = { external: 0, detail: 0 };
  let heldDay=Math.floor(clock()/day);
  const take = async kind => {
    const current=Math.floor(clock()/day);
    if(current!==heldDay){held.external=held.detail=0;heldDay=current;}
    if (held[kind] > 0) { held[kind]--; return true; }
    if (await reserve(db, kind, reservationBlock, clock())) { held[kind] = reservationBlock - 1; return true; }
    return reserve(db, kind, 1, clock());
  };
  return async (url, init, phase) => {
    metrics.phase = phase;
    if (!await take("external")) throw new SourceError("external_budget");
    if (metrics.phase === "detail" && !await take("detail")) throw new SourceError("detail_budget");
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
    bind(db, "UPDATE source_health SET diagnostics=? WHERE id=? AND attempted=? AND diagnostics IS NOT ?", detail, source.id, start,detail),
    bind(db, "INSERT OR IGNORE INTO tracker_attempt VALUES(?,?,?,?,?,?)",
      source.id, start, error?.code || (error ? "internal_processing" : "success"), end - start, metrics.requests, detail),
  ]);
}

const permanentPolicyErrors = new Set(["robots_disallowed","authentication_required","restricted"]);
const deferralErrors = new Set(["host_cooldown","crawl_delay","external_budget","detail_budget"]);
// A 429 says the host is busy, not that the route is wrong: it never counts towards
// quarantine or pausing, but the source and its platform back off for a while.
const rateLimitBackoff = (job, retry) => Math.max(retry || 0, (job.error === "rate_limit" ? 2 : 0.5) * hour);
const observationPriority = source => source.relevance || 1;

// UK early-careers recruitment is concentrated in these months (applications for
// spring weeks, summer internships and graduate schemes). Outside them, quiet
// sources are checked less often but never less than once a day.
export const recruitmentPeakMonths = Object.freeze([1, 2, 3, 8, 9, 10, 11]);
export function nextInterval(source, job, now, changed = false, count = job.accepted, timeSensitive = false) {
  const month = new Date(now).getUTCMonth() + 1;
  const imminent = timeSensitive === 2;
  if (imminent) return Math.min(job.interval_minutes, 30);
  const peak = (source.peakMonths || recruitmentPeakMonths).includes(month);
  const recentChange = changed || job.last_change && now - job.last_change < 3 * day;
  if (recentChange || (source.peakMonths && peak) || timeSensitive || (observationPriority(source) >= 3 && count > 0)) return job.interval_minutes;
  const limit = count ? (peak ? 240 : 360) : (peak ? 360 : 720);
  return Math.max(job.interval_minutes, Math.min(limit, job.interval_minutes * (count ? 2 : 3)));
}
const bind = (db, sql, ...values) => db.prepare(sql).bind(...values);
const changed = result => result.meta.changes > 0;

// cache (optional) holds robots rules already read during this invocation, keyed by
// origin. Later requests to the same origin reuse them instead of re-reading D1, and
// honour a short crawl delay by waiting rather than failing.
export async function checkRobots(db, rawUrl, clock, fetcher, metrics, cache) {
  const url = new URL(rawUrl);
  const now = clock();
  metrics.phase = "robots";
  const cached = cache?.get(url.origin);
  if (cached) {
    const { allow, delay } = robotsAllows(cached.rules, url);
    metrics.robots = allow ? "allowed" : "disallowed";
    if (!allow) throw new SourceError("robots_disallowed", 0, { phase: "robots" });
    if (delay > 0) {
      if (delay > 3) throw new SourceError("crawl_delay", delay * 1000);
      const wait = cached.last + delay * 1000 - clock();
      if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    }
    cached.last = clock();
    return;
  }
  let rule = await bind(db, "SELECT rules,expires,next_at FROM robots WHERE origin=?", url.origin).first();
  if (rule && now >= rule.expires) {
    // RFC 9309 s.2.4: when robots.txt is temporarily unreachable (429, 5xx, network), a crawler may keep
    // using its cached copy. Shared platforms such as Workday often answer robots.txt with a bot challenge,
    // which would otherwise fail the whole check before the board is even requested.
    try { rule = await fetchRobots(db, url, now, metrics, fetcher); }
    catch (e) {
      const transient = e instanceof SourceError && ["rate_limit","upstream","timeout","network","response_interrupted"].includes(e.code);
      if (!transient || now - (rule.expires - day) > staleRobotsMax) throw e;
      metrics.robots_stale = true;
      await bind(db, "UPDATE robots SET expires=? WHERE origin=?", now + staleRobotsRetry, url.origin).run();
    }
  } else if (!rule) rule = await fetchRobots(db, url, now, metrics, fetcher);
  const { allow, delay } = robotsAllows(rule.rules, url);
  metrics.robots = allow ? "allowed" : "disallowed";
  if (!allow) throw new SourceError("robots_disallowed", 0, { phase: "robots" });
  if (rule.next_at > now) throw new SourceError("host_cooldown", Math.min(day, rule.next_at - now));
  cache?.set(url.origin, { rules: rule.rules, last: now });
  if (delay > 0) {
    const result = await bind(db, "UPDATE robots SET next_at=? WHERE origin=? AND next_at<=?",
      now + delay * 1000, url.origin, now).run();
    if (!changed(result)) throw new SourceError("crawl_delay", Math.max(1000, delay * 1000));
  }
}
const staleRobotsMax = 30 * day, staleRobotsRetry = 6 * hour;
async function fetchRobots(db, url, now, metrics, fetcher) {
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
    await bind(db, `INSERT INTO robots(origin,rules,expires) VALUES(?,?,?)
      ON CONFLICT(origin) DO UPDATE SET rules=excluded.rules,expires=excluded.expires`, url.origin, rules, now + day).run();
    return { rules, expires: now + day, next_at: 0 };
}

export function backoff(interval, failures, retry = 0) {
  return Math.max(retry, Math.min(day, interval * minute * 2 ** Math.min(failures, 8)));
}

function spread(id, interval) {
  let n = 0;
  for (const char of id) n = (n * 31 + char.charCodeAt(0)) >>> 0;
  return n % (interval * minute);
}

export async function configure(db, now, registry = allSources(), skipUnchanged = false) {
  const entries = registry.map(source => ({
    id: source.id, firm: source.firm, interval: source.interval, policy: registryPolicy(source),
    revision: [source.adapter, source.url, source.exhaustive ? 1 : 0, source.applyOrigin || "", source.applyPath || "", ...(source.metadataFirst ? ["metadata-first"] : [])].join("|"),
    due: now + spread(source.id, source.interval),
  }));
  const config = JSON.stringify(entries);
  let marker = [];
  if (skipUnchanged) {
    // Only reconcile changed configuration or every six hours. Exclude moving due times.
    const canonical = JSON.stringify(entries.map(({due, ...entry})=>entry).sort((a,b)=>a.id.localeCompare(b.id)));
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canonical)));
    const signature = digest.slice(0,6).reduce((n,b)=>n*256+b,0);
    const previous = await bind(db,"SELECT key,value FROM scheduler WHERE key IN ('registry-signature','registry-reconciled')").all();
    const saved = new Map(previous.results.map(row=>[row.key,row.value]));
    if(saved.get("registry-signature")===signature && now>=saved.get("registry-reconciled") && now-saved.get("registry-reconciled")<6*hour) return false;
    marker=[bind(db,`INSERT INTO scheduler(key,value) VALUES('registry-signature',?),('registry-reconciled',?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`,signature,now)];
  }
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
    ...marker,
  ]);
  return true;
}

export async function schedule(env, at = Date.now(), policy = {}) {
  const db = env.TRACKER_DB;
  const slot = Math.floor(at / slotLength);
  // A marker more than one slot in the future can only come from a manual or faulty write. Left alone it
  // blocks every cycle until that time (5 Dec 2026: scanning stopped for 7.5 h), so it is overwritten.
  const prior = (await bind(db, "SELECT value FROM scheduler WHERE key='cron'").first())?.value;
  const gate = await bind(db, `INSERT INTO scheduler(key,value) VALUES('cron',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE excluded.value>value OR value>excluded.value+1`, slot).run();
  if (!changed(gate)) return 0;
  if (Number(prior) > slot + 1) {
    console.error(JSON.stringify({ event: "tracker_scheduler_gate_reset", stored: prior, slot }));
    await event(db, "scheduler_gate_reset", "cron", "attention", { stored: prior, slot }, at);
  }
  await record(db, "cron-attempted", at);
  // Failed runtime registry reads must not retire valid routes.
  await ensureRoutes(db, at, true, true);
  await configure(db, at, allSources(), true);
  const active = JSON.stringify(allSources().filter(source => registryPolicy(source) === "enabled")
    .map(source => ({ id: source.id, weight: observationPriority(source), adapter: source.adapter,
      origin:new URL(source.url).origin,platform:platformKey(source.url) })));
  const result = await db.batch([
    // Drive the join from the configured IDs, not the due-time index. Otherwise
    // SQLite may scan the entire JSON registry for every eligible health row.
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
      FROM json_each(?) configured CROSS JOIN source_health h INDEXED BY sqlite_autoindex_source_health_1
        ON h.id=configured.value->>'id'
      WHERE h.registry_state='enabled' AND h.enabled=1 AND (h.quarantined_at IS NULL OR h.quarantined_at<?-1209600000
        AND h.quarantine_reason NOT IN ('robots_disallowed','authentication_required','restricted')) AND h.next_at<=? AND h.lease_until<=? AND h.paused_until<=? AND h.pending_until<=?
        AND NOT EXISTS (SELECT 1 FROM tracker_origin cooldown
          WHERE cooldown.origin IN (configured.value->>'origin',configured.value->>'platform')
            AND cooldown.expires>? )
      ), requested AS (
        SELECT *,ROW_NUMBER() OVER (PARTITION BY manual ORDER BY priority,id) AS request_rank FROM due
      ), eligible AS (
        SELECT r.id,r.firm,r.priority,r.succeeded, CASE WHEN r.request_rank<=m.max_sources-
          (SELECT COUNT(*) FROM tracker_manual_dispatch d WHERE d.request=m.id) THEN r.manual END AS manual
        FROM requested r LEFT JOIN tracker_manual m ON m.id=r.manual
      ), ranked AS (
        SELECT *,ROW_NUMBER() OVER (PARTITION BY firm ORDER BY manual IS NULL,priority,id) AS rank FROM eligible
      ) SELECT id,manual FROM ranked WHERE rank=1 ORDER BY manual IS NULL,priority,COALESCE(succeeded,0),id LIMIT ?`,
    at, at, at - 3 * day, active, at, at, at, at, at, at+slotLength, sourceBudget + platformSpare),
    policy.conservation?bind(db,"SELECT NULL AS source,NULL AS external WHERE 0"):bind(db, `SELECT source,external FROM observation ob INDEXED BY observation_link WHERE next_link<=? AND pending_until<=? AND state<>'closed'
      AND EXISTS (SELECT 1 FROM source_health h WHERE h.id=ob.source AND h.enabled=1
        AND h.registry_state='enabled' AND h.paused_until<=?)
      AND source IN (SELECT value->>'id' FROM json_each(?))
      ORDER BY next_link,source,external LIMIT ?`, at, at, at, active, linkMax),
    policy.conservation?bind(db,"SELECT NULL AS key,NULL AS value WHERE 0"):bind(db,auditKeys),
    bind(db,"SELECT key,value FROM scheduler WHERE key IN ("+platformLimitKeys.map(()=>"?").join(",")+")",...platformLimitKeys),
    // Listings no scanned board covers (researched and imported seeds) are re-read from their own link.
    policy.conservation?bind(db,"SELECT NULL AS source,NULL AS external,NULL AS url WHERE 0"):bind(db, `SELECT source,external,url FROM observation ob INDEXED BY observation_link
      WHERE next_link<=? AND pending_until<=? AND state<>'closed' AND source GLOB 'evidence:*' AND url GLOB 'https://?*/*'
      AND NOT EXISTS (SELECT 1 FROM source_health h WHERE h.id=ob.source)
      AND NOT EXISTS (SELECT 1 FROM tracker_origin cooldown WHERE cooldown.origin=substr(ob.url,1,instr(substr(ob.url,9),'/')+7) AND cooldown.expires>?)
      ORDER BY next_link,source,external LIMIT ?`, at, at, at, postingMax),
  ]);
  // The query returns a few spare rows so that holding back tenants of a rate-limited
  // platform never leaves the cycle short of other due sources.
  const limitedAt = new Map(result[3].results.map(row => [row.key, row.value]));
  result[0].results = probeLimitedPlatforms(result[0].results, row => platformLimitKey(sourceById.get(row.id)?.url), limitedAt, at)
    .slice(0, sourceBudget);
  const audit = new Map(result[2].results.map(item => [item.key, item.value]));
  const needsAudit = !policy.conservation && !currentAudit(result[2].results,at) &&
    at - (audit.get("audit-dispatch") ?? -day) >= 6 * hour;
  // One firm discovery per slot at most; the daily "discover" budget caps the rest.
  let discovery = null;
  if(!policy.conservation)try { discovery = await dueFirm(db, at); } catch { discovery = null; }
  const reserved = Number(needsAudit) + Number(!!discovery);
  const linkCount = Math.min(linkMax, Math.max(linkReserve, dispatchBudget - reserved - result[0].results.length));
  const messages = [
    ...result[0].results.slice(0, dispatchBudget - reserved - linkReserve).map(({ id }) => ({ kind: "source", id })),
    ...(needsAudit ? [{ kind:"audit",day:Math.floor(at/day) }] : []),
    ...(discovery ? [{ kind:"discover", firm:discovery.firm }] : []),
    ...result[1].results.slice(0, policy.conservation?0:linkCount).map(({ source, external }) => ({ kind: "link", id: source, external })),
    ...result[4].results.map(({ source, external, url }) => ({ kind: "posting", id: source, external, url })),
  ];
  const selected = [], grants=[];
  // Reserve a whole dispatch batch atomically; only fall back to individual
  // reservations when close to the existing daily cap.
  if(messages.length&&await reserve(db,"dispatch",messages.length,at))grants.push(...messages);
  else for(const message of messages){
    if(!await reserve(db,"dispatch",1,at)){await record(db,"dispatch-budget",at);break;}
    grants.push(message);
  }
  const until=at+2*slotLength, pending=[];
  for(const message of grants){
    const stmt=message.kind==="source"?bind(db,"UPDATE source_health SET pending_until=? WHERE id=? AND pending_until<=?",until,message.id,at):
      message.kind==="link"||message.kind==="posting"?bind(db,"UPDATE observation SET pending_until=? WHERE source=? AND external=? AND pending_until<=?",until,message.id,message.external,at):null;
    if(stmt)pending.push({message,stmt});
  }
  const reservedRows=pending.length?await db.batch(pending.map(x=>x.stmt)):[];
  const approved=new Set(pending.filter((x,k)=>changed(reservedRows[k])).map(x=>x.message));
  for(const message of grants)if(message.kind==="audit"||message.kind==="discover"||approved.has(message))selected.push(message);
  if (selected.length) {
    const hostOffsets = new Map();
    try{await env.TRACKER_CHECKS.sendBatch(selected.map(message => {
      if (message.kind==="audit" || message.kind==="discover") return {body:message,contentType:"json"};
      const target=new URL(message.kind==="posting"?message.url:message.kind==="source"?sourceById.get(message.id).url:sourceById.get(message.id).evidence);
      if(message.kind==="posting"){const {url,...rest}=message;message=rest;}
      const host=target.origin,platform=platformKey(target.href);
      const delaySeconds=Math.max(hostOffsets.get(host)||0,platform?hostOffsets.get(platform)||0:0);
      hostOffsets.set(host,delaySeconds+12);
      if(platform)hostOffsets.set(platform,delaySeconds+Math.ceil(platformGap/1000)+5);
      return {body:message,contentType:"json",delaySeconds};
    }));}catch(error){
      // A failed enqueue must not strand due work behind the dispatch lease.
      // Compare the exact lease so a newer invocation is never overwritten.
      const releases=selected.flatMap(m=>m.kind==="source"?
        [bind(db,"UPDATE source_health SET pending_until=0 WHERE id=? AND pending_until=? AND lease_until<=?",m.id,until,at)]:
        m.kind==="link"||m.kind==="posting"?[bind(db,"UPDATE observation SET pending_until=0 WHERE source=? AND external=? AND pending_until=?",m.id,m.external,until)]:[]);
      if(releases.length)await db.batch(releases);
      await event(db,"scheduler_dispatch_failed","cron","attention",{count:selected.length},at);
      throw error;
    }
    const manual = new Map(result[0].results.filter(row => row.manual).map(row => [row.id, row.manual]));
    const dispatches=selected.filter(({kind,id})=>kind==="source"&&manual.has(id)).map(({id})=>bind(db,`INSERT OR IGNORE INTO tracker_manual_dispatch(request,source,dispatched)
        SELECT id,?,? FROM tracker_manual WHERE id=? AND
          (SELECT COUNT(*) FROM tracker_manual_dispatch WHERE request=id)<max_sources`,id,at,manual.get(id)));
    if(dispatches.length)await db.batch(dispatches);
  }
  if (selected.some(message => message.kind === "audit")) await record(db, "audit-dispatch", at);
  await record(db, "cron-succeeded", at);
  return selected.length;
}

// 2 = an announced opening or deadline within 48 hours (scan at least every 30
// minutes), 1 = an opening this month or a deadline within seven days, 0 = neither.
async function timeSensitive(db, source, now) {
  const month = new Date(now).toISOString().slice(5, 7);
  const row = await bind(db, `SELECT MAX(CASE
      WHEN state IN ('soon','unknown') AND payload->>'opens' BETWEEN ? AND ? THEN 2
      WHEN state='open' AND payload->>'deadlineAt'>? AND payload->>'deadlineAt'<=? THEN 2
      WHEN substr(payload->>'opens',6,2)=? THEN 1
      WHEN state='open' AND payload->>'deadlineAt'>? AND payload->>'deadlineAt'<=? THEN 1 ELSE 0 END) AS level
    FROM observation WHERE source=? AND state<>'closed'`,
  new Date(now).toISOString().slice(0, 10), new Date(now + 2 * day).toISOString().slice(0, 10), now, now + 2 * day,
  month, now, now + 7 * day, source.id).first();
  return row?.level || 0;
}

// Object property order is not a publisher change. Preserve arrays and values.
export function canonicalSnapshot(value){
  if(Array.isArray(value))return "["+value.map(canonicalSnapshot).join(",")+"]";
  if(value&&typeof value==="object")return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonicalSnapshot(value[k])).join(",")+"}";
  return JSON.stringify(value);
}
function candidateRows(jobs, source, now) {
  const candidates = [], review = [];
  for (const raw of jobs) {
    // Vacancies on an employer's own applicant-tracking board are live until removed;
    // publisher programme pages (HRT, G-Research, Optiver events...) are not vacancy lists.
    const listing = normalise(LIVE_BOARDS.has(source.adapter) && !source.programme ? { ...raw, liveBoard: true } : raw, now);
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
  const complete = (source.exhaustive || result.complete) && !result.partial;
  const sensitive = await timeSensitive(db, source, now);
  if (candidate.length > 700_000) throw new SourceError("candidate_limit");
  const guard = "(SELECT lease FROM source_health WHERE id=? AND enabled=1 AND registry_state='enabled')=?";
  const q = (sql, ...values) => bind(db, sql, ...values);
  const matched = q(`WITH incoming AS (
    SELECT value AS row,COUNT(*) OVER(PARTITION BY value->>'url') AS url_count FROM json_each(?)
  )
    SELECT row->>'external' AS external,saved.payload AS previous,
      CASE WHEN saved.opportunity IS NULL THEN NULL ELSE
        saved.payload<>row->>'payload' OR saved.url<>row->>'url' OR
        (row->>'state'<>'unknown' AND saved.state<>row->>'state') OR saved.review_required<>0 END AS revised,
      COALESCE(saved.opportunity,
        (SELECT CASE WHEN COUNT(DISTINCT ob.opportunity)=1 THEN MIN(ob.opportunity) END
          FROM observation ob JOIN opportunity op ON op.id=ob.opportunity
          WHERE ob.url IN (row->>'url',row->>'aliasUrl') AND op.firm=? AND ob.source<>?
            AND ob.payload->>'kind'=json_extract(row->>'payload','$.kind')
            AND (ob.payload->>'cycle' IS NULL OR row->>'payload' IS NULL OR
              json_extract(row->>'payload','$.cycle') IS NULL OR ob.payload->>'cycle'=json_extract(row->>'payload','$.cycle'))
            AND (ob.payload->>'programmeDate' IS NULL OR json_extract(row->>'payload','$.programmeDate') IS NULL OR
              ob.payload->>'programmeDate'=json_extract(row->>'payload','$.programmeDate'))
            AND incoming.url_count=1 AND row->>'url' IS NOT NULL),
        -- A researched seed (other site's link) for the same programme title and an overlapping
        -- location is replaced by the employer's own posting rather than shown twice.
        (SELECT CASE WHEN COUNT(DISTINCT ob.opportunity)=1 THEN MIN(ob.opportunity) END
          FROM observation ob JOIN opportunity op ON op.id=ob.opportunity,
            (SELECT lower(json_extract(row->>'payload','$.prog')) AS title) t
          WHERE ob.evidence_seed=1 AND op.firm=? AND ob.source<>? AND length(t.title)>=8
            AND ob.payload->>'kind'=json_extract(row->>'payload','$.kind')
            AND (lower(ob.payload->>'prog')=t.title OR (substr(lower(ob.payload->>'prog'),1,length(t.title))=t.title
              AND substr(ob.payload->>'prog',length(t.title)+1,3) IN (' – ',' - ',' — ',' (')))
            AND (ob.payload->>'cycle' IS NULL OR json_extract(row->>'payload','$.cycle') IS NULL OR
              ob.payload->>'cycle'=json_extract(row->>'payload','$.cycle'))
            AND EXISTS (SELECT 1 FROM observation place, json_each(place.payload,'$.loc') a, json_each(row->>'payload','$.loc') b
              WHERE place.opportunity=ob.opportunity AND lower(a.value)=lower(b.value))
            AND NOT EXISTS (SELECT 1 FROM observation claimed WHERE claimed.opportunity=ob.opportunity AND claimed.evidence_seed=0)),
        row->>'id') AS id FROM incoming LEFT JOIN observation saved ON saved.source=? AND saved.external=row->>'external'`, candidate, source.firm, source.id, source.firm, source.id, source.id);
  const matches = await matched.all();
  const identities = new Map(matches.results.map(match => [match.external,{...match,parsed:match.previous?JSON.parse(match.previous):null}]));
  const parsedCandidates=new Map(candidates.map(row=>[row.external,JSON.parse(row.payload)]));
  const observations = JSON.stringify(candidates.map(row => {
    const match = identities.get(row.external);
    const previous = match?.parsed;
    const payload = {...parsedCandidates.get(row.external)};
    if(previous?.legacyKeys?.length)payload.legacyKeys = [...new Set([...previous.legacyKeys,...payload.legacyKeys])].slice(0,30);
    const same=previous&&canonicalSnapshot(previous)===canonicalSnapshot(payload);
    return { ...row,id:match.id,payload:same?match.previous:JSON.stringify(payload) };
  }));
  // Field-level changes on existing observations become history entries, so deadline,
  // eligibility, location and date changes are visible separately from status changes.
  const tracked = ["prog","opens","closes","deadlineAt","programmeDate","programmeEnd","loc","eligibility","graduationYears","degreeRequirement","duration"];
  const fieldChanges = [];
  for (const row of candidates) {
    const match = identities.get(row.external);
    if (!match?.previous || fieldChanges.length >= 50) continue;
    let before, after;
    before=match.parsed;after=parsedCandidates.get(row.external);
    const fields = {};
    for (const key of tracked) {
      const a = canonicalSnapshot(before[key] ?? null), b = canonicalSnapshot(after[key] ?? null);
      if (a !== b) fields[key] = [before[key] ?? null, after[key] ?? null];
    }
    if (Object.keys(fields).length) fieldChanges.push({ id: match.id, external: row.external, state: row.state, detail: JSON.stringify({ fields }) });
  }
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
    source.id, source.priority, now, now + spread(source.id, 360), now, observations, source.id, token, complete ? 0 : 1),
  ];
  if (fieldChanges.length) statements.push(q(`INSERT INTO opportunity_history(opportunity,source,external,at,state,reason,detail)
    SELECT value->>'id',?,value->>'external',?,value->>'state','field_change',value->>'detail' FROM json_each(?) WHERE ${guard}
      AND EXISTS (SELECT 1 FROM opportunity WHERE id=value->>'id')`, source.id, now, JSON.stringify(fieldChanges), source.id, token));
  // presentIds lists every posting seen in a list-then-detail scan, including those
  // whose detail has not been fetched yet, so they are never treated as absent.
  const presentIds = result.presentIds || result.jobs.map(row => String(row.id));
  if (result.jobs.length) {
    const present = JSON.stringify(result.jobs.map(row => String(row.id)));
    statements.push(q(`UPDATE observation SET review_required=1 WHERE source=? AND review_required=0 AND state<>'closed'
      AND ${guard} AND external IN (SELECT value FROM json_each(?))
      AND external NOT IN (SELECT value->>'external' FROM json_each(?))`,
    source.id, source.id, token, present, observations));
  }
  if (complete && result.count > 0) {
    const present = JSON.stringify(presentIds);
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
    validations=MIN(validations+1,1000),verified_at=COALESCE(verified_at,CASE WHEN validations+1>=2 THEN ? END),
    quarantined_at=NULL,quarantine_reason=NULL,
    last_change=CASE WHEN new_count>0 OR (?=0 AND accepted IS NOT ?) THEN ? ELSE last_change END
    WHERE id=? AND lease=? AND enabled=1 AND registry_state='enabled'`,
  now, result.partial ? job.snapshot_at : now, nextSlot(now, result.more ? 30 : nextInterval(source, job, now, !result.partial && job.accepted !== candidates.length, candidates.length, sensitive)), result.etag?.slice(0, 250) || null, result.modified?.slice(0, 80) || null,
  result.count, result.partial ? Math.max(job.accepted || 0, candidates.length) : candidates.length, duration, requests,
  JSON.stringify(result.partial ? [...new Map([...JSON.parse(job.review || "[]"), ...review].map(item => [item.url,item])).values()].slice(-30) : review),
  result.cursor ?? null, result.metadata ?? null, now, Number(!!result.partial), candidates.length, now, source.id, token));
  const writes = await db.batch(statements);
  // libSQL does not expose D1's billed row counters; unknown is not zero.
  const entries=[matches,...writes];
  const metrics=entries.every(entry=>Number.isFinite(entry.meta.rows_read)&&Number.isFinite(entry.meta.rows_written))?
    entries.reduce((total,entry)=>({read:total.read+entry.meta.rows_read,written:total.written+entry.meta.rows_written}),{read:0,written:0}):
    {read:null,written:null};
  const health = await q(`UPDATE source_health SET rows_read=?,rows_written=? WHERE id=? AND succeeded=?
    RETURNING new_count,validations`,metrics.read,metrics.written,source.id,now).first();
  if (health?.validations === 2) await verified(db, source, now);
  const updated = matches.results.filter(row=>row.revised===1).length;
  return { inserted:health?.new_count ?? null,updated,unchanged:matches.results.filter(row=>row.revised===0).length,
    snapshotReads:metrics.read,snapshotWrites:metrics.written,fieldChanges:fieldChanges.length };
}

// A route has just passed its second successful scan. Retire the route it replaced.
async function verified(db, source, now) {
  try {
    await event(db, "route_verified", source.id, "info", { firm: source.firm }, now);
    const replaced = await bind(db, `UPDATE tracker_route SET lifecycle='retired',reason=?,updated_at=?
      WHERE lifecycle IN ('active','quarantined') AND id=(SELECT replaces FROM tracker_route WHERE id=?) RETURNING id`,
    "replaced by " + source.id, now, source.id).first();
    if (replaced) await event(db, "route_replaced", replaced.id, "info", { replacement: source.id }, now);
  } catch { /* verification bookkeeping must not fail a completed snapshot */ }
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
    const robotsCache = new Map(), leased = new Set();
    const verify = async url => {
      const origin = new URL(url).origin;
      if (!leased.has(origin)) {
        if (!await originLease(db, origin, token, clock())) throw new SourceError("host_cooldown",await originRetry(db,origin,clock()));
        leased.add(origin);
      }
      await checkRobots(db, url, clock, upstream, metrics, robotsCache);
    };
    const pending = job.anomaly_since || await bind(db, "SELECT 1 FROM observation WHERE source=? AND missing_since IS NOT NULL AND state<>'closed' LIMIT 1", source.id).first();
    const result = await snapshot(source, { ...job, checkedAt:start, ...(pending?{etag:null,modified:null}:{}) }, upstream, verify);
    const now = clock();
    if (result.unchanged) {
      await bind(db, `UPDATE source_health SET succeeded=?,snapshot_at=CASE WHEN snapshot_at IS NOT NULL THEN ? END,
        next_at=?,lease=NULL,lease_until=0,failures=0,error=NULL,paused_until=0,pending_until=0,
        validations=MIN(validations+1,1000),verified_at=COALESCE(verified_at,CASE WHEN validations+1>=2 THEN ? END),
        quarantined_at=NULL,quarantine_reason=NULL,
        new_count=0,duration_ms=?,requests=? WHERE id=? AND lease=?`,
      now, now, nextSlot(now, nextInterval(source, job, now, false, job.accepted, await timeSensitive(db, source, now))), now, now - start, metrics.requests, source.id, token).run();
      await attempt(db, source, start, now, metrics, null, { conditional: true });
      return true;
    }
    const { candidates, review } = candidateRows(result.jobs, source, now);
    const complete = (source.exhaustive || result.complete) && !result.partial;
    if (complete && !result.count && job.detected > 0)
      throw new SourceError("unexpected_empty_board");
    const drop = complete && job.detected >= 4 && result.count < job.detected * 0.55;
    if (drop && (!job.anomaly_since || job.anomaly_count !== result.count || now - job.anomaly_since < absenceWindow)) {
      await bind(db, `UPDATE source_health SET anomaly_since=?,anomaly_count=?,error='count_drop',
        failures=failures+1,next_at=?,lease=NULL,lease_until=0,pending_until=0,duration_ms=?,requests=? WHERE id=? AND lease=?`,
      job.anomaly_count === result.count ? job.anomaly_since ?? now : now, result.count,
      now + Math.max(job.interval_minutes * minute, hour), now - start, metrics.requests, source.id, token).run();
      await attempt(db, source, start, now, metrics, new SourceError("count_drop"), { detected: result.count });
      return false;
    }
    const changes = await storeSnapshot(db, source, job, token, result, candidates, review, now, now - start, metrics.requests);
    if (result.rateLimited) {
      // Saved what was read before the platform refused; keep its other tenants quiet as a failed check would.
      await platformCooldown(db, new URL(source.url).origin, now + Math.max(result.rateLimited.retry || 0, 10 * minute));
      if (platformLimitKey(source.url)) await record(db, platformLimitKey(source.url), now);
    }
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
    const limited = code === "rate_limit";
    if (limited && e.retry > 0) {
      await bind(db, "UPDATE robots SET next_at=MAX(next_at,?) WHERE origin=?", now + e.retry, new URL(source.url).origin).run();
    }
    if (limited) await platformCooldown(db, new URL(source.url).origin, now + Math.max(e.retry || 0, 10 * minute));
    if (limited && platformLimitKey(source.url)) await record(db, platformLimitKey(source.url), now);
    const budget = code.endsWith("_budget");
    const defer = deferralErrors.has(code) || budget || limited;
    const pause = permanentPolicyErrors.has(code) ? Number.MAX_SAFE_INTEGER : !defer && job.failures + 1 >= 5 ? now + Math.max(2 * day, e.retry || 0) : 0;
    const next = budget ? (Math.floor(now / day) + 1) * day : limited ? now + rateLimitBackoff(job, e.retry) : defer ? now + Math.max(minute, e.retry || 0) :
      now + backoff(job.interval_minutes, job.failures + 1, e.retry || 0);
    // A route that never passed validation is quarantined after three real failures or
    // any access refusal. It cannot affect published data, and the firm is queued for
    // rediscovery. A verified route that is automatically paused is rediscovered too.
    const unverified = (job.validations || 0) < 2;
    const quarantine = !defer && (unverified && (job.failures + 1 >= 3 || permanentPolicyErrors.has(code)) || !!job.quarantined_at);
    await bind(db, `UPDATE source_health SET failures=failures+?,error=?,duration_ms=?,requests=?,next_at=?,paused_until=?,
      quarantined_at=CASE WHEN ? THEN ? ELSE quarantined_at END,quarantine_reason=CASE WHEN ? THEN ? ELSE quarantine_reason END,
      lease=NULL,lease_until=0,pending_until=0 WHERE id=? AND lease=?`, Number(!defer), code, now - start, metrics.requests,
    next, pause, Number(quarantine), now, Number(quarantine), code, source.id, token).run();
    if ((quarantine && !job.quarantined_at) || (!unverified && pause && !job.paused_until)) {
      try {
        await requestRediscovery(db, source.firm, code, now);
        await event(db, quarantine ? "route_quarantined" : "route_paused", source.id,
          permanentPolicyErrors.has(code) && !unverified ? "action" : "attention", { firm: source.firm, error: code }, now);
      } catch { /* rediscovery bookkeeping must not mask the original failure */ }
    }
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
      if (!await originLease(db, new URL(row.url).origin, owner, now)) throw new SourceError("host_cooldown",await originRetry(db,new URL(row.url).origin,now));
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
          e.code === "host_cooldown" ? now + Math.max(slotLength,retry) : (Math.floor(now/day)+1)*day,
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
  // Competition organisers (sector "Misc. Competitions") have no spring weeks or internships to audit.
  const firms = JSON.stringify([...firmById].filter(([, firm]) => firm.sector !== "Misc. Competitions").map(([id, firm]) => ({
    id, name: firm.name, discovery: firm.discovery?.type || "existing-registry",
    permission: firm.portals?.filter(portal => portal.status === "permission").length || 0,
    technical: firm.portals?.filter(portal => portal.status === "technical").length || 0,
    markets:firm.markets || [],
  })));
  await ensureRoutes(db, now);
  const registry = allSources();
  const configured = JSON.stringify(registry.map(source => source.id));
  const active = JSON.stringify(registry.filter(source=>registryPolicy(source)==="enabled").map(source=>source.id));
  const q = (sql, ...values) => bind(db, sql, ...values);
  // Compute a complete audit snapshot, but persist only changed findings.
  // The audit summary timestamp remains the last-run timestamp exposed to clients.
  const candidate=(sql,...values)=>q("WITH generated(code,subject,detail,detected_at) AS ("+
    sql.replace("INSERT INTO coverage(code,subject,detail,detected_at)","")+
    ") SELECT code,subject,detail,detected_at FROM generated",...values);
  const generated=await db.batch([
    q("SELECT code,subject,detail,detected_at FROM coverage"),
    // Resolve active sources once by primary key, rather than scanning the
    // enabled-source index once for every registered firm.
    candidate(`WITH enabled_firms AS MATERIALIZED (
      SELECT DISTINCT h.firm FROM json_each(?) a
      CROSS JOIN source_health h INDEXED BY sqlite_autoindex_source_health_1 ON h.id=a.value
      WHERE h.enabled=1 AND h.registry_state='enabled'
    ) INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT CASE WHEN f.value->>'id' IN (SELECT firm FROM enabled_firms)
        THEN 'partial_coverage' ELSE 'no_source' END,
        f.value->>'id', f.value->>'name', ?
      FROM json_each(?) f`, active, now, firms),
    candidate(`WITH enrolled AS MATERIALIZED (
      SELECT h.* FROM json_each(?) a CROSS JOIN source_health h INDEXED BY sqlite_autoindex_source_health_1 ON h.id=a.value
      WHERE h.registry_state='enabled' AND h.enabled=1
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
        'verifiedRoutes',(SELECT COUNT(*) FROM enrolled WHERE validations>=2 AND quarantined_at IS NULL),
        'verifiedFirms',(SELECT COUNT(DISTINCT firm) FROM enrolled WHERE validations>=2 AND quarantined_at IS NULL),
        'currentVerifiedFirms',(SELECT COUNT(DISTINCT firm) FROM enrolled WHERE validations>=2 AND quarantined_at IS NULL
          AND error IS NULL AND succeeded>=?),
        'quarantinedRoutes',(SELECT COUNT(*) FROM enrolled WHERE quarantined_at IS NOT NULL),
        'runtimeRoutes',(SELECT COUNT(*) FROM tracker_route WHERE lifecycle='active'),
        'investigatedFirms',(SELECT COUNT(*) FROM tracker_firm_state WHERE last_discovery IS NOT NULL),
        'comprehensiveFirms',0,'permissionPortals',SUM(value->>'permission'),'technicalPortals',SUM(value->>'technical')
      ),? FROM json_each(?)`, active, configured, now - day, now, firms),
    candidate(`WITH evidence AS MATERIALIZED (
      SELECT o.firm,ob.payload->>'kind' AS kind FROM observation ob JOIN opportunity o ON o.id=ob.opportunity
      WHERE ob.review_required=0 AND ob.payload->>'kind' IN ('Spring','Summer') AND MAX(COALESCE(ob.confirmed_at,0),ob.seen_at)>=?
      GROUP BY o.firm,ob.payload->>'kind'
    ) INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'missing_category',f.value->>'id'||':'||k.value, 'No programme evidence recorded within the audit window',?
      FROM json_each(?) f CROSS JOIN json_each('["Spring","Summer"]') k
      WHERE NOT EXISTS (SELECT 1 FROM evidence e WHERE e.firm=f.value->>'id' AND e.kind=k.value)`,now-400*day,now,firms),
    candidate(`WITH enabled_firms AS MATERIALIZED (
      SELECT DISTINCT h.firm FROM json_each(?) a CROSS JOIN source_health h INDEXED BY sqlite_autoindex_source_health_1 ON h.id=a.value WHERE h.enabled=1 AND h.registry_state='enabled'
    ) INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'missing_region',f.value->>'id'||':'||m.value,
        CASE WHEN f.value->>'id' IN (SELECT firm FROM enabled_firms)
        THEN 'Employer market recorded. Complete recruitment scope unverified.'
        ELSE 'Employer market recorded. No enabled recruitment route.' END,?
      FROM json_each(?) f CROSS JOIN json_each(f.value->'markets') m`,active,now,firms),
    candidate(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'source_policy',id,
        CASE WHEN registry_state<>'enabled' THEN registry_state WHEN enabled=0 THEN 'administrator'
          ELSE 'automatic_pause' END,?
      FROM source_health WHERE registry_state<>'enabled' OR enabled=0 OR paused_until>?`, now, now),
    candidate(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'source_health',id,COALESCE(error,CASE WHEN attempted IS NULL THEN 'awaiting_first_check' ELSE 'stale' END),? FROM source_health
      WHERE enabled=1 AND registry_state='enabled' AND id IN (SELECT value FROM json_each(?))
        AND (succeeded IS NULL OR succeeded<? OR error IS NOT NULL)`, now, configured, now - day),
    candidate(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'broken_link',source||':'||external,url,? FROM observation WHERE link_status='broken' AND state<>'closed'`, now),
    candidate(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'unverified_listing',source||':'||external,url,? FROM observation ob
        LEFT JOIN source_health h ON h.id=ob.source
        WHERE ob.state<>'closed' AND (ob.review_required=1 OR confirmed_at IS NULL OR missing_since IS NOT NULL OR
          COALESCE(h.succeeded,ob.seen_at)<?)`, now, now - day),
    candidate(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'possible_duplicate',op.firm||':'||ob.fingerprint,COUNT(DISTINCT opportunity)||' IDs',?
      FROM observation ob JOIN opportunity op ON op.id=ob.opportunity WHERE ob.fingerprint IS NOT NULL
      GROUP BY op.firm,ob.fingerprint HAVING COUNT(DISTINCT opportunity)>1`, now),
    candidate(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT 'classification_review',id,review,? FROM source_health WHERE review IS NOT NULL AND review<>'[]'`, now),
  ]);
  const key=r=>JSON.stringify([r.code,r.subject]);
  const previous=new Map(generated[0].results.map(r=>[key(r),r])),seen=new Set(),upserts=[];
  for(const r of generated.slice(1).flatMap(result=>result.results)){
    const k=key(r);if(seen.has(k))throw Error("duplicate audit finding");
    seen.add(k);const old=previous.get(k);
    if(!old||old.detail!==r.detail||r.code==="coverage_summary")upserts.push([r.code,r.subject,r.detail,r.detected_at]);
  }
  const removed=[...previous].filter(([k])=>!seen.has(k)).map(([,r])=>[r.code,r.subject]);
  const chunks=rows=>{const result=[];let chunk=[],size=0;for(const row of rows){const n=JSON.stringify(row).length;if(chunk.length&&(size+n>80000||chunk.length>=200)){result.push(JSON.stringify(chunk));chunk=[];size=0;}chunk.push(row);size+=n;}if(chunk.length)result.push(JSON.stringify(chunk));return result;};
  await db.batch([
    ...chunks(removed).map(rows=>q("DELETE FROM coverage WHERE (code,subject) IN (SELECT value->>0,value->>1 FROM json_each(?))",rows)),
    ...chunks(upserts).map(rows=>q(`INSERT INTO coverage(code,subject,detail,detected_at)
      SELECT value->>0,value->>1,value->>2,value->>3 FROM json_each(?) WHERE true
      ON CONFLICT(code,subject) DO UPDATE SET detail=excluded.detail,detected_at=excluded.detected_at`,rows)),
    q(`UPDATE observation SET state='closed',changed_at=?,confirmed_at=?,next_link=NULL WHERE state<>'closed'
      AND payload->>'deadlineAt' <= ? AND payload->>'deadlinePrecision'='instant' AND payload->>'deadlineKind'='fixed' AND missing_since IS NULL`, now, now, now),
    q("DELETE FROM tracker_employer_page_cache WHERE checked_at<?",now-120*day),
    q("DELETE FROM tracker_attempt WHERE attempted<?", now - 14 * day),
    q("DELETE FROM tracker_event WHERE at<? AND severity='info'", now - 30 * day),
    q("DELETE FROM tracker_event WHERE at<?", now - 120 * day),
    q("DELETE FROM tracker_firm_candidate WHERE status='rejected' AND last_seen<?", now - 180 * day),
    q("DELETE FROM tracker_usage WHERE day<?", stamp - 35),
    q("DELETE FROM tracker_manual WHERE expires<?", now - 30 * day),
    q("DELETE FROM report WHERE submitted<?", now - 90 * day),
    q("DELETE FROM report_quota WHERE period<?", stamp - 2),
    q(`INSERT INTO scheduler(key,value) VALUES('audit',?),('audit-revision',?)
      ON CONFLICT(key) DO UPDATE SET value=MAX(value,excluded.value)`,stamp,coverageRevision),
  ]);
}

export async function processCheck(db, message, deliveryAttempt = 1) {
  if (!message || typeof message !== "object" || !["audit","source","link","discover","posting"].includes(message.kind)) return;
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
  if (message.kind === "discover") {
    if (typeof message.firm === "string" && firmById.has(message.firm)) await discoverFirm(db, message.firm);
    return;
  }
  if (message.kind === "posting") {
    if (typeof message.id === "string" && message.id.startsWith("evidence:") && typeof message.external === "string" && message.external.length <= 300)
      await recheckPosting(db, message.id, message.external, { checkRobots, metered });
    return;
  }
  await ensureRoutes(db, at);
  const source = sourceById.get(message.id);
  if (!source || registryPolicy(source) !== 'enabled') return;
  if (message.kind === "source") await checkSource(db, source);
  if (message.kind === "link" && typeof message.external === "string" && /^[\w.:-]{1,150}$/.test(message.external)) await checkLink(db, source, message.external);
}
