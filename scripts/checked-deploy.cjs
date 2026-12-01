/* Fail-closed Cloudflare deployment and explicit previous-version recovery.
 * The build must have passed unit checks before this command is invoked. */
const {execFileSync}=require("node:child_process");
const run=(args,capture=false)=>execFileSync("npx",["--yes","wrangler",...args],{encoding:"utf8",stdio:capture?["ignore","pipe","inherit"]:"inherit"});
function previousVersion(json){const data=JSON.parse(json),rows=Array.isArray(data)?data:data.deployments||data.result?.deployments||data.result;if(!Array.isArray(rows)||!rows.length)throw Error("No prior deployment found");const latest=[...rows].sort((a,b)=>Date.parse(b.created_on)-Date.parse(a.created_on))[0];if(!latest.versions||latest.versions.length!==1||latest.versions[0].percentage!==100||!/^[a-f0-9-]{36}$/i.test(latest.versions[0].version_id))throw Error("Automatic deployment requires an unambiguous prior version");return latest.versions[0].version_id}
async function probe(base,fetcher=fetch){
 const get=async path=>{const r=await fetcher(new URL(path,base),{redirect:"follow",cache:"no-store",signal:AbortSignal.timeout(15000)});return {status:r.status,text:await r.text()}};
 const [health,landing,demo,bank,app,firm]=await Promise.all(["/healthz","/","/demo/","/data/trading.json","/app-orbital-v21.js","/sections/firms.js"].map(get));
 if(health.status!==200||!JSON.parse(health.text).ok||landing.status!==200||!landing.text.includes("Prepare with")||demo.status!==200||!demo.text.includes('id="demo-root"')||bank.status!==403||app.status!==403||firm.status!==403)throw Error("Public health or premium-asset isolation failed");
}
async function deploy(){
 const base="https://orbitrading.org",before=previousVersion(run(["deployments","list","--json"],true));
 // Avoid a rollback to a version already failing the same public checks.
 await probe(base);
 run(["deploy"]);
 let failure;
 for(let i=0;i<6;i++){await new Promise(r=>setTimeout(r,5000));try{await probe(base);console.log("Production health and protected content checks passed");return}catch(e){failure=e}}
 const active=previousVersion(run(["deployments","list","--json"],true));
 if(active!==before){run(["rollback",before,"--message","Automatic rollback: post-deployment public health check failed"]);console.error("Rollback requested to previous healthy version");}
 throw failure||Error("Post-deployment verification failed");
}
module.exports={previousVersion,probe};if(require.main===module)deploy().catch(e=>{console.error(e.message);process.exitCode=1});
