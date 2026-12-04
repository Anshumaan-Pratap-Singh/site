"use strict";
// Regression checks from the December 2026 layout audit: text stays inside its
// intended area (hub circles, chips, cards, scales, tables) on narrow phones and
// ultra-wide desktops, and the saved/synced status stays beside the logo.
const assert=require("node:assert/strict"),fs=require("node:fs");
const browserType=require("playwright")[process.env.ORBI_BROWSER||"chromium"];
const origin="http://127.0.0.1:8765";
async function context(browser,width,height){
 const touch=width<1000;
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch&&width<700,serviceWorkers:"block",colorScheme:"dark"});
 for(const file of ["auth.js","cloud.js"])await ctx.route("**/"+file,r=>r.fulfill({contentType:"application/javascript",body:""}));
 return ctx;
}
async function startPractice(page,type,id){
 await page.goto(origin+"/"+type+"/",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>window.OrbiRoute);
 await page.evaluate(hash=>{window.OrbiRoute.hash=hash},type+"-"+id);
 await page.locator(".tip-setup .tip-go").click();
 await page.locator(".playing-view").waitFor();
 await page.waitForFunction(()=>!document.querySelector(".tip-cd"),{},{timeout:15000});
}
(async()=>{
 const browser=await browserType.launch({headless:true});
 const errors=[];
 try{
  // 1. Hub copy stays inside the central circle on portrait phones.
  for(const [width,height] of [[280,653],[320,568],[340,700],[360,740],[375,667],[390,844],[414,896],[430,932]]){
   const ctx=await context(browser,width,height),page=await ctx.newPage();
   page.on("pageerror",e=>errors.push(e.message));
   for(const hub of ["trading","coding","lessons","trainers","games","firms"]){
    await page.goto(origin+"/"+hub+"/");
    await page.locator(".orb-lesson-hub .orb-lesson-hub-text").waitFor();
    await page.waitForTimeout(500);
    const outside=await page.evaluate(()=>{
     const hub=document.querySelector(".orb-lesson-hub"),R=hub.getBoundingClientRect();
     const cx=R.left+R.width/2,cy=R.top+R.height/2,r=R.width/2*0.94;let worst=-99;
     for(const el of hub.querySelectorAll(".orb-lesson-hub-text>*")){
      if(getComputedStyle(el).display==="none")continue;
      const range=document.createRange();range.selectNodeContents(el);
      for(const q of range.getClientRects())for(const [x,y] of [[q.left,q.top],[q.right,q.top],[q.left,q.bottom],[q.right,q.bottom]])worst=Math.max(worst,Math.hypot(x-cx,y-cy)-r);
     }
     return Math.round(worst);
    });
    assert.ok(outside<=2,`${hub} hub text leaves its circle by ${outside}px at ${width}x${height}`);
   }
   await ctx.close();
  }
  console.log("Hub text fits its circle on eight portrait phone widths");

  // 2. Saved/synced status stays beside the fixed logo above the 1600px app width.
  for(const [width,height] of [[1440,900],[1920,1080],[2560,1440]]){
   const ctx=await context(browser,width,height),page=await ctx.newPage();
   await page.goto(origin+"/trading/");
   await page.locator(".app>.stats-top").waitFor();
   const gap=await page.evaluate(()=>{
    const status=document.querySelector(".app>.stats-top").getBoundingClientRect();
    const logo=[...document.querySelectorAll("#root *")].find(e=>e.childElementCount<=2&&/OrbiTrading/.test(e.textContent)&&e.getBoundingClientRect().top<80).getBoundingClientRect();
    return Math.round(status.left-logo.right);
   });
   assert.ok(gap>=0&&gap<=80,`status detached from logo by ${gap}px at ${width}px`);
   await ctx.close();
  }
  console.log("Saved status stays beside the logo up to 2560px");

  // 3. Long chips wrap inside the question card; no hidden horizontal scroll.
  {
   const ctx=await context(browser,320,568),page=await ctx.newPage();
   await page.goto(origin+"/trading/?view=topic0");
   await page.getByText("The Drunk Passenger").first().click();
   const chip=page.locator(".orb-qdetail-header .chip").filter({hasText:/Practical Guide/});
   await chip.waitFor();
   const fit=await chip.evaluate(el=>{const c=el.closest(".orb-qdetail-card").getBoundingClientRect(),r=el.getBoundingClientRect(),v=el.closest(".view");return {inside:r.right<=c.right+1,scroll:v.scrollWidth-v.clientWidth};});
   assert.ok(fit.inside&&fit.scroll<=1,"source chip overflows the card: "+JSON.stringify(fit));
   await ctx.close();
  }
  console.log("Question chips wrap inside the card");

  // 4. Practice screens: Fermi scale labels, Four Decks and the numerical table at 280px.
  {
   const ctx=await context(browser,280,653),page=await ctx.newPage();
   page.on("pageerror",e=>errors.push(e.message));
   await startPractice(page,"games","fermi");
   const labels=await page.evaluate(()=>[...document.querySelectorAll(".fa-dec")].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return {t:e.textContent,h:r.height};}));
   assert.ok(labels.length&&labels.every(l=>l.h<16),"Fermi scale labels wrap: "+JSON.stringify(labels));
   await page.locator(".playing-view .hud-l button").first().click();
   await startPractice(page,"trainers","decks");
   const decks=await page.evaluate(()=>{const b=document.querySelector(".playing-view .oa-body").getBoundingClientRect();return [...document.querySelectorAll(".fd-deck")].every(d=>{const r=d.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1;});});
   assert.ok(decks,"Four Decks cards leave the workspace at 280px");
   await page.locator(".playing-view .hud-l button").first().click();
   await startPractice(page,"trainers","numreason");
   for(let i=0;i<4;i++){
    const over=await page.evaluate(()=>{const t=document.querySelector(".nr-tbl");return t?t.scrollWidth-t.clientWidth:0;});
    assert.ok(over<=1,`numerical reasoning table hides ${over}px of columns`);
    await page.locator(".oa-choice:enabled").first().click();
    const gap=await page.evaluate(()=>{const b=document.querySelector(".oa-banner-t div b");return b?getComputedStyle(b).marginRight:"0px";});
    assert.equal(gap,"0px","answer emphasis keeps a stray gap before its full stop");
    const next=page.locator(".playing-view").getByRole("button",{name:"Next",exact:true});
    if(await next.isVisible().catch(()=>false))await next.click();
    await page.locator(".oa-choice:enabled").first().waitFor({timeout:8000});
   }
   await ctx.close();
  }
  console.log("Fermi labels, Four Decks and numerical tables fit at 280px");

  // 5. The nine-option application filter shows every option without scrolling.
  {
   const ctx=await context(browser,390,844),page=await ctx.newPage();
   await page.goto(origin+"/firms/?view=tracker");
   await page.locator(".view .tf-btn:visible").nth(2).click();
   const pop=await page.evaluate(()=>{const p=[...document.querySelectorAll(".tf-pop")].find(e=>e.getClientRects().length);return {text:p.innerText,over:p.scrollHeight-p.clientHeight};});
   assert.ok(pop.text.includes("Withdrawn")&&pop.over<=1,"application filter hides options: "+JSON.stringify(pop.over));
   await ctx.close();
  }
  console.log("Tracker application filter shows all options");
  // 6. Dashboard: equal padding around the category key, aligned pills, and
  //    breathing room under the Mistakes icon (owner request, December 2026).
  for(const [width,height] of [[1148,726],[1180,820],[1366,1024],[1920,1080]]){
   const ctx=await context(browser,width,height);
   const errs=["slip","concept","concept","time"].map((tag,i)=>({id:"e"+i,ts:Date.now()-i*36e5,tag,g:tag,src:"daily"}));
   await ctx.addInitScript(p=>{try{localStorage.setItem("tradermath:progress",JSON.stringify(p))}catch{}},{errs,days:[],settings:{}});
   const page=await ctx.newPage();
   await page.goto(origin+"/dashboard/");
   await page.locator(".orb-dashboard-categories .tip-key-i").first().waitFor();
   await page.locator(".rd-mist").waitFor();
   await page.waitForTimeout(500);
   const m=await page.evaluate(()=>{
    const c=document.querySelector(".orb-dashboard-categories"),pills=[...c.querySelectorAll(".tip-key-i")];
    const C=c.getBoundingClientRect(),F=pills[0].getBoundingClientRect(),L=pills.at(-1).getBoundingClientRect();
    const dots=pills.map(p=>Math.round(p.querySelector("i").getBoundingClientRect().left-p.getBoundingClientRect().left));
    const counts=pills.map(p=>Math.round(p.getBoundingClientRect().right-p.querySelector("b").getBoundingClientRect().right));
    const overlap=pills.some(p=>p.querySelector("span").getBoundingClientRect().right>p.querySelector("b").getBoundingClientRect().left+.5);
    const mist=document.querySelector(".rd-mist"),gap=mist.querySelector("p").getBoundingClientRect().top-mist.querySelector(".row").getBoundingClientRect().bottom;
    return {pad:[F.top-C.top,F.left-C.left,C.bottom-L.bottom,C.right-L.right],dots,counts,overlap,gap,scroll:c.scrollHeight-c.clientHeight};
   });
   assert.ok(Math.max(...m.pad)-Math.min(...m.pad)<=2&&m.scroll<=1,"category card padding is uneven: "+JSON.stringify(m));
   assert.ok(new Set(m.dots).size===1&&new Set(m.counts).size===1&&!m.overlap,"category pills are misaligned: "+JSON.stringify(m));
   assert.ok(m.gap>=8&&m.gap<=12,"Mistakes description gap should be 8-12px: "+m.gap);
   await ctx.close();
  }
  console.log("Dashboard category key has equal padding and aligned pills");
  // 7. Market Making Dice settlement on a phone: "Next round" stays inside the
  //    feedback banner and the game body never scrolls sideways.
  {
   const ctx=await context(browser,386,858),page=await ctx.newPage();
   await startPractice(page,"games","dice");
   for(let i=0;i<12&&!/settlement/i.test(await page.locator(".playing-view .oa-hud").innerText());i++){
    const inputs=page.locator(".playing-view input:visible");
    if(await inputs.count()>=2){await inputs.nth(0).fill("12.5");await inputs.nth(1).fill("15.5");}
    await page.locator(".playing-view .oa-body button:visible:enabled").last().click();
    await page.waitForTimeout(1200);
   }
   const next=page.getByRole("button",{name:/Next round|See results/});
   await next.waitFor();
   const fit=await page.evaluate(()=>{const b=document.querySelector(".playing-view .oa-body"),n=[...b.querySelectorAll("button.start")].pop().getBoundingClientRect(),ban=document.querySelector(".g2-ban").getBoundingClientRect();return {over:b.scrollWidth-b.clientWidth,left:b.scrollLeft,inside:n.left>=ban.left-1&&n.right<=ban.right+1};});
   assert.ok(fit.over<=1&&fit.left===0&&fit.inside,"settlement banner overflows: "+JSON.stringify(fit));
   await ctx.close();
  }
  console.log("Dice settlement banner fits the phone screen");
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
