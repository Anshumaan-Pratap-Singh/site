const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const context=await browser.newContext({serviceWorkers:"block"});
 for(const file of ["auth.js","cloud.js"])await context.route("**/"+file,r=>r.fulfill({contentType:"application/javascript",body:""}));
 const page=await context.newPage(),origin="http://127.0.0.1:8765";
 const routes={dashboard:"Dashboard",trading:"Trading Questions",coding:"Coding Bank",lessons:"Lessons",trainers:"Trainers",games:"Market Games",firms:"Firms"};
 const active=label=>page.locator(".top .tabs .tab.on").filter({hasText:label}).waitFor();
 for(const [slug,label] of Object.entries(routes)){
   // Old clean paths still load, then settle on the single workspace address.
   const url=origin+(slug==="dashboard"?"/":"/"+slug+"/");
   const response=await page.goto(url,{waitUntil:"domcontentloaded"});
   assert.equal(response.status(),200,slug);await active(label);
   assert.equal(await page.evaluate(()=>document.baseURI),origin+"/");
   assert.equal(await page.evaluate(()=>window.OrbiRoute.hash),"#"+slug);
   assert.equal(new URL(page.url()).pathname+new URL(page.url()).hash,"/workspace/#"+slug);
 }
 await page.goto(origin+"/workspace/#coding");await active("Coding Bank");assert.equal(new URL(page.url()).pathname,"/workspace/");assert.equal(new URL(page.url()).hash,"#coding");
 await page.locator(".top .tabs .tab").filter({hasText:"Lessons"}).click();await active("Lessons");assert.equal(page.url(),origin+"/workspace/#lessons");
 await page.goBack();await active("Coding Bank");assert.equal(new URL(page.url()).hash,"#coding");await page.goForward();await active("Lessons");await page.reload();await active("Lessons");
 await page.evaluate(()=>{window.OrbiRoute.hash="games-groupmm";});
 assert.equal(page.url(),origin+"/workspace/#games-groupmm");
 assert.equal(await page.evaluate(()=>window.OrbiRoute.hash),"#games-groupmm");
 await page.goto(origin+"/games/?view=groupmm&from=demo");await active("Market Games");assert.equal(page.url(),origin+"/workspace/?from=demo#games-groupmm");
 await page.goto(origin+"/workspace/#firms");await active("Firms");assert.equal(await page.title(),"Firms | OrbiTrading");
 console.log("All route entry points, history, legacy links and nested routes passed");
 // These checks run independently of the legacy dashboard animation suite.
 await context.close();
 for(const [width,height] of [[1366,850],[1024,768],[820,1180],[390,844],[360,800],[844,390]]){
   const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:"block",colorScheme:"dark",isMobile:width<1000,hasTouch:width<1000});
   for(const file of ["auth.js","cloud.js"])await ctx.route("**/"+file,r=>r.fulfill({contentType:"application/javascript",body:""}));
   const p=await ctx.newPage();
   await p.goto(origin+"/lessons/",{waitUntil:"domcontentloaded"});
   if(width<1000)await p.evaluate(()=>{document.documentElement.style.setProperty("--sat","28px");document.documentElement.style.setProperty("--sab","24px")});
   const nav=label=>p.locator(".top .tabs .tab").filter({hasText:label});
   let reference;
   for(const label of ["Lessons","Trainers","Trading Questions","Coding Bank","Market Games","Firms"]){
     await nav(label).click();
     await p.locator(".orb-lesson-hub").waitFor();
     await p.waitForTimeout(700);
     const rect=await p.evaluate(()=>{
       const v=document.querySelector(".app>.view"),h=v.querySelector(".orb-lesson-hub"),n=document.querySelector(".top .tabs");
       v.scrollTop=0;
       const a=h.getBoundingClientRect(),b=v.getBoundingClientRect(),d=n.getBoundingClientRect();
       const panel=v.querySelector(".orb-lesson-topics"),pr=panel.getBoundingClientRect();
       return {hub:[a.x,a.y,a.width,a.height],gap:d.top-b.bottom,symmetry:Math.abs(a.top+a.height/2-pr.top-pr.height/2)};
     });
     if(!reference)reference=rect.hub;
     assert.ok(rect.hub.every((x,i)=>Math.abs(x-reference[i])<=3),label+" hub drift at "+width+": "+JSON.stringify({reference,actual:rect.hub}));
     if(width>=700)assert.ok(rect.symmetry<=3,label+" panel centreline mismatch "+width+" "+JSON.stringify(rect));
     if(width<1000){
       assert.ok(rect.gap>=8,label+" dock overlaps scrollport "+JSON.stringify(rect));
       const bottom=await p.evaluate(()=>{
         const v=document.querySelector(".app>.view"),n=document.querySelector(".top .tabs");
         const panel=v.querySelector(".orb-lesson-topics");
         if(panel&&panel.scrollHeight>panel.clientHeight)panel.scrollTop=panel.scrollHeight;
         v.scrollTop=v.scrollHeight;
         const last=v.querySelector(".orb-lesson-topics > .orb-lesson-topic:last-child")||v.querySelector(".orb-lesson-topic:last-child");
         const lr=last?.getBoundingClientRect(),pr=panel?.getBoundingClientRect();
         return {remaining:v.scrollHeight-v.clientHeight-v.scrollTop,gap:lr?n.getBoundingClientRect().top-lr.bottom:null,panelRemaining:panel?Math.max(0,panel.scrollHeight-panel.clientHeight-panel.scrollTop):0,panelClipping:lr&&pr?Math.max(0,lr.bottom-pr.bottom):0};
       });
       assert.ok(bottom.remaining<=2 && bottom.panelRemaining<=2 && bottom.panelClipping<=2 && bottom.gap!==null && bottom.gap>=5,label+" bottom card hidden "+JSON.stringify(bottom));
     }
   }
   await nav("Trading Questions").click();await p.locator(".orb-lesson-hub").waitFor();await p.waitForTimeout(700);
   const trading=await p.locator(".orb-lesson-hub").boundingBox();
   await nav("Dashboard").click();await p.locator(".hero .grid4>.stat").first().waitFor();await p.waitForTimeout(700);
   const core=await p.locator(".hero .grid4>.stat").first().boundingBox();
   // Tablet portrait stacks the Dashboard above its cards while Trading Questions puts its hub
   // beside the topics, so there the core matches the hub size but stays centred in the hero.
   const stackedTablet=width<1000&&trading&&Math.abs(trading.x+trading.width/2-width/2)>width*.1;
   const keys=stackedTablet?["width","height"]:["x","y","width","height"];
   assert.ok(trading&&core&&keys.every(k=>Math.abs(trading[k]-core[k])<=3),"Dashboard/Trading hub mismatch "+width+" "+JSON.stringify({trading,core}));
   if(stackedTablet)assert.ok(Math.abs(core.x+core.width/2-width/2)<=width*.06&&core.x>=0,"Tablet Dashboard core should be centred "+JSON.stringify(core));
   // The same mounted rail slides out for activities and back for libraries.
   const rail=p.locator(".top .tabs");
   assert.ok(await rail.evaluate(el=>getComputedStyle(el).transitionDuration.split(",").some(v=>parseFloat(v)>=.35&&v.trim().endsWith("s"))),"Navigator must use the slower activity transition");
   await rail.evaluate(el=>{window.__focusRail=el;window.__railTransitions=0;el.addEventListener("transitionrun",e=>{if(e.target===el&&e.propertyName==="opacity")window.__railTransitions++})});
   const hidden=async()=>{
     // Visibility alone can settle before the final composited opacity sample.
     // Wait for the actual contract, including identity and keyboard isolation.
     try{await p.waitForFunction(()=>{const el=document.querySelector(".top .tabs");return el&&el===window.__focusRail&&el.inert&&getComputedStyle(el).visibility==="hidden"&&Number(getComputedStyle(el).opacity)===0},{},{timeout:5000});}
     catch(e){const state=await p.evaluate(()=>{const el=document.querySelector(".top .tabs");return {route:window.OrbiRoute.hash,view:document.querySelector(".app>.view")?.className,mounted:el===window.__focusRail,inert:el?.inert,opacity:el&&getComputedStyle(el).opacity,visibility:el&&getComputedStyle(el).visibility};});throw Error("Focused rail must remain mounted and inert "+JSON.stringify(state),{cause:e});}
     await rail.waitFor({state:"hidden"});
   };
   const shown=async()=>{await rail.waitFor({state:"visible"});await p.waitForFunction(()=>{const n=document.querySelector(".top .tabs");return n===window.__focusRail&&!n.inert&&Number(getComputedStyle(n).opacity)===1});};
   await nav("Lessons").click();
   await p.locator('[data-lesson-group="prob"]').click();
   await p.locator('[data-lesson-id="counting"] .start').click();
   await p.locator(".orb-lesson-detail").waitFor();
   await hidden();
   await p.waitForTimeout(300);
   const lessonBounds=await p.locator(".orb-lesson-detail").boundingBox();
   assert.ok(lessonBounds.width>=width-70,"Lesson should use full workspace width "+width);
   if(width<1000)assert.ok(height-lessonBounds.y-lessonBounds.height<=48,"Lesson should reclaim dock space "+width);
   await p.locator(".orb-lesson-detail .orb-lesson-back").click();
   await hidden();
   await p.locator(".app>.view .orb-lesson-back").first().click();
   await shown();
   assert.ok(await p.evaluate(()=>window.__railTransitions)>=2,"Lesson rail must animate in both directions");
   await nav("Dashboard").click();
   await p.getByRole("button",{name:"Start mock",exact:true}).click();
   await hidden();
   const dialog=p.locator(".scrim.orb-exam-session>.modal");
   await dialog.waitFor();
   await p.waitForTimeout(300);
   assert.ok(await dialog.evaluate(el=>el.getBoundingClientRect().width>=innerWidth-55),"Exam should fill the available width");
   await dialog.getByRole("button",{name:"Start",exact:true}).click();
   await p.locator(".tip-mock-dots").waitFor();
   await hidden();
   await p.getByRole("dialog").getByRole("button",{name:"Close",exact:true}).click();
   await p.getByRole("button",{name:"Quit without saving"}).click();
   await shown();
   // Explicit first-click regression on both practice categories.
   for(const [label,key,group,id] of [["Trainers","trainers","mental","mmt"],["Market Games","games","make","trading"]]){
     await nav(label).click();
     const home=p.locator('.orb-practice-home[data-orb-library="'+key+'"]');
     await home.waitFor();
     await home.locator('[data-practice-group="'+group+'"]').click();
     await p.locator('.orb-practice-library[data-orb-library="'+key+'"] [data-practice-id="'+id+'"]').waitFor({timeout:8000});
     assert.equal(await p.evaluate(()=>window.OrbiRoute.hash),"#"+key+"-group"+group);
     await p.locator('[data-practice-id="'+id+'"] .start').click();
     await p.locator(".setup-view").waitFor();
     await hidden();
     await p.waitForTimeout(300);
     const setupBounds=await p.locator(".setup-view").boundingBox();
     assert.ok(setupBounds.width>=width-70,"Settings should use full workspace width "+width);
     if(width<1000)assert.ok(height-setupBounds.y-setupBounds.height<=48,"Settings should reclaim dock space "+width);
     await p.locator(".setup-view .tm-titlebar button").first().click();
     await hidden();
     await p.locator(".orb-practice-library .orb-lesson-back").click();
     await shown();
   }
   await nav("Firms").click();
   await p.locator(".orb-firms-map .orb-lesson-topics").waitFor();
   assert.equal(await p.locator(".orb-firms-map .orb-lesson-topics .orb-lesson-topic").count(),5);
   assert.equal(await p.locator(".orb-firms-map .orb-lesson-hub").count(),1,"Firms must share the library hub");assert.equal(await p.locator(".orb-firms-map .orb-lesson-connectors path").count(),5);
   await p.getByRole("button",{name:/Market makers/}).click();
   await p.locator(".firm-category-library .rd-card").first().waitFor({timeout:5000});
   assert.match(await p.evaluate(()=>window.OrbiRoute.hash),/^#firms-.+-.+/,"full firm subroute");
   await hidden();
   await p.locator(".firm-category-library .orb-lesson-back").click();
   await shown();
   await ctx.close();
   console.log("Library hub alignment, first-click Firms and dock clearance passed at "+width+"x"+height);
 }

 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
