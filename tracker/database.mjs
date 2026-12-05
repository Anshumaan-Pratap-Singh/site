import {meteredInvocation} from "./d1-usage.mjs";
import {tursoConfig,tursoDatabase} from "./turso-db.mjs";
const tursoCacheIdentity={};
export async function trackerInvocation(env,callback,now=Date.now()){
  const backend=env.TRACKER_DB_BACKEND||"d1";
  if(backend==="d1")return meteredInvocation(env,callback,now);
  if(backend!=="turso")throw Error("Unknown tracker database backend");
  const config=tursoConfig(env.TRACKER_TURSO_DATABASE_URL,env.TRACKER_TURSO_AUTH_TOKEN);
  // Benchmark credentials must never become production credentials.
  if(!new URL(config.url).hostname.startsWith("orbitrading-tracker-"))throw Error("Not a dedicated production tracker endpoint");
  const {createClient}=await import("@libsql/client/web");
  const client=createClient(config);
  try{
    const db=tursoDatabase(client,{cacheIdentity:tursoCacheIdentity});
    const ready=await db.prepare("SELECT state FROM tracker_migration_manifest WHERE id=1").first("state");
    if(ready!=="verified")throw Error("Turso snapshot not verified");
    return await callback({...env,TRACKER_DB:db,D1_METERED:false,TRACKER_BACKEND:"turso"});
  }finally{client.close();}
}
