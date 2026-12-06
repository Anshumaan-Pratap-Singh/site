// Tracker-only successful-query metadata. Failed queries and the meter itself
// may not be fully represented; Cloudflare account billing remains authoritative.
export const D1_SOFT_READS=3500000,D1_SOFT_WRITES=70000;
export const D1_FREE_READS=5000000,D1_FREE_WRITES=100000;
// Paid-plan application guard, not a Cloudflare quota. At most 1.55B reads /
 // 7.75M writes over 31 days at the reference ceiling, well below the account allowance.
export const D1_PAID_READS=50_000_000,D1_PAID_WRITES=250_000;
export function d1Policy(plan){
  const paid=plan==="paid",reads=paid?D1_PAID_READS:D1_FREE_READS,writes=paid?D1_PAID_WRITES:D1_FREE_WRITES;
  return {plan:paid?"paid":"free",reads,writes,softReads:Math.floor(reads*.7),softWrites:Math.floor(writes*.7)};
}
const day=86400000, raw=Symbol("raw db"), statement=Symbol("raw statement");
export const rawDatabase=db=>db[raw]||db.cacheIdentity||db;
export function budgetStage(reads=0,writes=0,policy=d1Policy("free")) {
  const fraction=Math.max(reads/policy.reads,writes/policy.writes);
  return fraction>=0.85?"emergency":fraction>=0.70?"protection":fraction>=0.60?"conservation":"normal";
}
export async function d1Budget(db,now=Date.now(),policy=d1Policy("free")) {
  const result=await db.prepare("SELECT kind,used FROM tracker_usage WHERE day=? AND kind IN ('d1-read','d1-write')").bind(Math.floor(now/day)).all();
  const counts=Object.fromEntries(result.results.map(row=>[row.kind,row.used]));
  const reads=counts["d1-read"]||0,writes=counts["d1-write"]||0;
  return {reads,writes,stage:budgetStage(reads,writes,policy),headroom:reads<policy.softReads&&writes<policy.softWrites};
}
export async function hasD1Headroom(db,now=Date.now()){return (await d1Budget(db,now)).headroom;}
export function meterDatabase(db,now=Date.now(),onUsage=null) {
  let reads=0,writes=0,statements=0;
  const count=result=>{
    statements++;reads+=Number(result?.meta?.rows_read||0);writes+=Number(result?.meta?.rows_written||0);return result;
  };
  function wrap(stmt) {
    return {
      [statement]:stmt,
      bind(...args){return wrap(stmt.bind(...args));},
      async all(){return count(await stmt.all());},
      async run(){return count(await stmt.run());},
      async first(column){
        // first() discards metadata; current tracker queries are singleton or bounded.
        const row=count(await stmt.all()).results?.[0]??null;
        return column===undefined?row:row?.[column]??null;
      }
    };
  }
  return {db:{[raw]:db,prepare(sql){return wrap(db.prepare(sql));},
    async batch(stmts){return (await db.batch(stmts.map(s=>s[statement]))).map(count);}},
    async flush(){
      if(!statements)return;
      const r=reads,w=writes,n=statements;reads=0;writes=0;statements=0;
      try{onUsage?.({reads:r,writes:w,statements:n});}catch{}
      await db.prepare(`INSERT INTO tracker_usage(day,kind,used) VALUES(?,'d1-read',?),(?,'d1-write',?)
        ON CONFLICT(day,kind) DO UPDATE SET used=used+excluded.used`).bind(Math.floor(now/day),r+2,Math.floor(now/day),w+2).run();
    }};
}
export async function meteredInvocation(env,callback,now=Date.now(),category="other"){
  if(!env.TRACKER_DB)return callback(env);
  const meter=meterDatabase(env.TRACKER_DB,now,usage=>{
    if(!env.TRACKER_PERFORMANCE||!["listings","report","admin","health","scheduler","queue","other"].includes(category))return;
    env.TRACKER_PERFORMANCE.writeDataPoint({indexes:["d1-usage"],blobs:[category],doubles:[usage.reads,usage.writes,usage.statements]});
  });
  try{return await callback({...env,TRACKER_DB:meter.db,D1_METERED:true,D1_POLICY:d1Policy(env.TRACKER_D1_PLAN)});}
  finally{try{await meter.flush();}catch{console.warn(JSON.stringify({event:"tracker_d1_meter_flush_failed"}));}}
}
