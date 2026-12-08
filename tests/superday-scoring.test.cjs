const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"../src/assessment-scoring.js"),"utf8");
const {superdayRoundScore:round,superdayOverallScore:overall}=new Function(src+";return {superdayRoundScore,superdayOverallScore}")();
test("math speed and mistakes matter; difficulty caps scores",()=>{
 assert.equal(round("math",{correct:20,total:20,wrong:0},"Hard"),100);
 assert.equal(round("math",{correct:20,total:20,wrong:0},"Medium"),85);
 assert.equal(round("math",{correct:20,total:20,wrong:0},"Easy"),65);
 assert.ok(round("math",{correct:17,total:18,wrong:1},"Hard")<80);
 assert.ok(round("math",{correct:10,total:10,wrong:0},"Hard")<=50);
});
test("probability penalises incorrect and omitted questions",()=>{
 assert.equal(round("prob",{correct:5,total:5,wrong:0},"Hard"),100);
 assert.ok(round("prob",{correct:4,total:5,wrong:1},"Hard")<65);
 assert.ok(round("prob",{correct:1,total:1,wrong:0},"Hard")<15);
});
test("lucky profits cannot compensate for quote error or missed quotes",()=>{
 const base={quoteErr:0,quotes:8,miss:0};
 assert.equal(round("mm",{...base,pnl:-10},"Hard"),100);
 assert.equal(round("mm",{...base,pnl:10},"Hard"),100);
 assert.equal(round("mm",{...base,quoteErr:2,pnl:100},"Hard"),0);
 assert.equal(round("news",{...base,miss:4,pnl:100},"Hard"),25);
 assert.equal(round("mm",{quoteErr:null,quotes:8,miss:8,pnl:100},"Hard"),0);
});
test("weak rounds cap the overall score and missing rounds cannot be ignored",()=>{
 const stages=[{id:"math",s:100},{id:"prob",s:100},{id:"mm",s:100},{id:"news",s:100}];
 assert.equal(overall(stages),100);
 assert.equal(overall(stages.slice(0,3)),49);
 assert.equal(overall(stages.map((x,i)=>({...x,s:i===3?40:100}))),64);
});
