import { firmById, sourceById } from "./registry.mjs";
import { coverageRevision, cronMs, dayMs, limits, reserve } from "./operations.mjs";

const bind = (db, sql, ...args) => db.prepare(sql).bind(...args);
const json = (value, status = 200) => Response.json(value, { status, headers: {
  "cache-control": "private, no-store", "x-content-type-options": "nosniff", "vary": "Authorization",
} });
const effectiveState = `CASE WHEN review_required=1 THEN 'unknown' WHEN state='open' AND (confirmed_at IS NULL OR confirmed_at<? OR missing_since IS NOT NULL)
  THEN 'unknown' WHEN state='soon' AND payload->>'opens' < ? THEN 'unknown' ELSE state END`;
const enabled = "registry_state='enabled' AND enabled=1";
const deferred = `(error IN ('host_cooldown','crawl_delay') OR substr(error,-7)='_budget')`;

async function overview(db, now) {
  const q = (sql, ...params) => bind(db, sql, ...params);
  const midnight = Math.floor(now/dayMs)*dayMs;
  const queries=await db.batch([
    q(`SELECT COUNT(*) AS sources, COUNT(DISTINCT CASE WHEN ${enabled} THEN firm END) AS enabledFirms,
      COUNT(DISTINCT CASE WHEN ${enabled} AND succeeded IS NOT NULL THEN firm END) AS successfulFirms,
      COUNT(DISTINCT CASE WHEN ${enabled} AND succeeded IS NOT NULL AND error IS NULL THEN firm END) AS currentSuccessfulFirms,
      SUM(${enabled}) AS enabled, SUM(registry_state='permission') AS permission,
      SUM(registry_state='technical') AS technical, SUM(enabled=0) AS administratorPaused,
      SUM(attempted IS NOT NULL) AS attempted, SUM(${enabled} AND attempted IS NULL) AS pending,
      SUM(${enabled} AND succeeded IS NOT NULL AND error IS NULL) AS successful,
      SUM(${enabled} AND error IS NOT NULL AND NOT ${deferred}) AS failed,
      SUM(${enabled} AND ${deferred}) AS deferred, SUM(${enabled} AND lease_until>?) AS inProgress,
      SUM(${enabled} AND paused_until>?) AS paused,
      SUM(${enabled} AND succeeded<?) AS stale,
      SUM(${enabled} AND pending_until>? AND lease_until<=?) AS dispatchedAwaitingCheck
      FROM source_health WHERE registry_state<>'removed'`, now, now, now-dayMs, now, now),
    q(`SELECT COUNT(*) AS stored, SUM(created_at>=?) AS addedToday,
      SUM(EXISTS(SELECT 1 FROM observation x WHERE x.opportunity=opportunity.id AND x.changed_at>=?)) AS updatedToday
      FROM opportunity`, midnight, midnight),
    q(`WITH rows AS (
      SELECT payload->>'kind' AS kind, ${effectiveState} AS availability, link_status,
        ROW_NUMBER() OVER(PARTITION BY opportunity ORDER BY
          (missing_since IS NULL AND state IN ('open','soon') AND confirmed_at>=?) DESC,
          priority DESC,seen_at DESC,source) AS rank FROM observation)
      SELECT kind,availability,COUNT(*) AS total,SUM(link_status='broken') AS broken
      FROM rows WHERE rank=1 GROUP BY kind,availability`,
    now-3*dayMs, new Date(now).toISOString().slice(0,10), now-3*dayMs),
    q(`SELECT code,COUNT(*) AS total,MAX(detected_at) AS at,
      SUM(CASE WHEN code='classification_review' AND json_valid(detail) THEN json_array_length(detail) END) AS reviewEntries,
      MAX(CASE WHEN code='coverage_summary' AND json_valid(detail) THEN detail END) AS summary
      FROM coverage GROUP BY code`),
    q("SELECT key,value FROM scheduler WHERE key<>'audit-lease'"),
    q("SELECT kind,used FROM tracker_usage WHERE day=?", Math.floor(now/dayMs)),
    q(`WITH ranked AS (
      SELECT duration_ms,requests,detail,ROW_NUMBER() OVER(ORDER BY duration_ms) AS rank, COUNT(*) OVER() AS n
      FROM tracker_attempt WHERE attempted>=?)
      SELECT COUNT(*) AS attempts,ROUND(AVG(duration_ms)) AS averageMs,
        MIN(CASE WHEN rank*100>=n*95 THEN duration_ms END) AS p95Ms,SUM(requests) AS sourceRequests,
        SUM(json_extract(detail,'$.snapshotReads')) AS sourceSnapshotReads,
        SUM(json_extract(detail,'$.snapshotWrites')) AS sourceSnapshotWrites
      FROM ranked`, midnight),
    q("SELECT COUNT(DISTINCT CASE WHEN initial_seed=1 THEN opportunity END) AS initialSeeds, COUNT(DISTINCT CASE WHEN evidence_seed=1 THEN opportunity END) AS reviewedSeeds FROM observation WHERE initial_seed=1 OR evidence_seed=1"),
  ]);
  const [health,ops,state,audit,scheduler,usage,durations,provenance] = queries.map(result=>result.results);
  const times = Object.fromEntries(scheduler.map(row => [row.key,row.value]));
  const running = times["cron-succeeded"] ?? null;
  const count = Object.fromEntries(Object.entries(health[0]).map(([key,value]) => [key,value ?? 0]));
  const stored = ops[0].stored;
  const auditSummary=audit.find(row=>row.code==="coverage_summary");
  const summary=auditSummary?.summary ? JSON.parse(auditSummary.summary) : null;
  const auditStale=times["audit-revision"]!==coverageRevision || times.audit!==Math.floor(now/dayMs);
  return { at: now, firms: firmById.size, registeredInCode: sourceById.size, ...count,
    disabled: count.sources - count.enabled, firmsWithoutSource: firmById.size - count.enabledFirms,
    ...ops[0], ...provenance[0], discovered: stored-provenance[0].initialSeeds-provenance[0].reviewedSeeds, availability: state,
    sourceSuccessRate: count.successful + count.failed ? count.successful / (count.successful + count.failed) : null,
    cron: { attempted: times["cron-attempted"] ?? null, succeeded: running,
      nextExpected: (Math.floor(now/cronMs)+1)*cronMs, stale: running === null ? null : now-running>2*cronMs },
    audit: { at:auditSummary?.at ?? null, stale:auditStale, counts:audit.map(({summary:unused,...row})=>row),
      comprehensiveFirms:summary?.comprehensiveFirms ?? null, summary:summary && !auditStale ? summary : null },
    usage: { counts: Object.fromEntries(usage.map(row => [row.kind,row.used])), limits,
      windowStart: midnight, ...durations[0], dispatchDeferredAt: times["dispatch-budget"] ?? null,
      workerCpu: null, workerExecutions: null, queueBacklog: null, queueOperations: null, queueRetries: usage.find(row=>row.kind==="retry")?.used ?? null,
      accountRemaining: null, databaseSize: queries[0]?.meta?.size_after ?? null, databaseReads: null, databaseWrites: null },
  };
}

const sourceStates = {
  success: `${enabled} AND succeeded IS NOT NULL AND error IS NULL`,
  failed: `${enabled} AND error IS NOT NULL AND NOT ${deferred}`, deferred: `${enabled} AND ${deferred}`, pending: `${enabled} AND attempted IS NULL`,
  running: `${enabled} AND lease_until>?1`, disabled: "(registry_state<>'enabled' OR enabled=0)",
  permission: "registry_state='permission'", paused: `${enabled} AND paused_until>?1`,
  stale: `${enabled} AND succeeded<?1-86400000`, technical: "registry_state='technical'",
};

const recent = new WeakMap();
export async function admin(request, env) {
  const db = env.TRACKER_DB;
  // Only called by the separately bound TrackerAdminEntrypoint; never the default fetch handler.
  if (new URL(request.url).origin !== "https://tracker.internal")
    return json({ error: "Invalid internal request" }, 403);
  if (request.method !== "GET") return json({ error: "Read only" }, 405);
  const { pathname, searchParams: p } = new URL(request.url);
  const route = pathname.slice(7);
  if (!["overview","sources","opportunities","history","audit","discovery"].includes(route)) return json({ error: "Unknown administrative view" }, 404);
  const filter = p.get("filter") || "", platform = p.get("platform") || "", firm = p.get("firm") || "", error = p.get("error") || "";
  const query = (p.get("q") || "").trim().toLowerCase(), after = p.get("after") || "", id = p.get("id") || "";
  if (query.length>100 || filter.length>48 || platform.length>30 || firm.length>100 || error.length>100 ||
      !/^[a-zA-Z0-9 |:._\/-]{0,300}$/.test(after) || !/^[\w.:-]{0,150}$/.test(id))
    return json({ error: "Invalid dashboard filter" }, 400);
  const now = Date.now();
  if (!await reserve(db, "admin", 1, now)) return json({ error: "Daily dashboard request budget used" }, 429);
  if (route === "overview") {
    const cached = recent.get(db);
    if (cached && now-cached.at<30_000) return json(cached.data);
    const data = await overview(db,now);
    recent.set(db,{at:now,data});
    return json(data);
  }
  const matches = query ? [...firmById.values()].filter(entry => entry.name.toLowerCase().includes(query)).map(entry => entry.id) : [];
  let result;
  let platformCounts;
  if (route === "sources") {
    if (filter && !Object.hasOwn(sourceStates,filter)) return json({ error: "Unknown source filter" }, 400);
    const sourceIds = [...sourceById.values()].filter(source => !platform || source.adapter===platform || source.id.split(":")[0]===platform).map(source => source.id);
    const group = `SELECT id,firm,registry_state,enabled,succeeded,error FROM source_health WHERE registry_state<>'removed'`;
    const responses = await db.batch([
      bind(db, `SELECT id,firm,interval_minutes,registry_state,enabled,attempted,succeeded,next_at,paused_until,lease_until,
        failures,error,duration_ms,requests,detected,accepted,new_count,rows_read,rows_written,diagnostics,pending_until
        FROM source_health WHERE (?1>=0) AND id>?2 AND (instr(lower(id),?3)>0 OR firm IN (SELECT value FROM json_each(?4)))
        AND (?5='' OR id IN (SELECT value FROM json_each(?6))) AND (?7='' OR firm=?7)
        AND (?8='' OR error=?8) AND registry_state<>'removed' AND (${sourceStates[filter] || '1'})
        ORDER BY id LIMIT 26`, now,after,query,JSON.stringify(matches),platform,JSON.stringify(sourceIds),firm,error),
      bind(db, `SELECT substr(id,1,instr(id,':')-1) AS platform,COUNT(*) AS sources,
        SUM(${enabled}) AS enabled,SUM(${enabled} AND succeeded IS NOT NULL AND error IS NULL) AS success
        FROM (${group}) GROUP BY 1`),
    ]);
    [result] = responses;
    platformCounts = responses[1].results;
    result.results = result.results.map(row => {
      const source = sourceById.get(row.id), employer = firmById.get(row.firm);
      return { ...row, firmName: employer?.name || row.firm, adapter: source?.adapter,
        geography: employer?.markets || employer?.historicalLocations || null, coverage: source?.exhaustive ? "board snapshot" : "partial board or campus",
        detail: row.diagnostics ? JSON.parse(row.diagnostics) : null, diagnostics: undefined };
    });
  } else if (route === "opportunities") {
    if (filter && !["open","closed","soon","unknown","Spring","Summer"].includes(filter)) return json({ error:"Unknown opportunity filter" },400);
    const sort = p.get("sort") === "updated" ? "COALESCE(changed_at,created_at)" : "created_at";
    const cursor = after ? /^(\d{13})\|([\w.:-]+)$/.exec(after) : null;
    if (after && !cursor) return json({ error:"Invalid opportunity cursor" },400);
    result = await bind(db, `WITH primary_observations AS (
      SELECT o.id,o.firm,o.created_at,ob.*,
        ROW_NUMBER() OVER(PARTITION BY o.id ORDER BY (ob.state IN ('open','soon') AND ob.confirmed_at IS NOT NULL
          AND ob.missing_since IS NULL) DESC, priority DESC,seen_at DESC,source) AS rank
      FROM opportunity o JOIN observation ob ON ob.opportunity=o.id),
      view AS (SELECT *, ${effectiveState} AS availability, ${sort} AS sorted FROM primary_observations WHERE rank=1)
      SELECT id,firm,created_at,source,external,url,payload,availability,
        CASE WHEN missing_since IS NULL AND state<>'closed' AND review_required=0 AND
          (SELECT metadata IS NULL AND cursor IS NULL FROM source_health WHERE id=view.source)
          THEN MAX(seen_at,COALESCE((SELECT snapshot_at FROM source_health WHERE id=view.source),0)) ELSE seen_at END AS seen_at,
        confirmed_at,changed_at,
        missing_since,link_status,review_required,sorted,EXISTS(SELECT 1 FROM coverage WHERE code='possible_duplicate'
        AND subject=firm||':'||fingerprint) AS duplicate_review
      FROM view WHERE (sorted<? OR sorted=? AND id>?) AND (?='' OR availability=? OR payload->>'kind'=?)
        AND (?='' OR firm=?) AND (instr(lower(payload->>'prog'),?)>0 OR firm IN (SELECT value FROM json_each(?)))
      ORDER BY sorted DESC,id LIMIT 26`,now-3*dayMs,new Date(now).toISOString().slice(0,10),Number(cursor?.[1] || now+1),
      Number(cursor?.[1] || now+1),cursor?.[2] || "",filter,filter,filter,firm,firm,query,JSON.stringify(matches)).all();
    result.results = result.results.map(row => ({ ...row,cursor:row.sorted+"|"+row.id, firmName:firmById.get(row.firm)?.name,
      programme:JSON.parse(row.payload),payload:undefined,sourceUrl:sourceById.get(row.source)?.evidence || null }));
  } else if (route === "history") {
    if (!id || after && !/^\d{1,15}$/.test(after)) return json({ error:"Invalid opportunity or history cursor" },400);
    result = await bind(db, `SELECT seq,source,at,state,reason FROM opportunity_history
      WHERE opportunity=? AND seq<? ORDER BY seq DESC LIMIT 26`,id,Number(after || Number.MAX_SAFE_INTEGER)).all();
    result.results = result.results.map(row => ({ ...row,cursor:String(row.seq) }));
  } else if (route === "discovery") {
    result = await bind(db, `SELECT source,candidate,status,first_seen,last_seen,platform,evidence_url,candidate||'|'||source AS cursor
      FROM tracker_discovery WHERE candidate>=? AND (candidate||'|'||source)>? ORDER BY candidate,source LIMIT 26`,after.split("|",1)[0],after).all();
  } else {
    result = await bind(db, `SELECT code,subject,detail,detected_at,code||'|'||subject AS cursor
      FROM coverage WHERE (code||'|'||subject)>? AND (?='' OR code=?)
      AND (instr(lower(subject||' '||detail),?)>0 OR subject IN (SELECT value FROM json_each(?))
        OR substr(subject,1,instr(subject,':')-1) IN (SELECT value FROM json_each(?)))
      ORDER BY code,subject LIMIT 26`,after,filter,filter,query,JSON.stringify(matches),JSON.stringify(matches)).all();
  }
  const rows = result.results.slice(0,25);
  const tail = rows.at(-1);
  return json({ at:now, rows, after:result.results.length>25 ? tail.cursor || tail.id : null, platformCounts });
}
