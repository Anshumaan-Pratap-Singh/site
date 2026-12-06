import {readFileSync,appendFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {isDeepStrictEqual} from "node:util";
import assert from "node:assert/strict";
const account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN;
const database="a97378e0-dde6-4a5a-ae40-4771e4e16f8b";
const endpoint="https://api.cloudflare.com/client/v4/accounts/"+account+"/d1/database/"+database+"/query";
const baseline=resolve(process.argv[2]||""),stage=process.argv[3]||"before-deploy";
const anchor=Date.now();
const scenario=process.env.TRACKER_BENCHMARK_SCENARIO;
const full=scenario==="all",rounds=full?3:1,readBudget=full?500_000:50_000;
let queries=0,reads=0,sqlMs=0,totalReads=0,totalQueries=0,context="setup",lastQueryError=null;
function reset(){queries=reads=sqlMs=0;lastQueryError=null;}
async function query(sql,args=[]){
  // Administrator reads normally reserve a daily budget via a write. Suppress
  // exactly this write in the benchmark; never send any mutation to D1.
  if(/^\s*INSERT INTO tracker_usage\(day,kind,used\) VALUES/i.test(sql))return {results:[],meta:{changes:1,rows_read:0,rows_written:0}};
  if(!/^\s*(SELECT|WITH)\b/i.test(sql)||/\b(INSERT\s+INTO|DELETE\s+FROM|UPDATE\s+\w+\s+SET|CREATE\s+(TABLE|INDEX|TRIGGER)|DROP\s+(TABLE|INDEX|TRIGGER)|ALTER\s+TABLE|REPLACE\s+INTO)\b/i.test(sql))throw Error("WRITE_REFUSED");
  if(totalReads>=readBudget||totalQueries>=(full?600:100))throw Error("BENCHMARK_BUDGET_REACHED");
  const response=await fetch(endpoint,{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({sql,params:args}),signal:AbortSignal.timeout(20000)});
  if(!response.ok){lastQueryError="D1_HTTP_"+response.status;throw Error(lastQueryError);}
  const json=await response.json(),r=json.result?.[0];
  if(!json.success||!r?.success||!Number.isFinite(r.meta?.rows_read)||r.meta.rows_written!==0){lastQueryError="D1_QUERY_FAILED";throw Error(lastQueryError);}
  queries++;totalQueries++;reads+=r.meta.rows_read;totalReads+=r.meta.rows_read;sqlMs+=Number(r.meta.duration||0);return r;
}
function adapter(){
  return {prepare(sql){return {bind(...args){return {
    all:()=>query(sql,args),run:()=>query(sql,args),async first(column){const row=(await query(sql,args)).results[0]??null;return column===undefined?row:row?.[column]??null;},
    execute:()=>query(sql,args)
  };}};},async batch(stmts){const rows=[];for(const s of stmts)rows.push(await s.execute());return rows;}};
}
const load=(dir,path)=>import(pathToFileURL(resolve(dir,path)).href);
async function version(dir){
  const [w,a,f,r,ops]=await Promise.all(["worker","admin","firm-discovery","routes","operations"].map(x=>load(dir,"tracker/"+x+".mjs")));
  return {worker:w.default,admin:a.admin,due:f.dueFirm,routes:r,ops,source:readFileSync(resolve(dir,"tracker/ingestion.mjs"),"utf8"),discovery:readFileSync(resolve(dir,"tracker/firm-discovery.mjs"),"utf8")};
}
function extract(source,prefix){
  const start=source.indexOf(prefix);assert.ok(start>=0,"QUERY_NOT_FOUND");
  const end=source.indexOf("`",start);assert.ok(end>start,"QUERY_END_NOT_FOUND");return source.slice(start,end);
}
const percentile=(x,p)=>[...x].sort((a,b)=>a-b)[Math.ceil(x.length*p)-1];
const stat=x=>({medianReads:percentile(x.map(v=>v.reads),.5),medianQueries:percentile(x.map(v=>v.queries),.5),medianSqlMs:percentile(x.map(v=>v.sqlMs),.5),p50:percentile(x.map(v=>v.ms),.5),p95:percentile(x.map(v=>v.ms),.95)});
async function main(){
  assert.ok(account&&token,"CREDENTIALS_MISSING");assert.ok(process.argv[2],"BASELINE_REQUIRED");
  assert.ok(["recent listings","archive search","filtered listings","saved listings","admin overview","admin opportunities","admin sources","admin firms","admin audit","firm discovery","verified route present","verified route absent","link scheduling","source scheduling","persisted attempt histogram","full archive","all"].includes(scenario),"EXPLICIT_SCENARIO_REQUIRED");
  assert.ok(!full||process.env.TRACKER_BENCHMARK_ALLOW_FULL==="true","FULL_BENCHMARK_APPROVAL_REQUIRED");
  const versions=[await version(baseline),await version(".")];
  Date.now=()=>anchor;
  const active=await query("SELECT id FROM source_health WHERE enabled=1 AND registry_state='enabled' ORDER BY id");
  const ids=(await query("SELECT id FROM opportunity ORDER BY id LIMIT 3")).results.map(x=>x.id);
  assert.ok(ids.length&&active.results.length,"EMPTY_DATABASE");
  const buildActive=async v=>{
    await v.routes.ensureRoutes(adapter(),anchor,true,true);
    return JSON.stringify(v.routes.allSources().filter(s=>s.enabled!==false).map(s=>({id:s.id,weight:s.relevance||1,adapter:s.adapter,origin:new URL(s.url).origin,platform:v.ops.platformKey(s.url)})));
  };
  const registry=await Promise.all(versions.map(buildActive));
  const listing=async(v,db,params)=>{const r=await v.worker.fetch(new Request("https://tracker.internal/listings?"+params),{TRACKER_DB:db});if(r.status!==200)throw Error("LISTING_HTTP_"+r.status);return r.json();};
  const admin=async(v,db,params)=>{const r=await v.admin(new Request("https://tracker.internal/admin/"+params),{TRACKER_DB:db,D1_POLICY:v.ops.d1Policy?.("paid"),TRACKER_BENCHMARK_READ_ONLY:true});if(r.status!==200)throw Error("ADMIN_HTTP_"+r.status);return r.json();};
  const cases=[
    ["recent listings",(v,db)=>listing(v,db,"view=recent&scope=all")],
    ["archive search",(v,db)=>listing(v,db,"view=archive&scope=all&q=quant")],
    ["filtered listings",(v,db)=>listing(v,db,"view=archive&scope=all&kind=Summer")],
    ["saved listings",(v,db)=>listing(v,db,"view=saved&scope=all&ids="+ids.join(","))],
    ["full archive",(async(v,db)=>{let after="",rows=[];for(let i=0;i<20;i++){const b=await listing(v,db,"view=archive&scope=all"+(after?"&after="+encodeURIComponent(after):""));rows.push(...b.rows);if(!b.after)return rows;after=b.after;}throw Error("ARCHIVE_LIMIT");})],
    ["admin overview",(v,db)=>admin(v,db,"overview")],
    ["admin opportunities",(v,db)=>admin(v,db,"opportunities")],
    ["admin sources",(v,db)=>admin(v,db,"sources")],
    ["admin firms",(v,db)=>admin(v,db,"firms")],
    ["admin audit",(v,db)=>admin(v,db,"audit")],
    ["firm discovery",(v,db)=>v.due(db,anchor)],
    ["verified route present",(v)=>query(extract(v.discovery,"SELECT 1 FROM source_health"),["imc"])],
    ["verified route absent",(v)=>query(extract(v.discovery,"SELECT 1 FROM source_health"),["benchmark-no-such-firm"])],
    ["link scheduling",(v,db,i)=>query(extract(v.source,"SELECT source,external FROM observation ob"),[anchor,anchor,anchor,registry[i],6])],
    ["source scheduling",(v,db,i)=>{const sql=extract(v.source,"WITH due AS (");return query(sql,[anchor,anchor,anchor-3*86400000,registry[i],anchor,anchor,anchor,anchor,anchor,...(sql.includes("cooldown.expires")?[anchor+900000]:[]),14]);}]
  ];
  const lines=["## Production D1 read-only benchmark — "+stage,"","Fixed request time: "+new Date(anchor).toISOString()+". "+rounds+" paired round(s); D1 metadata is actual, end-to-end latency is the GitHub runner via D1 HTTP API, NOT deployed Worker latency. No source fetching, writes, user authentication, R2 or queue traffic. Admin reservation is simulated; the incremental admin rollup refresh is deliberately bypassed by this read-only harness (tested separately in regression tests). Production data can change between paired reads.","","| Scenario | Before rows | After rows | Before SQL ms | After SQL ms | Before p50 / p95 ms | After p50 / p95 ms | Equal results |","|---|---:|---:|---:|---:|---:|---:|---:|"];
  for(const [name,run] of cases.filter(([name])=>full||name===scenario)){
    const samples=[[],[]];let same=0;
    for(let round=0;round<rounds;round++){
      const outputs=[];
      for(const i of round%2?[1,0]:[0,1]){
        context=name+" / "+(i?"candidate":"baseline")+" / round "+(round+1);reset();const start=performance.now();outputs[i]=await run(versions[i],adapter(),i);
        samples[i].push({reads,queries,sqlMs,ms:performance.now()-start});
      }
      // SELECT results alone, not provider timings or metadata.
      const unwrap=x=>x?.results??x;
      if(isDeepStrictEqual(unwrap(outputs[0]),unwrap(outputs[1])))same++;
    }
    const [a,b]=samples.map(stat),n=x=>x.toFixed(2);
    lines.push("| "+name+" | "+a.medianReads+" | "+b.medianReads+" | "+n(a.medianSqlMs)+" | "+n(b.medianSqlMs)+" | "+n(a.p50)+" / "+n(a.p95)+" | "+n(b.p50)+" / "+n(b.p95)+" | "+same+"/"+rounds+" |");
  }
  // Measure the persisted attempt histogram directly after migration, without
  // mutating production or pretending the read-only harness measured refresh writes.
  if(full||scenario==="persisted attempt histogram"){
    context="persisted attempt histogram";
    const {attemptStatsSql}=await load(".","tracker/admin-rollups.mjs");
    const midnight=Math.floor(anchor/86400000)*86400000;
    const baselineSql=`WITH ranked AS (SELECT duration_ms,requests,detail,ROW_NUMBER() OVER(ORDER BY duration_ms) AS rank,COUNT(*) OVER() AS n FROM tracker_attempt WHERE attempted>=?) SELECT COUNT(*) AS attempts,ROUND(AVG(duration_ms)) AS averageMs,MIN(CASE WHEN rank*100>=n*95 THEN duration_ms END) AS p95Ms,SUM(requests) AS sourceRequests,SUM(json_extract(detail,'$.snapshotReads')) AS sourceSnapshotReads,SUM(json_extract(detail,'$.snapshotWrites')) AS sourceSnapshotWrites FROM ranked`;
    const a=await query(baselineSql,[midnight]),b=await query(attemptStatsSql,[Math.floor(anchor/86400000)]);
    lines.push("","Persisted scanner histogram: "+a.meta.rows_read+" → "+b.meta.rows_read+" rows read; equal results: "+isDeepStrictEqual(a.results,b.results)+".");
  }
  lines.push("","Measured total successful D1 reads (including setup): "+totalReads+" across "+totalQueries+" statements. Soft stop before the next query at "+readBudget+" reads; an individual query may exceed it.");
  lines.push("","Different scheduler output is expected when cooldowns exclude blocked hosts. Other unequal pairs require investigation or a stable snapshot; they are not claimed as correctness passes.");
  const report=lines.join("\n")+"\n";console.log(report);if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,report);
}
try{await main();}catch(e){console.error("Production benchmark failed ["+context+(lastQueryError?" / "+lastQueryError:"")+"]: "+(/^[A-Z0-9_]{1,80}$/.test(e?.message||"")?e.message:"BENCHMARK_ERROR"));console.error("Measured successful reads before stop: "+totalReads+"; statements: "+totalQueries);process.exitCode=1;}
