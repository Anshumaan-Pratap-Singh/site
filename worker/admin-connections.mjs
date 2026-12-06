// Connection status for the Admin Panel. Each check is independent, bounded and
// read-only, and reports one of: working, partial, missing (a secret or binding
// is not configured on the Worker) or error (configured but failing), with a
// human-readable reason. Secret values are never returned, only their names.
import {stripeProblem} from "./admin-stripe.mjs";
import {githubBuilds} from "./admin-data.mjs";

const TIMEOUT=8000;
const ok=(name,detail,extra={})=>({name,state:"working",detail,...extra});
const partial=(name,detail,extra={})=>({name,state:"partial",detail,...extra});
const missing=(name,detail,secrets=[])=>({name,state:"missing",detail,secrets});
const failed=(name,detail)=>({name,state:"error",detail});
const ms=start=>Date.now()-start;
const age=at=>{const h=Math.floor((Date.now()-at)/3600000);return h<1?"less than an hour ago":h<48?h+" hours ago":Math.floor(h/24)+" days ago";};

async function timed(name,run){
  try{return await Promise.race([run(),new Promise((_,reject)=>setTimeout(()=>reject(Object.assign(Error("timeout"),{timeout:true})),TIMEOUT+2000))]);}
  catch(e){return failed(name,e?.timeout?"No response within "+Math.round((TIMEOUT+2000)/1000)+" seconds.":"Check failed unexpectedly.");}
}

export async function checkBillingDatabase(env){
  if(!env.BILLING_DB)return missing("Billing database (D1)","BILLING_DB binding is not configured.");
  const start=Date.now();
  try{await env.BILLING_DB.prepare("SELECT 1 AS ok").first();return ok("Billing database (D1)","Responding in "+ms(start)+" ms.");}
  catch{return failed("Billing database (D1)","Query failed. Check the BILLING_DB binding and migrations.");}
}

export async function checkStripe(env,{issues,list}){
  const name="Stripe";
  const keyIssues=issues.filter(x=>/STRIPE_SECRET_KEY|STRIPE_MODE|Stripe mode|STRIPE_PRICE_ID/.test(x));
  if(keyIssues.some(x=>/missing/.test(x)))return missing(name,keyIssues.join(". ")+".",keyIssues.filter(x=>/missing/.test(x)).map(x=>x.split(" ")[0]));
  if(keyIssues.length)return failed(name,keyIssues.join(". ")+".");
  const start=Date.now();
  try{
    const price=await list("prices/"+encodeURIComponent(env.STRIPE_PRICE_ID));
    if(!price?.active)return failed(name,"Configured price "+env.STRIPE_PRICE_ID+" is inactive in Stripe.");
    if(price.livemode!==(env.STRIPE_MODE==="live"))return failed(name,"Configured price does not match "+env.STRIPE_MODE+" mode.");
    const kind=env.STRIPE_SECRET_KEY.startsWith("rk_")?"restricted key":"secret key";
    return ok(name,(env.STRIPE_MODE==="live"?"Live":"Test")+" mode, "+kind+". Price verified in "+ms(start)+" ms.");
  }catch(e){return failed(name,stripeProblem(e,"prices"));}
}

export async function checkWebhooks(env,lastWebhook){
  const name="Stripe webhooks";
  if(typeof env.STRIPE_WEBHOOK_SECRET!=="string"||!env.STRIPE_WEBHOOK_SECRET)return missing(name,"STRIPE_WEBHOOK_SECRET is not set, so subscription changes are not received.",["STRIPE_WEBHOOK_SECRET"]);
  if(!env.STRIPE_WEBHOOK_SECRET.startsWith("whsec_"))return failed(name,"STRIPE_WEBHOOK_SECRET should start with whsec_.");
  if(!Number.isFinite(lastWebhook))return partial(name,"Signing secret configured. No webhook event has been recorded yet.");
  return ok(name,"Signing secret configured. Last event processed "+age(lastWebhook)+".",{at:lastWebhook});
}

export async function checkTracker(env){
  const name="Recruitment tracker";
  if(!env.TRACKER_ADMIN)return missing(name,"TRACKER_ADMIN service binding is not configured.");
  const start=Date.now();
  try{const r=await env.TRACKER_ADMIN.fetch(new Request("https://tracker.internal/admin/overview",{signal:AbortSignal.timeout(TIMEOUT)}));
    if(!r.ok)return failed(name,"Tracker Worker answered HTTP "+r.status+".");
    return ok(name,"Tracker Worker responding in "+ms(start)+" ms.");}
  catch{return failed(name,"Tracker Worker did not respond. Check the orbitrading-tracker deployment.");}
}

// Turso is the tracker's recovery database; its secrets live on the tracker Worker.
export function tursoStatus(storage){
  const name="Turso (tracker recovery database)";
  if(!storage)return failed(name,"The tracker Worker did not return its storage health. Redeploy the tracker Worker.");
  if(!storage.fallbackConfigured)return missing(name,"Missing on the orbitrading-tracker Worker: "+(storage.missingSecrets?.length?storage.missingSecrets.join(", "):"TURSO_DATABASE_URL, TURSO_AUTH_TOKEN")+". The tracker deploy workflow copies them from the GitHub repository secrets.",storage.missingSecrets||["TURSO_DATABASE_URL","TURSO_AUTH_TOKEN"]);
  if(storage.fallbackReachable===false)return failed(name,storage.fallbackError||"Credentials are set, but Turso did not respond.");
  if(storage.fallbackReachable==null)return partial(name,"Credentials are set. Connectivity was not tested.");
  const copy=storage.fallbackSnapshotReady===true?"recovery copy verified"+(storage.fallbackAgeMs!=null?" ("+Math.floor(storage.fallbackAgeMs/3600000)+"h old)":""):storage.fallbackSnapshotReady===false?"recovery copy not ready yet":"recovery copy not reported";
  const stale=storage.fallbackAgeMs!=null&&storage.fallbackAgeMs>36*3600000;
  return (stale||storage.fallbackSnapshotReady===false?partial:ok)(name,"Connected; "+copy+". Active backend: "+(storage.backend==="turso"?"Turso":"D1")+".");
}
export async function readStorage(env){
  if(!env.TRACKER_ADMIN)return null;
  try{const r=await env.TRACKER_ADMIN.fetch(new Request("https://tracker.internal/admin/service-health?fallback=1",{signal:AbortSignal.timeout(TIMEOUT)}));return r.ok?await r.json():null;}catch{return null;}
}

export async function checkCloudflare(env,fetcher=fetch){
  const name="Cloudflare analytics";
  const need=[["CF_ANALYTICS_TOKEN",typeof env.CF_ANALYTICS_TOKEN==="string"&&env.CF_ANALYTICS_TOKEN.length>0],["CF_ANALYTICS_ACCOUNT_ID",/^[a-f0-9]{32}$/i.test(env.CF_ANALYTICS_ACCOUNT_ID||"")]].filter(([,v])=>!v).map(([k])=>k);
  if(need.length)return missing(name,"Missing on the orbitrading Worker: "+need.join(", ")+". Usage, request and error metrics need a read-only Cloudflare API token.",need);
  const headers={Authorization:"Bearer "+env.CF_ANALYTICS_TOKEN};
  try{
    let r=await fetcher("https://api.cloudflare.com/client/v4/accounts/"+env.CF_ANALYTICS_ACCOUNT_ID+"/tokens/verify",{headers,signal:AbortSignal.timeout(TIMEOUT)});
    if(r.status===404||r.status===400)r=await fetcher("https://api.cloudflare.com/client/v4/user/tokens/verify",{headers,signal:AbortSignal.timeout(TIMEOUT)});
    const data=await r.json().catch(()=>null);
    if(!r.ok||data?.success===false)return failed(name,r.status===401||r.status===403?"Cloudflare rejected CF_ANALYTICS_TOKEN (HTTP "+r.status+"). Create a new read-only token.":"Token check failed (HTTP "+r.status+").");
    if(data?.result?.status&&data.result.status!=="active")return failed(name,"CF_ANALYTICS_TOKEN is "+data.result.status+".");
    const probe=await fetcher("https://api.cloudflare.com/client/v4/graphql",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({query:'query{viewer{accounts(filter:{accountTag:"'+env.CF_ANALYTICS_ACCOUNT_ID+'"}){workersInvocationsAdaptive(limit:1,filter:{datetime_geq:"'+new Date(Date.now()-3600000).toISOString()+'"}){sum{requests}}}}}'}),signal:AbortSignal.timeout(TIMEOUT)});
    const graph=await probe.json().catch(()=>null);
    if(!probe.ok||graph?.errors?.length)return partial(name,"Token is active but cannot read account analytics. Add the Account Analytics: Read permission.");
    return ok(name,"Token active with account analytics access.");
  }catch{return failed(name,"Cloudflare API did not respond.");}
}

export async function checkGitHub(env,fetcher=fetch){
  const name="GitHub";
  const x=await githubBuilds(fetcher,env.ORBI_GITHUB_TOKEN);
  if(x.error)return (env.ORBI_GITHUB_TOKEN?failed:missing)(name,x.error+(env.ORBI_GITHUB_TOKEN?"":" Add a read-only ORBI_GITHUB_TOKEN to avoid shared rate limits."),env.ORBI_GITHUB_TOKEN?undefined:["ORBI_GITHUB_TOKEN"]);
  const auth=env.ORBI_GITHUB_TOKEN?"Authenticated":"Unauthenticated (shared 60 requests/hour limit)";
  return (env.ORBI_GITHUB_TOKEN?ok:partial)(name,auth+". Latest workflow run: "+(x.runs?.[0]?(x.runs[0].conclusion||x.runs[0].status):"none")+".");
}

export async function checkResend(env,fetcher=fetch){
  const name="Resend email";
  const key=env.RESEND_API_KEY;
  if(typeof key!=="string"||!key)return missing(name,"RESEND_API_KEY is not set on the orbitrading Worker, so contract, reminder and service emails cannot be sent.",["RESEND_API_KEY"]);
  if(!key.startsWith("re_"))return failed(name,"RESEND_API_KEY should start with re_.");
  let outbox=null;
  try{outbox=await env.BILLING_DB?.prepare("SELECT SUM(sent_at IS NULL) AS pending,SUM(sent_at IS NULL AND attempts>=3) AS failing,MAX(sent_at) AS last FROM email_outbox").first();}catch{}
  const queue=outbox?(" Outbox: "+(outbox.pending||0)+" pending"+(outbox.failing?", "+outbox.failing+" repeatedly failing":"")+(outbox.last?"; last sent "+age(outbox.last):"")+"."):"";
  try{
    const r=await fetcher("https://api.resend.com/domains",{headers:{authorization:"Bearer "+key},signal:AbortSignal.timeout(TIMEOUT)});
    const data=await r.json().catch(()=>null);
    if(r.ok){
      const domains=Array.isArray(data?.data)?data.data:[];
      const domain=domains.find(d=>d.name==="orbitrading.org");
      if(!domain)return failed(name,"Key works, but orbitrading.org is not a domain in this Resend account."+queue);
      if(domain.status!=="verified")return partial(name,"orbitrading.org is "+domain.status+" in Resend. Emails send only from a verified domain."+queue);
      return (outbox?.failing?partial:ok)(name,"Key valid; orbitrading.org verified."+queue);
    }
    if(r.status===401&&/restricted/i.test(String(data?.name||data?.message||"")))return (outbox?.failing?partial:ok)(name,"Sending-only key configured (domain status cannot be read with it)."+queue);
    if(r.status===401||r.status===403)return failed(name,"Resend rejected RESEND_API_KEY (HTTP "+r.status+")."+queue);
    return failed(name,"Resend answered HTTP "+r.status+"."+queue);
  }catch{return failed(name,"Resend API did not respond."+queue);}
}

export async function checkFirebase(fetcher=fetch){
  const name="Firebase sign-in";
  try{const r=await fetcher("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",{signal:AbortSignal.timeout(TIMEOUT)});
    const data=r.ok?await r.json():null;
    return Array.isArray(data?.keys)&&data.keys.length?ok(name,"Token signing keys available."):failed(name,"Signing keys unavailable (HTTP "+r.status+").");}
  catch{return failed(name,"Google token keys did not respond.");}
}

export async function connectionReport(env,{issues,list,lastWebhook,storage,fetcher=fetch}){
  const checks=await Promise.all([
    timed("Billing database (D1)",()=>checkBillingDatabase(env)),
    timed("Stripe",()=>checkStripe(env,{issues,list})),
    timed("Stripe webhooks",()=>checkWebhooks(env,lastWebhook)),
    timed("Firebase sign-in",()=>checkFirebase(fetcher)),
    timed("Recruitment tracker",()=>checkTracker(env)),
    timed("Turso (tracker recovery database)",async()=>tursoStatus(storage===undefined?await readStorage(env):storage)),
    timed("Cloudflare analytics",()=>checkCloudflare(env,fetcher)),
    timed("GitHub",()=>checkGitHub(env,fetcher)),
    timed("Resend email",()=>checkResend(env,fetcher)),
  ]);
  return {at:Date.now(),checks,summary:{working:checks.filter(c=>c.state==="working").length,total:checks.length}};
}
