const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"../app-orbital-v21.js"),"utf8");
const out=require("../scripts/improve-practice.cjs")(require("../scripts/optimise-coding.cjs")(require("../scripts/optimise-games.cjs")(src)));
const start=out.indexOf("const MIN=8,KEEP=32;"),end=out.indexOf("const tone = (v)",start);
assert.ok(start>=0&&end>start);
const factory=new Function("DAY","STAGES","stagePoints","clamp",out.slice(start,end)+"return {stageScore,firmScore};");
const DAY=86400000,now=Date.UTC(2026,11,1),clamp=x=>Math.max(0,Math.min(1,x));
const pts=Array.from({length:24},(_,i)=>({ts:now-i*DAY,q:.92,src:"x"+i%3})),S={x:{games:["a","b","c"]}};
test("readiness decays without fresh evidence",()=>{const a=factory(DAY,S,()=>pts,clamp);assert.equal(a.stageScore("x",{},now).score,92);assert.equal(a.stageScore("x",{},now+21*DAY).score,46);assert.equal(a.stageScore("x",{},now+91*DAY).score,null);});
test("repetition on one day cannot manufacture evidence",()=>{const a=factory(DAY,S,()=>Array.from({length:30},()=>({ts:now,q:1,src:"same"})),clamp);assert.equal(a.stageScore("x",{},now).score,null);});
test("weak core skill caps firm readiness",()=>{const a=factory(DAY,S,()=>pts,clamp);assert.ok(a.firmScore({w:{x:80,y:20}},{x:{score:100},y:{score:30}})<=54);});
test("expanding the bank does not dilute previous coding evidence",()=>{
 const a=factory(DAY,{code:{coding:true}},()=>[],clamp);
 const topics=["Data Structures","Order Books","Probability Simulation","Concurrency"];
 const coding=Array.from({length:12},(_,i)=>({id:"q"+i,topic:topics[i%4],difficulty:i%3===0?"Hard":"Medium"}));
 const progress={solvedC:Object.fromEntries(coding.map(q=>[q.id,now-1])),
   orbiCodingEvidence:Object.fromEntries(coding.map(q=>[q.id,{ts:now-1,lang:"Python",tests:12}]))};
 const before=a.stageScore("code",{coding,progress},now);
 const extra=Array.from({length:134},(_,i)=>({id:"new"+i,topic:topics[i%4],difficulty:"Easy"}));
 assert.deepEqual(a.stageScore("code",{coding:[...coding,...extra],progress},now),before);
 assert.deepEqual(a.stageScore("code",{coding:[...coding,...coding],progress},now),before);
 assert.ok(before.score>=40&&before.score<80);
});

test("breadth, difficulty and recent runner evidence improve the coding score",()=>{
 const a=factory(DAY,{code:{coding:true}},()=>[],clamp);
 const focused=Array.from({length:8},(_,i)=>({id:"q"+i,topic:"Data Structures",difficulty:"Medium"}));
 const diverse=focused.map((q,i)=>({...q,topic:["Data Structures","Concurrency","Order Books","Probability Simulation"][i%4]}));
 const progress={solvedC:Object.fromEntries(focused.map(q=>[q.id,now-1])),
   orbiCodingEvidence:Object.fromEntries(focused.map(q=>[q.id,{ts:now-1,lang:"C++",tests:12}]))};
 const score=(coding,at=now)=>a.stageScore("code",{coding,progress},at).score;
 assert.ok(score(diverse)>score(focused));
 assert.ok(score(diverse)>score(diverse,now+92*DAY));
 assert.ok(score(diverse.map(q=>({...q,difficulty:"Hard"})))>score(diverse));
});

test("readiness requires evidence across distinct days and penalises inconsistent results",()=>{
 const get=points=>factory(DAY,S,()=>points,clamp).stageScore("x",{},now).score;
 const singleDay=Array.from({length:8},(_,i)=>({ts:now,q:1,src:"x"+i}));
 assert.equal(get(singleDay),null);
 const perfect=pts.map(p=>({...p,q:1}));
 assert.equal(get(perfect),100);
 assert.ok(get(perfect.map((p,i)=>({...p,q:i%2?1:.5})))<75);
 assert.ok(get(perfect.slice(0,8))<65);
});
test("all required skills matter and weak core skills impose hard caps",()=>{
 const a=factory(DAY,S,()=>pts,clamp);
 assert.equal(a.firmScore({w:{x:60,y:40}},{x:{score:100},y:{score:100}}),100);
 assert.ok(a.firmScore({w:{x:80,y:20}},{x:{score:100},y:{score:55}})<=69);
 assert.ok(a.firmScore({w:{x:80,y:20}},{x:{score:100}})<=54);
});
