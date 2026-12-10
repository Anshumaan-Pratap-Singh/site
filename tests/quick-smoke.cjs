const assert=require("node:assert/strict"),{chromium}=require("playwright");
(async()=>{const b=await chromium.launch({headless:true});try{
 const origin="http://127.0.0.1:8765",ctx=await b.newContext({serviceWorkers:"block",viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 for(const f of ["auth.js","cloud.js"])await ctx.route("**/"+f,r=>r.fulfill({contentType:"application/javascript",body:""}));
 const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>{errors.push(e.message);console.error("Browser exception:",e.stack||e.message)});
 async function textProtection(selector){
  const result=await p.evaluate(async selector=>{
   const target=document.querySelector(selector),style=getComputedStyle(target);
   const prevented=["copy","cut","paste","selectstart","contextmenu"].map(type=>!target.dispatchEvent(new Event(type,{bubbles:true,cancelable:true,composed:true})));
   const key=await Promise.resolve(!target.dispatchEvent(new KeyboardEvent("keydown",{key:"v",ctrlKey:true,bubbles:true,cancelable:true,composed:true})));
   const field=document.createElement("input");document.body.append(field);
   const pasteAllowed=field.dispatchEvent(new InputEvent("beforeinput",{inputType:"insertFromPaste",bubbles:true,cancelable:true}));
   const typingAllowed=field.dispatchEvent(new InputEvent("beforeinput",{inputType:"insertText",data:"x",bubbles:true,cancelable:true}));field.remove();
   const selection=getSelection(),range=document.createRange();range.selectNodeContents(target);selection.removeAllRanges();selection.addRange(range);
   await new Promise(resolve=>setTimeout(resolve,50));
   return {userSelect:style.userSelect||style.webkitUserSelect,prevented,key,pasteAllowed,typingAllowed,selected:selection.toString()};
  },selector);
  assert.equal(result.userSelect,"none");assert.ok(result.prevented.every(Boolean));assert.equal(result.key,true);assert.equal(result.pasteAllowed,true);assert.equal(result.typingAllowed,true);assert.equal(result.selected,"");
 }
 await p.goto(origin+"/landing/");await p.locator(".landing-orbit .tab").last().waitFor();
 await textProtection(".l2-hero-copy h1");
 await p.locator(".landing-orbit").getByRole("link",{name:"Demo",exact:true}).click();
 await p.locator("#demo-root .orb-practice-home").waitFor();assert.equal(await p.locator("#demo-root [data-practice-group]").count(),4);
 await p.getByRole("button",{name:"Search all games",exact:true}).click();await p.locator("#demo-root .orb-lesson-row").first().waitFor();assert.equal(await p.locator("#demo-root .orb-lesson-row").count(),10);
 await p.locator("#demo-root [data-practice-id=trading] .start").click();await p.locator("#demo-root .tip-setup .tip-go").waitFor();assert.equal(await p.locator("#demo-root .tip-seg button:disabled").count(),3);assert.equal(await p.locator("#demo-root .tip-seg button:enabled").innerText(),"Easy");assert.deepEqual(errors,[]);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.goto(origin+"/dashboard/");await p.locator(".hero[data-orb-ready]").waitFor();
 await textProtection(".hero[data-orb-ready]");
 await p.locator(".top .tabs .tab").filter({hasText:"Market Games"}).click();
 await p.locator('.orb-practice-home[data-orb-library="games"]').waitFor();
 await p.locator('[data-practice-group="make"]').click();
 await p.locator('.orb-practice-library [data-practice-id="trading"]').waitFor({timeout:10000});
 assert.equal(await p.evaluate(()=>window.OrbiRoute.hash),"#games-groupmake");
 await p.locator('[data-practice-id="trading"] .start').click();
 await p.locator(".tip-setup .tip-go").waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);console.log("Quick smoke: public demo, mobile shell, category navigation and game setup passed");
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
