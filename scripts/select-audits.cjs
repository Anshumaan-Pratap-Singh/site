"use strict";
// Compare the candidate against the last promoted production commit, not HEAD^.
// Unknown/shared changes and all changes to release tooling fail closed to full.
const jobs=[
 {name:"quick",browser:"chromium",suites:"quick"},
 {name:"navigation",browser:"chromium",suites:"lazy-sections routes tracker"},
 {name:"orbital",browser:"chromium",suites:"orbital"},
 {name:"account",browser:"chromium",suites:"paywall account-menu"},
 {name:"coding",browser:"chromium",suites:"coding-runner"},
 {name:"desktop-practice",browser:"chromium",suites:"game-trainer"},
 {name:"phone-chromium",browser:"chromium",suites:"game-trainer",width:360,height:640},
 {name:"phone-webkit",browser:"webkit",suites:"game-trainer",width:390,height:844},
 {name:"public-chromium",browser:"chromium",suites:"public-site"},
 {name:"public-webkit",browser:"webkit",suites:"public-site"},
 {name:"firm-chromium",browser:"chromium",suites:"firm-animation"},
 {name:"firm-webkit",browser:"webkit",suites:"firm-animation"}
];
const practice=["desktop-practice","phone-chromium","phone-webkit"];
const pub=["public-chromium","public-webkit"];
const firms=["firm-chromium","firm-webkit"];
const visual=["orbital",...practice,...pub,...firms,"account"];
function classify(paths,force=false){
 const chosen=new Set(["quick"]),reasons=[];
 const add=(names,p)=>{names.forEach(n=>chosen.add(n));reasons.push(p+": "+names.join(", "));};
 if(force)return {include:jobs,reasons:["Full audit requested or scheduled"]};
 for(const p of paths){
  if(/^(README\.md|docs\/|\.gitignore$)/.test(p)||(/^android\//.test(p)&&p!=="android/VERSION"))continue;
  if(p==="tests/quick-smoke.cjs")continue;
  if(p==="routing.js"||p==="tests/routes-smoke.cjs"||p==="tests/lazy-sections-smoke.cjs"||p==="tests/tracker-smoke.cjs"){add(["navigation","orbital",...practice],p);continue;}
  if(/^(game-fit\.(css|js)|dice3d\.js|frac\.js|scripts\/optimise-(games|dice)\.cjs|tests\/game-trainer-smoke\.cjs)$/.test(p)){add([...practice,...pub],p);continue;}
  if(/^(demo\/|landing\/|public-site\.|demo-games\.|demo-runtime\.|landing-orbit-adapter\.|scripts\/build-(demo|landing-orbit)\.cjs$|tests\/public-site-smoke\.cjs$|robots\.txt$|sitemap\.xml$)/.test(p)){add(pub,p);continue;}
  if(/^(auth\.|paywall\.|cloud\.js$|worker\/billing\.mjs$|tests\/(account-menu|paywall)-smoke\.cjs$|legal\/)/.test(p)){add(["account",...pub,"navigation"],p);continue;}
  if(/^(clang\/|pyodide\/|scripts\/optimise-coding\.cjs$|tests\/coding-runner-smoke\.cjs$)/.test(p)){add(["coding","orbital"],p);continue;}
  if(/^(logos\/|tests\/firm-animation-smoke\.cjs$)/.test(p)){add(["orbital",...firms],p);continue;}
  if(/^(cards\/|icons\/|branding\.css$|cards\.css$|lesson\.css$|anim\.(js|css)$|motion(-orbital-v21)?\.(css|js)$|orbital-v21\.(css|js)$|theme-control\.(css|js)$|tip\.css$|app\.css$|ui\.css$|tests\/orbital-smoke\.cjs$)/.test(p)){add(visual,p);continue;}
  // Shared bundle, build pipeline, migrations, deployment files, version
  // bumps, planner/tests and all unrecognised paths require every suite.
  return {include:jobs,reasons:[...reasons,"Full audit: shared or unclassified change "+p]};
 }
 return {include:jobs.filter(j=>chosen.has(j.name)),reasons:reasons.length?reasons:["Only lightweight checks needed"]};
}
module.exports={classify,jobs};
if(require.main===module){
 const fs=require("node:fs"),{execFileSync}=require("node:child_process");
 let paths=[],force=process.env.ORBI_FULL_AUDIT==="true";
 if(!force){try{
   execFileSync("git",["merge-base","--is-ancestor","origin/production-release","HEAD"]);
   paths=execFileSync("git",["diff","--no-renames","--name-only","-z","origin/production-release","HEAD"],{encoding:"utf8",maxBuffer:16*1024*1024}).split("\0").filter(Boolean);
 }catch(e){console.warn("Cannot establish production baseline; running full audit");force=true;}}
 const {include,reasons}=classify(paths,force);
 console.log("Changed paths:",JSON.stringify(paths));console.log("Selection:",reasons.join("\n"));console.log("Jobs:",include.map(j=>j.name).join(", "));
 fs.appendFileSync(process.env.GITHUB_OUTPUT,"matrix="+JSON.stringify({include})+"\n");
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,"## Browser audit selection\n\n"+include.map(j=>"- "+j.name).join("\n")+"\n\n"+reasons.map(r=>"- "+r.replace(/[\r\n]/g," ")).join("\n")+"\n");
}
