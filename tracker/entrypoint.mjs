import { WorkerEntrypoint } from "cloudflare:workers";
import worker from "./worker.mjs";
import { admin } from "./admin.mjs";

// A separate named entrypoint is the capability boundary. Never expose admin
// through the default fetch handler or bind this entrypoint to untrusted Workers.
export class TrackerAdminEntrypoint extends WorkerEntrypoint {
  async fetch(request) {
    try {
      return await admin(request, this.env);
    } catch {
      console.error(JSON.stringify({ event: "tracker_admin_failure" }));
      return Response.json({ error: "Tracker administration unavailable" }, {
        status: 503, headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
      });
    }
  }
}
export default worker;
