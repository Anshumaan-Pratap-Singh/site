import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {roleFitReview,roleFitStatus,roleFitHistory,roleFitResult,roleFitDelete,roleFitForget,roleFitSaveDocs,roleFitDoc,KEEP,shapeReview,blankInventedNumbers,keywords,aiRequest} from "../worker/role-fit.mjs";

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
    {doc:"cv",criterion:"impact",quote:"Students improved their grades.",rewrite:"Raised grades of 15 students by 12 %.",why:"Impact"},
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
  assert.equal(r.lines[0].rewrite,"Raised grades of [number] students by [x]%.");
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
test("enforces 5 quick and 2 deep reviews per subscriber per day and refunds failures",async()=>{
  const {e,calls}=env();const efforts=[];const run=e.AI.run;e.AI.run=async(m,req)=>{efforts.push(req.reasoning.effort);return run(m,req);};
  for(let i=0;i<5;i++){const r=await roleFitReview(e,user,{...body,role:"Graduate Trader "+i},0);assert.equal(r.remaining,4-i);assert.equal(r.depth,"quick");assert.deepEqual(r.left,{deep:2,quick:4-i});}
  await assert.rejects(roleFitReview(e,user,{...body,role:"Graduate Trader X"},0),x=>x.status===429&&/quick/.test(x.message));
  for(let i=0;i<2;i++){const r=await roleFitReview(e,user,{...body,role:"Graduate Trader "+i,depth:"deep"},0);assert.equal(r.remaining,1-i);assert.equal(r.depth,"deep");}
  await assert.rejects(roleFitReview(e,user,{...body,role:"Graduate Trader Y",depth:"deep"},0),x=>x.status===429&&/deep/.test(x.message));
  assert.equal(calls(),7);
  assert.deepEqual(efforts,["low","low","low","low","low","medium","medium"]);
  const s=await roleFitStatus(e,user.uid,0);assert.equal(s.deep.remaining,0);assert.equal(s.quick.remaining,0);assert.equal(s.remaining,0);
  const next=await roleFitStatus(e,user.uid,86400000);assert.equal(next.remaining,7);assert.equal(next.deep.limit,2);assert.equal(next.quick.limit,5);
  const bad=env({AI:{run:async()=>{throw Error("down");}}});
  await assert.rejects(roleFitReview(bad.e,user,{...body,depth:"deep"},0),x=>x.status===502);
  assert.equal((await roleFitStatus(bad.e,user.uid,0)).deep.remaining,2);
});
test("deep and quick answers are cached separately",async()=>{
  const {e,calls}=env();
  const q=await roleFitReview(e,user,body,0),d=await roleFitReview(e,user,{...body,depth:"deep"},1);
  assert.equal(calls(),2);assert.notEqual(q.id,d.id);
  const again=await roleFitReview(e,user,{...body,depth:"deep"},2);
  assert.equal(again.cached,true);assert.equal(again.id,d.id);assert.equal(calls(),2);
});
test("deep reviews stop before quick ones as the neuron budget runs down",async()=>{
  const {e}=env({ROLE_FIT_NEURON_BUDGET:"1300"});
  await roleFitReview(e,{uid:"a"},body,0);
  const s=await roleFitStatus(e,"b",0);assert.equal(s.deep.available,false);assert.equal(s.quick.available,true);assert.equal(s.busy,false);
  await assert.rejects(roleFitReview(e,{uid:"b"},{...body,depth:"deep"},0),x=>x.status===503&&/quick review/.test(x.message));
  await roleFitReview(e,{uid:"b"},body,0);
});
test("stops everyone once the daily neuron budget is near",async()=>{
  const {e}=env({ROLE_FIT_NEURON_BUDGET:"1000"});
  await roleFitReview(e,{uid:"a"},body,0);await roleFitReview(e,{uid:"b"},body,0);await roleFitReview(e,{uid:"c"},body,0);
  await assert.rejects(roleFitReview(e,{uid:"d"},body,0),x=>x.status===503);
});
test("rejects missing inputs before spending anything",async()=>{
  const {e,calls}=env();
  await assert.rejects(roleFitReview(e,user,{...body,role:""},0),x=>x.status===400);
  await assert.rejects(roleFitReview(e,user,{...body,cv:{text:"too short"}},0),x=>x.status===400);
  await assert.rejects(roleFitReview(e,user,{...body,cv:{pdf:btoa("not a pdf at all")}},0),x=>x.status===400);
  assert.equal(calls(),0);
  assert.equal((await roleFitStatus(e,user.uid,0)).remaining,7);
});
test("reads PDF text through Workers AI markdown conversion",async()=>{
  const {e}=env();
  const r=await roleFitReview(e,user,{...body,cv:{pdf:btoa("%PDF-1.4 fake")}},0);
  assert.ok(r.overall>=0);
});
test("saves only the review, lists past results per person and deletes them",async()=>{
  const {e,db}=env({ROLE_FIT_QUICK_LIMIT:"100"});
  const a=await roleFitReview(e,user,{...body,firmId:"optiver"},1000);
  await roleFitReview(e,{uid:"other"},body,2000);
  assert.match(a.id,/^[0-9a-f-]{36}$/);
  const stored=db.db.prepare("SELECT meta,result FROM role_fit_reviews WHERE id=?").get(a.id);
  assert.ok(!stored.result.includes("University of Warwick, BSc")&&!stored.meta.includes("Make markets"),"documents and job ad are not stored");
  const h=await roleFitHistory(e,user.uid);
  assert.equal(h.items.length,1);
  assert.deepEqual({...h.items[0],id:0},{id:0,at:1000,role:"Graduate Trader",company:"Optiver",level:"graduate",office:"",firmId:"optiver",depth:"quick",overall:a.overall,cv:a.cv.score,letter:a.letter.score});
  const r=await roleFitResult(e,user.uid,{id:a.id});
  assert.equal(r.overall,a.overall);assert.equal(r.meta.company,"Optiver");
  await assert.rejects(roleFitResult(e,"other",{id:a.id}),x=>x.status===404);
  await roleFitDelete(e,"other",{id:a.id});
  assert.equal((await roleFitHistory(e,user.uid)).items.length,1,"another person cannot delete it");
  await roleFitDelete(e,user.uid,{id:a.id});
  assert.equal((await roleFitHistory(e,user.uid)).items.length,0);
  for(let i=0;i<KEEP+3;i++)await roleFitReview(e,user,{...body,role:"Graduate Trader "+i},5000+i);
  const kept=(await roleFitHistory(e,user.uid)).items;
  assert.equal(kept.length,KEEP);assert.equal(kept[0].at,5000+KEEP+2);
  await roleFitForget(db,user.uid);
  assert.equal((await roleFitHistory(e,user.uid)).items.length,0);
  assert.equal((await roleFitHistory(e,"other")).items.length,1);
  assert.equal((await roleFitStatus(e,user.uid,5000)).quick.remaining,100);
});
test("quotes still match when the model swaps in non-breaking or Unicode hyphens",()=>{
  const cv="- Built a Python backtesting framework for trend-following and RSI\nmean-reversion strategies across ten US equities";
  const raw={...MODEL,letter:undefined,crosschecks:undefined,lines:[{doc:"cv",criterion:"code",quote:"Built a Python backtesting framework for trend‑following and RSI mean‑reversion strategies",rewrite:"Built a Python backtester for two strategies",why:"w"}]};
  assert.equal(shapeReview(raw,{...body,cv,letter:""}).lines.length,1);
});
test("spring weeks and investing roles are not weighted like a developer screen",async()=>{
  const {cvWeights}=await import("../worker/role-fit.mjs");
  const insight=cvWeights("Insight Programme","spring","Discretionary Investing and Strategy");
  assert.equal(insight.code,10);assert.equal(insight.fit,30);
  assert.equal(cvWeights("Software Engineer","spring").code,25);
  const x={...body,level:"spring",cv:CV,letter:"",cvFacts:{}};
  assert.ok(aiRequest(x).instructions.includes("SPRING WEEK")&&!aiRequest(x).instructions.includes("LEVEL_BAR"));
  assert.ok(aiRequest({...x,level:"graduate"}).instructions.includes("GRADUATE"));
});
test("identical inputs return the saved review without spending a review",async()=>{
  const {e,calls}=env({ROLE_FIT_QUICK_LIMIT:"2"});
  const a=await roleFitReview(e,user,body,0);
  const b=await roleFitReview(e,user,{...body,role:"graduate trader ",cv:{text:CV+"\n"}},10);
  assert.equal(calls(),1);assert.equal(b.cached,true);assert.equal(b.id,a.id);assert.equal(b.overall,a.overall);
  assert.equal(b.remaining,1);
  await roleFitReview(e,user,{...body,jobAd:body.jobAd+" C++ a plus."},20);
  assert.equal(calls(),2);
  const again=await roleFitReview(e,user,body,30);
  assert.equal(again.cached,true,"cached answers are free even at the daily limit");
  assert.equal((await roleFitHistory(e,user.uid)).items.length,2);
  const other=await roleFitReview(e,{uid:"u2"},body,40);
  assert.ok(!other.cached,"never shared between people");
});
test("formatting is scored from measured facts, not the model, and layout advice is dropped",async()=>{
  const {formatScore,pdfPages}=await import("../worker/role-fit.mjs");
  assert.equal(formatScore({words:475,bullets:29,bulletsWithNumbers:16},1,"spring").score,9);
  assert.ok(formatScore({words:1100,bullets:30,bulletsWithNumbers:3},3,"spring").score<=3);
  assert.equal(pdfPages(new TextEncoder().encode("%PDF-1.4 1 0 obj <</Type /Pages /Kids [2 0 R]>> 2 0 obj <</Type /Page>> 3 0 obj <</Type/Page>>")),2);
  const cv="Alex Chen+44 7380 615158 | alex@uni.ac.uk | linkedin.com/in/alex\n"+CV;
  const raw={...MODEL,letter:undefined,crosschecks:undefined,cv:MODEL.cv.map(c=>c.id==="format"?{...c,score:1}:c),
    fixes:["Quantify the competition result as a percentile.","Fix the header spacing.","Add one investing project."],
    lines:[{doc:"cv",criterion:"format",quote:"Alex Chen+44 7380 615158 | alex@uni.ac.uk",rewrite:"Alex Chen | +44 7380 615158",why:"w"},
      {doc:"cv",criterion:"comps",quote:"Helped run the university trading society's mock trading competition.",rewrite:"Placed in the top [x]% of the society competition",why:"w"},
      {doc:"cv",criterion:"impact",quote:"Students improved their grades.",rewrite:"Raised grades of [number] students.",why:"w"}]};
  const r=shapeReview(raw,{...body,level:"spring",cv,letter:"",cvFacts:{words:475,bullets:29,bulletsWithNumbers:16},cvPages:1});
  assert.equal(r.cv.criteria.find(c=>c.id==="format").score,9,"model's format score is ignored");
  assert.deepEqual(r.lines.map(l=>l.quote),["Students improved their grades."]);
  assert.deepEqual(r.fixes,["Add one investing project."]);
  assert.ok(!aiRequest({...body,cv,letter:"",cvFacts:{}}).input.includes("format = "));
});

test("a PDF read with pdf.js is scored on its real layout and read in column order",async()=>{
  const {cleanLayout,layoutText,formatScore,docFacts}=await import("../worker/role-fit.mjs");
  const {readPdfLayout}=await import("../role-fit-pdf.mjs");
  const lib=await import("../pdfjs/pdf.min.mjs");
  lib.GlobalWorkerOptions.workerSrc=new URL("../pdfjs/pdf.worker.min.mjs",import.meta.url).href;
  const fs=await import("node:fs");
  const read=async name=>cleanLayout(await readPdfLayout(lib,new Uint8Array(fs.readFileSync(new URL("./fixtures/role-fit/"+name+".pdf",import.meta.url)))));
  const score=L=>formatScore(docFacts(layoutText(L)),null,"spring",L);
  const clean=await read("clean"),cramped=await read("cramped"),twocol=await read("twocol");
  const c=score(clean);assert.ok(c.score>=8.5,c.reason);assert.match(c.reason,/1 page/);assert.equal(c.measured.families,1);
  const k=score(cramped);assert.ok(k.score<=5,k.reason);assert.match(k.reason,/too small/);assert.match(k.reason,/cramped/);assert.match(k.reason,/3 typefaces/);
  const t=score(twocol);assert.ok(t.measured.columns);assert.match(t.reason,/two columns/);
  const text=layoutText(twocol);assert.ok(text.indexOf("Education")<text.indexOf("Projects"),"left column first");
  // The same file always gets the same score.
  assert.deepEqual(score(await read("clean")),c);
});
test("a review with a browser-read layout uses its text, not Workers AI conversion",async()=>{
  const {e}=env({});let converted=0;e.AI.toMarkdown=async()=>{converted++;return {format:"text",data:CV};};
  const lines=CV.split("\n").filter(Boolean).map((t,i)=>({y:60+i*13,size:10.5,font:0,segs:[{x0:50,x1:50+t.length*5,t}]}));
  const r=await roleFitReview(e,user,{...body,cv:{layout:{numPages:1,fonts:["ABCDEF+CMR10"],pages:[{w:595,h:842,lines}]}}},0);
  assert.equal(converted,0);const f=r.cv.criteria.find(x=>x.id==="format");assert.ok(/page/.test(f.reason)&&f.score>0,f.reason);
  await assert.rejects(roleFitReview(e,user,{...body,cv:{layout:{pages:"nope"}}},0),x=>x.status===422);
});
test("fix and recheck: scores edited text against the earlier review, keeps formatting, counts unless identical",async()=>{
  const {e,db,calls}=env();
  const first=await roleFitReview(e,user,body,0);
  assert.equal(first.docs.cv.includes("Students improved their grades."),true,"extracted text comes back for editing");
  const saved=db.db.prepare("SELECT result FROM role_fit_reviews WHERE id=?").get(first.id).result;
  assert.ok(!saved.includes("Students improved their grades")||JSON.parse(saved).lines.some(l=>l.quote==="Students improved their grades."),"only quotes are stored, not the documents");
  assert.equal(JSON.parse(saved).docs,undefined);
  const edited=first.docs.cv.replace("Students improved their grades.","Tutored 15 students, raising grades by 12%.");
  const again=await roleFitReview(e,user,{...body,cv:{text:edited},letter:{text:first.docs.letter},recheckOf:first.id},0);
  assert.equal(again.prev.overall,first.overall);assert.equal(again.prev.id,first.id);
  assert.equal(again.cv.criteria.find(c=>c.id==="format").score,first.cv.criteria.find(c=>c.id==="format").score);
  assert.equal(again.remaining,first.remaining-1);assert.equal(calls(),2);
  const same=await roleFitReview(e,user,{...body,cv:{text:edited},letter:{text:first.docs.letter},recheckOf:first.id},0);
  assert.equal(same.cached,true);assert.equal(same.remaining,again.remaining);assert.equal(calls(),2);
  await assert.rejects(roleFitReview(e,{uid:"someone-else"},{...body,recheckOf:first.id},0),x=>x.status===404);
  await assert.rejects(roleFitReview(e,user,{...body,recheckOf:"nope"},0),x=>x.status===400);
});
test("line by line is exhaustive: keeps every distinct weak line the model lists, once",()=>{
  const many=Array.from({length:40},(_,i)=>"Bullet number "+i+" describes a task without any result.");
  const cv="Sam Lee\nEXPERIENCE\n"+many.join("\n");
  const raw={...MODEL,lines:[...many,many[0]].map(q=>({doc:"cv",criterion:"impact",quote:q,rewrite:q.replace("without any result","with a [x]% result"),why:"w"}))};
  const r=shapeReview(raw,{...body,cv,letter:""});
  assert.equal(r.lines.length,40);
  assert.match(aiRequest({...body,cv,letter:"",cvFacts:{}}).instructions,/EACH line listed under LINES TO REVIEW/);
});
test("recheck: rewrites already taken aren't flagged again, and the model is anchored on its earlier scores",async()=>{
  const {e}=env();
  const first=await roleFitReview(e,user,body,0);
  const rewrite="Raised grades of 15 students by 12%.";
  const edited=first.docs.cv.replace("Students improved their grades.",rewrite);
  // The model now quotes the rewritten line again and marks impact lower than before.
  const worse={...MODEL,cv:MODEL.cv.map(c=>c.id==="impact"?{...c,score:2}:c),lines:[{doc:"cv",criterion:"impact",quote:rewrite,rewrite:"Raised grades of 15 students weekly by 12%.",why:"w"},{doc:"cv",criterion:"fit",quote:"Helped run the university trading society's mock trading competition.",rewrite:"Co-ran the society's mock market-making competition.",why:"w"}]};
  let seen="";e.AI.run=async(m,req)=>{seen=req.input;return {output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(worse)}]}],usage:{neurons:100}};};
  const re={...body,cv:{text:edited},letter:{text:first.docs.letter},recheckOf:first.id,base:first.docs,applied:[{doc:"cv",text:rewrite}]};
  const again=await roleFitReview(e,user,re,0);
  assert.match(seen,/RECHECK/);assert.ok(seen.includes(rewrite),"the model is told which lines were already rewritten");
  assert.deepEqual(again.lines.map(l=>l.quote),["Helped run the university trading society's mock trading competition."]);
  // Scores are the model's own (no clamp); the model is anchored on its earlier scores and told only flagged lines changed.
  assert.equal(again.cv.criteria.find(c=>c.id==="impact").score,2);
  assert.match(seen,/"cv:impact":3/);assert.match(seen,/changed only lines you flagged/);
  const cut=first.docs.cv.replace("Python, Excel, LaTeX.","").replace("Students improved their grades.",rewrite);
  await roleFitReview(e,user,{...re,cv:{text:cut}},0);
  assert.doesNotMatch(seen,/changed only lines you flagged/);
});
test("a line list cut off by the output limit keeps its complete lines",async()=>{
  const {parseReview}=await import("../worker/role-fit.mjs");
  const full=JSON.stringify(MODEL),cut=full.slice(0,full.lastIndexOf('{"doc":"letter"')+20);
  const r=parseReview(cut);assert.equal(r.lines.length,2);assert.equal(r.cv.length,6);
  assert.throws(()=>parseReview('{"verdict":"x","cv":['));
});
test("lines are numbered for the model, wrapped PDF lines are joined, and numbers map back to the text",async()=>{
  const {docUnits}=await import("../worker/role-fit.mjs");
  const cv="Alex\nEXPERIENCE\nSelected as one of three first-years; networked with traders on market\nmaking\nActivities: Robotics Club, Debate Club,\nModel UN\nStrategies ranged from -24.3% to -77.4%";
  assert.deepEqual(docUnits(cv,false),["Alex","EXPERIENCE","Selected as one of three first-years; networked with traders on market making","Activities: Robotics Club, Debate Club, Model UN","Strategies ranged from -24.3% to -77.4%"]);
  assert.deepEqual(docUnits("Dear team,\nI love markets. I led a society!",true),["Dear team,","I love markets.","I led a society!"]);
  assert.match(aiRequest({...body,cv,letter:"",cvFacts:{}}).input,/\[3\] Selected as one of three/);
  const raw={...MODEL,lines:[{doc:"cv",n:3,criterion:"fit",rewrite:"Selected as one of 3 of [number] first-years; discussed market making with traders.",why:"w"},{doc:"cv",n:99,criterion:"fit",rewrite:"x y z",why:"w"}]};
  const r=shapeReview(raw,{...body,cv,letter:""});
  assert.deepEqual(r.lines.map(l=>l.quote),["Selected as one of three first-years; networked with traders on market making"]);
});
test("every content line is put to the model for review; kept lines are dropped",async()=>{
  const {reviewable}=await import("../worker/role-fit.mjs");
  const cv="Alex Example\nalex@example.ac.uk | +44 7000 000000\nEDUCATION\nUniversity of Warwick | Coventry, UK\nSept. 2026\nRelevant modules: Probability, Statistics\nBuilt a Python backtester for ten US equities";
  assert.deepEqual(reviewable(cv,false),[6,7]);
  assert.match(aiRequest({...body,cv,letter:"",cvFacts:{}}).input,/LINES TO REVIEW \(cv\): 6, 7/);
  const raw={...MODEL,lines:[{doc:"cv",n:6,keep:true},{doc:"cv",n:7,criterion:"code",rewrite:"Built a Python backtester, covering ten US equities.",why:"w"}]};
  assert.deepEqual(shapeReview(raw,{...body,cv,letter:""}).lines.map(l=>l.quote),["Built a Python backtester for ten US equities"]);
});
test("rewrites that add facts the documents don't contain are dropped, and the name line is never rewritten",async()=>{
  const {inventsFacts}=await import("../worker/role-fit.mjs");
  const src="Anshumaan Singh\nBachelor of Science in Mathematics and Statistics | Sept. 2026 – July 2029\nRelevant modules: Probability, Linear Algebra\nDa Vinci Trading Insight Programme\nSelected as one of three first-years in a cohort of 45+; networked with traders on market making\nBuilt an Excel pension model for three income brackets, estimating lifetime savings targets of £750k–£1.3M\nStudents improved their grades after weekly tutoring sessions I ran in probability and statistics.";
  for(const r of ["BSc Mathematics and Statistics (expected [number]:1), Sep 2026 – Jul 2029","Relevant modules (Grade A/A*): Probability, Linear Algebra",
    "Selected as 1 of 3 first-year participants (out of 45+) in Da Vinci Trading Insight Programme; completed market-making case study",
    "Built Excel pension model for three income brackets, projecting lifetime savings £750k–£1.3M (accuracy improved by [x]%)",
    "Selected as one of three first-years at Goldman Sachs"])assert.equal(inventsFacts(r,"",src),true,r);
  for(const r of ["Tutored [number] students weekly in probability and statistics, raising average grades by [x]%.",
    "Selected as one of three first-years from a cohort of 45+ for the Da Vinci Trading Insight Programme; networked with traders on market making"])assert.equal(inventsFacts(r,"",src),false,r);
  const raw={...MODEL,letter:undefined,crosschecks:undefined,lines:[{doc:"cv",n:1,criterion:"fit",rewrite:"Anshumaan Singh – Aspiring Quantitative Trader",why:"w"},{doc:"cv",n:3,criterion:"quant",rewrite:"Relevant modules (Grade A/A*): Probability, Linear Algebra",why:"w"},{doc:"cv",n:5,criterion:"fit",keep:true,why:"Selective programme with the cohort size stated"},{doc:"cv",n:7,criterion:"impact",rewrite:"Tutored [number] students weekly in probability and statistics, raising average grades by [x]%.",why:"w"}]};
  assert.deepEqual(shapeReview(raw,{...body,cv:src,letter:""}).lines.map(l=>(l.keep?"keep: ":"")+l.quote),["keep: Selected as one of three first-years in a cohort of 45+; networked with traders on market making","Students improved their grades after weekly tutoring sessions I ran in probability and statistics."]);
  const {reviewable}=await import("../worker/role-fit.mjs");assert.ok(!reviewable(src,false).includes(1)&&!reviewable(src,false).includes(4));
});
test("each firm is read the way its own screen reads a CV",async()=>{
  const {recruiterProfile,roleFamily,firmType,detectSignals}=await import("../worker/role-fit-firms.mjs");
  const {weightsFor,stripPercentiles}=await import("../worker/role-fit.mjs");
  assert.equal(firmType("optiver"),"mm");assert.equal(firmType("goldman"),"bank");assert.equal(firmType("gresearch"),"quantfund");
  assert.equal(firmType("","Acme Capital","We are a leading options market maker"),"mm");
  assert.equal(firmType("","Some Co",""),"general");
  assert.equal(roleFamily("Quantitative Researcher"),"research");assert.equal(roleFamily("Software Engineer"),"dev");
  assert.equal(roleFamily("Investment Banking Spring Week"),"business");assert.equal(roleFamily("Quant Trader Intern"),"trader");
  const p=recruiterProfile("optiver","Optiver","Trading Spring Insight","");
  assert.match(p.note,/mental arithmetic/);assert.equal(p.type,"mm");
  // A bank's IBD screen weighs motivation and achievements over code.
  const w=weightsFor({firmId:"goldman",company:"Goldman Sachs",role:"Investment Banking Analyst",level:"internship",jobAd:""});
  assert.equal(Object.values(w).reduce((a,b)=>a+b,0),100);assert.ok(w.fit>=w.quant&&w.code<=5);
  const prompt=aiRequest({...body,firmId:"sig",company:"SIG (Susquehanna)",cv:CV,letter:"",cvFacts:{}});
  assert.match(prompt.input,/HOW THIS FIRM'S SCREEN READS A CV/);assert.match(prompt.input,/poker/);assert.match(prompt.input,/EVIDENCE DETECTED/);
  assert.deepEqual(detectSignals("A-levels: Maths (A*). Placed 3rd of 40 in the IMC Prosperity trading challenge. Python. Captain of chess team."),["grades","trading, quant or investment competition","strategy games","programming","leadership","results stated"]);
  assert.equal(stripPercentiles("Selected as 1 of 3 first-years (top 7% of 45+) for the programme"),"Selected as 1 of 3 first-years for the programme");
  assert.equal(stripPercentiles("BSc Maths (predicted First, top [x]% cohort)"),"BSc Maths (predicted First)");
});
test("the recruiter's call, first read, red flags and missing evidence are returned and kept consistent with the score",()=>{
  const raw={...MODEL,call:"invite",call_reason:"Strong maths.",skim:"A* maths stands out.",flags:["No grades for the degree","Uses a different font size per section"],missing:["A ranked competition result"]};
  const r=shapeReview(raw,{...body,cv:CV,letter:""});
  assert.equal(r.call,"borderline","an invite with a low score is downgraded");
  assert.equal(r.skim,"A* maths stands out.");assert.deepEqual(r.flags,["No grades for the degree"]);assert.deepEqual(r.missing,["A ranked competition result"]);
  assert.equal(shapeReview({...MODEL},{...body,cv:CV,letter:""}).call,"reject");
});
test("advice never points at line numbers, and no-change rewrites become lines to keep",()=>{
  const cv="Sam Lee\nEXPERIENCE\nBuilt a Python backtester for ten US equities\nPlaced 19th of 40 teams in the society quant competition";
  const raw={...MODEL,fixes:["Line 4: add the field size","Quantify the backtester (line 3)"],lines:[{doc:"cv",n:3,criterion:"code",rewrite:"Built a Python backtester for ten US equities.",why:"No change needed"},{doc:"cv",n:4,criterion:"comps",rewrite:"Placed 19th of 40 teams (top 48%) in the society quant competition, as first-years",why:"w"}]};
  const r=shapeReview(raw,{...body,cv,letter:""});
  assert.deepEqual(r.fixes,["add the field size","Quantify the backtester"]);
  // "No change needed" is shown as a line to keep, not as a rewrite.
  assert.deepEqual(r.lines.map(l=>l.keep?"keep":l.rewrite),["keep","Placed 19th of 40 teams in the society quant competition, as first-years"]);
  assert.match(aiRequest({...body,cv,letter:"",cvFacts:{},effort:"medium"}).reasoning.effort,/medium/);
});

test("waiting-screen tips come from the firm's screen profile and need no AI",async()=>{
  const {roleFitTips}=await import("../worker/role-fit.mjs");
  const capula=roleFitTips({firmId:"capula",company:"Capula",role:"Insight Programme"});
  assert.equal(capula.type,"macro");assert.equal(capula.tips.length,4);
  assert.ok(capula.tips.some(t=>/macro/i.test(t)));
  const optiver=roleFitTips({firmId:"optiver",company:"Optiver",role:"Trader"});
  assert.match(optiver.tips[0],/^Optiver/);
  const other=roleFitTips({firmId:"",company:"Acme Widgets",role:"Analyst"});
  assert.equal(other.type,"general");assert.ok(other.tips.length>=3);
  assert.ok(roleFitTips(null).tips.length>=3);
});

function bucket(){
  const m=new Map();
  return {m,
    put:async(k,v,o)=>{m.set(k,{bytes:new Uint8Array(v),...o});},
    head:async k=>m.has(k)?{size:m.get(k).bytes.length,httpMetadata:m.get(k).httpMetadata,customMetadata:m.get(k).customMetadata}:null,
    get:async k=>m.has(k)?{body:m.get(k).bytes,httpMetadata:m.get(k).httpMetadata,customMetadata:m.get(k).customMetadata}:null,
    delete:async k=>{for(const x of [].concat(k))m.delete(x);},
    list:async({prefix})=>({objects:[...m.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key})),truncated:false})};
}
test("saves the checked documents in R2 with the review, serves them only to their owner and deletes them with it",async()=>{
  const B=bucket(),{e,db}=env({ROLE_FIT_QUICK_LIMIT:"100",ROLE_FIT_DOCS:B});
  const a=await roleFitReview(e,user,body,1000);
  const pdf=btoa("%PDF-1.4 my cv");
  const s=await roleFitSaveDocs(e,user.uid,{id:a.id,cv:{name:"Anshumaan CV.pdf",type:"pdf",data:pdf},letter:{text:"Dear Capula, I would like to apply."}});
  assert.equal(s.files.cv.name,"Anshumaan CV.pdf");assert.equal(s.files.cv.type,"application/pdf");
  assert.equal(s.files.letter.name,"cover-letter.txt");assert.match(s.files.letter.type,/text\/plain/);
  assert.deepEqual(Object.keys((await roleFitResult(e,user.uid,{id:a.id})).files),["cv","letter"]);
  const res=await roleFitDoc(e,user.uid,{id:a.id,doc:"cv"});
  assert.equal(res.headers.get("content-type"),"application/pdf");assert.match(res.headers.get("content-disposition"),/attachment; filename="Anshumaan CV.pdf"/);
  assert.equal(new TextDecoder().decode(await new Response(res.body).arrayBuffer()),"%PDF-1.4 my cv");
  await assert.rejects(roleFitDoc(e,"other",{id:a.id,doc:"cv"}),x=>x.status===404);
  await assert.rejects(roleFitSaveDocs(e,"other",{id:a.id,cv:{text:"x"}}),x=>x.status===404);
  await assert.rejects(roleFitSaveDocs(e,user.uid,{id:a.id,cv:{name:"cv.pdf",type:"pdf",data:btoa("not a pdf")}}),x=>x.status===400);
  await assert.rejects(roleFitSaveDocs(e,user.uid,{id:a.id,cv:{name:"cv.pdf",type:"pdf",data:"A".repeat(3_000_000)}}),x=>x.status===413);
  // Saving again without a letter removes the old letter.
  const again=await roleFitSaveDocs(e,user.uid,{id:a.id,cv:{text:"pasted cv text"}});
  assert.equal(again.files.letter,null);assert.equal(again.files.cv.name,"cv.txt");
  await roleFitDelete(e,user.uid,{id:a.id});
  assert.equal(B.m.size,0,"deleting the review deletes its documents");
  // Dropping out of the newest 30 deletes them too.
  const first=await roleFitReview(e,user,{...body,role:"Graduate Trader first"},2000);
  await roleFitSaveDocs(e,user.uid,{id:first.id,cv:{text:"first cv"}});
  for(let i=0;i<KEEP;i++)await roleFitReview(e,user,{...body,role:"Graduate Trader "+i},3000+i);
  assert.ok(![...B.m.keys()].some(k=>k.includes(first.id)),"evicted review's documents are deleted");
  const last=(await roleFitHistory(e,user.uid)).items[0];
  await roleFitSaveDocs(e,user.uid,{id:last.id,cv:{text:"cv"}});
  const theirs=await roleFitReview(e,{uid:"other"},body,9000);await roleFitSaveDocs(e,"other",{id:theirs.id,cv:{text:"theirs"}});
  await roleFitForget(db,user.uid,B);
  assert.deepEqual([...B.m.keys()],["rf/other/"+theirs.id+"/cv"],"account deletion removes only that person's documents");
});
