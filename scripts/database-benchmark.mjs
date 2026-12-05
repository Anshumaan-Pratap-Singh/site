import { DatabaseSync } from "node:sqlite";
import { readFileSync,writeFileSync,appendFileSync } from "node:fs";
import { createHash,randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import worker from "../tracker/worker.mjs";
import { configure,schedule } from "../tracker/ingestion.mjs";
import { dueFirm } from "../tracker/firm-discovery.mjs";

const day=86400000, anchor=Date.parse("2026-12-05T12:00:00Z");
const migrations=["0001_tracker.sql","0005_source_policy.sql","0007_operations.sql","0009_discovery_evidence.sql","0011_autonomous_routes.sql","0016_history_indexes.sql","0017_d1_efficiency.sql"];
const quote=x=>'"'+x.replaceAll('"','""')+'"';
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const canonical=rows=>rows.map(row=>Object.fromEntries(Object.keys(row).sort().map(k=>[k,typeof row[k]==="bigint"?Number(row[k]):row[k]])));
const checksum=rows=>hash(canonical(rows));
const read=(sql,args=[])=>({sql,args});
function localAdapter(db,record=()=>{}){
  function execute(sql,args){
    const stmt=db.prepare(sql), results=stmt.all(...args);
    const changes=db.prepare("SELECT changes() AS n").get().n;
    record(sql,args,results);
    return {results,meta:{changes,rows_read:0,rows_written:0}};
  }
  return {prepare(sql){return {bind(...args){return {
    all:async()=>execute(sql,args),first:async()=>execute(sql,args).results[0]??null,
    run:async()=>execute(sql,args),execute:()=>execute(sql,args)
  };}};},async batch(stmts){
    db.exec("BEGIN");try{const rows=stmts.map(s=>s.execute());db.exec("COMMIT");return rows;}
    catch(e){db.exec("ROLLBACK");throw e;}
  }};
}
async function fixture(){
  const db=new DatabaseSync(":memory:");
  for(const name of migrations)db.exec(readFileSync(new URL("../tracker/migrations/"+name,import.meta.url),"utf8"));
  let capture=null;
  const adapter=localAdapter(db,(sql,args,rows)=>{
    if(capture&&/^\s*(?:SELECT|WITH due AS|WITH page AS)\b/i.test(sql))capture.push({sql,args,expected:checksum(rows),rowCount:rows.length});
  });
  await configure(adapter,anchor,undefined,true);
  db.prepare("UPDATE source_health SET next_at=?,succeeded=?,snapshot_at=?,validations=2,verified_at=? WHERE registry_state='enabled'").run(anchor-1000,anchor,anchor,anchor);
  const sources=db.prepare("SELECT id,firm FROM source_health WHERE registry_state='enabled' ORDER BY id").all();
  assert.ok(sources.length>10,"registry fixture too small");
  const opp=db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?,?,?)");
  const ob=db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,fingerprint,payload,state,seen_at,confirmed_at,changed_at,next_link) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)");
  const history=db.prepare("INSERT INTO opportunity_history(opportunity,source,external,at,state,reason) VALUES(?,?,?,?,?,?)");
  db.exec("BEGIN");
  for(let i=0;i<800;i++){
    const s=sources[i%sources.length],id="bench-"+String(i).padStart(5,"0"),created=anchor-(i%500)*day;
    opp.run(id,s.firm,created);
    const kind=["Spring","Summer","Insight","Competition"][i%4],state=["open","soon","closed","unknown"][Math.floor(i/4)%4];
    const payload=JSON.stringify({prog:"Synthetic Quant Programme "+i,kind,cycle:"2027",loc:["London"],deadlineKind:"rolling",legacyKeys:["bench:"+id],sourceUrl:"https://example.invalid/"});
    for(let j=0;j<(i%2?1:2);j++){
      const external=id+"-"+j;
      ob.run(s.id,external,id,100-j,"https://example.invalid/"+external,"bench:"+id,payload,state,anchor,anchor,created,anchor);
      history.run(id,s.id,external,created+1,"closed","source_evidence");
      history.run(id,s.id,external,created+2,"open","source_evidence");
      history.run(id,s.id,external,created+3,state,"field_change");
    }
  }
  db.exec("COMMIT");
  // Reproduce the current table/index/trigger schema, not live user data. Seed
  // history before installing triggers to avoid duplicated trigger-generated rows.
  const schema=db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
  const seed=schema.filter(x=>x.type==="table").map(x=>{
    const rows=db.prepare("SELECT * FROM "+quote(x.name)+" ORDER BY "+db.prepare("PRAGMA table_info("+quote(x.name)+")").all().filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>quote(c.name)).join(",")).all();
    return {table:x.name,rows};
  });
  const setup=schema.filter(x=>x.type==="table").map(x=>read(x.sql));
  for(const {table,rows} of seed){
    if(!rows.length)continue;
    const cols=Object.keys(rows[0]);
    for(let start=0;start<rows.length;start+=100){
      const batch=rows.slice(start,start+100).map(row=>cols.map(k=>row[k]));
      setup.push(read("INSERT INTO "+quote(table)+"("+cols.map(quote).join(",")+") SELECT "+cols.map((_,i)=>"json_extract(value,'$["+i+"]')").join(",")+" FROM json_each(?)",[JSON.stringify(batch)]));
    }
  }
  setup.push(...schema.filter(x=>x.type!=="table").map(x=>read(x.sql)));
  const fingerprint=hash(setup);
  setup.push(read("CREATE TABLE benchmark_manifest (id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL)"),
    read("INSERT INTO benchmark_manifest VALUES('orbitrading-synthetic-v1',?)",[fingerprint]),
    read("CREATE TABLE benchmark_probe (id TEXT PRIMARY KEY, value INTEGER NOT NULL)"));
  const scenarios={};
  async function collect(name,fn){
    capture=[];await fn();assert.ok(capture.length,name+" emitted no read queries");scenarios[name]=capture;capture=null;
  }
  const request=async query=>{
    const res=await worker.fetch(new Request("https://benchmark.invalid/listings?"+query),{TRACKER_DB:adapter});
    assert.equal(res.status,200,"local listing returned non-200");
    const body=await res.json();assert.ok(body.rows.length,"fixture listing empty");return body;
  };
  // Warm only the route registry; the production query paths below are unmodified.
  await request("scope=all&view=archive");
  await collect("recent listings",()=>request("scope=all&view=recent"));
  await collect("archive search",()=>request("scope=all&view=archive&q=quant"));
  await collect("filtered listings",()=>request("scope=all&view=archive&kind=Summer"));
  await collect("saved listings",()=>request("scope=all&view=saved&ids=bench-00001,bench-00004,bench-00012"));
  await collect("full archive pagination",async()=>{
    let after="",pages=0;do{const body=await request("scope=all&view=archive"+(after?"&after="+encodeURIComponent(after):""));after=body.after;pages++;assert.ok(pages<=10);}while(after);
    assert.ok(pages>=4);
  });
  await collect("firm discovery",()=>dueFirm(adapter,anchor));
  await collect("source scheduling",()=>schedule({TRACKER_DB:adapter,TRACKER_CHECKS:{sendBatch:async()=>{}}},anchor));
  scenarios["source scheduling"]=scenarios["source scheduling"].filter(x=>/WITH due AS|SELECT source,external FROM observation/.test(x.sql));
  assert.ok(scenarios["source scheduling"].some(x=>x.sql.includes("WITH due AS")));
  scenarios["point read"]=[{sql:"SELECT * FROM opportunity WHERE id=?",args:["bench-00001"],expected:checksum(db.prepare("SELECT * FROM opportunity WHERE id=?").all("bench-00001")),rowCount:1}];
  // Scheduling intentionally mutates its fixture. Benchmark all providers on
  // a fresh reconstruction of the pre-scheduling snapshot.
  db.close();
  const baseline=new DatabaseSync(":memory:");
  for(const q of setup)baseline.prepare(q.sql).run(...q.args);
  return {db:baseline,setup,fingerprint,scenarios,counts:{firms:new Set(sources.map(s=>s.firm)).size,sources:sources.length,opportunities:800,observations:1200,history:4800}};
}
const percentile=(values,q)=>[...values].sort((a,b)=>a-b)[Math.max(0,Math.ceil(q*values.length)-1)];
const stats=values=>({n:values.length,p50:+percentile(values,.5).toFixed(2),p95:+percentile(values,.95).toFixed(2),max:+Math.max(...values).toFixed(2),samples:values});
const safeCode=e=>e?.benchmarkCode||(e?.name==="AssertionError"?"CORRECTNESS_MISMATCH":typeof e?.code==="string"&&/^[A-Z0-9_]{1,80}$/.test(e.code)?e.code:"ERROR");
function localClient(db){
  return {async execute(q){const stmt=db.prepare(q.sql);return {rows:stmt.all(...q.args),rowsAffected:db.prepare("SELECT changes() AS n").get().n};},
    async batch(queries){db.exec("BEGIN");try{const out=[];for(const q of queries)out.push(await this.execute(q));db.exec("COMMIT");return out;}catch(e){db.exec("ROLLBACK");throw e;}},close(){}};
}
const connectionInfo=new WeakMap();
function cleanToken(raw){
  let token=raw.trim().replace(/^(?:LIBSQL_AUTH_TOKEN|TURSO_AUTH_TOKEN|LAYERBASE_AUTH_TOKEN)\s*=\s*/,"").trim();
  if((token.startsWith('"')&&token.endsWith('"'))||(token.startsWith("'")&&token.endsWith("'")))token=token.slice(1,-1).trim();
  return token.replace(/^Bearer\s+/i,"");
}
async function diagnoseConnection(client){
  const config=connectionInfo.get(client);
  if(!config)return "NO_CONNECTION_METADATA";
  const {url,token}=config;
  const type=url.hostname==="cloud.layerbase.dev"&&!url.port?"SHARED_API_HOST_WITHOUT_PORT":"DATABASE_ENDPOINT";
  try{
    const response=await fetch(new URL("/v2/pipeline",url),{
      method:"POST",redirect:"manual",signal:AbortSignal.timeout(15000),
      headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},
      body:JSON.stringify({requests:[{type:"execute",stmt:{sql:"SELECT 1 AS ok",args:[],want_rows:true}},{type:"close"}]})
    });
    const status=response.status;
    // Never log the response, headers, URL, token, or exception message.
    let category="NON_JSON";
    if((response.headers.get("content-type")||"").includes("json")){
      try{
        const data=await response.json();
        category=Array.isArray(data.results)?(data.results[0]?.type==="ok"?"SQL_OK":"SQL_ERROR"):
          (data.error||data.message)?"API_ERROR":"OTHER_JSON";
      }catch{category="INVALID_JSON";}
    }else await response.body?.cancel();
    return type+"_HTTP_"+status+"_"+category;
  }catch(e){return type+"_NETWORK_"+(e?.name==="TimeoutError"?"TIMEOUT":"ERROR");}
}
async function remoteClient(provider){
  const url=process.env[provider+"_DATABASE_URL"],token=process.env[provider+"_AUTH_TOKEN"];
  if(!url||!token)throw Object.assign(Error("Missing benchmark secret"),{code:"MISSING_SECRET"});
  // Accept a pasted dotenv value or a bare hostname; never infer a token or
  // allow credential-bearing URLs. Restrict destinations to provider domains.
  let value=url.trim().replace(/^(?:LIBSQL_URL|LIBSQL_DATABASE_URL|TURSO_DATABASE_URL|LAYERBASE_DATABASE_URL)\s*=\s*/,"").trim();
  if((value.startsWith('"')&&value.endsWith('"'))||(value.startsWith("'")&&value.endsWith("'")))value=value.slice(1,-1).trim();
  if(!value.includes("://")&&/^[\w.-]+(?::\d+)?\/?$/.test(value))value="https://"+value;
  let parsed;
  try{parsed=new URL(value.replace(/^libsql:/i,"https:"));}catch{throw Object.assign(Error("Invalid URL syntax"),{code:"INVALID_URL_SYNTAX"});}
  const host=parsed.hostname;
  const allowed=provider==="TURSO"?host.endsWith(".turso.io"):host==="cloud.layerbase.dev"||host.endsWith(".cloud.layerbase.dev");
  if(parsed.protocol!=="https:"||!allowed||parsed.username||parsed.password||parsed.search||parsed.hash||parsed.pathname!=="/")
    throw Object.assign(Error("Unexpected database endpoint"),{code:"INVALID_BENCHMARK_URL"});
  const {createClient}=await import("@libsql/client/web");
  const cleaned=cleanToken(token);
  if(!cleaned||/\s/.test(cleaned))throw Object.assign(Error("Invalid token format"),{code:"INVALID_TOKEN_FORMAT"});
  const client=createClient({url:parsed.href,authToken:cleaned,intMode:"number"});
  connectionInfo.set(client,{url:parsed,token:cleaned});
  return client;
}
async function prepareRemote(client,f){
  const start=performance.now();
  let schema;
  for(let attempt=0;attempt<3;attempt++){
    try{schema=await client.execute(read("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"));break;}
    catch(e){
      if(attempt===2||!["SERVER_ERROR","HTTP_SERVER_ERROR","HTTP_ERROR","FETCH_ERROR"].includes(e.code))throw e;
      const diagnostic=await diagnoseConnection(client);
      if(/_HTTP_(?:400|401|403|404|405|301|302|307|308)_/.test(diagnostic))throw e;
      await new Promise(resolve=>setTimeout(resolve,attempt===0?2000:5000));
    }
  }
  const connectMs=+(performance.now()-start).toFixed(2);
  if(!schema.rows.length){
    // A single atomic batch creates the fixture. No DROP, DELETE, production data,
    // credential logging or writes to pre-existing unrecognised databases.
    await client.batch(f.setup,"write");
  }else{
    if(!schema.rows.some(r=>r.name==="benchmark_manifest"))throw Object.assign(Error("Not a dedicated benchmark DB"),{code:"NONEMPTY_UNRECOGNISED_DATABASE"});
    const marker=await client.execute(read("SELECT fingerprint FROM benchmark_manifest WHERE id='orbitrading-synthetic-v1'"));
    if(marker.rows[0]?.fingerprint!==f.fingerprint)throw Object.assign(Error("Different fixture"),{code:"FIXTURE_VERSION_MISMATCH"});
  }
  const counts=await client.execute(read("SELECT (SELECT COUNT(*) FROM opportunity) AS opportunities,(SELECT COUNT(*) FROM observation) AS observations,(SELECT COUNT(*) FROM opportunity_history) AS history"));
  for(const key of ["opportunities","observations","history"])assert.equal(counts.rows[0][key],f.counts[key]);
  return connectMs;
}
async function measured(client,f,connectMs){
  const results={connectMs,scenarios:{},concurrency:{},writes:{},checks:0};
  async function replay(queries){
    for(const {sql,args,expected,rowCount} of queries){
      const result=await client.execute(read(sql,args));
      assert.equal(result.rows.length,rowCount);
      assert.equal(checksum(result.rows),expected);
      results.checks++;
    }
  }
  async function timed(fn,n){
    const samples=[];
    for(let j=0;j<n;j++){const start=performance.now();await fn(j);samples.push(performance.now()-start);}
    return stats(samples);
  }
  for(const [name,queries] of Object.entries(f.scenarios)){
    try{
      await replay(queries); // Untimed warm-up and correctness gate.
      results.scenarios[name]=await timed(()=>replay(queries),name.includes("pagination")?3:12);
    }catch(e){e.benchmarkCode=safeCode(e)+"_"+name.toUpperCase().replace(/[^A-Z0-9]+/g,"_");throw e;}
  }
  for(const n of [1,5,10]){
    const queries=f.scenarios["recent listings"],samples=[];
    for(let j=0;j<3;j++)await Promise.all(Array.from({length:n},async()=>{
      const start=performance.now();await replay(queries);samples.push(performance.now()-start);
    }));
    results.concurrency[n]=stats(samples);
  }
  const upsert=(id)=>read("INSERT INTO benchmark_probe(id,value) VALUES(?,1) ON CONFLICT(id) DO UPDATE SET value=value+1",[id]);
  results.writes.single=await timed(async i=>{assert.equal((await client.execute(upsert("single-"+i))).rowsAffected,1);},20);
  results.writes.batch10=await timed(async i=>{
    const rows=await client.batch(Array.from({length:10},(_,j)=>upsert("batch-"+i+"-"+j)),"write");
    assert.ok(rows.every(r=>r.rowsAffected===1));
  },8);
  const rollback="rollback-"+randomUUID();
  let failed=false;
  try{await client.batch([read("INSERT INTO benchmark_probe VALUES(?,1)",[rollback]),read("INSERT INTO benchmark_probe VALUES(?,2)",[rollback])],"write");}
  catch(e){failed=/CONSTRAINT|UNIQUE/i.test(String(e.code)+" "+String(e.message));}
  assert.ok(failed,"expected duplicate-key constraint failure");
  assert.equal((await client.execute(read("SELECT COUNT(*) AS n FROM benchmark_probe WHERE id=?",[rollback]))).rows[0].n,0);
  results.rollback="passed";
  return results;
}
function markdown(report){
  const names=Object.keys(report.providers),out=["# OrbiTrading database benchmark","","Synthetic fixture: "+JSON.stringify(report.fixture),"","Runner: GitHub Actions Node.js (not Cloudflare edge). All latency values are milliseconds. Local SQLite is a correctness reference, not a hosted D1 latency comparison.","","| Provider | Status | Initial connection | Query checks | Rollback |","|---|---|---:|---:|---|"];
  for(const name of names){const p=report.providers[name];out.push("| "+name+" | "+p.status+(p.code?" ("+p.code+")":"")+" | "+(p.connectMs??"—")+" | "+(p.checks??"—")+" | "+(p.rollback??"—")+" |");}
  for(const name of names)if(report.providers[name].diagnostic)out.push("",name+" diagnostic: "+report.providers[name].diagnostic);
  out.push("","| Scenario | "+names.map(n=>n+" p50 / p95").join(" | ")+" |","|---|"+names.map(()=> "---:").join("|")+"|");
  const format=s=>s?s.p50+" / "+s.p95:"—";
  for(const name of Object.keys(report.scenarios))out.push("| "+name+" | "+names.map(n=>format(report.providers[n].scenarios?.[name])).join(" | ")+" |");
  for(const n of [1,5,10])out.push("| Concurrent "+n+" | "+names.map(k=>format(report.providers[k].concurrency?.[n])).join(" | ")+" |");
  for(const n of ["single","batch10"])out.push("| Write "+n+" | "+names.map(k=>format(report.providers[k].writes?.[n])).join(" | ")+" |");
  out.push("","No live tracker, billing or personal data was accessed. No production migration was performed. Initial connection timing is not a controlled cold-start test. Provider quota consumption and longer endurance testing must be checked separately.");
  return out.join("\n")+"\n";
}
async function oneRound(f,names,round){
  const report={fixture:f.counts,scenarios:Object.fromEntries(Object.entries(f.scenarios).map(([n,q])=>[n,q.length])),providers:{},round};
  for(const name of names){
    let client,phase="connection";
    try{
      client=name==="SQLite local"?localClient(f.db):await remoteClient(name);
      const connectMs=name==="SQLite local"?null:await prepareRemote(client,f);
      phase="workload";
      report.providers[name]={status:"passed",...await measured(client,f,connectMs)};
    }catch(e){
      const diagnostic=phase==="connection"&&client&&name!=="SQLite local"?await diagnoseConnection(client):null;
      report.providers[name]={status:"failed",phase,code:safeCode(e),...(diagnostic?{diagnostic}:{})};
      if(diagnostic)console.log(name+" connection diagnostic: "+diagnostic);
    }
    finally{try{client?.close();}catch{}}
    console.log("Round "+round+" | "+name+": "+report.providers[name].status+(report.providers[name].code?" ("+report.providers[name].code+")":""));
  }
  return report;
}
function repeatedReport(rounds,names,total){
  const out=["# OrbiTrading repeated database benchmark","","Completed rounds: "+rounds.length+" / "+total,"Each round runs the complete original workload, sequentially, with a fresh remote client. TURSO/LAYERBASE order alternates. The synthetic database persists between rounds; connection times are not controlled cold starts.","GitHub Actions runner; not Cloudflare Worker or hosted D1 latency.","","| Provider | Passed / requested | Correctness checks (completed rounds) | Atomic rollback passes |","|---|---:|---:|---:|"];
  for(const name of names){
    const passed=rounds.map(r=>r.providers[name]).filter(p=>p.status==="passed");
    out.push("| "+name+" | "+passed.length+" / "+total+" | "+passed.reduce((n,p)=>n+p.checks,0)+" | "+passed.filter(p=>p.rollback==="passed").length+" |");
  }
  const metrics=[...Object.keys(rounds[0].scenarios).map(k=>["scenarios",k,k]),...[1,5,10].map(k=>["concurrency",k,"Concurrent "+k]),...["single","batch10"].map(k=>["writes",k,"Write "+k])];
  out.push("","## Paired latency comparison","Only rounds where both remote databases passed are pooled. p50/p95 are calculated from original individual timings, not averages of rounded percentiles.","","| Operation | Turso pooled p50 / p95 ms | Layerbase pooled p50 / p95 ms | Layerbase/Turso p50 | Turso faster rounds |","|---|---:|---:|---:|---:|");
  const paired=rounds.filter(r=>r.providers.TURSO?.status==="passed"&&r.providers.LAYERBASE?.status==="passed");
  const aggregate={pairedRounds:paired.length,metrics:{}};
  for(const [group,key,label] of metrics){
    if(!paired.length)continue;
    const t=stats(paired.flatMap(r=>r.providers.TURSO[group][key].samples)),l=stats(paired.flatMap(r=>r.providers.LAYERBASE[group][key].samples));
    const faster=paired.filter(r=>r.providers.TURSO[group][key].p50<r.providers.LAYERBASE[group][key].p50).length;
    const ratio=t.p50?+(l.p50/t.p50).toFixed(2):null;
    aggregate.metrics[label]={turso:t,layerbase:l,ratio,tursoFasterRounds:faster};
    out.push("| "+label+" | "+t.p50+" / "+t.p95+" | "+l.p50+" / "+l.p95+" | "+(ratio??"—")+"× | "+faster+" / "+paired.length+" |");
  }
  out.push("","## Round results","","| Round | SQLite | Turso | Layerbase |","|---:|---|---|---|");
  for(const r of rounds)out.push("| "+r.round+" | "+["SQLite local","TURSO","LAYERBASE"].map(n=>{const p=r.providers[n];return p?p.status+(p.code?" ("+p.code+")":""):"not requested";}).join(" | ")+" |");
  out.push("","No production data was accessed. Remote free-tier usage must be checked separately. A repeat failure is counted, not replaced. No migration was performed.");
  return {markdown:out.join("\n")+"\n",aggregate};
}
async function main(){
  const count=Number(process.env.BENCHMARK_ROUNDS||1);
  assert.ok(Number.isInteger(count)&&count>=1&&count<=10,"BENCHMARK_ROUNDS must be 1–10");
  const f=await fixture(),rounds=[],localOnly=process.argv.includes("--local-only");
  const names=localOnly?["SQLite local"]:["SQLite local","TURSO","LAYERBASE"];
  try{
    for(let i=1;i<=count;i++){
      const order=localOnly?names:i%2?names:["SQLite local","LAYERBASE","TURSO"];
      const report=await oneRound(f,order,i);rounds.push(report);
      const {markdown:md,aggregate}=count===1?{markdown:markdown(report),aggregate:null}:repeatedReport(rounds,names,count);
      writeFileSync("database-benchmark.json",JSON.stringify(count===1?report:{requestedRounds:count,rounds,aggregate},null,2));
      writeFileSync("database-benchmark.md",md);
      if(i===count){
        if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,md);
        console.log(md);
      }
    }
  }finally{f.db.close();}
  if(rounds.some(r=>Object.values(r.providers).some(p=>p.status!=="passed")))process.exitCode=1;
}
main().catch(e=>{console.error("Benchmark setup failed: "+safeCode(e));process.exitCode=1;});
