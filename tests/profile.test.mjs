import test from "node:test";import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";import {readFileSync} from "node:fs";
import {profile,forgetProfile} from "../worker/profile.mjs";import {leaderboard} from "../worker/leaderboard.mjs";import {UNIVERSITIES} from "../worker/universities.mjs";import {CRESTS} from "../worker/university-crests.mjs";import {existsSync} from "node:fs";
const d1=db=>({prepare(sql){const run=args=>{const s=db.prepare(sql);return{async first(){return s.get(...args)||null},async all(){return{results:s.all(...args)}},async run(){return{meta:{changes:Number(s.run(...args).changes)}}}}};return{bind:(...a)=>run(a),...run([])}}});
test("every crest entry is a known university with an image file",()=>{
 for(const [id,[w,h]] of Object.entries(CRESTS)){assert.ok(UNIVERSITIES.some(u=>u[0]===id),id);assert.ok(existsSync(new URL("../logos/universities/"+id+"."+(CRESTS[id][3]||"webp"),import.meta.url)),id);assert.ok(w>0&&h===192||w===576,id);}
});
test("university list has unique ids and short badges",()=>{
 const ids=UNIVERSITIES.map(x=>x[0]);assert.equal(new Set(ids).size,ids.length);
 for(const [id,short,name] of UNIVERSITIES){assert.match(id,/^[a-z0-9-]+$/);assert.ok(short.length<=11,short);assert.ok(name.length>0);}
});
test("university badge: optional, validated, shown on the leaderboard without uids, removed on deletion",async()=>{
 const db=new DatabaseSync(":memory:");db.exec(readFileSync(new URL("../migrations/0003_rankings.sql",import.meta.url),"utf8"));
 const env={RANKINGS_ENABLED:"true",BILLING_DB:d1(db)},a={uid:"fixture-a"},b={uid:"fixture-b"};
 const call=(fn,action,body,u)=>fn(new Request("https://test.invalid/x",{method:"POST",body:JSON.stringify(body||{})}),env,u,action).then(async r=>({status:r.status,body:await r.json()}));
 let r=await call(profile,"get",{},a);assert.equal(r.status,200);assert.equal(r.body.university,null);assert.ok(r.body.options.length>100);
 assert.equal((await call(profile,"set",{university:"not-a-uni"},a)).status,400);
 assert.equal((await call(profile,"set",{university:{id:"ucl"}},a)).status,400);
 assert.equal((await call(profile,"set",{university:"imperial"},a)).body.university,"imperial");
 assert.equal((await call(profile,"get",{},a)).body.university,"imperial");
 assert.equal((await call(profile,"get",{},b)).body.university,null);
 const now=Date.now(),day=Math.floor(now/86400000);
 db.prepare("INSERT INTO ranked_attempts(uid,day,alias,started_at,questions,score,correct,wrong,elapsed_ms,submitted_at) VALUES(?,?,?,?,?,?,?,?,?,?)").run("fixture-a",day,"Trader-aaaa",now,"[]",10,10,0,30000,now);
 db.prepare("INSERT INTO ranked_attempts(uid,day,alias,started_at,questions,score,correct,wrong,elapsed_ms,submitted_at) VALUES(?,?,?,?,?,?,?,?,?,?)").run("fixture-b",day,"Trader-bbbb",now,"[]",8,8,0,30000,now);
 r=await call(leaderboard,"list",{},b);
 assert.deepEqual(r.body.rows.map(x=>[x.alias,x.university?.short??null]),[["Trader-aaaa","Imperial"],["Trader-bbbb",null]]);
 assert.ok(!JSON.stringify(r.body.rows).includes("fixture-"));
 assert.deepEqual(r.body.rows[0].university.crest?.slice(0,2).length,2);
 assert.equal((await call(profile,"set",{university:null},a)).body.university,null);
 r=await call(leaderboard,"list",{},b);assert.equal(r.body.rows[0].university,null);
 await call(profile,"set",{university:"lse"},a);await forgetProfile(env.BILLING_DB,"fixture-a");
 assert.equal((await call(profile,"get",{},a)).body.university,null);
});
