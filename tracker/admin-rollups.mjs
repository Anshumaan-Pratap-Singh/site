// Refresh dirty or time-expired programme facts and read aggregate results in the
// same database batch. D1 and Turso batches are transactional. No scan cadence changes.
const day=86400000;
const q=(db,sql,...args)=>db.prepare(sql).bind(...args);
export const refreshFactsSql=`WITH targets AS MATERIALIZED (
 SELECT opportunity FROM tracker_admin_dirty UNION SELECT opportunity FROM tracker_admin_fact WHERE next_at<=?
), ranked AS (
 SELECT ob.opportunity,ob.payload->>'kind' AS kind,ob.link_status,
 CASE WHEN ob.review_required=1 THEN 'unknown' WHEN ob.state='open' AND (ob.confirmed_at IS NULL OR ob.confirmed_at<? OR ob.missing_since IS NOT NULL) THEN 'unknown' WHEN ob.state='soon' AND ob.payload->>'opens'<? THEN 'unknown' ELSE ob.state END AS availability,
 ROW_NUMBER() OVER(PARTITION BY ob.opportunity ORDER BY (ob.missing_since IS NULL AND ob.state IN ('open','soon') AND ob.confirmed_at>=?) DESC,ob.priority DESC,ob.seen_at DESC,ob.source) AS rank,
 MAX(ob.initial_seed=1) OVER(PARTITION BY ob.opportunity) AS initial_seed,
 MAX(ob.evidence_seed=1) OVER(PARTITION BY ob.opportunity) AS evidence_seed,
 MAX(ob.changed_at) OVER(PARTITION BY ob.opportunity) AS changed_at,
 MIN(CASE WHEN ob.missing_since IS NULL AND ob.state IN ('open','soon') AND ob.confirmed_at>=? THEN ob.confirmed_at+259200001 END) OVER(PARTITION BY ob.opportunity) AS expiry
 FROM targets t CROSS JOIN observation ob ON ob.opportunity=t.opportunity
), chosen AS (
 SELECT opportunity,json_array(kind,availability) AS group_key,link_status IS NOT NULL AS link_known,COALESCE(link_status='broken',0) AS broken,initial_seed,evidence_seed,changed_at,
 CASE WHEN availability='soon' THEN MIN(COALESCE(expiry,?),?) ELSE expiry END AS next_at FROM ranked WHERE rank=1
)
INSERT INTO tracker_admin_fact SELECT * FROM chosen WHERE true
ON CONFLICT(opportunity) DO UPDATE SET group_key=excluded.group_key,link_known=excluded.link_known,broken=excluded.broken,initial_seed=excluded.initial_seed,evidence_seed=excluded.evidence_seed,changed_at=excluded.changed_at,next_at=excluded.next_at
WHERE tracker_admin_fact.group_key IS NOT excluded.group_key OR tracker_admin_fact.link_known IS NOT excluded.link_known OR tracker_admin_fact.broken IS NOT excluded.broken OR tracker_admin_fact.initial_seed IS NOT excluded.initial_seed OR tracker_admin_fact.evidence_seed IS NOT excluded.evidence_seed OR tracker_admin_fact.changed_at IS NOT excluded.changed_at OR tracker_admin_fact.next_at IS NOT excluded.next_at`;
export const availabilitySql=`SELECT json_extract(group_key,'$[0]') AS kind,json_extract(group_key,'$[1]') AS availability,total,CASE WHEN known=0 THEN NULL ELSE broken END AS broken FROM tracker_admin_groups ORDER BY kind,availability`;
export const opportunityStatsSql=`WITH count AS (SELECT value AS stored FROM scheduler WHERE key='admin-opportunity-count') SELECT stored,CASE WHEN stored=0 THEN NULL ELSE (SELECT COUNT(*) FROM opportunity WHERE created_at>=?) END AS addedToday,CASE WHEN stored=0 THEN NULL ELSE (SELECT COUNT(*) FROM tracker_admin_fact WHERE changed_at>=? AND EXISTS(SELECT 1 FROM opportunity o WHERE o.id=tracker_admin_fact.opportunity)) END AS updatedToday FROM count`;
export const provenanceSql=`SELECT COALESCE(SUM(initial_seeds),0) AS initialSeeds,COALESCE(SUM(evidence_seeds),0) AS reviewedSeeds FROM tracker_admin_groups`;
export const attemptStatsSql=`WITH histogram AS (SELECT duration_ms,SUM(attempts) AS attempts,SUM(requests) AS requests,SUM(snapshot_reads) AS snapshot_reads,SUM(read_count) AS read_count,SUM(snapshot_writes) AS snapshot_writes,SUM(write_count) AS write_count FROM tracker_attempt_rollup WHERE day>=? GROUP BY duration_ms), ranked AS (SELECT *,SUM(attempts) OVER(ORDER BY duration_ms) AS rank,SUM(attempts) OVER() AS n FROM histogram)
SELECT COALESCE(SUM(attempts),0) AS attempts,ROUND(SUM(duration_ms*attempts)*1.0/SUM(attempts)) AS averageMs,MIN(CASE WHEN rank*100>=n*95 THEN duration_ms END) AS p95Ms,SUM(requests) AS sourceRequests,CASE WHEN SUM(read_count)>0 THEN SUM(snapshot_reads) END AS sourceSnapshotReads,CASE WHEN SUM(write_count)>0 THEN SUM(snapshot_writes) END AS sourceSnapshotWrites FROM ranked`;
export function factRefresh(db,now){
 return [
  q(db,"INSERT OR IGNORE INTO tracker_admin_dirty SELECT DISTINCT opportunity FROM scheduler s CROSS JOIN observation WHERE s.key='admin-fact-clock' AND s.value>?",now),
  q(db,"DELETE FROM tracker_admin_fact WHERE opportunity IN (SELECT opportunity FROM tracker_admin_dirty) AND NOT EXISTS(SELECT 1 FROM observation WHERE observation.opportunity=tracker_admin_fact.opportunity)"),
  q(db,refreshFactsSql,now,now-3*day,new Date(now).toISOString().slice(0,10),now-3*day,now-3*day,(Math.floor(now/day)+1)*day,(Math.floor(now/day)+1)*day),
  q(db,"DELETE FROM tracker_admin_dirty"),
  q(db,"INSERT INTO scheduler(key,value) VALUES('admin-fact-clock',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE value IS NOT excluded.value",now)
 ];
}
export function factQueries(db,now){
 return {
  ops:q(db,opportunityStatsSql,Math.floor(now/day)*day,Math.floor(now/day)*day),
  availability:q(db,availabilitySql),
  performance:q(db,attemptStatsSql,Math.floor(now/day)),
  provenance:q(db,provenanceSql)
 };
}
