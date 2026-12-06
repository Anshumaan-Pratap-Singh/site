import {DatabaseSync} from "node:sqlite";
import {readFileSync,statSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {tursoConfig} from "../tracker/turso-db.mjs";

const marker="tracker_migration_manifest", journal="tracker_migration_copy";
const expected=["source_health","opportunity","observation","opportunity_history","scheduler","robots","report_quota","report","coverage","tracker_usage","tracker_origin","tracker_attempt","tracker_manual","tracker_manual_dispatch","tracker_discovery","tracker_route","tracker_firm_state","tracker_firm_candidate","tracker_event"];
const q=x=>'"'+x.replaceAll('"','""')+'"';
const stmt=(sql,args=[])=>({sql,args});
const hash=()=>createHash("sha256");
const encode=v=>typeof v==="bigint"?["integer",v.toString()]:typeof v==="number"?["real",String(v)]:v instanceof ArrayBuffer||ArrayBuffer.isView(v)?["blob",Buffer.from(v instanceof ArrayBuffer?new Uint8Array(v):v).toString("base64")]:v===null?["null"]:["text",v];
const digestRows=(rows,columns)=>{const h=hash();for(const row of rows)h.update(JSON.stringify(columns.map(c=>encode(row[c])))+"\n");return h.digest("hex");};
function readLocal(db,sql,...args){const s=db.prepare(sql);s.setReadBigInts(true);return s.all(...args);}
function sourceSnapshot(db){
  assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check,"ok","source integrity");
  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0,"source foreign keys");
  const schema=db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY type,name").all();
  const tables=schema.filter(x=>x.type==="table");
  assert.ok(expected.every(n=>tables.some(t=>t.name===n)),"missing tracker tables");
  assert.ok(tables.every(t=>expected.includes(t.name)||["d1_migrations","report_review","report_identity","tracker_history_summary","tracker_employer_page_cache","tracker_listing_projection","tracker_admin_dirty","tracker_admin_fact","tracker_admin_groups","tracker_attempt_rollup"].includes(t.name)),"unexpected source tables");
  assert.ok(schema.every(s=>["table","index","trigger","view"].includes(s.type)),"unexpected schema");
  const ordered=[],remaining=new Map(tables.map(t=>[t.name,t]));
  while(remaining.size){
    const next=[...remaining.values()].find(t=>db.prepare("PRAGMA foreign_key_list("+q(t.name)+")").all().every(f=>f.table===t.name||!remaining.has(f.table)));
    assert.ok(next,"foreign-key cycle");
    ordered.push(next);remaining.delete(next.name);
  }
  const descriptors=ordered.map(t=>{
    const columns=db.prepare("PRAGMA table_info("+q(t.name)+")").all();
    const keys=columns.filter(c=>c.pk>0).sort((a,b)=>a.pk-b.pk).map(c=>c.name);
    assert.ok(keys.length,"table missing primary key");
    const names=columns.map(c=>c.name);
    const select="SELECT "+names.map(q).join(",")+" FROM "+q(t.name)+" ORDER BY "+keys.map(k=>q(k)+" COLLATE BINARY").join(",");
    const rows=readLocal(db,select);
    return {...t,columns:names,keys,select,rows,digest:digestRows(rows,names)};
  });
  const schemaDigest=hash().update(JSON.stringify(schema.map(s=>[s.type,s.name,s.tbl_name,s.sql]))).digest("hex");
  const fingerprint=hash().update(JSON.stringify([schemaDigest,...descriptors.map(t=>[t.name,t.rows.length,t.digest])])).digest("hex");
  return {schema,descriptors,schemaDigest,fingerprint};
}
function insertBatches(table){
  const sql="INSERT INTO "+q(table.name)+"("+table.columns.map(q).join(",")+") VALUES("+table.columns.map(()=>"?").join(",")+")";
  const batches=[];let batch=[],bytes=0;
  for(const row of table.rows){
    const args=table.columns.map(c=>row[c]);
    const size=Buffer.byteLength(JSON.stringify(args.map(encode)))+Buffer.byteLength(sql)+256;
    assert.ok(size<=400_000,"oversized source row");
    if(batch.length>=100||bytes+size>400_000){batches.push(batch);batch=[];bytes=0;}
    batch.push(stmt(sql,args));bytes+=size;
  }
  if(batch.length)batches.push(batch);
  return batches;
}
async function remoteSchema(client){
  return (await client.execute("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type,name")).rows;
}
// Bounded keyset pages avoid repeatedly reading earlier rows with OFFSET.
async function* remotePages(client,t){
  const keySql=t.keys.map(k=>q(k)+" COLLATE BINARY").join(",");
  const cursor=t.keys.length===1?keySql:"("+keySql+")";
  const placeholders=t.keys.length===1?"?":"("+t.keys.map(()=>"?").join(",")+")";
  const start=t.select.lastIndexOf(" ORDER BY ");
  let last=null;
  for(;;){
    const sql=t.select.slice(0,start)+(last?" WHERE "+cursor+">"+placeholders:"")+" ORDER BY "+keySql+" LIMIT 100";
    const {rows}=await client.execute(stmt(sql,last||[]));
    if(!rows.length)return;
    yield rows;
    if(rows.length<100)return;
    last=t.keys.map(k=>rows.at(-1)[k]);
    assert.ok(last.every(x=>x!==null),"null primary key");
  }
}
const rowKey=(t,row)=>JSON.stringify(t.keys.map(k=>encode(row[k])));
const rowValue=(t,row)=>JSON.stringify(t.columns.map(k=>encode(row[k])));
async function executeBatches(tx,statements){
  let batch=[],bytes=0;
  for(const s of statements){
    const size=Buffer.byteLength(JSON.stringify(s.args.map(encode)))+Buffer.byteLength(s.sql)+256;
    assert.ok(size<=400_000,"oversized delta");
    if(batch.length>=100||bytes+size>400_000){await tx.batch(batch);batch=[];bytes=0;}
    batch.push(s);bytes+=size;
  }
  if(batch.length)await tx.batch(batch);
}
async function deltaFor(tx,t){
  const remaining=new Map(t.rows.map(row=>[rowKey(t,row),row]));
  assert.equal(remaining.size,t.rows.length,"duplicate source keys");
  const changed=[],removed=[];
  for await(const rows of remotePages(tx,t)){
    for(const remote of rows){
      const key=rowKey(t,remote),local=remaining.get(key);
      if(!local)removed.push(remote);
      else{
        remaining.delete(key);
        if(rowValue(t,local)!==rowValue(t,remote))changed.push(local);
      }
    }
  }
  changed.push(...remaining.values());
  const columns=t.columns.map(q).join(",");
  const conflict=t.keys.map(q).join(",");
  const update=t.columns.filter(k=>!t.keys.includes(k)).map(k=>q(k)+"=excluded."+q(k)).join(",");
  const upsert="INSERT INTO "+q(t.name)+"("+columns+") VALUES("+t.columns.map(()=>"?").join(",")+") ON CONFLICT("+conflict+") "+(update?"DO UPDATE SET "+update:"DO NOTHING");
  const deletion="DELETE FROM "+q(t.name)+" WHERE "+t.keys.map(k=>q(k)+"=?").join(" AND ");
  return {upserts:changed.map(row=>stmt(upsert,t.columns.map(k=>row[k]))),deletes:removed.map(row=>stmt(deletion,t.keys.map(k=>row[k])))};
}
async function verifyCopy(client,snapshot){
  const actual=(await remoteSchema(client)).filter(s=>![marker,journal].includes(s.name));
  assert.deepEqual(actual.map(s=>[s.type,s.name,s.tbl_name,s.sql]),snapshot.schema.map(s=>[s.type,s.name,s.tbl_name,s.sql]),"schema differs");
  for(const t of snapshot.descriptors){
    // Bounded result sizes: compare each ordered page by exact, typed value digest.
    const h=hash();let count=0;
    for await(const rows of remotePages(client,t)){
      count+=rows.length;
      for(const row of rows)h.update(JSON.stringify(t.columns.map(c=>encode(row[c])))+"\n");
    }
    const total=await client.execute("SELECT COUNT(*) AS n FROM "+q(t.name));
    assert.equal(Number(total.rows[0].n),t.rows.length,"count differs");
    assert.equal(count,t.rows.length,"page count differs");
    assert.equal(h.digest("hex"),t.digest,"content differs");
    console.log("Verified "+t.name+": "+count+" rows");
  }
  const fk=await client.execute("PRAGMA foreign_key_check");
  assert.equal(fk.rows.length,0,"destination foreign keys");
}
export async function transfer(db,client,{refresh=false}={}){
  const snapshot=sourceSnapshot(db);
  const state=await client.execute("SELECT state FROM "+marker+" WHERE id=1");
  assert.equal(state.rows.length,1,"missing destination reservation");
  assert.equal(state.rows[0].state,"reserved","destination is not reserved");
  const schema=await remoteSchema(client);
  if(schema.some(s=>s.name===journal)){
    const prior=await client.execute("SELECT fingerprint,state FROM "+journal+" WHERE id=1");
    assert.equal(prior.rows[0]?.state,"copied","previous import interrupted; refusing to overwrite");
    if(!refresh||prior.rows[0].fingerprint===snapshot.fingerprint){
      console.log("A verified recovery snapshot already exists; no writes made.");
      return {alreadyCopied:true};
    }
    // Refresh the passive backup atomically. No D1 or live Worker mutations.
    // If any operation fails (including verification), the old snapshot survives.
    const tx=await client.transaction("write");
    try{
      const active=await tx.execute("SELECT state FROM "+marker+" WHERE id=1");
      const copy=await tx.execute("SELECT state,fingerprint FROM "+journal+" WHERE id=1");
      assert.equal(active.rows[0]?.state,"reserved","destination is no longer passive");
      assert.equal(copy.rows[0]?.state,"copied","destination is no longer verified");
      assert.equal(copy.rows[0]?.fingerprint,prior.rows[0].fingerprint,"destination changed");
      const old=(await remoteSchema(tx)).filter(x=>![marker,journal].includes(x.name));
      // Allow the reviewed report_review table and additive indexes only.
      // Changes to existing schema definitions still require review.
      const signature=x=>JSON.stringify([x.type,x.name,x.tbl_name,x.sql]);
      const current=new Set(old.map(signature)),next=new Set(snapshot.schema.map(signature));
      assert.ok([...current].every(x=>next.has(x)),"existing schema changed: reviewed backup migration required");
      const additions=snapshot.schema.filter(x=>!current.has(signature(x)));
      assert.ok(additions.every(x=>x.type==="index"||(x.type==="table"&&["report_review","report_identity","tracker_history_summary","tracker_employer_page_cache","tracker_listing_projection","tracker_admin_dirty","tracker_admin_fact","tracker_admin_groups","tracker_attempt_rollup"].includes(x.name))||(x.type==="trigger"&&["tracker_history_summary_insert","tracker_history_summary_delete","tracker_history_summary_update","tracker_route_revision_insert","tracker_route_revision_delete","tracker_route_revision_update","tracker_listing_projection_insert","tracker_listing_projection_delete","tracker_listing_projection_update","tracker_admin_observation_insert","tracker_admin_observation_delete","tracker_admin_observation_update","tracker_admin_fact_insert","tracker_admin_fact_delete","tracker_admin_fact_update","tracker_admin_opportunity_insert","tracker_admin_opportunity_delete","tracker_attempt_rollup_insert","tracker_attempt_rollup_delete","tracker_attempt_rollup_update","tracker_search_insert","tracker_search_delete","tracker_search_update"].includes(x.name))),"non-additive schema changed: reviewed backup migration required");
      for(const t of snapshot.descriptors.filter(t=>additions.some(a=>a.type==="table"&&a.name===t.name)))await tx.execute(t.sql);
      const triggers=snapshot.schema.filter(x=>x.type==="trigger");
      for(const t of old.filter(x=>x.type==="trigger"))await tx.execute("DROP TRIGGER "+q(t.name));
      const deltas=[];
      for(const t of snapshot.descriptors)deltas.push(await deltaFor(tx,t));
      // Insert/update parents first, then delete obsolete children before parents.
      for(const d of deltas)await executeBatches(tx,d.upserts);
      for(const d of [...deltas].reverse())await executeBatches(tx,d.deletes);
      for(const t of triggers)await tx.execute(t.sql);
      for(const index of additions.filter(x=>x.type==="index"))await tx.execute(index.sql);
      await verifyCopy(tx,snapshot);
      const journalColumns=await tx.execute("PRAGMA table_info("+journal+")");
      if(!journalColumns.rows.some(c=>c.name==="copied_at"))await tx.execute("ALTER TABLE "+journal+" ADD COLUMN copied_at INTEGER");
      await tx.execute(stmt("UPDATE "+journal+" SET fingerprint=?,state='copied',copied_at=? WHERE id=1",[snapshot.fingerprint,Date.now()]));
      await tx.commit();
      console.log("PASS: recovery snapshot refreshed atomically; D1 remains primary.");
      return {refreshed:true,upserts:deltas.reduce((n,d)=>n+d.upserts.length,0),deletes:deltas.reduce((n,d)=>n+d.deletes.length,0)};
    }catch(e){await tx.rollback().catch(()=>{});throw e;}finally{tx.close();}

  }
  assert.deepEqual(schema.map(s=>s.name),[marker],"destination contains unexpected objects");
  // Commit schema and journal before chunks; incomplete copies never become active.
  await client.batch([
    stmt("CREATE TABLE "+journal+"(id INTEGER PRIMARY KEY CHECK(id=1),fingerprint TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('copying','copied')),copied_at INTEGER)"),
    stmt("INSERT INTO "+journal+"(id,fingerprint,state) VALUES(1,?,'copying')",[snapshot.fingerprint]),
    ...snapshot.descriptors.map(t=>stmt(t.sql))
  ],"write");
  // All data is loaded BEFORE secondary indexes and triggers. Preserve history
  // sequence values rather than generating duplicate history during import.
  for(const t of snapshot.descriptors){
    for(const batch of insertBatches(t))await client.batch(batch,"write");
  }
  const rest=snapshot.schema.filter(s=>s.type!=="table");
  for(let i=0;i<rest.length;i+=30)await client.batch(rest.slice(i,i+30).map(s=>stmt(s.sql)),"write");
  await verifyCopy(client,snapshot);
  await client.execute(stmt("UPDATE "+journal+" SET state='copied',copied_at=? WHERE id=1 AND state='copying'",[Date.now()]));
  console.log("PASS: staging snapshot copied and verified across "+snapshot.descriptors.length+" tables; "+snapshot.descriptors.reduce((n,t)=>n+t.rows.length,0)+" rows.");
  console.log("Production reservation remains in place. No Worker cutover or source mutation.");
  return {tables:snapshot.descriptors.length,rows:snapshot.descriptors.reduce((n,t)=>n+t.rows.length,0)};
}
async function main(){
  let client,db;
  try{
    const file=process.argv[2];assert.ok(file&&statSync(file).size<50_000_000,"missing/oversized private export");
    const {createClient}=await import("@libsql/client/web");
    client=createClient({...tursoConfig(process.env.TURSO_DATABASE_URL,process.env.TURSO_AUTH_TOKEN),intMode:"bigint"});
    // Avoid exporting again if the destination was already successfully staged.
    db=new DatabaseSync(":memory:",{enableForeignKeyConstraints:false});
    db.exec(readFileSync(file,"utf8"));
    await transfer(db,client,{refresh:process.argv.includes("--refresh")});
  }catch(e){
    // Assertion text and database errors can contain row values. Never log them.
    console.error("Snapshot transfer failed: "+(typeof e?.code==="string"&&/^[A-Z0-9_]{1,80}$/.test(e.code)?e.code:"VALIDATION_FAILED"));
    process.exitCode=1;
  }finally{db?.close();client?.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
