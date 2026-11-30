const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const context=await browser.newContext({serviceWorkers:"block"});
 for(const file of ["auth.js","cloud.js"])await context.route("**/"+file,r=>r.fulfill({contentType:"application/javascript",body:""}));
 const page=await context.newPage(),origin="http://127.0.0.1:8765";
 const routes={dashboard:"Dashboard",trading:"Trading Questions",coding:"Coding Bank",lessons:"Lessons",trainers:"Trainers",games:"Market Games",firms:"Firms",glossary:"Glossary"};
 const active=label=>page.locator(".top .tabs .tab.on").filter({hasText:label}).waitFor();
 for(const [slug,label] of Object.entries(routes)){
   const url=origin+(slug==="dashboard"?"/":"/"+slug+"/");
   const response=await page.goto(url,{waitUntil:"domcontentloaded"});
   assert.equal(response.status(),200,slug);await active(label);
   assert.equal(await page.evaluate(()=>document.baseURI),origin+"/");
   assert.equal(await page.evaluate(()=>window.OrbiRoute.hash),"#"+slug);
 }
 await page.goto(origin+"/#coding");await active("Coding Bank");assert.equal(new URL(page.url()).pathname,"/coding/");assert.equal(new URL(page.url()).hash,"");
 await page.locator(".top .tabs .tab").filter({hasText:"Lessons"}).click();await active("Lessons");assert.equal(new URL(page.url()).pathname,"/lessons/");
 await page.goBack();await active("Coding Bank");await page.goForward();await active("Lessons");await page.reload();await active("Lessons");
 await page.evaluate(()=>{window.OrbiRoute.hash="games-groupmm";});
 assert.equal(new URL(page.url()).pathname,"/games/");assert.equal(new URL(page.url()).searchParams.get("view"),"groupmm");
 assert.equal(await page.evaluate(()=>window.OrbiRoute.hash),"#games-groupmm");
 console.log("All route entry points, history, legacy links and nested routes passed");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
