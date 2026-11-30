const assert=require("node:assert/strict"),fs=require("node:fs");
const {chromium,webkit}=require("playwright"),browserType=process.env.ORBI_BROWSER==="webkit"?webkit:chromium;
(async()=>{const b=await browserType.launch({headless:true});try{
 const c=await b.newContext({viewport:{width:1194,height:748},serviceWorkers:"block"});
 for(const f of ["auth.js","cloud.js"])await c.route("**/"+f,r=>r.fulfill({contentType:"application/javascript",body:""}));
 const p=await c.newPage();let errs=[];p.on("pageerror",e=>errs.push(e.message));
 for(const section of ["lessons","trainers","games"]){
   await p.goto("http://127.0.0.1:8765/"+section+"/",{waitUntil:"domcontentloaded"});
   await p.locator(".orbi-preview-entry").click();
   await p.locator(".orbi-art-tabs [aria-selected=true]").waitFor();
   await p.locator(".orbi-revamp-svg").first().waitFor();
   const state=await p.evaluate(()=>{const rows=[...document.querySelectorAll(".orb-lesson-row[data-lesson-id],.orb-lesson-row[data-practice-id]")];return {count:rows.length,missing:rows.filter(x=>!x.querySelector(".orbi-revamp-svg")).map(x=>x.dataset.lessonId||x.dataset.practiceId),scenes:rows.map(x=>x.querySelector(".orbi-revamp-svg")?.dataset.scene),originals:rows.filter(x=>x.querySelector(".tart-svg")).length}});
   console.log(section,JSON.stringify(state));assert.ok(state.count>0);assert.deepEqual(state.missing,[]);assert.equal(state.originals,state.count);assert.equal(new Set(state.scenes).size,state.count);
   await p.getByRole("tab",{name:"Original",exact:true}).click();
   assert.equal(await p.locator(".orbi-revamp-svg").count(),0);
   assert.ok(await p.locator(".tart-svg:visible").count()>0);
   await p.getByRole("tab",{name:"Revamped animations",exact:true}).click();
   await p.locator(".orbi-revamp-svg").first().waitFor();
   await p.screenshot({path:"smoke-preview-"+section+".png"});
 }
 assert.deepEqual(errs,[]);await c.close();
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
