import test from "node:test";import assert from "node:assert/strict";import {questions,grade,leaderboard} from "../worker/leaderboard.mjs";test("server computes scores, never trusts client totals",()=>{const q=questions();assert.equal(q.length,20);assert.equal(grade(q,q.map(x=>x.answer)).score,20);assert.equal(grade(q,q.map(()=>null)).score,0);assert.equal(grade(q,q.map(x=>x.answer+1)).score,-20);assert.equal(grade(q,[1]),null);assert.equal(grade(q,q.map(()=>Infinity)),null);});
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
test("ranked attempts: consent, server scoring, duplicate prevention, isolation and deletion",async()=>{
 const db=new DatabaseSync(":memory:");db.exec(readFileSync(new URL("../migrations/0003_rankings.sql",import.meta.url),"utf8"));
 const d1={prepare(sql){return{bind(...args){const stmt=db.prepare(sql);return{async first(){return stmt.get(...args)||null},async all(){return{results:stmt.all(...args)}},async run(){return{meta:{changes:Number(stmt.run(...args).changes)}}}}}}}};
 const env={RANKINGS_ENABLED:"true",BILLING_DB:d1},user={uid:"fixture-a"};
 const call=(action,body={},u=user,e=env)=>leaderboard(new Request("https://test.invalid/api/rankings/"+action,{method:"POST",body:JSON.stringify(body)}),e,u,action);
 try{
 assert.equal((await call("start")).status,400);
 assert.equal((await call("list",{},user,{...env,RANKINGS_ENABLED:"false"})).status,503);
 assert.equal((await call("resume")).status,409);
 const r=await call("start",{consent:true});assert.equal(r.status,200);const started=await r.json();assert.equal(started.questions.length,20);assert.ok(started.questions.every(x=>typeof x==="string"));
 assert.equal((await call("start",{consent:true})).status,409);
 const originalAt=db.prepare("SELECT started_at FROM ranked_attempts WHERE uid=?").get(user.uid).started_at;
 db.prepare("UPDATE ranked_attempts SET started_at=? WHERE uid=?").run(originalAt-10000,user.uid);
 assert.equal((await (await call("list")).json()).canResume,true);
 const resumed=await (await call("resume")).json();
 assert.equal(resumed.day,started.day);assert.equal(resumed.alias,started.alias);
 assert.deepEqual(resumed.questions,started.questions);
 assert.ok(resumed.remainingMs>0&&resumed.remainingMs<=50000);
 assert.equal((await call("resume",{},{uid:"fixture-b"})).status,409);
 db.prepare("UPDATE ranked_attempts SET started_at=? WHERE uid=?").run(originalAt-65000,user.uid);
 assert.equal((await (await call("list")).json()).canResume,false);
 assert.equal((await call("resume")).status,409);
 db.prepare("UPDATE ranked_attempts SET started_at=? WHERE uid=?").run(originalAt,user.uid);
 const raw=JSON.parse(db.prepare("SELECT questions FROM ranked_attempts WHERE uid=?").get(user.uid).questions);
 const answers=raw.map(q=>q.answer);
 assert.equal((await call("submit",{day:started.day,answers},{uid:"fixture-b"})).status,409);
 assert.equal((await call("submit",{day:started.day,answers:[1]})).status,400);
 const graded=await (await call("submit",{day:started.day,answers,score:999999})).json();assert.equal(graded.score,20);
 assert.equal((await call("submit",{day:started.day,answers})).status,409);
 assert.equal((await call("resume")).status,409);
 const board=await (await call("list")).json();assert.equal(board.rows.length,1);assert.equal(board.rows[0].score,20);assert.equal(board.rows[0].uid,undefined);
 assert.equal((await call("delete")).status,200);assert.equal((await (await call("list")).json()).rows.length,0);assert.equal((await call("start",{consent:true})).status,409);
 assert.equal((await call("resume")).status,409);
 }finally{db.close()}
});

test("oversized and malformed ranking submissions are rejected before querying storage",async()=>{const e={RANKINGS_ENABLED:"true",BILLING_DB:{prepare(){throw Error("Unexpected query")}}};for(const body of ["not JSON","x".repeat(4097),"null","[]","true","42","\"text\"","{}"]){const r=await leaderboard(new Request("https://example.invalid",{method:"POST",body}),e,{uid:"u"},"submit");assert.ok([400,413].includes(r.status));}});
