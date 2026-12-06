import { firmById, sourceById } from "./registry.mjs";
import { coverageRevision, cronMs, dayMs, limits, reserve } from "./operations.mjs";
import { ensureRoutes } from "./routes.mjs";
import { rawDatabase,d1Policy,budgetStage } from "./d1-usage.mjs";
import { event, requestRediscovery } from "./firm-discovery.mjs";
import { factRefresh,factQueries } from "./admin-rollups.mjs";

const bind = (db, sql, ...args) => db.prepare(sql).bind(...args);
const json = (value, status = 200) => Response.json(value, { status, headers: {
  "cache-control": "private, no-store", "x-content-type-options": "nosniff", "vary": "Authorization",
} });
const effectiveState = `CASE WHEN review_required=1 THEN 'unknown' WHEN state='open' AND (confirmed_at IS NULL OR confirmed_at<? OR missing_since IS NOT NULL)
  THEN 'unknown' WHEN state='soon' AND payload->>'opens' < ? THEN 'unknown' ELSE state END`;
const enabled = "registry_state='enabled' AND enabled=1";
const deferred = `(error IN ('host_cooldown','crawl_delay') OR substr(error,-7)='_budget')`;

async function overview(db, now, feed, backend, policy=d1Policy("free"),readOnly=false) {
  const q = (sql, ...params) => bind(db, sql, ...params);
  const midnight = Math.floor(now/dayMs)*dayMs;
  const original=[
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
      SUM(${enabled} AND pending_until>? AND lease_until<=?) AS dispatchedAwaitingCheck,
      SUM(${enabled} AND validations>=2 AND quarantined_at IS NULL) AS verifiedRoutes,
      SUM(${enabled} AND validations<2 AND quarantined_at IS NULL) AS unverifiedRoutes,
      SUM(quarantined_at IS NOT NULL) AS quarantinedRoutes,
      COUNT(DISTINCT CASE WHEN ${enabled} AND validations>=2 AND quarantined_at IS NULL THEN firm END) AS verifiedFirms,
      COUNT(DISTINCT CASE WHEN ${enabled} AND validations>=2 AND quarantined_at IS NULL AND error IS NULL AND succeeded>=? THEN firm END) AS currentVerifiedFirms
      FROM source_health WHERE registry_state<>'removed'`, now, now, now-dayMs, now, now, now-dayMs),
    q(`SELECT COUNT(*) AS stored, SUM(created_at>=?) AS addedToday,
      CASE WHEN COUNT(*)=0 THEN NULL ELSE
        (SELECT COUNT(DISTINCT x.opportunity) FROM observation x JOIN opportunity o ON o.id=x.opportunity WHERE x.changed_at>=?) END AS updatedToday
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
    q(`SELECT (SELECT COUNT(*) FROM tracker_firm_state WHERE last_discovery IS NOT NULL) AS investigatedFirms,
      (SELECT COUNT(*) FROM tracker_firm_state WHERE next_discovery<=?) AS discoveryBacklog,
      (SELECT COUNT(*) FROM tracker_route WHERE lifecycle='active') AS runtimeRoutes,
      (SELECT COUNT(*) FROM tracker_route WHERE lifecycle='candidate') AS routesAwaitingReview,
      (SELECT COUNT(*) FROM tracker_firm_candidate WHERE status='review') AS firmsAwaitingReview,
      (SELECT COUNT(*) FROM tracker_event WHERE severity='action' AND at>=?) AS actionEvents7d,
      (SELECT COUNT(*) FROM tracker_event WHERE severity='attention' AND at>=?) AS attentionEvents7d,
      (SELECT COUNT(*) FROM opportunity_history WHERE reason='field_change' AND at>=?) AS fieldChangesToday`, now, now-7*dayMs, now-7*dayMs, midnight),
  ];
  let queries;
  if(!readOnly){
    try{
      const refresh=factRefresh(db,now),facts=factQueries(db,now),optimized=[...original];
      optimized[1]=facts.ops;optimized[2]=facts.availability;optimized[6]=facts.performance;optimized[7]=facts.provenance;
      queries=(await db.batch([...refresh,...optimized])).slice(refresh.length);
    }catch(error){
      // Older verified Turso snapshots remain usable until the additive schema
      // has been copied. Do not conceal other failures or serve stale totals.
      if(!/no such table.*tracker_(admin_|attempt_rollup)/i.test(String(error?.message||error)))throw error;
    }
  }
  if(!queries)queries=await db.batch(original);
  const [health,ops,state,audit,scheduler,usage,durations,provenance,autonomy] = queries.map(result=>result.results);
  const times = Object.fromEntries(scheduler.map(row => [row.key,row.value]));
  const running = times["cron-succeeded"] ?? null;
  const trackerReads=usage.find(row=>row.kind==="d1-read")?.used??null,trackerWrites=usage.find(row=>row.kind==="d1-write")?.used??null;
  const daily=await q("SELECT day,kind,used FROM tracker_usage WHERE day>=? AND kind IN ('d1-read','d1-write') ORDER BY day,kind",Math.floor(now/dayMs)-6).all();
  const trend=Array.from({length:7},(_,n)=>{
    const day=Math.floor(now/dayMs)-6+n;
    const counts=Object.fromEntries(daily.results.filter(x=>x.day===day).map(x=>[x.kind,x.used]));
    return {day,reads:counts["d1-read"]??null,writes:counts["d1-write"]??null};
  });
  let feedMeta=null;
  try{feedMeta=(await feed?.head("feed/recent-all.json"))?.customMetadata??null;}catch{}
  const count = Object.fromEntries(Object.entries(health[0]).map(([key,value]) => [key,value ?? 0]));
  const stored = ops[0].stored;
  const auditSummary=audit.find(row=>row.code==="coverage_summary");
  const summary=auditSummary?.summary ? JSON.parse(auditSummary.summary) : null;
  const auditStale=times["audit-revision"]!==coverageRevision || times.audit!==Math.floor(now/dayMs);
  return { at: now, firms: firmById.size, registeredInCode: sourceById.size, ...count, autonomy: autonomy[0],
    disabled: count.sources - count.enabled, firmsWithoutSource: firmById.size - count.enabledFirms,
    ...ops[0], ...provenance[0], discovered: stored-provenance[0].initialSeeds-provenance[0].reviewedSeeds, availability: state,
    sourceSuccessRate: count.successful + count.failed ? count.successful / (count.successful + count.failed) : null,
    cron: { attempted: times["cron-attempted"] ?? null, succeeded: running,
      nextExpected: (Math.floor(now/cronMs)+1)*cronMs, stale: running === null ? null : now-running>2*cronMs },
    audit: { at:auditSummary?.at ?? null, stale:auditStale, counts:audit.map(({summary:unused,...row})=>({...row,at:auditSummary?.at??row.at})),
      comprehensiveFirms:summary?.comprehensiveFirms ?? null, summary:summary && !auditStale ? summary : null },
    usage: { counts: Object.fromEntries(usage.filter(row=>!row.kind.startsWith("d1-")).map(row=>[row.kind,row.used])), limits,
      databaseBackend:backend||"d1",
      trackerD1:backend==="turso"?null:{plan:policy.plan,reads:trackerReads,writes:trackerWrites,readSoftLimit:policy.softReads,writeSoftLimit:policy.softWrites,
        readFreeLimit:policy.reads,writeFreeLimit:policy.writes,guarded:(trackerReads??0)>=policy.softReads||(trackerWrites??0)>=policy.softWrites,
        stage:budgetStage(trackerReads??0,trackerWrites??0,policy),trend,
        projectedReads:trackerReads==null||now-midnight<3600000?null:Math.round(trackerReads*dayMs/(now-midnight)),
        projectedWrites:trackerWrites==null||now-midnight<3600000?null:Math.round(trackerWrites*dayMs/(now-midnight)),
        scope:"Tracker Worker successful-query metadata; not account-wide or exact billing totals"},
      feed:feedMeta?{builtAt:Number(feedMeta.builtAt),mode:feedMeta.mode||"full",rows:Number(feedMeta.count),changed:feedMeta.changed==null?null:Number(feedMeta.changed),bytes:feedMeta.bytes==null?null:Number(feedMeta.bytes)}:null,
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

const recent = new WeakMap(),sourceAggregates=new WeakMap();
const OVERVIEW_TTL=60_000;
// The feed bucket is private. Cache only the aggregate overview (never reports,
// identities or account-specific rows), with the existing 60-second freshness.
const overviewCacheKey=env=>"admin/overview-v1-"+(env.TRACKER_BACKEND==="turso"?"turso":"d1")+"-"+(env.D1_POLICY?.plan==="paid"?"paid":"free")+".json";
const freshOverview=(data,now)=>data&&Number.isFinite(data.at)&&now>=data.at&&now-data.at<OVERVIEW_TTL&&Array.isArray(data.availability)&&data.usage&&data.cron;
async function sharedOverview(env,now){
  if(!env.FEED?.get)return null;
  try{
    const object=await env.FEED.get(overviewCacheKey(env));
    const data=object?await object.json():null;
    return freshOverview(data,now)?data:null;
  }catch{return null;}
}
async function saveOverview(env,data){
  if(!env.FEED?.put)return;
  try{await env.FEED.put(overviewCacheKey(env),JSON.stringify(data),{httpMetadata:{contentType:"application/json",cacheControl:"private, no-store"}});}catch{}
}

// Administrative actions. Each one is narrow, validated against the registry and
// recorded in tracker_event with a hashed actor. No action accepts a URL.
const actions = new Set(["scan_source","scan_firm","retry_failed","pause_route","resume_route","rediscover_firm","approve_route","reject_route","review_firm_candidate","review_report"]);
async function action(request, db) {
  const actor = request.headers.get("x-tracker-actor") || "";
  if (!/^[a-f0-9]{64}$/.test(actor)) return json({ error: "Unknown administrator" }, 401);
  let body;
  try { body = JSON.parse(await request.text()); } catch { return json({ error: "Invalid action" }, 400); }
  const { action: name, id = "", firm = "", decision = "" } = body || {};
  if (!actions.has(name) || typeof id !== "string" || typeof firm !== "string" || id.length > 150 || firm.length > 100 ||
      !/^[\w.:-]*$/.test(id) || !/^[\w.-]*$/.test(firm)) return json({ error: "Invalid action" }, 400);
  const now = Date.now();
  if (!await reserve(db, "admin", 1, now)) return json({ error: "Daily dashboard request budget used" }, 429);
  await ensureRoutes(db, now);
  const manual = (selector, value, max) => bind(db, `INSERT INTO tracker_manual(id,selector,value,created,expires,max_sources)
    VALUES(?,?,?,?,?,?)`, crypto.randomUUID(), selector, value, now, now + dayMs, max).run();
  let changes = 0;
  if (name === "scan_source") {
    if (!sourceById.has(id)) return json({ error: "Unknown route" }, 404);
    await bind(db, "UPDATE source_health SET next_at=MIN(next_at,?) WHERE id=?", now, id).run();
    changes = (await manual("source", id, 1)).meta.changes;
  } else if (name === "scan_firm") {
    if (!firmById.has(firm)) return json({ error: "Unknown firm" }, 404);
    await bind(db, "UPDATE source_health SET next_at=MIN(next_at,?) WHERE firm=?", now, firm).run();
    changes = (await manual("firm", firm, 20)).meta.changes;
  } else if (name === "retry_failed") {
    changes = (await manual("failed", "", 50)).meta.changes;
  } else if (name === "pause_route") {
    changes = (await bind(db, "UPDATE source_health SET enabled=0 WHERE id=?", id).run()).meta.changes;
  } else if (name === "resume_route") {
    // Policy refusals (robots, 401, 403) stay paused: resuming cannot override an access control.
    changes = (await bind(db, `UPDATE source_health SET enabled=1,next_at=MIN(next_at,?),failures=0,
      quarantined_at=CASE WHEN quarantine_reason IN ('robots_disallowed','authentication_required','restricted') THEN quarantined_at END,
      quarantine_reason=CASE WHEN quarantine_reason IN ('robots_disallowed','authentication_required','restricted') THEN quarantine_reason END,
      paused_until=CASE WHEN error IN ('robots_disallowed','authentication_required','restricted') THEN paused_until ELSE 0 END WHERE id=?`, now, id).run()).meta.changes;
  } else if (name === "rediscover_firm") {
    if (!firmById.has(firm)) return json({ error: "Unknown firm" }, 404);
    await requestRediscovery(db, firm, "administrator", now);
    changes = 1;
  } else if (name === "approve_route" || name === "reject_route") {
    changes = (await bind(db, `UPDATE tracker_route SET lifecycle=?,updated_at=?,reason=? WHERE id=? AND lifecycle='candidate'`,
      name === "approve_route" ? "active" : "rejected", now, "administrator", id).run()).meta.changes;
    if (changes) await ensureRoutes(db, now, true);
  } else if(name==="review_report"){
    if(!["open","resolved"].includes(decision))return json({error:"Invalid report status"},400);
    changes=(await bind(db,`INSERT INTO report_review(id,state,reviewed,actor)
      SELECT id,?,?,? FROM report WHERE id=? ON CONFLICT(id) DO UPDATE SET state=excluded.state,reviewed=excluded.reviewed,actor=excluded.actor`,decision,now,actor,id).run()).meta.changes;
  } else if (name === "review_firm_candidate") {
    if (!["accepted","rejected"].includes(decision)) return json({ error: "Invalid decision" }, 400);
    // Accepting records the decision. The firm is added to firms.json in a reviewed change.
    changes = (await bind(db, "UPDATE tracker_firm_candidate SET status=? WHERE candidate=? AND status='review'", decision, id).run()).meta.changes;
  }
  await event(db, "admin_" + name, id || firm || "all", "info", { actor: actor.slice(0, 16), changes, decision: decision || undefined }, now);
  recent.delete(rawDatabase(db));sourceAggregates.delete(rawDatabase(db));
  return json({ ok: changes > 0, changes });
}
export async function admin(request, env) {
  const db = env.TRACKER_DB;
  // Only called by the separately bound TrackerAdminEntrypoint; never the default fetch handler.
  if (new URL(request.url).origin !== "https://tracker.internal")
    return json({ error: "Invalid internal request" }, 403);
  const { pathname, searchParams: p } = new URL(request.url);
  const route = pathname.slice(7);
  if (route === "action") {
    if(request.method!=="POST")return json({error:"POST required"},405);
    const response=await action(request,db);
    if(response.ok){
      recent.delete(rawDatabase(db));sourceAggregates.delete(rawDatabase(db));
      try{await env.FEED?.delete(overviewCacheKey(env));}catch{}
    }
    return response;
  }
  if (request.method !== "GET") return json({ error: "Read only" }, 405);
  if (!["overview","sources","opportunities","history","audit","discovery","routes","events","firms","candidates","reports"].includes(route)) return json({ error: "Unknown administrative view" }, 404);
  const filter = p.get("filter") || "", platform = p.get("platform") || "", firm = p.get("firm") || "", error = p.get("error") || "";
  const query = (p.get("q") || "").trim().toLowerCase(), after = p.get("after") || "", id = p.get("id") || "";
  if (query.length>100 || filter.length>48 || platform.length>30 || firm.length>100 || error.length>100 ||
      !/^[a-zA-Z0-9 |:._\/-]{0,300}$/.test(after) || !/^[\w.:-]{0,150}$/.test(id))
    return json({ error: "Invalid dashboard filter" }, 400);
  const now = Date.now();
  const cacheKey=rawDatabase(db);
  if(route==="overview"){
    const cached=recent.get(cacheKey);
    if(cached && freshOverview(cached.data,now)) return json(cached.data);
    const shared=await sharedOverview(env,now);
    if(shared){recent.set(cacheKey,{at:shared.at,data:shared});return json(shared);}
  }
  if (!await reserve(db, "admin", 1, now)) return json({ error: "Daily dashboard request budget used" }, 429);
  await ensureRoutes(db, now);
  if (route === "overview") {
    const data = await overview(db,now,env.FEED,env.TRACKER_BACKEND,env.D1_POLICY,env.TRACKER_BENCHMARK_READ_ONLY===true);
    recent.set(cacheKey,{at:now,data});
    await saveOverview(env,data);
    return json(data);
  }
  const matches = query ? [...firmById.values()].filter(entry => entry.name.toLowerCase().includes(query)).map(entry => entry.id) : [];
  let result;
  let platformCounts;
  if (route === "sources") {
    if (filter && !Object.hasOwn(sourceStates,filter)) return json({ error: "Unknown source filter" }, 400);
    const sourceIds = [...sourceById.values()].filter(source => !platform || source.adapter===platform || source.id.split(":")[0]===platform).map(source => source.id);
    const group = `SELECT id,firm,registry_state,enabled,succeeded,error FROM source_health WHERE registry_state<>'removed'`;
    const aggregate=sourceAggregates.get(cacheKey);
    const freshAggregate=aggregate&&now-aggregate.at<60_000&&now>=aggregate.at;
    const responses = await db.batch([
      bind(db, `SELECT id,firm,interval_minutes,registry_state,enabled,attempted,succeeded,next_at,paused_until,lease_until,
        failures,error,duration_ms,requests,detected,accepted,new_count,rows_read,rows_written,diagnostics,pending_until
        FROM source_health WHERE (?1>=0) AND id>?2 AND (instr(lower(id),?3)>0 OR firm IN (SELECT value FROM json_each(?4)))
        AND (?5='' OR id IN (SELECT value FROM json_each(?6))) AND (?7='' OR firm=?7)
        AND (?8='' OR error=?8) AND registry_state<>'removed' AND (${sourceStates[filter] || '1'})
        ORDER BY id LIMIT 26`, now,after,query,JSON.stringify(matches),platform,JSON.stringify(sourceIds),firm,error),
      ...(!freshAggregate?[bind(db, `SELECT substr(id,1,instr(id,':')-1) AS platform,COUNT(*) AS sources,
        SUM(${enabled}) AS enabled,SUM(${enabled} AND succeeded IS NOT NULL AND error IS NULL) AS success
        FROM (${group}) GROUP BY 1`)]:[]),
    ]);
    [result] = responses;
    platformCounts = freshAggregate?aggregate.rows:responses[1].results;
    if(!freshAggregate)sourceAggregates.set(cacheKey,{at:now,rows:platformCounts});
    result.results = result.results.map(row => {
      const source = sourceById.get(row.id), employer = firmById.get(row.firm);
      return { ...row, firmName: employer?.name || row.firm, adapter: source?.adapter,
        geography: employer?.markets || employer?.historicalLocations || null, coverage: source?.exhaustive ? "board snapshot" : "partial board or campus",
        detail: row.diagnostics ? JSON.parse(row.diagnostics) : null, diagnostics: undefined };
    });
  } else if (route === "opportunities") {
    if (filter && !["open","closed","soon","unknown","Spring","Insight","Summer","Competition"].includes(filter)) return json({ error:"Unknown opportunity filter" },400);
    const sort = p.get("sort") === "updated" ? "COALESCE(changed_at,created_at)" : "created_at";
    const cursor = after ? /^(\d{13})\|([\w.:-]+)$/.exec(after) : null;
    if (after && !cursor) return json({ error:"Invalid opportunity cursor" },400);
    // For unfiltered created-order pages the rank cannot change page membership.
    // Select 26 existing programmes first, including all their observations; retain
    // the original full-ranking path for filters/search and updated-order pages.
    const fastPage=!filter&&!query&&sort==="created_at";
    const before=Number(cursor?.[1]||now+1),afterId=cursor?.[2]||"";
    const pagePrefix=fastPage?`page AS MATERIALIZED (
      SELECT p.id,p.firm,p.created_at FROM opportunity p
      WHERE (?='' OR p.firm=?) AND p.created_at<=? AND (p.created_at<? OR p.id>?)
        AND EXISTS(SELECT 1 FROM observation e WHERE e.opportunity=p.id)
      ORDER BY p.created_at DESC,p.id LIMIT 26), `:"";
    const pageArgs=fastPage?[firm,firm,before,before,afterId]:[];
    result = await bind(db, `WITH ${pagePrefix}primary_observations AS (
      SELECT o.id,o.firm,o.created_at,ob.*,
        ROW_NUMBER() OVER(PARTITION BY o.id ORDER BY (ob.state IN ('open','soon') AND ob.confirmed_at IS NOT NULL
          AND ob.missing_since IS NULL) DESC, priority DESC,seen_at DESC,source) AS rank
      FROM ${fastPage?"page":"opportunity"} o JOIN observation ob ON ob.opportunity=o.id
      WHERE (?='' OR o.firm=?) AND (?='updated' OR o.created_at<=?)),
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
      ORDER BY sorted DESC,id LIMIT 26`,...pageArgs,firm,firm,p.get("sort")==="updated"?"updated":"created",Number(cursor?.[1]||now+1),now-3*dayMs,new Date(now).toISOString().slice(0,10),Number(cursor?.[1] || now+1),
      Number(cursor?.[1] || now+1),cursor?.[2] || "",filter,filter,filter,firm,firm,query,JSON.stringify(matches)).all();
    result.results = result.results.map(row => ({ ...row,cursor:row.sorted+"|"+row.id, firmName:firmById.get(row.firm)?.name,
      programme:JSON.parse(row.payload),payload:undefined,sourceUrl:sourceById.get(row.source)?.evidence || null }));
  } else if(route==="reports"){
    if(filter&&!["open","resolved"].includes(filter))return json({error:"Unknown report filter"},400);
    const cursor=after?/^(\d{13})\|([\w-]+)$/.exec(after):null;
    if(after&&!cursor)return json({error:"Invalid report cursor"},400);
    result=await bind(db,`SELECT r.id,r.submitted,r.details,i.uid AS uid,COALESCE(v.state,'open') AS state,v.reviewed,
      CAST(r.submitted AS TEXT)||'|'||r.id AS cursor FROM report r LEFT JOIN report_review v ON v.id=r.id LEFT JOIN report_identity i ON i.id=r.id
      WHERE (r.submitted<? OR (r.submitted=? AND r.id>?)) AND (?='' OR COALESCE(v.state,'open')=?)
      AND (instr(lower(r.details),?)>0 OR instr(lower(r.id),?)>0 OR instr(lower(COALESCE(i.uid,'')),?)>0)
      ORDER BY r.submitted DESC,r.id LIMIT 26`,Number(cursor?.[1]||now+1),Number(cursor?.[1]||now+1),cursor?.[2]||"",filter,filter,query,query,query).all();
  } else if (route === "history") {
    if (!id || after && !/^\d{1,15}$/.test(after)) return json({ error:"Invalid opportunity or history cursor" },400);
    result = await bind(db, `SELECT seq,source,at,state,reason FROM opportunity_history
      WHERE opportunity=? AND seq<? ORDER BY seq DESC LIMIT 26`,id,Number(after || Number.MAX_SAFE_INTEGER)).all();
    result.results = result.results.map(row => ({ ...row,cursor:String(row.seq) }));
  } else if (route === "routes") {
    const lifecycle = p.get("lifecycle") || "";
    if (lifecycle && !["candidate","active","quarantined","rejected","retired"].includes(lifecycle)) return json({ error:"Unknown lifecycle" },400);
    result = await bind(db, `SELECT r.id,r.firm,r.adapter,r.lifecycle,r.origin,r.evidence_url,r.first_party,r.replaces,r.reason,r.discovered_at,r.updated_at,
      h.validations,h.verified_at,h.quarantined_at,h.quarantine_reason,h.error,h.succeeded,r.id AS cursor
      FROM tracker_route r LEFT JOIN source_health h ON h.id=r.id
      WHERE r.id>? AND (?='' OR r.lifecycle=?) AND (?='' OR r.firm=?) ORDER BY r.id LIMIT 26`,after,lifecycle,lifecycle,firm,firm).all();
    result.results = result.results.map(row => ({ ...row, firmName: firmById.get(row.firm)?.name || row.firm }));
  } else if (route === "events") {
    const severity = p.get("severity") || "";
    if (severity && !["info","attention","action"].includes(severity)) return json({ error:"Unknown severity" },400);
    if (after && !/^\d{1,15}$/.test(after)) return json({ error:"Invalid cursor" },400);
    result = await bind(db, `SELECT seq,at,kind,subject,severity,detail,CAST(seq AS TEXT) AS cursor FROM tracker_event
      WHERE seq<? AND (?='' OR severity=?) ORDER BY seq DESC LIMIT 26`,Number(after || Number.MAX_SAFE_INTEGER),severity,severity).all();
    result.results = result.results.map(row => ({ ...row, detail: row.detail ? JSON.parse(row.detail) : null }));
  } else if (route === "firms") {
    // Per-firm monitoring tier, computed from live route state.
    const firms = JSON.stringify([...firmById.values()].filter(f => !query || f.name.toLowerCase().includes(query)).map(f => ({ id: f.id, name: f.name, sector: f.sector })));
    // Page the registry before joining and grouping route state.
    result = await bind(db, `WITH firm_page AS MATERIALIZED (
      SELECT value FROM json_each(?) WHERE value->>'id'>? ORDER BY value->>'id' LIMIT 26
    ) SELECT f.value->>'id' AS id,f.value->>'name' AS name,f.value->>'sector' AS sector,
      COUNT(h.id) AS routes,SUM(h.registry_state='enabled' AND h.enabled=1) AS enabledRoutes,
      SUM(h.registry_state='enabled' AND h.enabled=1 AND h.validations>=2 AND h.quarantined_at IS NULL) AS verifiedRoutes,
      SUM(h.registry_state='enabled' AND h.enabled=1 AND h.validations>=2 AND h.quarantined_at IS NULL AND h.error IS NULL AND h.succeeded>=?) AS currentRoutes,
      SUM(h.quarantined_at IS NOT NULL) AS quarantinedRoutes,MAX(h.succeeded) AS lastSuccess,
      s.last_discovery,s.next_discovery,s.outcome,s.detail AS discoveryDetail,f.value->>'id' AS cursor
      FROM firm_page f LEFT JOIN source_health h ON h.firm=f.value->>'id' AND h.registry_state<>'removed'
      LEFT JOIN tracker_firm_state s ON s.firm=f.value->>'id'
      GROUP BY f.value->>'id' ORDER BY f.value->>'id' LIMIT 26`,firms,after,now-dayMs).all();
    result.results = result.results.map(row => ({ ...row, discoveryDetail: row.discoveryDetail ? JSON.parse(row.discoveryDetail) : null,
      monitoring: !row.enabledRoutes ? "none" : row.currentRoutes ? "working" : row.verifiedRoutes ? "stale" : "unverified" }));
  } else if (route === "candidates") {
    if(filter&&!["review","accepted","rejected"].includes(filter))return json({error:"Unknown firm-review status"},400);
    const cursor=after?/^([01])\|(.+)$/.exec(after):null;
    if(after&&!cursor)return json({error:"Invalid firm-review cursor"},400);
    result=await bind(db,`SELECT candidate,name,platform,evidence_url,first_seen,last_seen,status,
      (CASE WHEN status='review' THEN '1' ELSE '0' END)||'|'||candidate AS cursor
      FROM tracker_firm_candidate WHERE (?='' OR status=?)
      AND (instr(lower(candidate),?)>0 OR instr(lower(COALESCE(name,'')),?)>0 OR instr(lower(platform),?)>0)
      AND ((status='review')<? OR ((status='review')=? AND candidate>?))
      ORDER BY (status='review') DESC,candidate LIMIT 26`,filter,filter,query,query,query,Number(cursor?.[1]||"2"),Number(cursor?.[1]||"2"),cursor?.[2]||"").all();
  } else if (route === "discovery") {
    result = await bind(db, `SELECT source,candidate,status,first_seen,last_seen,platform,evidence_url,candidate||'|'||source AS cursor
      FROM tracker_discovery WHERE candidate>=? AND (candidate||'|'||source)>?
      AND (instr(lower(candidate),?)>0 OR instr(lower(source),?)>0 OR instr(lower(platform),?)>0)
      ORDER BY candidate,source LIMIT 26`,after.split("|",1)[0],after,query,query,query).all();
  } else {
    result = await bind(db, `SELECT code,subject,detail,COALESCE((SELECT detected_at FROM coverage WHERE code='coverage_summary' AND subject='registry'),detected_at) AS detected_at,code||'|'||subject AS cursor
      FROM coverage WHERE (code||'|'||subject)>? AND (?='' OR code=?)
      AND (instr(lower(subject||' '||detail),?)>0 OR subject IN (SELECT value FROM json_each(?))
        OR substr(subject,1,instr(subject,':')-1) IN (SELECT value FROM json_each(?)))
      ORDER BY code,subject LIMIT 26`,after,filter,filter,query,JSON.stringify(matches),JSON.stringify(matches)).all();
  }
  const rows = result.results.slice(0,25);
  const tail = rows.at(-1);
  return json({ at:now, rows, after:result.results.length>25 ? tail.cursor || tail.id : null, platformCounts });
}
