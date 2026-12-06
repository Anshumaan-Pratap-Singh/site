// Runtime route registry. Code-reviewed routes live in registry.mjs. Routes that
// autonomous discovery registers live in D1 (tracker_route) and are merged here so
// new monitoring starts without a deployment.
//
// Security: a stored route is never trusted as a URL. Only its public evidence URL
// and platform are read back, and portalSource() rebuilds the request target from
// a fixed allow-list of ATS host patterns. A tampered row cannot point the
// scanner at an arbitrary host.
import { firmById, portalSource, sourceById, sources, staticSourceIds } from "./registry.mjs";
import {rawDatabase} from "./d1-usage.mjs";

const refreshMs = 5 * 60_000;
let loadedAt = -Infinity, fullAt=-Infinity, runtime = [], loading = null, loadedDatabase=null, loadedRevision=null;

export function allSources() { return runtime.length ? [...sources, ...runtime] : sources; }
export function runtimeSources() { return runtime; }

export function buildRuntimeSource(row) {
  let config;
  try { config = JSON.parse(row.config); } catch { return null; }
  const firm = firmById.get(row.firm);
  if (!firm || typeof config?.evidence !== "string") return null;
  const source = portalSource(firm, { url: config.evidence, platform: config.platform }, "discovery");
  if (!source || source.id !== row.id || staticSourceIds.has(source.id)) return null;
  return { ...source, runtime: true, lifecycle: row.lifecycle };
}

export async function ensureRoutes(db, now = Date.now(), force = false, strict = false) {
  const identity=rawDatabase(db);
  if (!force && identity===loadedDatabase && now>=loadedAt && now-loadedAt<refreshMs) return runtime;
  if (!loading) loading = (async () => {
    const rev=(await db.prepare("SELECT value FROM scheduler WHERE key='runtime-route-revision'").bind().first())?.value;
    if(rev!=null&&identity===loadedDatabase&&rev===loadedRevision&&now>=fullAt&&now-fullAt<6*60*60_000){
      loadedAt=now;return runtime;
    }
    const rows = (await db.prepare("SELECT id,firm,adapter,config,lifecycle FROM tracker_route WHERE lifecycle='active' ORDER BY id LIMIT 600").bind().all()).results;
    for (const source of runtime) if (!staticSourceIds.has(source.id)) sourceById.delete(source.id);
    const next = [];
    for (const row of rows) {
      const source = buildRuntimeSource(row);
      if (!source) continue;
      next.push(source);
      sourceById.set(source.id, source);
    }
    runtime = next;
    loadedAt = fullAt = now;loadedDatabase=identity;loadedRevision=rev??null;
    return runtime;
  })();
  const pending=loading;
  try { return await pending; }
  catch(error) { if(strict) throw error; return runtime; }
  finally { if(loading===pending) loading=null; }
}

// Test helper: forget runtime routes between isolated databases.
export function resetRoutes() {
  for (const source of runtime) if (!staticSourceIds.has(source.id)) sourceById.delete(source.id);
  runtime = [];
  loadedAt = fullAt = -Infinity;loadedDatabase=null;loadedRevision=null;
}
