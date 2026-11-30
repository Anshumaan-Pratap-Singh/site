const assert=require("node:assert/strict");
const fs=require("node:fs");
const browserType=require("playwright")[process.env.ORBI_BROWSER||"chromium"];
const firms=["optiver","imc","flow","akuna","janestreet","sig","citsec","drw","maven","davinci","belvedere","ctc","peak6","fiverings","mako","wintermute","keyrock","jump","hrt","tower","xtx","virtu","geneva","graviton","twosigma","gresearch","deshaw","squarepoint","qrt","point72","marshallwace","man","brevan","balyasny","millennium","maverick","rothesay","citadel","capula","goldman","jpmorgan","morganstanley","bofa","citi","wellsfargo","barclays","deutsche","ubs","bnp","socgen","hsbc","nomura","natwest","lloyds","rbc","macquarie","stanchart","jefferies"],guarded={"maverick":["m1-draw"],"gresearch":["g-draw"],"jpmorgan":["nc-wipeL"],"jefferies":["nc-wipeD"],"rbc":["nc-rbG"],"twosigma":["t3-line"],"virtu":["v2-1","v2-2"],"wintermute":["wm-draw"],"deutsche":["nc-dbF","nc-dbS"],"deshaw":["x-rule3","x-name3"],"marshallwace":["w-print"],"citi":["nc-citA"],"citadel":["x-wipe"],"citsec":["x-wipe"]};
(async()=>{
 const browser=await browserType.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:800,height:600},colorScheme:"dark"});
 const cards=firms.map(f=>'<article class="rd-card" style="height:180px"><div class="rd-art lgx-on" style="position:relative;height:150px;--lg:url(/logos/'+f+'.png);--tc:#6aa5ff"><div class="lgx lgx-'+f+'">'+Array.from({length:8},(_,i)=>'<i style="--k:'+i+'"></i>').join("")+'</div></div></article>').join("");
 await page.goto("http://127.0.0.1:8765/404.html");
 await page.setContent('<html><head><link rel="stylesheet" href="/tip.css"></head><body style="margin:0"><div id="root">'+cards+'</div></body></html>');
 await page.waitForFunction(()=>document.styleSheets.length>0&&getComputedStyle(document.querySelector(".lgx i")).position==="absolute");
 const audit=await page.evaluate(({firms,guarded})=>{
   const result={firms:[],guarded:[],failures:[],animations:0};
   for(const f of firms){
     const card=document.querySelector(".lgx-"+f),an=card.getAnimations({subtree:true});
     result.firms.push(f);result.animations+=an.length;
     if(!an.length)result.failures.push(f+": missing animation");
     if(f==="man"){
       for(const name of ["mn-1","mn-2","mn-3","mn-full"]){
         const a=an.find(x=>x.animationName===name);if(!a){result.failures.push("man: missing "+name);continue}
         a.pause();a.currentTime=a.effect.getTiming().duration*.85;
         const opacity=+getComputedStyle(a.effect.target).opacity;
         if(name==="mn-full"?opacity<.99:opacity>.001)result.failures.push("man: repeated logo layer "+name+" "+opacity);
         a.currentTime=0;a.play();
       }
     }
     for(const n of guarded[f]||[]){
       const a=an.find(x=>x.animationName===n);if(!a){result.failures.push(f+": "+n+" missing");continue}
       a.pause();const duration=a.effect.getTiming().duration;
       const states=[];
       for(const ratio of [0,.55,.8,.9999,1,1.0001]){a.currentTime=duration*ratio;const cs=getComputedStyle(a.effect.target);states.push({opacity:+cs.opacity,visibility:cs.visibility})}
       if(states[0].opacity>0.001||states[3].opacity>0.001||states[4].opacity>0.001||states[1].visibility!=="visible"||states[1].opacity<=0)result.failures.push(f+": "+n+" "+JSON.stringify(states));
       result.guarded.push(n);a.play();
     }
   }
   return result;
 },{firms,guarded});
 console.log("Timeline audit",JSON.stringify(audit));assert.equal(audit.firms.length,58);assert.deepEqual(audit.failures,[]);
 // Add the exact production lifecycle block; verify that artwork below the viewport pauses and resumes.
 const source=fs.readFileSync("_site/orbital-v21.js","utf8"),marker="/* Keep every firm's full-quality design";
 await page.addScriptTag({content:source.slice(source.indexOf(marker))});
 await page.waitForFunction(()=>document.querySelector(".lgx-jefferies").hasAttribute("data-orbi-art-paused"));
 await page.waitForFunction(()=>!document.querySelector(".lgx-optiver").hasAttribute("data-orbi-art-paused"));
 const counts=await page.evaluate(()=>{const arts=[...document.querySelectorAll(".lgx")];return {total:arts.length,running:arts.filter(x=>!x.hasAttribute("data-orbi-art-paused")).length,paused:arts.filter(x=>x.hasAttribute("data-orbi-art-paused")).length,tracksBefore:arts.reduce((n,x)=>n+x.getAnimations({subtree:true}).length,0),tracksAfter:arts.filter(x=>!x.hasAttribute("data-orbi-art-paused")).reduce((n,x)=>n+x.getAnimations({subtree:true}).length,0)}});
 await page.locator(".lgx-jefferies").scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>!document.querySelector(".lgx-jefferies").hasAttribute("data-orbi-art-paused")&&document.querySelector(".lgx-optiver").hasAttribute("data-orbi-art-paused"));
 console.log(JSON.stringify({browser:process.env.ORBI_BROWSER||"chromium",...audit,counts}));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
