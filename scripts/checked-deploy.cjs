/* Upload and verify a production version before directing traffic to it. */
const {execFileSync}=require("node:child_process");
const production="https://orbitrading.org";
const liveWorker="https://orbitrading.amsmzk07.workers.dev";
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const run=(args,capture=false)=>execFileSync("npx",["--yes","wrangler@4.170.0",...args],{
 encoding:"utf8",stdio:capture?["ignore","pipe","inherit"]:"inherit"
});
function previousVersion(json){
 const data=JSON.parse(json),rows=Array.isArray(data)?data:data.deployments||data.result?.deployments||data.result;
 if(!Array.isArray(rows)||!rows.length)throw Error("No prior deployment found");
 const latest=[...rows].sort((a,b)=>Date.parse(b.created_on)-Date.parse(a.created_on))[0];
 if(latest.versions?.length!==1||latest.versions[0].percentage!==100||!uuid.test(latest.versions[0].version_id))
   throw Error("Automatic deployment requires an unambiguous prior version");
 return latest.versions[0].version_id;
}
function uploadedVersion(output){
 const version=output.match(/Worker Version ID:\s+([\da-f-]+)/i)?.[1];
 const url=output.match(/Version Preview URL:\s+(https:\/\/[^\s]+)/)?.[1];
 if(!uuid.test(version||"")||!url||new URL(url).origin!==`https://${version.slice(0,8)}-orbitrading.amsmzk07.workers.dev`)
   throw Error("Production version preview unavailable");
 return {version,url};
}
async function probe(base,fetcher=fetch,expectedVersion,{allowStaleBilling=false}={}){
 const get=async path=>{
   const r=await fetcher(new URL(path,base),{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
   return {status:r.status,text:await r.text()};
 };
 const [health,billing,landing,demo,bank,app,firm,coding]=await Promise.all(
   ["/healthz","/api/billing/preflight","/","/demo/","/data/trading.json","/app-orbital-v21.js","/sections/firms.js","/data/coding.json"].map(get)
 );
 const billingState=JSON.parse(billing.text);
 const billingReady=billing.status===200&&billingState.ready===true;
 // Only the already-serving version can be unhealthy during a pricing recovery.
 // Candidate and post-promotion checks always require working live billing.
 const staleBilling=allowStaleBilling&&!expectedVersion&&billing.status===503&&billingState.ready===false&&["plan_unavailable","plan_mismatch","resource_missing"].includes(billingState.reason);
 if(health.status!==200||(!billingReady&&!staleBilling)||
    landing.status!==200||!landing.text.includes('class="landing-main"')||demo.status!==200||
    !demo.text.includes('id="demo-root"')||bank.status!==403||app.status!==403||firm.status!==403||coding.status!==403)
   throw Error("Production health, live billing or premium-asset isolation failed");
 const status=JSON.parse(health.text);
 if(!status.ok||status.mode!=="live"||status.paywall!=="enforced"||(expectedVersion&&status.version!==expectedVersion))
   throw Error("Unexpected production Worker, version or billing mode");
 if(expectedVersion){
   const protectedCoding=await get("/api/coding/"+"0".repeat(64)+"/top-of-book/evaluation");
   if(protectedCoding.status!==403)throw Error("Protected Coding Bank evaluation isolation failed");
 }
}
async function deploy(){
 const before=previousVersion(run(["deployments","list","--json"],true));
 // Check the live Worker independently of the custom domain, which may need
 // recovery. Retain this version as the rollback target.
 await probe(liveWorker,fetch,undefined,{allowStaleBilling:true});
 const commit=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
 if(!/^[a-f0-9]{40}$/.test(commit))throw Error("Cannot identify the production source commit");
 const uploaded=uploadedVersion(run(["versions","upload","--tag","sha-"+commit],true));
 await probe(uploaded.url,fetch,uploaded.version);
 // Avoid superseding an out-of-band deployment while validating the candidate.
 if(previousVersion(run(["deployments","list","--json"],true))!==before)
   throw Error("The active production version changed during validation");
 run(["versions","deploy",uploaded.version+"@100%","--yes","--message","Verified production preview"]);
 let failure;
 for(let i=0;i<6;i++){
   await new Promise(r=>setTimeout(r,5000));
   try{
     await Promise.all([probe(production,fetch,uploaded.version),probe(liveWorker,fetch,uploaded.version)]);
     console.log("Production version, live billing and protected content checks passed");
     // `versions upload/deploy` never changes cron triggers; apply the ones in wrangler.json
     // (hourly customer-email run). A failure here leaves the verified version serving.
     try{run(["triggers","deploy"]);}catch(e){console.error("Cron trigger update failed; customer emails will not be retried hourly until it succeeds");process.exitCode=1;}
     return;
   }catch(e){failure=e;}
 }
 if(previousVersion(run(["deployments","list","--json"],true))===uploaded.version){
   run(["rollback",before,"--yes","--message","Automatic rollback: production verification failed"]);
   await probe(liveWorker,fetch,undefined,{allowStaleBilling:true});
   console.error("Rolled back to the previous version; billing may still require recovery");
 }
 throw failure||Error("Post-deployment verification failed");
}
module.exports={previousVersion,probe,uploadedVersion};
if(require.main===module)deploy().catch(e=>{console.error(e.message);process.exitCode=1;});
