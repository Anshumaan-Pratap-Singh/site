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
  const elements=document.querySelectorAll("#root>.app,#root>.app>.view,#root>.app>.view .orb-lesson-hub");
  const animations=Array.from(elements,element=>element.getAnimations()).flat();
  await Promise.allSettled(animations.filter(a=>a.playState==="running"&&
    Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished));
 });
}

module.exports={screenshot,onFailure,waitForWorkspace};
