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
  return {execute:async query=>exec(query),async batch(queries,mode){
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
    target.exec("UPDATE observation SET state='closed' WHERE external='ext'");
    assert.equal(target.prepare("SELECT COUNT(*) AS n FROM opportunity_history").get().n,3);
  }finally{source.close();target.close();}
});
