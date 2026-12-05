import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {tursoConfig,tursoDatabase} from "../tracker/turso-db.mjs";
import {trackerInvocation} from "../tracker/database.mjs";
import {rawDatabase} from "../tracker/d1-usage.mjs";
function client(){
  const db=new DatabaseSync(":memory:");
  db.exec("CREATE TABLE example(id INTEGER PRIMARY KEY,n TEXT)");
  const execute=({sql,args})=>{
    const q=db.prepare(sql),rows=q.all(...args),columns=q.columns().map(c=>c.name);
    const changes=db.prepare("SELECT changes() AS n").get().n;
    return {rows,columns,rowsAffected:changes,lastInsertRowid:null};
  };
  return {execute:async q=>execute(q),async batch(qs,mode){
    assert.equal(mode,"write");
    db.exec("BEGIN");try{const values=qs.map(execute);db.exec("COMMIT");return values;}
    catch(e){db.exec("ROLLBACK");throw e;}
  }};
}
test("Turso endpoint validation restricts credential transmission",()=>{
  assert.equal(tursoConfig("libsql://example.turso.io","abc").url,"https://example.turso.io/");
  for(const url of ["https://evil.example","http://example.turso.io","https://a.turso.io.evil.example","https://a.turso.io/path","https://a.turso.io/?token=x","https://x@y.turso.io"])assert.throws(()=>tursoConfig(url,"abc"));
});
test("facade provides D1 results, first, RETURNING, changes and atomic rollback",async()=>{
  const identity={},db=tursoDatabase(client(),{cacheIdentity:identity});
  assert.equal(rawDatabase(db),identity);
  assert.equal((await db.prepare("INSERT INTO example VALUES(?,?)").bind(1,"a").run()).meta.changes,1);
  assert.equal(await db.prepare("SELECT n FROM example WHERE id=?").bind(1).first("n"),"a");
  assert.equal(await db.prepare("SELECT n FROM example WHERE id=?").bind(2).first(),null);
  const [updated,selected]=await db.batch([db.prepare("UPDATE example SET n=? WHERE id=? RETURNING n").bind("b",1),db.prepare("SELECT n FROM example").bind()]);
  assert.deepEqual(updated.results,[{n:"b"}]);assert.deepEqual(selected.results,[{n:"b"}]);
  await assert.rejects(db.batch([db.prepare("INSERT INTO example VALUES(2,'c')"),db.prepare("INSERT INTO example VALUES(2,'d')")]));
  assert.equal(await db.prepare("SELECT COUNT(*) AS n FROM example").first("n"),1);
  assert.equal(db.metrics().calls,6);
  assert.equal(db.metrics().statements,8);
  assert.equal(Object.hasOwn(updated.meta,"rows_read"),false);
});
test("backend selection defaults to existing D1 path and rejects unknown/missing/unverified production configuration",async()=>{
  assert.equal(await trackerInvocation({},()=>42),42);
  await assert.rejects(trackerInvocation({TRACKER_DB_BACKEND:"other"},()=>42));
  await assert.rejects(trackerInvocation({TRACKER_DB_BACKEND:"turso"},()=>42));
  await assert.rejects(trackerInvocation({TRACKER_DB_BACKEND:"turso",TRACKER_TURSO_DATABASE_URL:"https://orbitrading-benchmark-test.turso.io",TRACKER_TURSO_AUTH_TOKEN:"x"},()=>42));
});
