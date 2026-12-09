import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {roleFitReview,roleFitStatus,shapeReview,blankInventedNumbers,keywords,aiRequest} from "../worker/role-fit.mjs";

function d1(){
  const db=new DatabaseSync(":memory:");
  const stmt=(q,a=[])=>({run:async()=>db.prepare(q).run(...a),first:async()=>db.prepare(q).get(...a)??null,all:async()=>({results:db.prepare(q).all(...a)})});
  return {db,prepare:q=>({...stmt(q),bind:(...a)=>stmt(q,a)})};
}
const CV=`Alex Chen
EDUCATION
University of Warwick, BSc Mathematics, 2023-2026. Statistics (82%).
EXPERIENCE
- Helped run the university trading society's mock trading competition.
- Students improved their grades.
SKILLS
Python, Excel, LaTeX.`;
const LETTER=`Dear Hiring Team,
I am excited to apply to Optiver because it is a leading global trading firm and I love markets.
I led the Trading Society's mock trading competition, which taught me how to think quickly under pressure.`;
const MODEL={
  verdict:"Below the bar.",
  cv:[{id:"quant",score:4,reason:"r"},{id:"comps",score:5,reason:"r"},{id:"code",score:5,reason:"r"},{id:"impact",score:3,reason:"r"},{id:"fit",score:5,reason:"r"},{id:"format",score:6,reason:"r"}],
  letter:[{id:"firm",score:4,reason:"r"},{id:"role",score:5,reason:"r"},{id:"evidence",score:4,reason:"r"},{id:"ad",score:5,reason:"r"},{id:"structure",score:6,reason:"r"},{id:"tone",score:6,reason:"r"}],
  crosschecks:[{letter_quote:"I led the Trading Society's mock trading competition",cv_quote:"Helped run the university trading society's mock trading competition.",issue:"Overstates"},{letter_quote:"I founded a hedge fund",cv_quote:"Python, Excel, LaTeX.",issue:"Invented quote"}],
  fixes:["Quantify bullets."],
  lines:[
    {doc:"cv",criterion:"impact",quote:"Students improved their grades.",rewrite:"Tutored 15 students, raising grades by 12 %.",why:"Impact"},
    {doc:"cv",criterion:"impact",quote:"Won the Putnam competition outright.",rewrite:"x",why:"Not in the CV"},
    {doc:"letter",criterion:"firm",quote:"I am excited to apply to Optiver because it is a leading global trading firm",rewrite:"Optiver's options market making is the work I want to do.",why:"Specific"}
  ]
};
const body={role:"Graduate Trader",level:"graduate",company:"Optiver",jobAd:"Make markets in options using probability. Python a plus.",cv:{text:CV},letter:{text:LETTER}};
const user={uid:"u1"};

test("drops quotes that are not in the documents and blanks invented numbers",()=>{
  const r=shapeReview(MODEL,{...body,cv:CV,letter:LETTER});
  assert.equal(r.lines.length,2);
  assert.ok(r.lines.every(l=>!l.quote.includes("Putnam")));
  assert.equal(r.lines[0].rewrite,"Tutored [number] students, raising grades by [x]%.");
  assert.equal(r.crosschecks.length,1);
  assert.equal(r.overall,Math.round(r.cv.score*.7+r.letter.score*.3));
  assert.ok(r.cv.criteria.every(c=>c.score>=0&&c.score<=10));
});
test("numbers already in the documents are kept",()=>{
  assert.equal(blankInventedNumbers("Statistics 82% in 2026","Statistics (82%) 2023-2026"),"Statistics 82% in 2026");
});
test("CV-only review is not capped and uses the CV score",()=>{
  const r=shapeReview({...MODEL,letter:undefined,crosschecks:undefined},{...body,cv:CV,letter:""});
  assert.equal(r.letter,null);assert.equal(r.overall,r.cv.score);
});
test("keywords are found by code, not the model",()=>{
  const k=keywords("Options market making with Python and C++",CV);
  assert.deepEqual(k.map(x=>[x.term,x.present]),[["market making",false],["options",false],["Python",true],["C++",false]]);
});
test("request has no schema and keeps the letter fields only when a letter is sent",()=>{
  const x={...body,cv:CV,letter:"",cvFacts:{}};
  const plain=aiRequest(x),both=aiRequest({...x,letter:LETTER,letterFacts:{}});
  assert.ok(!plain.instructions.includes('"letter"')&&!plain.text&&!plain.instructions.includes("DOC"));
  assert.ok(both.instructions.includes('"crosschecks"')&&both.instructions.includes('"cv"|"letter"'));
});

function env(overrides={}){
  const db=d1();let calls=0;
  const AI={run:async(model,req)=>{calls++;assert.equal(model,"@cf/openai/gpt-oss-120b");assert.ok(req.input.includes("<cv>"));return {output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(MODEL)}]}],usage:{neurons:120}};},toMarkdown:async()=>({format:"text",data:CV})};
  return {e:{AI,BILLING_DB:db,...overrides},db,calls:()=>calls};
}
test("enforces 10 reviews per subscriber per day and refunds failures",async()=>{
  const {e,calls}=env();
  for(let i=0;i<10;i++){const r=await roleFitReview(e,user,body,0);assert.equal(r.remaining,9-i);}
  await assert.rejects(roleFitReview(e,user,body,0),x=>x.status===429);
  assert.equal(calls(),10);
  const next=await roleFitStatus(e,user.uid,86400000);assert.equal(next.remaining,10);
  const bad=env({AI:{run:async()=>{throw Error("down");}}});
  await assert.rejects(roleFitReview(bad.e,user,body,0),x=>x.status===502);
  assert.equal((await roleFitStatus(bad.e,user.uid,0)).remaining,10);
});
test("stops everyone once the daily neuron budget is near",async()=>{
  const {e}=env({ROLE_FIT_NEURON_BUDGET:"700"});
  await roleFitReview(e,{uid:"a"},body,0);await roleFitReview(e,{uid:"b"},body,0);await roleFitReview(e,{uid:"c"},body,0);
  await assert.rejects(roleFitReview(e,{uid:"d"},body,0),x=>x.status===503);
});
test("rejects missing inputs before spending anything",async()=>{
  const {e,calls}=env();
  await assert.rejects(roleFitReview(e,user,{...body,role:""},0),x=>x.status===400);
  await assert.rejects(roleFitReview(e,user,{...body,cv:{text:"too short"}},0),x=>x.status===400);
  await assert.rejects(roleFitReview(e,user,{...body,cv:{pdf:btoa("not a pdf at all")}},0),x=>x.status===400);
  assert.equal(calls(),0);
  assert.equal((await roleFitStatus(e,user.uid,0)).remaining,10);
});
test("reads PDF text through Workers AI markdown conversion",async()=>{
  const {e}=env();
  const r=await roleFitReview(e,user,{...body,cv:{pdf:btoa("%PDF-1.4 fake")}},0);
  assert.ok(r.overall>=0);
});
