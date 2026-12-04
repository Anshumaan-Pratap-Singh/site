// Runtime route registry. Code-reviewed routes live in registry.mjs. Routes that
// autonomous discovery registers live in D1 (tracker_route) and are merged here so
// new monitoring starts without a deployment.
//
// Security: a stored route is never trusted as a URL. Only its public evidence URL
// and platform are read back, and portalSource() rebuilds the request target from
// a fixed allow-list of ATS host patterns. A tampered row cannot point the
// scanner at an arbitrary host.
import { firmById, portalSource, sourceById, sources, staticSourceIds } from "./registry.mjs";

const refreshMs = 5 * 60_000;
let loadedAt = -Infinity, runtime = [], loading = null;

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

export async function ensureRoutes(db, now = Date.now(), force = false) {
  if (!force && now - loadedAt < refreshMs) return runtime;
  if (loading) return loading;
  loading = (async () => {
    let rows = [];
    try {
      rows = (await db.prepare("SELECT id,firm,adapter,config,lifecycle FROM tracker_route WHERE lifecycle='active' ORDER BY id LIMIT 600").bind().all()).results;
    } catch {
      // Before migration 0011 is applied the table does not exist. Keep code routes only.
      rows = [];
    }
    for (const source of runtime) if (!staticSourceIds.has(source.id)) sourceById.delete(source.id);
    const next = [];
    for (const row of rows) {
      const source = buildRuntimeSource(row);
      if (!source) continue;
      next.push(source);
      sourceById.set(source.id, source);
    }
    runtime = next;
    loadedAt = now;
    return runtime;
  })();
  try { return await loading; } finally { loading = null; }
}

// Test helper: forget runtime routes between isolated databases.
export function resetRoutes() {
  for (const source of runtime) if (!staticSourceIds.has(source.id)) sourceById.delete(source.id);
  runtime = [];
  loadedAt = -Infinity;
}
