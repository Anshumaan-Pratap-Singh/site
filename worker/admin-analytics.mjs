// First-party, opt-in usage measurements. No raw URLs, IP addresses, free-text
// errors, answers, or identifiers from third-party analytics services.
const DAY=86400000,HOUR=3600000,BUCKET=120000;
export const features=["dashboard","trading","coding","lessons","trainers","games","firms"];
const devices=["phone","tablet","desktop"];
const errors=["runtime","unhandled-rejection"];
const stmt=(db,sql,...args)=>db.prepare(sql).bind(...args);
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
export async function preference(db,uid){
 const row=await stmt(db,"SELECT enabled FROM admin_analytics_consent WHERE uid=?",uid).first();
 return {enabled:row?.enabled===1};
}
export async function consent(db,uid,enabled,at=Date.now()){
 if(typeof enabled!=="boolean")fail("Invalid preference");
 const writes=[stmt(db,"INSERT INTO admin_analytics_consent(uid,enabled,updated_at) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET enabled=excluded.enabled,updated_at=excluded.updated_at",uid,enabled?1:0,at)];
 if(!enabled)writes.push(stmt(db,"DELETE FROM admin_activity WHERE uid=?",uid),stmt(db,"DELETE FROM admin_error_buckets WHERE uid=?",uid));
 await db.batch(writes);return {enabled};
}
export async function recordActivity(db,uid,b,at=Date.now()){
 if(!features.includes(b?.feature)||!devices.includes(b.device)||b.error!=null&&!errors.includes(b.error))fail("Invalid observation");
 const day=Math.floor(at/DAY),bucket=Math.floor(at/BUCKET);
 // The insert SELECT is conditional on consent, not a stale client preference.
 if(b.error){
  // Bounded category counts are derived from distinct buckets at reporting time.
  await stmt(db,"INSERT OR IGNORE INTO admin_error_buckets(uid,day,feature,category,bucket) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM admin_analytics_consent WHERE uid=? AND enabled=1)",uid,day,b.feature,b.error,bucket,uid).run();
 }else await stmt(db,"INSERT INTO admin_activity(uid,day,feature,device,last_bucket,samples) SELECT ?,?,?,?,?,1 WHERE EXISTS(SELECT 1 FROM admin_analytics_consent WHERE uid=? AND enabled=1) ON CONFLICT(uid,day,feature,device) DO UPDATE SET last_bucket=excluded.last_bucket,samples=admin_activity.samples+1 WHERE admin_activity.last_bucket<excluded.last_bucket",uid,day,b.feature,b.device,bucket,uid).run();
 return {ok:true};
}
export async function usageReport(db,days=30,at=Date.now()){
 if(![7,30,90].includes(days))fail("Invalid period");
 const day=Math.floor(at/DAY),start=day-days+1;
 const [totals,daily,byFeature,byDevice,repeat,first,last,err,coverage]=await Promise.all([
  stmt(db,"SELECT COUNT(DISTINCT CASE WHEN day=? THEN uid END) dau,COUNT(DISTINCT CASE WHEN day>=? THEN uid END) wau,COUNT(DISTINCT uid) mau FROM admin_activity WHERE day BETWEEN ? AND ?",day,day-6,day-29,day).first(),
  stmt(db,"SELECT day,COUNT(DISTINCT uid) total FROM admin_activity WHERE day BETWEEN ? AND ? GROUP BY day",start,day).all(),
  stmt(db,"SELECT feature,COUNT(DISTINCT uid) users,SUM(samples) samples FROM admin_activity WHERE day BETWEEN ? AND ? GROUP BY feature ORDER BY users DESC",start,day).all(),
  stmt(db,"SELECT device,COUNT(DISTINCT uid) users FROM admin_activity WHERE day BETWEEN ? AND ? GROUP BY device ORDER BY users DESC",start,day).all(),
  stmt(db,"SELECT COUNT(*) returning FROM (SELECT uid FROM admin_activity WHERE day BETWEEN ? AND ? GROUP BY uid HAVING COUNT(DISTINCT day)>1)",start,day).first(),
  stmt(db,"SELECT COUNT(DISTINCT uid) total FROM admin_activity WHERE day BETWEEN ? AND ?",start,day).first(),
  stmt(db,"SELECT COUNT(*) retained FROM (SELECT uid FROM admin_activity WHERE day BETWEEN ? AND ? GROUP BY uid HAVING MIN(day)<=? AND MAX(day)>=?)",day-13,day,day-7,day-6).first(),
  stmt(db,"SELECT feature,category,COUNT(*) total FROM admin_error_buckets WHERE day BETWEEN ? AND ? GROUP BY feature,category ORDER BY total DESC",start,day).all(),
  stmt(db,"SELECT COUNT(*) total FROM admin_analytics_consent WHERE enabled=1").first()
 ]);
 const lookup=new Map(daily.results.map(x=>[x.day,x.total]));
 return {...totals,participants:first.total,returning:repeat.returning,retainedAcrossWeeks:last.retained,consenting:coverage.total,features:byFeature.results,devices:byDevice.results,errors:err.results,days:Array.from({length:days},(_,i)=>({label:new Date((start+i)*DAY).toISOString().slice(0,10),value:lookup.get(start+i)||0}))};
}
export async function subscriberPractice(db,uid){
 const r=await stmt(db,"SELECT e.active FROM entitlements e JOIN customers c ON c.uid=e.uid WHERE e.uid=? AND e.active=1",uid).first();
 if(!r)fail("Current subscriber not found",404);
 const result=await stmt(db,"SELECT COUNT(*) completed,COALESCE(SUM(correct),0) correct,COALESCE(SUM(wrong),0) wrong,AVG(elapsed_ms) averageMs,MAX(submitted_at) lastAttempt FROM ranked_attempts WHERE uid=? AND deleted=0 AND submitted_at IS NOT NULL",uid).first();
 return {...result,accuracy:result.correct+result.wrong?result.correct/(result.correct+result.wrong):null};
}
export async function observeHealth(env,at=Date.now()){
 const db=env.BILLING_DB,hour=Math.floor(at/HOUR);
 const billing=await Promise.resolve().then(()=>stmt(db,"SELECT COUNT(*) total FROM entitlements WHERE active=1").first()).catch(()=>null);
 const start=Date.now();let tracker=false;
 try{const r=await env.TRACKER_ADMIN?.fetch(new Request("https://tracker.internal/admin/service-health",{signal:AbortSignal.timeout(8000)}));if(r?.ok){const result=await r.json();tracker=result.primaryReachable===true;}else if(r?.status===404){return {recorded:false};}}catch{}
 if(!billing)return {recorded:false};
 await db.batch([stmt(db,"INSERT OR IGNORE INTO admin_health_history(hour,observed_at,billing_ok,tracker_ok,active_subscribers,tracker_ms) VALUES(?,?,?,?,?,?)",hour,at,1,tracker?1:0,billing.total,tracker?Date.now()-start:null),stmt(db,"DELETE FROM admin_health_history WHERE hour<?",hour-90*24),stmt(db,"DELETE FROM admin_activity WHERE day<?",Math.floor(at/DAY)-89),stmt(db,"DELETE FROM admin_error_buckets WHERE day<?",Math.floor(at/DAY)-89)]);
 return {recorded:true};
}
export async function healthHistory(db,days=30,at=Date.now()){
 const start=Math.floor(at/DAY)-days+1,hour=Math.floor(at/HOUR);
 const rows=(await stmt(db,"SELECT hour,observed_at,billing_ok,tracker_ok,active_subscribers,tracker_ms FROM admin_health_history WHERE hour>=? AND hour<=? ORDER BY hour",start*24,hour).all()).results;
 const dayMap=new Map();for(const r of rows)dayMap.set(Math.floor(r.hour/24),r.active_subscribers);
 const sample=rows.length;
 return {samples:sample,expectedHours:hour-start*24+1,trackerAvailability:sample?rows.reduce((n,r)=>n+r.tracker_ok,0)/sample:null,billingAvailability:sample?rows.reduce((n,r)=>n+r.billing_ok,0)/sample:null,latest:rows.at(-1)?.observed_at??null,failed:rows.filter(r=>!r.tracker_ok||!r.billing_ok).slice(-20).reverse().map(r=>({at:r.observed_at,service:r.billing_ok?"Tracker":"Billing"})),subscribers:[...dayMap].map(([d,value])=>({label:new Date(d*DAY).toISOString().slice(0,10),value}))};
}
export async function removeAnalytics(db,uid){
 await db.batch(["admin_analytics_consent","admin_activity","admin_error_buckets"].map(table=>stmt(db,"DELETE FROM "+table+" WHERE uid=?",uid)));
}
