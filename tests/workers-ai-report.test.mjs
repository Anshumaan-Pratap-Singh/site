import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import assert from "node:assert/strict";
import {workersAiReport} from "../worker/role-fit.mjs";

function d1(){
  const db=new DatabaseSync(":memory:");
  const wrap=(sql,args=[])=>({first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
  return {db,d1:{prepare(sql){return {...wrap(sql),bind:(...args)=>wrap(sql,args)};},async batch(w){for(const x of w)await x.run();}}};
}

test("Workers AI report sums neurons, reviews, cached and failed calls per UTC day",async()=>{
  const {db,d1:BILLING_DB}=d1(),DAY=86400000,at=Date.UTC(2026,11,10,20),day=Math.floor(at/DAY);
  await workersAiReport({BILLING_DB},at);// creates the tables
  const put=(k,d,n)=>db.prepare("INSERT INTO role_fit_usage(k,day,n) VALUES(?,?,?)").run(k,String(d),n);
  put("*neurons",day,4500.4);put("a",day,2);put("a#deep",day,1);put("b",day,1);put("*cached",day,3);put("*failed",day,1);
  put("*neurons",day-1,800);put("c#deep",day-1,2);put("*neurons",day-20,9999);
  db.prepare("INSERT INTO role_fit_reviews(id,uid,at,meta,result) VALUES('r1','a',?,'{}','{}'),('r2','a',?,'{}','{}')").run(at-DAY,at-40*DAY);
  const x=await workersAiReport({BILLING_DB,AI:{},ROLE_FIT_NEURON_BUDGET:"9000"},at);
  assert.equal(x.enabled,true);assert.equal(x.budget,9000);assert.equal(x.days.length,14);
  assert.deepEqual(x.today,{date:"2026-12-10",neurons:4500,deep:1,quick:3,cached:3,failed:1,people:2});
  assert.deepEqual(x.days[12],{date:"2026-12-09",neurons:800,deep:2,quick:0,cached:0,failed:0,people:1});
  assert.equal(x.days.reduce((n,d)=>n+d.neurons,0),5300,"older days are outside the window");
  assert.equal(x.savedReviews30,1);
  assert.equal((await workersAiReport({BILLING_DB},at)).enabled,false,"no AI binding");
});
