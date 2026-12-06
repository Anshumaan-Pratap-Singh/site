import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {transfer} from "../scripts/tracker-snapshot-transfer.mjs";
const migrations=["0001_tracker.sql","0005_source_policy.sql","0007_operations.sql","0009_discovery_evidence.sql","0011_autonomous_routes.sql","0016_history_indexes.sql","0017_d1_efficiency.sql"];
function localClient(db){
  const exec=(query)=>{
    const {sql,args=[]}=typeof query==="string"?{sql:query}:query;
    const s=db.prepare(sql);s.setReadBigInts(true);
    return {rows:s.all(...args)};
  };
  return {execute:async query=>exec(query),async transaction(mode){
    assert.equal(mode,"write");db.exec("BEGIN");
    return {execute:async query=>exec(query),batch:async queries=>queries.map(exec),
      commit:async()=>db.exec("COMMIT"),rollback:async()=>db.exec("ROLLBACK"),close(){}};
  },async batch(queries,mode){
    assert.equal(mode,"write");db.exec("BEGIN");
    try{const result=queries.map(exec);db.exec("COMMIT");return result;}
    catch(e){db.exec("ROLLBACK");throw e;}
  }};
}
test("transfer preserves data, explicit history IDs, schema, indexes and triggers without enabling production",async()=>{
  const source=new DatabaseSync(":memory:"),target=new DatabaseSync(":memory:");
  try{
    for(const name of migrations)source.exec(readFileSync(new URL("../tracker/migrations/"+name,import.meta.url),"utf8"));
    source.exec("INSERT INTO opportunity VALUES('one','imc',123); INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at) VALUES('source','ext','one',100,'https://example.invalid','{}','open',123); INSERT INTO opportunity_history(seq,opportunity,source,external,at,state,reason) VALUES(100,'one','source','ext',123,'open','field_change');");
    target.exec("CREATE TABLE tracker_migration_manifest(id INTEGER PRIMARY KEY CHECK(id=1),state TEXT NOT NULL CHECK(state IN ('reserved','verified')));INSERT INTO tracker_migration_manifest VALUES(1,'reserved')");
    const client=localClient(target);
    const copied=await transfer(source,client);assert.ok(copied.tables>=19);
    assert.equal(target.prepare("SELECT COUNT(*) AS n FROM opportunity_history").get().n,2);
    assert.equal(target.prepare("SELECT MAX(seq) AS n FROM opportunity_history").get().n,100);
    assert.equal(target.prepare("SELECT state FROM tracker_migration_manifest").get().state,"reserved");
    assert.equal((await transfer(source,client)).alreadyCopied,true);
    source.exec("UPDATE opportunity SET created_at=456 WHERE id='one'; CREATE INDEX recovery_extra ON opportunity(created_at)");
    const first=await transfer(source,client,{refresh:true});assert.equal(first.refreshed,true);assert.equal(first.upserts,1);assert.equal(first.deletes,0);
    source.exec(readFileSync(new URL("../tracker/migrations/0018_report_review.sql",import.meta.url),"utf8"));
    source.exec("INSERT INTO report VALUES('report-one',123,'example'); INSERT INTO report_review VALUES('report-one','open',123,'actor');");
    const added=await transfer(source,client,{refresh:true});assert.equal(added.upserts,2);
    assert.equal(target.prepare("SELECT state FROM report_review").get().state,"open");
    source.exec(readFileSync(new URL("../tracker/migrations/0021_tracker_materialised_history.sql",import.meta.url),"utf8"));
    assert.equal((await transfer(source,client,{refresh:true})).refreshed,true);
    assert.equal(target.prepare("SELECT fields_changed_at FROM tracker_history_summary WHERE opportunity='one'").get().fields_changed_at,123);
    source.exec("DELETE FROM report WHERE id='report-one'");
    const removed=await transfer(source,client,{refresh:true});assert.equal(removed.deletes,2);assert.equal(removed.upserts,0);
    assert.equal(target.prepare("SELECT COUNT(*) AS n FROM report_review").get().n,0);
    for(let i=0;i<205;i++)source.prepare("INSERT INTO tracker_usage VALUES(?,?,?)").run(i,"test",i);
    const many=await transfer(source,client,{refresh:true});assert.equal(many.upserts,205);
    assert.equal(target.prepare("SELECT COUNT(*) AS n FROM tracker_usage").get().n,205);
    assert.equal(target.prepare("SELECT created_at FROM opportunity WHERE id='one'").get().created_at,456);
    assert.equal(target.prepare("SELECT COUNT(*) AS n FROM opportunity_history").get().n,2);
    assert.ok(target.prepare("SELECT name FROM sqlite_schema WHERE name='recovery_extra'").get());
    source.exec(readFileSync(new URL("../tracker/migrations/0022_tracker_discovery_cache.sql",import.meta.url),"utf8"));
    assert.equal((await transfer(source,client,{refresh:true})).refreshed,true);
    assert.equal(target.prepare("SELECT COUNT(*) AS n FROM tracker_employer_page_cache").get().n,0);
    source.exec(readFileSync(new URL("../tracker/migrations/0023_tracker_listing_projection.sql",import.meta.url),"utf8"));
    assert.equal((await transfer(source,client,{refresh:true})).refreshed,true);
    assert.deepEqual(target.prepare("SELECT * FROM tracker_listing_projection").all(),source.prepare("SELECT * FROM tracker_listing_projection").all());
    source.exec(readFileSync(new URL("../tracker/migrations/0024_tracker_incremental_admin.sql",import.meta.url),"utf8"));
    assert.equal((await transfer(source,client,{refresh:true})).refreshed,true);
    for(const table of ["tracker_admin_dirty","tracker_admin_fact","tracker_admin_groups","tracker_attempt_rollup"])assert.deepEqual(target.prepare("SELECT * FROM "+table).all(),source.prepare("SELECT * FROM "+table).all());
    source.exec("ALTER TABLE opportunity ADD COLUMN incompatible TEXT");
    await assert.rejects(transfer(source,client,{refresh:true}));
    assert.equal(target.prepare("SELECT created_at FROM opportunity WHERE id='one'").get().created_at,456);
    assert.equal(target.prepare("PRAGMA table_info(opportunity)").all().some(x=>x.name==="incompatible"),false);
    target.exec("UPDATE observation SET state='closed' WHERE external='ext'");
    assert.equal(target.prepare("SELECT COUNT(*) AS n FROM opportunity_history").get().n,3);
  }finally{source.close();target.close();}
});
