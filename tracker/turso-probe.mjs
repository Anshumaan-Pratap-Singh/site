import {createClient} from "@libsql/client/web";
import {tursoConfig,tursoDatabase} from "./turso-db.mjs";
import worker from "./worker.mjs";
const cases={recent:"view=recent&scope=all",archive:"view=archive&scope=all&q=quant",filtered:"view=recent&scope=all&kind=Summer",saved:"view=saved&scope=all&ids=bench-00000"};
export default {async fetch(request,env){
  if(!env.PROBE_KEY||request.headers.get("authorization")!=="Bearer "+env.PROBE_KEY)return new Response(null,{status:404});
  const mode=new URL(request.url).searchParams.get("case");
  if(request.method!=="GET"||!Object.hasOwn(cases,mode))return new Response(null,{status:400});
  const client=createClient(tursoConfig(env.TURSO_DATABASE_URL,env.TURSO_AUTH_TOKEN));
  try{
    const db=tursoDatabase(client);
    const marker=await db.prepare("SELECT id FROM benchmark_manifest WHERE id=?").bind("orbitrading-synthetic-v1").first("id");
    if(marker!=="orbitrading-synthetic-v1")return Response.json({error:"Not the synthetic benchmark database"},{status:409});
    const start=performance.now();
    const response=await worker.fetch(new Request("https://tracker.internal/listings?"+cases[mode]),{TRACKER_DB:db});
    const body=await response.json();
    const elapsed=performance.now()-start;
    if(!response.ok||!Array.isArray(body.rows)||!body.rows.length)return Response.json({error:"Listing correctness check failed",status:response.status},{status:503});
    return Response.json({case:mode,rows:body.rows.length,elapsedMs:Math.round(elapsed*100)/100,...db.metrics()});
  }catch{return Response.json({error:"Probe failed"},{status:503});}
  finally{client.close();}
}};
