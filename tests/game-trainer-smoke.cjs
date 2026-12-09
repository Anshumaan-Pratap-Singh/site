const { screenshot, waitForWorkspace } = require("./browser-diagnostics.cjs");
const assert=require("node:assert/strict"),fs=require("node:fs");
const browserType=require("playwright")[process.env.ORBI_BROWSER||"chromium"];
const origin="http://127.0.0.1:8765";
const width=Number(process.env.ORBI_WIDTH||1024),height=Number(process.env.ORBI_HEIGHT||660),difficulty=process.env.ORBI_DIFFICULTY||"Easy",touch=width<690||width<=999&&height<=499&&width>height;
const games=["trading","dice","events","etf","cards","board","fermi","hilo","oddsbet","cardmarket","superday"];
const trainers=["mmt","seq","frac","scale","options","futures","pred","orderbook","bto","likelihood","intervals","prob","taskswitch","conflict","pincode","cube","codematch","gridrecall","intercept","holdfire","signal","boxsearch","dial","trust","hidden","pattern","target","pump","skyline","mystery","sweet","shapeshift","keypress","easyhard","decks","lengths","change","numreason","diagram","inductive","daily"];
(async()=>{
 const browser=await browserType.launch({headless:true});
 try{
 const context=await browser.newContext({serviceWorkers:"block",viewport:{width,height},hasTouch:touch,isMobile:touch});
 for(const file of ["auth.js","cloud.js"])await context.route("**/"+file,r=>r.fulfill({contentType:"application/javascript",body:""}));
 // Local-only test hook exposes the registries, never present in the deployed bundle.
 const bundle=fs.readFileSync("_site/app-orbital-v21.js","utf8");
 const marker='(0,d6.createRoot)(document.getElementById("root"))';
 assert.ok(bundle.includes(marker));
 await context.route("**/app-orbital-v21.js",r=>r.fulfill({contentType:"application/javascript",body:bundle.replace(marker,'window.__orbiTestRegistry={games:_n.map(g=>g.id),trainers:Object.keys(TIP_TRAINERS.DEFS)};'+marker)}));
 // Verify actual touch-only behaviour independently of desktop registry tests.
 const touchContext=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 for(const file of ["auth.js","cloud.js"])await touchContext.route("**/"+file,r=>r.fulfill({contentType:"application/javascript",body:""}));
 const touchPage=await touchContext.newPage();
 await touchPage.goto(origin+"/trainers/",{waitUntil:"domcontentloaded"});
 await touchPage.waitForFunction(()=>window.OrbiRoute&&window.OrbiInputMode);
 await touchPage.evaluate(()=>{window.OrbiRoute.hash="trainers-mmt"});
 await touchPage.locator(".tip-setup .tip-seg button").filter({hasText:/^Hard$/}).first().click();
 await touchPage.locator(".tip-setup .tip-go").click();
 await touchPage.locator(".mt-stage .mt-pad").waitFor({state:"visible",timeout:12000});
 const touchAnswer=touchPage.getByRole("textbox",{name:"Mental maths answer"});
 await touchPage.locator(".mt-stage .mt-pad").getByRole("button",{name:"3",exact:true}).click();
 // A native button click must produce the same input as a finger tap.
 assert.equal(await touchAnswer.inputValue(),"3");
 await touchPage.locator(".mt-stage .mt-pad").getByRole("button",{name:"⌫",exact:true}).click();
 assert.equal(await touchAnswer.inputValue(),"");
 await touchPage.keyboard.press("1");
 await touchPage.locator(".mt-stage .mt-pad").waitFor({state:"detached"});
 await touchPage.locator(".mt-stage .mt-help").waitFor({state:"visible"});
 // Verify the native field is not replaced when the question advances.
 await touchAnswer.evaluate(el=>el.dataset.testStableAnswer="yes");
 // Hard mode: incorrect nonempty entry must settle and advance on Enter.
 await touchPage.keyboard.press("Delete");
 const hard=touchPage.getByRole("textbox",{name:"Mental maths answer"});
 await hard.waitFor({state:"visible",timeout:12000});
 await touchPage.keyboard.type("333");
 assert.equal(await hard.inputValue(),"333","Hard mode digits must be visible");
 await touchPage.keyboard.press("Enter");
 assert.equal(await hard.inputValue(),"","Hard mode Enter must submit and clear");
 assert.equal(await hard.getAttribute("data-test-stable-answer"),"yes","Question replaced the native input");
 await touchPage.waitForFunction(()=>document.querySelector(".mt-stage .mt-q.wrong,.mt-stage .mt-q.ok")!==null||document.querySelector(".mt-stage .oa-stat")?.textContent?.includes("-1"),{},{timeout:1500});
 await touchPage.keyboard.type("333");
 assert.equal(await hard.inputValue(),"333","Hard mode must accept input on next question");
 await touchPage.keyboard.press("Backspace");
 assert.equal(await hard.inputValue(),"33");
 await touchPage.keyboard.press("Delete");
 assert.equal(await hard.inputValue(),"");
 // A keyed question replacement must not drop the native input's focus.
 assert.ok(await hard.evaluate(el=>document.activeElement===el),"Next question lost keyboard focus");
 // Switch back to touch without a reload or reconnecting the keyboard.
 await touchPage.locator(".mt-ans").tap();
 await touchPage.locator(".mt-stage .mt-pad").waitFor({state:"visible"});
 await touchPage.locator(".mt-stage .mt-pad").getByRole("button",{name:"3",exact:true}).tap();
 assert.equal(await hard.inputValue(),"3","Touch keypad failed after hardware mode");
 await touchPage.locator(".mt-stage .mt-pad").getByRole("button",{name:"⏎",exact:true}).tap();
 assert.equal(await hard.inputValue(),"","Touch Enter failed");
 await touchPage.keyboard.press("3");
 await touchPage.locator(".mt-stage .mt-pad").waitFor({state:"detached"});
 assert.equal(await hard.inputValue(),"3","Hardware input failed after touch mode");


 // Real phone regression: full-height trading screen, native system bars,
 // actionable space rather than an empty viewport-sized shell.
 await touchPage.locator(".playing-view .hud-l button").first().click();
 await touchPage.evaluate(()=>{window.OrbiRoute.hash="games-trading"});
 await touchPage.locator(".tip-setup .tip-go").click();
 await touchPage.locator(".tc-book .mm-px").first().waitFor({timeout:12000});
 await touchPage.evaluate(()=>{const root=document.documentElement;root.setAttribute("data-orbi-native-practice","");root.style.setProperty("--sat","30px");root.style.setProperty("--sab","24px")});
 await waitForWorkspace(touchPage);
 const ticket=await touchPage.evaluate(()=>{
  const el=s=>document.querySelector(s),r=s=>el(s).getBoundingClientRect();
  return {top:r(".playing-view>.hud").top,bottom:r(".tc-main~.g2-foot>.start").bottom,
   book:r(".tc-book").height,card:r(".tc-step .dk-card").height,button:r(".tc-book .mm-px").height,
   unused:r(".tc-main").bottom-r(".tc-mobile-tape").bottom,
   shellBottom:r(".app").bottom,viewBottom:r(".playing-view").bottom,stageBottom:r(".playing-view>.oa-stage").bottom,
   scroll:el(".tc-main").scrollHeight-el(".tc-main").clientHeight,viewport:innerHeight};
 });
 console.log("Native tall trading ticket",JSON.stringify(ticket));
 assert.ok(ticket.top>=36&&ticket.bottom<=ticket.viewport-24,"Native system bars overlap trading controls: "+JSON.stringify(ticket));
 assert.ok(ticket.viewBottom<=ticket.viewport-24&&ticket.bottom<=ticket.stageBottom+1,"Native trading scrollport must contain its primary control: "+JSON.stringify(ticket));
 assert.ok(ticket.card>=64&&ticket.button>=47.5,"Tall trading screen should enlarge cards and trade controls");
 assert.ok(ticket.scroll>3||ticket.unused<=24,"Trading order book leaves unused viewport");
 await screenshot(touchPage,"smoke-native-tall-trading.png");
 await touchContext.close();
 console.log("Touch-only keypad mounts; physical typing removes it without restarting");
 const p=await context.newPage();let errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.goto(origin+"/games/",{waitUntil:"domcontentloaded"});
 await p.waitForFunction(()=>window.__orbiTestRegistry);
 const registry=await p.evaluate(()=>window.__orbiTestRegistry);
 assert.deepEqual([...new Set(registry.games)].sort(),[...games].sort());
 assert.deepEqual(registry.trainers.sort(),[...trainers].sort());
 const all=[...games.map(id=>["games",id]),...trainers.map(id=>["trainers",id])];
 const results=[],failures=[];
 for(const [type,id] of all){
  try{
   errors=[];
   await p.evaluate(({type,id})=>{window.OrbiRoute.hash=type+"-"+id},{type,id});
   await p.locator(".tip-setup .tip-go").waitFor({timeout:12000});
   await p.locator(".orbi-setup-tabs").waitFor({state:"attached",timeout:12000});
   if(difficulty!=="Easy"){const control=p.locator(".tip-setup .tip-seg button").filter({hasText:new RegExp("^"+difficulty+"$")}).first();if(await control.count()&&await control.isEnabled())await control.click();}
   if(id==="mmt"){const mode=p.locator(".tip-wide select.tip-sel").first();const original=await mode.inputValue();const options=await mode.locator("option").evaluateAll(es=>es.map(e=>e.value));const scales=[];for(const value of options){await mode.selectOption(value);await waitForWorkspace(p);scales.push(await p.locator(".tip-setup").evaluate(el=>el.style.getPropertyValue("--setup-fit")));}assert.ok(scales.every(s=>s===scales[0]),"Mental Math mode changes workspace scale: "+scales);await mode.selectOption(original);await waitForWorkspace(p);}
   const settings=await p.evaluate(()=>{const v=document.querySelector(".tip-setup"),g=v.querySelector(".tip-grid");return {bottom:g.getBoundingClientRect().bottom,view:v.getBoundingClientRect().bottom,scrollable:/auto|scroll/.test(getComputedStyle(v).overflowY)&&v.scrollHeight>v.clientHeight,top5:!v.textContent.includes("top 10 sessions")}});
   assert.ok(settings.top5,type+"/"+id+" top five");console.log("Settings viewport",type,id,JSON.stringify(settings));if(!touch)assert.ok(settings.bottom<=settings.view+3||settings.scrollable,type+"/"+id+" settings clipped without a scrollport");else assert.ok(await p.locator(".tip-setup .tip-go").evaluate(e=>e.getBoundingClientRect().height>=40),type+"/"+id+" phone Start target");
   await p.locator(".tip-setup .tip-go").click();
   await p.locator(".playing-view").waitFor({timeout:12000});
   await p.waitForFunction(()=>!document.querySelector(".playing-view .tip-cd")&&document.querySelector(".playing-view")&&!document.querySelector(".err-screen"),{},{timeout:12000});
   const activityRail=p.locator("#root .app>.top .tabs");
   await activityRail.waitFor({state:"hidden"});
   await p.waitForFunction(()=>{
    const rail=document.querySelector("#root .app>.top .tabs");
    return rail?.inert&&Number(getComputedStyle(rail).opacity)===0;
   });
   await waitForWorkspace(p);
   assert.equal(await p.locator(".err-screen").count(),0,type+"/"+id);
   assert.deepEqual(errors,[],type+"/"+id);
   const layout=await p.evaluate(()=>{
     const view=document.querySelector(".playing-view"),stage=view.querySelector(".oa-stage");
     if(!stage)return null;
     const v=view.getBoundingClientRect(),r=stage.getBoundingClientRect(),body=stage.querySelector(".oa-body");
     return {stageBottom:r.bottom,viewBottom:v.bottom,stageHeight:r.height,viewHeight:v.height,
       stageOverflow:stage.scrollHeight-stage.clientHeight,bodyOverflow:body?body.scrollHeight-body.clientHeight:0,
       zoom:getComputedStyle(stage).zoom,transform:getComputedStyle(stage).transform,keypad:!!stage.querySelector(".mt-pad"),stageWidth:r.width,viewWidth:v.width,viewScrollHeight:view.scrollHeight,viewClientHeight:view.clientHeight,viewOverflowX:view.scrollWidth-view.clientWidth,overflowing:[...view.querySelectorAll("*")].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&(b.right>v.right+3||b.left<v.left-3)&&!e.closest("svg,canvas,.hc-strip,.mm-tape,.bb-tbw,.katex-display")}).slice(0,12).map(e=>({tag:e.tagName,cls:String(e.className).slice(0,100),w:Math.round(e.getBoundingClientRect().width)}))};
   });
   if(layout){
     console.log("Viewport",type,id,JSON.stringify(layout));
     assert.ok(layout.stageOverflow<=3,type+"/"+id+" clips its own stage");
     if(touch){
       assert.ok(Math.abs(Number(layout.zoom||1)-1)<.01&&layout.transform==="none",type+"/"+id+" must not shrink phone controls");
       assert.ok(layout.stageWidth<=layout.viewWidth+2&&layout.viewOverflowX<=3,type+"/"+id+" horizontal overflow");
       assert.ok(layout.stageBottom<=layout.viewBottom+3||layout.viewScrollHeight>layout.viewClientHeight,type+"/"+id+" unreachable content");
       await p.locator(".playing-view .hud-l button").first().scrollIntoViewIfNeeded();
       const frame=await p.locator(".playing-view>.oa-stage").evaluate(el=>{
         const body=el.querySelector(".oa-body"),hud=el.querySelector(".oa-hud"),view=el.parentElement;
         const r=body.getBoundingClientRect(),before=hud.getBoundingClientRect().top;
         const old=body.scrollTop;body.scrollTop=body.scrollHeight;
         const after=hud.getBoundingClientRect().top,end=body.scrollTop;body.scrollTop=old;
         return {bodyHeight:r.height,bodyOverflowX:body.scrollWidth-body.clientWidth,bodyOverflowY:body.scrollHeight-body.clientHeight,end,hudDrift:Math.abs(before-after),bodyScroll:getComputedStyle(body).overflowY,stageBottom:el.getBoundingClientRect().bottom,viewBottom:view.getBoundingClientRect().bottom};
       });
       console.log("Mobile workspace",type,id,JSON.stringify(frame));
       assert.ok(frame.bodyHeight>80&&Math.abs(frame.stageBottom-frame.viewBottom)<=8,type+"/"+id+" must use the available mobile workspace");
       assert.ok(frame.bodyOverflowX<=3,type+"/"+id+" inner workspace horizontal overflow");
       if(frame.bodyOverflowY>3){
         assert.ok(["auto","scroll"].includes(frame.bodyScroll)&&frame.end>0,type+"/"+id+" inner content is clipped");
         assert.ok(frame.hudDrift<=2,type+"/"+id+" HUD must remain fixed while content scrolls");
       }
     }else{
       assert.ok(layout.stageBottom<=layout.viewBottom+3,type+"/"+id+" must fit the short tablet viewport");
       assert.ok(layout.viewBottom-layout.stageBottom<=25,type+"/"+id+" leaves unused viewport space");
     }
     if(id==="mmt"&&!touch)assert.equal(layout.keypad,false,"Desktop Mental Math must not mount a keypad");
   }
   assert.equal(await activityRail.evaluate(el=>el.inert&&Number(getComputedStyle(el).opacity)===0),true,type+"/"+id+" rail must be hidden and inert");
   if(touch){
     await screenshot(p,`smoke-phone-${width}-${height}-${id}.png`);
   }
   if(touch&&id==="trading"){
     const trade=p.locator(".tc-row button.mm-px:visible").first();
     await trade.waitFor({state:"visible"});
     assert.ok(await trade.evaluate(e=>e.getBoundingClientRect().height>=43), "Trading phone trade button must be finger sized");
     const next=p.locator(".tc-main~.g2-foot>.start");
     assert.ok(await next.evaluate(el=>{const r=el.getBoundingClientRect(),v=el.closest(".playing-view").getBoundingClientRect();return r.height>=43&&r.top>=v.top&&r.bottom<=v.bottom+2}),"Trading next-card control must remain visible");
     if(await trade.isEnabled())await trade.click();
   }
   // Exercise real inputs, not merely the start and exit controls.
   if(type==="trainers"&&id!=="mmt"){
     const numeric=p.locator(".playing-view .oa-num input:visible:enabled").first();
     if(await numeric.count()){
       await p.locator(".playing-view .hud-l button").first().focus();
       await p.keyboard.press("3");
       assert.equal(await numeric.inputValue(),"3",id+" did not recover numeric input after focus moved");
       await numeric.focus();
       await p.keyboard.press("Backspace");
       await p.keyboard.type("333");
       assert.equal(await numeric.inputValue(),"333",id+" numeric keyboard input");
       await p.keyboard.press("Backspace");
       assert.equal(await numeric.inputValue(),"33",id+" backspace");
       await p.keyboard.press("Enter");
       // The answer may immediately advance or briefly show feedback.
       assert.ok(await numeric.count()===0||await numeric.inputValue()==="",id+" Enter did not consume numeric input");
     }
     const choices=p.locator(".playing-view .oa-choice:visible:enabled");
     if(await choices.count()>1){
       // Verify that a focused button does not swallow the displayed number shortcut.
       const intercepted=await choices.first().evaluate(el=>{el.focus();return !el.dispatchEvent(new KeyboardEvent("keydown",{key:"1",bubbles:true,cancelable:true}));});
       assert.ok(intercepted,id+" focused choice ignored shortcut");
     }
   }
   if(id==="dial"){
     const needle=p.locator(".rg-sec-sweep");const a=await needle.getAttribute("d");await needle.evaluate((el,initial)=>new Promise((resolve,reject)=>{const deadline=performance.now()+2000;const check=()=>{if(el.getAttribute("d")!==initial)resolve();else if(performance.now()>=deadline)reject(Error("Dial sweep stopped moving"));else requestAnimationFrame(check);};check();}),a);
   }
   await p.locator(".playing-view .hud-l button").first().click();
   await p.locator(".tip-setup").waitFor();
   results.push(type+"/"+id);console.log("Started and exited",type,id);
  }catch(e){failures.push(type+"/"+id+": "+e.message);console.error("AUDIT FAILURE",type,id,e.message);await screenshot(p,`smoke-phone-${width}-${height}-${id}-failure.png`).catch(()=>{});await p.goto(origin+"/"+type+"/",{waitUntil:"domcontentloaded"});await p.waitForFunction(()=>window.__orbiTestRegistry&&window.OrbiRoute);}
 }
 assert.deepEqual(failures,[],"Full catalogue audit failures");
 console.log("Verified start and exit across "+results.length+" game/trainer definitions");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
