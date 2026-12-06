import {trackerInvocation} from "./database.mjs";
import {tursoConfig} from "./turso-db.mjs";
import {d1Budget,d1Policy} from "./d1-usage.mjs";
// Short, secret-free reason for an unreachable Turso database.
export function tursoProblem(e){
 const m=String(e?.message||e?.code||"");
 if(/Invalid Turso endpoint/.test(m))return "TURSO_DATABASE_URL is not a valid https://<database>.turso.io (or libsql://) address.";
 if(/Missing Turso credentials/.test(m))return "Turso credentials are empty.";
 if(/Cannot find (module|package)|Failed to resolve|No such module/i.test(m))return "Turso client library missing from the tracker Worker build. Redeploy the tracker Worker.";
 if(/401|403|unauthori[sz]ed|forbidden|JWT|token/i.test(m))return "Turso rejected TURSO_AUTH_TOKEN (expired or for another database). Create a new token and update the repository secret.";
 if(/404|not found/i.test(m))return "Turso database at TURSO_DATABASE_URL was not found.";
 if(/timeout|timed out|abort/i.test(m))return "Turso did not respond in time.";
 return "Turso connection failed ("+m.replace(/[a-z0-9]{20,}/gi,"…").slice(0,120)+").";
}
// Called exclusively through TrackerAdminEntrypoint. Does not write data or
// change the configured backend, even when the fallback is reachable.
export async function serviceHealth(env,probeFallback=false){
 const backend=env.TRACKER_DB_BACKEND||"d1",out={backend,primaryReachable:false,primaryMs:null,fallbackConfigured:!!(env.TURSO_DATABASE_URL&&env.TURSO_AUTH_TOKEN),fallbackReachable:null,fallbackVerified:null,fallbackSnapshotReady:null,fallbackCopiedAt:null,fallbackAgeMs:null};
 out.missingSecrets=["TURSO_DATABASE_URL","TURSO_AUTH_TOKEN"].filter(name=>!env[name]);
 const at=Date.now();try{await trackerInvocation(env,async e=>{if(Number(await e.TRACKER_DB.prepare("SELECT 1 AS ok").first("ok"))!==1)throw Error("Probe failed");out.primaryReachable=true;out.primaryMs=Date.now()-at;
   if(backend==="d1"){try{const policy=d1Policy(env.TRACKER_D1_PLAN),usage=await d1Budget(e.TRACKER_DB,at,policy),elapsed=at-Math.floor(at/86400000)*86400000;out.trackerD1={at,windowStart:Math.floor(at/86400000)*86400000,plan:policy.plan,reads:usage.reads,writes:usage.writes,projectedReads:elapsed>=3600000?Math.round(usage.reads*86400000/elapsed):null,projectedWrites:elapsed>=3600000?Math.round(usage.writes*86400000/elapsed):null,readSoftLimit:policy.softReads,writeSoftLimit:policy.softWrites};}catch{out.trackerD1=null;}}
 },at,"health");}catch{}
 if(backend==="turso"){out.fallbackReachable=out.primaryReachable;out.fallbackVerified=out.primaryReachable;return out;}
 if(probeFallback&&out.fallbackConfigured){
   let client;
   try{const {createClient}=await import("@libsql/client/web");client=createClient(tursoConfig(env.TURSO_DATABASE_URL,env.TURSO_AUTH_TOKEN));const r=await client.execute("SELECT 1 AS ok");out.fallbackReachable=Number(r.rows[0]?.ok)===1;
     if(out.fallbackReachable){try{const m=await client.execute("SELECT state FROM tracker_migration_manifest WHERE id=1");out.fallbackVerified=m.rows[0]?.state==="verified";}catch{out.fallbackVerified=false;}
       try{const j=await client.execute("SELECT state,copied_at FROM tracker_migration_copy WHERE id=1");const row=j.rows[0];out.fallbackSnapshotReady=row?.state==="copied";out.fallbackCopiedAt=Number(row?.copied_at)||null;out.fallbackAgeMs=out.fallbackCopiedAt?Math.max(0,Date.now()-out.fallbackCopiedAt):null;}catch{} }
   }catch(e){out.fallbackReachable=false;out.fallbackError=tursoProblem(e);}finally{client?.close();}
 }return out;
}
