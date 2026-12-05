// Tracker-only successful-query metadata. Failed queries and the meter itself
// may not be fully represented; Cloudflare account billing remains authoritative.
export const D1_SOFT_READS=3500000,D1_SOFT_WRITES=70000;
export const D1_FREE_READS=5000000,D1_FREE_WRITES=100000;
const day=86400000, raw=Symbol("raw db"), statement=Symbol("raw statement");
export const rawDatabase=db=>db[raw]||db.cacheIdentity||db;
export function budgetStage(reads=0,writes=0) {
  const fraction=Math.max(reads/D1_FREE_READS,writes/D1_FREE_WRITES);
  return fraction>=0.85?"emergency":fraction>=0.70?"protection":fraction>=0.60?"conservation":"normal";
}
export async function d1Budget(db,now=Date.now()) {
  const result=await db.prepare("SELECT kind,used FROM tracker_usage WHERE day=? AND kind IN ('d1-read','d1-write')").bind(Math.floor(now/day)).all();
  const counts=Object.fromEntries(result.results.map(row=>[row.kind,row.used]));
  const reads=counts["d1-read"]||0,writes=counts["d1-write"]||0;
  return {reads,writes,stage:budgetStage(reads,writes),headroom:reads<D1_SOFT_READS&&writes<D1_SOFT_WRITES};
}
export async function hasD1Headroom(db,now=Date.now()){return (await d1Budget(db,now)).headroom;}
export function meterDatabase(db,now=Date.now()) {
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
      const r=reads,w=writes;reads=0;writes=0;statements=0;
      await db.prepare(`INSERT INTO tracker_usage(day,kind,used) VALUES(?,'d1-read',?),(?,'d1-write',?)
        ON CONFLICT(day,kind) DO UPDATE SET used=used+excluded.used`).bind(Math.floor(now/day),r+2,Math.floor(now/day),w+2).run();
    }};
}
export async function meteredInvocation(env,callback,now=Date.now()){
  if(!env.TRACKER_DB)return callback(env);
  const meter=meterDatabase(env.TRACKER_DB,now);
  try{return await callback({...env,TRACKER_DB:meter.db,D1_METERED:true});}
  finally{try{await meter.flush();}catch{console.warn(JSON.stringify({event:"tracker_d1_meter_flush_failed"}));}}
}
