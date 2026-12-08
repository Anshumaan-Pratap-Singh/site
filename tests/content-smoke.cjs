// Generated-content validation for every registered drill trainer.
// Loads the production build, exposes the trainer registry for this test only,
// then sweeps each generator over a fixed set of seeds and every preset/setting
// choice. It checks the generator's own internal consistency (no throws, finite
// numeric answers, distinct multiple-choice options with exactly one correct
// option, the stated answer accepted by the checker) and, for the probability
// families that carry a simulator, that a Monte Carlo estimate agrees with the
// stated answer. Seeds are fixed so a failure is reproducible.
const assert=require("node:assert/strict"),fs=require("node:fs");
const playwright=require("playwright"),browserType=playwright[process.env.ORBI_BROWSER||"chromium"];
const SEEDS=Number(process.env.ORBI_CONTENT_SEEDS||100);
// Custom-input trainers whose answer is a display string, not a value the checker parses.
const DISPLAY_ANSWERS=new Set(["pattern","likelihood","intervals","change"]);
(async()=>{
 const browser=await browserType.launch({headless:true});
 try{
  const page=await browser.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  let src=fs.readFileSync("_site/app-orbital-v21.js","utf8");
  const marker="var TIP_LEARN_DATA = ";
  assert.equal(src.split(marker).length,2,"Trainer registry marker moved; update content smoke");
  src=src.replace(marker,"window.__orbiContentProbe={trainers:TIP_TRAINERS,rng:jt};"+marker);
  await page.route("**/app-orbital-v21.js",r=>r.fulfill({body:src,contentType:"application/javascript"}));
  for(const f of ["cloud.js","auth.js"])await page.route("**/"+f,r=>r.fulfill({body:"",contentType:"application/javascript"}));
  await page.goto("http://127.0.0.1:8765/workspace/");
  await page.waitForFunction(()=>window.__orbiContentProbe&&window.__TIP_PROB);
  const report=await page.evaluate(({SEEDS,display})=>{
   const {trainers,rng}=window.__orbiContentProbe,out={};
   for(const [id,def] of Object.entries(trainers.DEFS)){
    const spec=def.spec;if(!spec||typeof spec.gen!=="function")continue;
    const sets=[];
    if(def.presets)sets.push(...Object.values(def.presets));
    if(Array.isArray(def.settings)){
     const base={};for(const f of def.settings){if(f.def!==undefined)base[f.key]=f.def;else if(f.choices)base[f.key]=f.choices[0].value;}
     sets.push(base);for(const f of def.settings)if(f.choices&&f.type!=="multi")for(const c of f.choices)sets.push({...base,[f.key]:c.value});
    }
    if(!sets.length)sets.push({});
    const problems=[];let generated=0;
    for(const s of sets)for(let seed=1;seed<=SEEDS;seed++){
     const r=rng(seed*7919),hist=[];
     for(let i=0;i<5;i++){
      let q;try{q=spec.gen(r,s,i,hist);}catch(e){problems.push("throws: "+e);break;}
      generated++;
      if(!q||q.text==null){problems.push("empty question");break;}
      const text=String(q.text).slice(0,140),ans=q.answer;
      if(typeof ans==="number"&&!Number.isFinite(ans))problems.push("non-finite answer: "+text);
      if(q.choices){
       const values=q.choices.map(c=>c&&typeof c==="object"&&"value" in c?c.value:c),keys=values.map(v=>JSON.stringify(v));
       if(new Set(keys).size!==keys.length)problems.push("duplicate options: "+text+" "+keys.join("|"));
       if(q.check){const ok=values.filter(v=>{try{return !!q.check(v);}catch{return false;}});if(ok.length!==1)problems.push(ok.length+" correct options: "+text+" "+keys.join("|"));}
      }else if(q.check&&!display.includes(id)){
       const forms=typeof ans==="number"?[String(ans)]:[ans,...String(ans).split(/\s*[≈=]\s*/),String(ans).toLowerCase()];
       if(!forms.some(v=>{try{return q.check(v)===true;}catch{return false;}}))problems.push("stated answer rejected: "+text+" => "+JSON.stringify(ans));
      }
      hist.push({text:q.text,kind:q.kind,answer:ans,given:ans,ok:true,ms:1000});
     }
    }
    out[id]={generated,problems:[...new Set(problems)].slice(0,5)};
   }
   // Independent Monte Carlo check of every probability family that has a simulator.
   const sims=[];let simulated=0;
   window.__TIP_PROB.forEach((family,fi)=>{for(let seed=1;seed<=6;seed++){
    const q=family(rng(seed*31+fi));if(!q||typeof q.sim!=="function")continue;simulated++;
    const N=20000;let s=0,s2=0;for(let i=0;i<N;i++){const x=q.sim();s+=x;s2+=x*x;}
    const m=s/N,sd=Math.sqrt(Math.max(s2/N-m*m,1e-12)),z=(m-q.a.v)/(sd/Math.sqrt(N));
    if(Math.abs(z)>6&&Math.abs(m-q.a.v)>1e-3)sims.push(q.kind+": stated "+q.a.s+" simulated "+m.toFixed(4));
   }});
   return {trainers:out,simulated,sims};
  },{SEEDS,display:[...DISPLAY_ANSWERS]});
  const failing=Object.entries(report.trainers).filter(([,v])=>v.problems.length);
  for(const [id,v] of failing)console.error(id,v.problems);
  assert.equal(failing.length,0,"Generated content problems in "+failing.map(([id])=>id).join(", "));
  assert.deepEqual(report.sims,[],"Probability answers disagree with simulation");
  assert.ok(report.simulated>=100,"Too few simulated probability questions: "+report.simulated);
  assert.ok(Object.keys(report.trainers).length>=20,"Trainer registry unexpectedly small");
  assert.deepEqual(errors,[]);
  const total=Object.values(report.trainers).reduce((a,v)=>a+v.generated,0);
  console.log("Content smoke:",Object.keys(report.trainers).length,"trainers,",total,"generated questions,",report.simulated,"simulated probability questions");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
