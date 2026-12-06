"use strict";

async function screenshot(page,path){
 if(process.env.ORBI_SCREENSHOTS==="1"||path.includes("-failure"))await page.screenshot({path});
}

async function onFailure(page,path){
 await page.screenshot({path,timeout:5000}).catch(()=>{});
}

async function waitForWorkspace(page){
 await page.evaluate(async()=>{
  // Allow the route observers to attach their finite layout animations.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  // The rail has its own retraction/return transition, independent of the
  // route and hub. A bounding box sampled midway through that transition
  // may be outside the viewport even though the settled rail fits.
  const elements=document.querySelectorAll("#root>.app,#root>.app>.view,#root>.app>.view .orb-lesson-hub,#root>.app>.top,#root>.app>.top .tabs");
  const animations=Array.from(elements,element=>element.getAnimations()).flat();
  await Promise.allSettled(animations.filter(a=>(a.playState==="running"||a.pending)&&
    Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished));
  // ResizeObserver and route effects may commit final geometry in the next frame.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
}

// Wait for the actual rail geometry to settle, not for the assertion to
// become true. A stationary clipped or incorrectly positioned rail still
// fails the full geometry checks below; no tolerance or test is relaxed.
async function waitForDock(page){
 await page.evaluate(async()=>{
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  let last=null,stable=0;
  const start=performance.now();
  while(performance.now()-start<2500){
   await frame();
   const dock=document.querySelector("#root .app>.top .tabs");
   if(!dock)continue;
   const r=dock.getBoundingClientRect();
   const values=[r.x,r.y,r.width,r.height,...Array.from(dock.querySelectorAll(".tab"),b=>{
     const q=b.getBoundingClientRect();return [q.x,q.y,q.width,q.height];
   }).flat()];
   const moving=[dock,dock.parentElement].some(el=>el.getAnimations().some(a=>(a.pending||a.playState==="running")&&Number.isFinite(a.effect?.getComputedTiming().endTime)));
   stable=!moving&&last&&last.length===values.length&&values.every((n,i)=>Math.abs(n-last[i])<0.1)?stable+1:0;
   if(stable>=3)return;
   last=values;
  }
  throw Error("Mobile orbital dock did not settle");
 });
}

module.exports={screenshot,onFailure,waitForWorkspace,waitForDock};
