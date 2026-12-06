import { WorkerEntrypoint } from "cloudflare:workers";
import worker from "./worker.mjs";
import { admin } from "./admin.mjs";
import { trackerInvocation } from "./database.mjs";
import { serviceHealth } from "./service-health.mjs";

// A separate named entrypoint is the capability boundary. Never expose admin
// through the default fetch handler or bind this entrypoint to untrusted Workers.
export class TrackerAdminEntrypoint extends WorkerEntrypoint {
  async fetch(request) {
    try {
      const url=new URL(request.url);
      if(url.pathname==="/admin/service-health"){
        if(request.method!=="GET")return Response.json({error:"Read only"},{status:405});
        return Response.json(await serviceHealth(this.env,url.searchParams.get("fallback")==="1"),{headers:{"cache-control":"private, no-store"}});
      }
      return await trackerInvocation(this.env, env=>admin(request,env),Date.now(),"admin");
    } catch {
      console.error(JSON.stringify({ event: "tracker_admin_failure" }));
      return Response.json({ error: "Tracker administration unavailable" }, {
        status: 503, headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
      });
    }
  }
}
export default {
  async fetch(request,env){try{return await trackerInvocation(env,metered=>worker.fetch(request,metered),Date.now(),new URL(request.url).pathname==="/listings"?"listings":"report");}catch{return Response.json({error:"Tracker temporarily unavailable"},{status:503,headers:{"cache-control":"private, no-store"}});}},
  scheduled(controller,env,ctx){
    ctx.waitUntil(trackerInvocation(env,async metered=>{
      const pending=[];
      worker.scheduled(controller,metered,{waitUntil(promise){pending.push(promise);}});
      await Promise.all(pending);
    },controller.scheduledTime,"scheduler"));
  },
  queue(batch,env){return trackerInvocation(env,metered=>worker.queue(batch,metered),Date.now(),"queue");}
};
