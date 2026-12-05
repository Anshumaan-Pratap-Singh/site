import { WorkerEntrypoint } from "cloudflare:workers";
import worker from "./worker.mjs";
import { admin } from "./admin.mjs";
import { meteredInvocation } from "./d1-usage.mjs";

// A separate named entrypoint is the capability boundary. Never expose admin
// through the default fetch handler or bind this entrypoint to untrusted Workers.
export class TrackerAdminEntrypoint extends WorkerEntrypoint {
  async fetch(request) {
    try {
      return await meteredInvocation(this.env, env=>admin(request,env));
    } catch {
      console.error(JSON.stringify({ event: "tracker_admin_failure" }));
      return Response.json({ error: "Tracker administration unavailable" }, {
        status: 503, headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
      });
    }
  }
}
export default {
  fetch(request,env){return meteredInvocation(env,metered=>worker.fetch(request,metered));},
  scheduled(controller,env,ctx){
    ctx.waitUntil(meteredInvocation(env,async metered=>{
      const pending=[];
      worker.scheduled(controller,metered,{waitUntil(promise){pending.push(promise);}});
      await Promise.all(pending);
    },controller.scheduledTime));
  },
  queue(batch,env){return meteredInvocation(env,metered=>worker.queue(batch,metered));}
};
