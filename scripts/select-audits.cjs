"use strict";

const quick={name:"quick",browser:"chromium",suites:"quick"};
const orbital={name:"orbital",browser:"chromium",suites:"orbital"};
const dashboard=[
 {name:"dashboard-chromium",browser:"chromium",suites:"orbital",orbitalScope:"dashboard"},
 {name:"dashboard-webkit",browser:"webkit",suites:"orbital",orbitalScope:"dashboard"}
];
const jobs=[
 {...quick,name:"quick-and-firms",suites:"quick firm-animation content"},
 {name:"navigation",browser:"chromium",suites:"lazy-sections routes tracker tracker-admin text-fit"},
 orbital,
 {...dashboard[1],name:"dashboard-and-firms-webkit",suites:"orbital firm-animation"},
 {name:"account",browser:"chromium",suites:"paywall account-menu"},
 {name:"coding",browser:"chromium",suites:"coding-runner coding-bank"},
 {name:"desktop-practice",browser:"chromium",suites:"game-trainer"},
 {name:"phone-chromium",browser:"chromium",suites:"game-trainer",width:360,height:640},
 {name:"phone-webkit",browser:"webkit",suites:"game-trainer",width:390,height:844},
 {name:"public-chromium",browser:"chromium",suites:"public-site"},
 {name:"public-webkit",browser:"webkit",suites:"public-site"}
];

// These two sources feed only the dashboard animation and its scoped styles.
// The public adapter reads the separate shared orbital source. All other
// runtime changes (including work in that shared source) require the full matrix.
const dashboardSources=new Set(["src/dashboard-orbit.js","src/dashboard-orbit.css","tests/dashboard-orbit-check.cjs","tests/dashboard-orbit.test.cjs"]);
// These are the source inputs only the generated public shell loads.
// The shared workspace files, engines and auth gateway intentionally have no narrow entry.
const publicSources=new Set(["landing/index.html","demo/index.html","landing-orbit-adapter.css",
 "landing-orbit-adapter.js","demo-games.css","demo-runtime.js","public-site.css","public-site.js",
 "legal/terms/index.html","legal/privacy/index.html","legal/subscriptions/index.html","legal/legal.css","legal/legal-orbit-adapter.js"]);
const docs=new Set(["README.md",".gitignore","docs/optimization-audit.md","docs/d1-performance.md"]);
const trackerJob=jobs.find(job=>job.name==="navigation"),accountJob=jobs.find(job=>job.name==="account");
function trackerOnly({status,path}){
 // Only server-side tracker code/data and its explicit test fixtures. Shared
 // billing, auth, frontend assets, native app, CI and unknown changes stay full.
 return (status==="A"||status==="M")&&(
  /^tracker\/(?:[^/]+\.(?:mjs|json)|migrations\/\d+_[\w-]+\.sql)$/.test(path)||
  ["worker/tracker-admin-page.mjs","worker/infrastructure.mjs","tests/tracker-admin-smoke.cjs","tests/tracker-autonomy.test.mjs","tests/tracker.test.mjs","tests/tracker-progress.test.cjs"].includes(path)
 );
}

function classify(changes,force=false){
 if(force)return {include:jobs,reason:"Full audit requested or production baseline unavailable"};
 const relevant=changes.filter(({path})=>!docs.has(path));
 if(!relevant.length)return {include:[quick],reason:"Only documentation or no pending changes"};
 if(relevant.every(trackerOnly))return {include:[quick,trackerJob,accountJob],reason:"Tracker-only changes: navigation, tracker/admin, account isolation and quick smoke; all unit tests still run"};
 if(relevant.every(({status,path})=>(status==="M"&&(dashboardSources.has(path)||publicSources.has(path)))||(status==="A"&&["tests/dashboard-orbit-check.cjs","tests/dashboard-orbit.test.cjs"].includes(path)))){
  const include=[];
  if(relevant.some(({path})=>dashboardSources.has(path)))include.push(...dashboard);
  if(relevant.some(({path})=>publicSources.has(path)))include.push(...jobs.filter(job=>job.suites==="public-site"));
  return {include,reason:"Only dashboard orbit or public shell depend on the changes"};
 }
 return {include:jobs,reason:"Shared, structural or unclassified changes"};
}

function productionChanges(run){
 run(["merge-base","--is-ancestor","origin/production-release","HEAD"]);
 const output=run(["diff","--no-renames","--name-status","-z","origin/production-release","HEAD"]);
 const fields=output.split("\0");
 if(fields.pop()!==""||fields.length%2)throw Error("Unexpected Git diff output");
 const changes=[];
 for(let i=0;i<fields.length;i+=2)changes.push({status:fields[i],path:fields[i+1]});
 return changes;
}
module.exports={classify,jobs,productionChanges};

if(require.main===module){
 const fs=require("node:fs"),{execFileSync}=require("node:child_process");
 let changes=[],force=process.env.ORBI_FULL_AUDIT==="true";
 if(!force){
  try{
   changes=productionChanges(args=>execFileSync("git",args,{encoding:"utf8",maxBuffer:16*1024*1024}));
  }catch(error){
   console.warn("Cannot establish production baseline:",error.message);
   force=true;
  }
 }
 const {include,reason}=classify(changes,force);
 console.log("Changed paths:",JSON.stringify(changes));
 console.log("Selection:",reason,include.map(j=>j.name).join(", "));
 fs.appendFileSync(process.env.GITHUB_OUTPUT,"matrix="+JSON.stringify({include})+"\n");
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
  "## Browser audit selection\n\n"+reason+"\n\n"+include.map(job=>"- "+job.name).join("\n")+"\n");
}
