import {trackerInvocation} from "./database.mjs";
import {tursoConfig} from "./turso-db.mjs";
// Called exclusively through TrackerAdminEntrypoint. Does not write data or
// change the configured backend, even when the fallback is reachable.
export async function serviceHealth(env,probeFallback=false){
 const backend=env.TRACKER_DB_BACKEND||"d1",out={backend,primaryReachable:false,primaryMs:null,fallbackConfigured:!!(env.TURSO_DATABASE_URL&&env.TURSO_AUTH_TOKEN),fallbackReachable:null,fallbackVerified:null};
 out.missingSecrets=["TURSO_DATABASE_URL","TURSO_AUTH_TOKEN"].filter(name=>!env[name]);
 const at=Date.now();try{await trackerInvocation(env,async e=>{if(Number(await e.TRACKER_DB.prepare("SELECT 1 AS ok").first("ok"))!==1)throw Error("Probe failed");});out.primaryReachable=true;out.primaryMs=Date.now()-at;}catch{}
 if(backend==="turso"){out.fallbackReachable=out.primaryReachable;out.fallbackVerified=out.primaryReachable;return out;}
 if(probeFallback&&out.fallbackConfigured){
   let client;
   try{const {createClient}=await import("@libsql/client/web");client=createClient(tursoConfig(env.TURSO_DATABASE_URL,env.TURSO_AUTH_TOKEN));const r=await client.execute("SELECT 1 AS ok");out.fallbackReachable=Number(r.rows[0]?.ok)===1;
     if(out.fallbackReachable){try{const m=await client.execute("SELECT state FROM tracker_migration_manifest WHERE id=1");out.fallbackVerified=m.rows[0]?.state==="verified";}catch{out.fallbackVerified=false;}}
   }catch{out.fallbackReachable=false;}finally{client?.close();}
 }return out;
}
