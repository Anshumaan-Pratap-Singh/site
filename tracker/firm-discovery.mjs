// Autonomous recruitment source discovery and rediscovery.
//
// For one registered firm per run, read up to three of the employer's own careers
// pages (robots.txt, origin leases and the shared external budget apply), find links
// to applicant tracking systems, and register supported ones as runtime routes.
//
// Safety rules:
// - Only pages on the employer's own registrable domain are fetched.
// - A link found there is the identity evidence for the route (first-party link).
// - New routes start unverified. Listings from them are labelled unverified until the
//   route passes two structurally valid scans.
// - Discovery never fetches the discovered ATS itself. The normal scanner does,
//   under the same robots and budget rules, after the route is registered.
// - Unsupported platforms are recorded as explicit gaps, never guessed around.
// - Page content is treated as data. Nothing in it can change configuration except
//   through the fixed URL patterns in platforms.portalRoute().
import seeds from "./discovery-seeds.json" with { type: "json" };
import { body, SourceError } from "./http.mjs";
import { read } from "./adapters.mjs";
import { checkRobots, metered } from "./ingestion.mjs";
import { originLease, originRelease, reserve } from "./operations.mjs";
import { portalRoute, registrable, unsupportedPlatform } from "./platforms.mjs";
import { firmById, portalSource } from "./registry.mjs";
import { allSources, ensureRoutes } from "./routes.mjs";

const day = 86_400_000;
const bind = (db, sql, ...args) => db.prepare(sql).bind(...args);
const careerLink = /career|jobs?\b|student|graduate|early|campus|intern|vacanc|opportunit|join-us|joinus|programmes?|programs?/i;
export const discoveryLimits = Object.freeze({ pages: 3, newRoutes: 3, pageBytes: 1_500_000 });

export async function event(db, kind, subject, severity, detail, now = Date.now()) {
  try {
    await bind(db, "INSERT INTO tracker_event(at,kind,subject,severity,detail) VALUES(?,?,?,?,?)",
      now, kind, String(subject).slice(0, 200), severity, detail ? JSON.stringify(detail).slice(0, 4000) : null).run();
  } catch { /* events are diagnostic; never fail the caller */ }
}

// Ask for a firm to be rediscovered soon (route failure, quarantine, platform change).
export async function requestRediscovery(db, firm, reason, now = Date.now()) {
  await bind(db, `INSERT INTO tracker_firm_state(firm,next_discovery,outcome) VALUES(?,?,?)
    ON CONFLICT(firm) DO UPDATE SET next_discovery=MIN(next_discovery,excluded.next_discovery),outcome=excluded.outcome`,
  firm, now, "rediscovery_requested:" + String(reason).slice(0, 60)).run();
}

export function extractLinks(html, page) {
  const found = new Set();
  const text = html.slice(0, discoveryLimits.pageBytes);
  for (const m of text.matchAll(/https?:\\?\/\\?\/[^\s"'<>`)\]}]{4,400}/g)) {
    found.add(m[0].replace(/\\\//g, "/").replace(/&amp;/g, "&").replace(/[.,;]+$/, ""));
    if (found.size > 3000) break;
  }
  for (const m of text.matchAll(/\b(?:href|src|data-href|data-url)\s*=\s*(["'])([^"'#][^"']{0,400})\1/gi)) {
    try { found.add(new URL(m[2].replace(/&amp;/g, "&"), page).href); } catch {}
    if (found.size > 3000) break;
  }
  return [...found];
}

function knownIds() {
  return new Set(allSources().map(source => source.id));
}

export async function discoverFirm(db, firmId, clock = Date.now, fetcher = fetch) {
  const firm = firmById.get(firmId);
  if (!firm) return { outcome: "unknown_firm" };
  const now = clock();
  // Lease the firm for an hour so overlapping deliveries cannot double-process it.
  const lease = await bind(db, `INSERT INTO tracker_firm_state(firm,next_discovery) VALUES(?,?)
    ON CONFLICT(firm) DO UPDATE SET next_discovery=excluded.next_discovery WHERE tracker_firm_state.next_discovery<=?
    RETURNING failures`, firmId, now + 3_600_000, now).first();
  if (!lease) return { outcome: "not_due" };
  await ensureRoutes(db, now);
  const metrics = { requests: 0 }, owner = crypto.randomUUID();
  const upstream = metered(db, clock, fetcher, metrics);
  const robotsCache = new Map();
  const home = registrable(new URL(firm.website).hostname);
  const pages = [...(seeds[firmId] || [])];
  const visited = [], found = new Map(), unsupported = new Set(), blocked = [];
  const known = knownIds();
  let outcome = "no_route_found", error = null;
  const consider = (raw, page) => {
    const route = portalRoute(raw);
    if (route) {
      const source = portalSource(firm, { url: route.evidence, platform: route.platform }, "discovery");
      if (source && !known.has(source.id) && !found.has(source.id)) found.set(source.id, { source, evidence: page, platform: route.platform });
      return;
    }
    const other = unsupportedPlatform(raw);
    if (other) unsupported.add(other);
  };
  try {
    if (!await reserve(db, "discover", 1, now)) throw new SourceError("discover_budget");
    for (let i = 0; i < pages.length && visited.length < discoveryLimits.pages; i++) {
      const page = pages[i];
      const origin = new URL(page).origin;
      try {
        const verify = async target => {
          if (!await originLease(db, target.origin, owner, clock())) throw new SourceError("host_cooldown");
          await checkRobots(db, target.href, clock, upstream, metrics, robotsCache);
        };
        // Follow up to two redirects inside the employer's domain. A redirect straight
        // to an ATS is itself first-party evidence and is captured without fetching it.
        let atsRedirect = null;
        const cached=await bind(db,"SELECT etag,modified,links FROM tracker_employer_page_cache WHERE firm=? AND url=? AND revision=1",firmId,page).first();
        const validators=Object.fromEntries([["if-none-match",cached?.etag],["if-modified-since",cached?.modified]].filter(([,value])=>value));
        const { response,unchanged,target } = await read(new URL(page), validators, upstream, verify, "discovery", next => {
          if (registrable(next.hostname) === home) return true;
          atsRedirect = next.href;
          return false;
        }).catch(e => {
          if (atsRedirect) return { response: null };
          throw e;
        });
        visited.push(page);
        if (atsRedirect) { consider(atsRedirect, page); continue; }
        let links;
        if(unchanged){
          if(!cached||!Object.keys(validators).length||target!==new URL(page).href)throw new SourceError("format");
          links=JSON.parse(cached.links);
        }else{
          if (!/text\/html|application\/xhtml/i.test(response.headers.get("content-type") || "")) { await response.body?.cancel(); continue; }
          const html = await body(response, discoveryLimits.pageBytes, metrics);
          links=extractLinks(html,page);
          // Retain exactly the ordered links the discovery pipeline can consume.
          const relevant=links.filter(link=>{
            if(portalRoute(link)||unsupportedPlatform(link))return true;
            try{const u=new URL(link);return u.protocol==="https:"&&registrable(u.hostname)===home&&careerLink.test(u.pathname);}catch{return false;}
          });
          const etag=response.headers.get("etag"),modified=response.headers.get("last-modified"),packed=JSON.stringify(relevant);
          if(target===new URL(page).href&&(etag||modified)&&packed.length<=80000){
            try{await bind(db,`INSERT INTO tracker_employer_page_cache(firm,url,etag,modified,links,checked_at,revision) VALUES(?,?,?,?,?,?,1)
              ON CONFLICT(firm,url) DO UPDATE SET etag=excluded.etag,modified=excluded.modified,links=excluded.links,checked_at=excluded.checked_at,revision=1`,
              firmId,page,etag?.slice(0,250)||null,modified?.slice(0,250)||null,packed,now).run();}catch{/* cache must not suppress discovery */}
          }else if(cached)try{await bind(db,"DELETE FROM tracker_employer_page_cache WHERE firm=? AND url=?",firmId,page).run();}catch{}
        }
        for (const link of links) {
          consider(link, page);
          // Queue one level of same-domain careers pages, never more than the page cap.
          try {
            const next = new URL(link);
            if (next.protocol === "https:" && registrable(next.hostname) === home && careerLink.test(next.pathname) &&
                !pages.includes(next.href) && pages.length < 12 && !/\.(?:pdf|jpe?g|png|gif|svg|css|js|ico|woff2?)$/i.test(next.pathname)) {
              next.hash = "";
              pages.push(next.href);
            }
          } catch {}
        }
      } catch (e) {
        const code = e instanceof SourceError ? e.code : "network";
        if (["robots_disallowed", "restricted", "authentication_required"].includes(code)) blocked.push({ origin, code });
        else if (code.endsWith("_budget")) throw e;
        else blocked.push({ origin, code });
      } finally {
        await originRelease(db, owner, clock());
      }
    }
    const added = [];
    for (const { source, evidence, platform } of [...found.values()].slice(0, discoveryLimits.newRoutes)) {
      const quarantined = await bind(db, `SELECT id FROM source_health WHERE firm=? AND quarantined_at IS NOT NULL
        AND id NOT IN (SELECT replaces FROM tracker_route WHERE replaces IS NOT NULL) LIMIT 1`, firmId).first();
      const config = JSON.stringify({ evidence: source.evidence, platform });
      const result = await bind(db, `INSERT INTO tracker_route(id,firm,adapter,config,lifecycle,origin,evidence_url,first_party,replaces,discovered_at,updated_at)
        VALUES(?,?,?,?,'active',?,?,1,?,?,?) ON CONFLICT(id) DO NOTHING`,
      source.id, firmId, source.adapter, config, lease.failures || quarantined ? "rediscovery" : "discovery",
      evidence, quarantined?.id || null, now, now).run();
      if (result.meta.changes) {
        added.push(source.id);
        await event(db, "route_discovered", source.id, "info", { firm: firmId, evidence, replaces: quarantined?.id || null }, now);
      }
    }
    if (added.length) await ensureRoutes(db, now, true);
    outcome = added.length ? "routes_found" : unsupported.size ? "unsupported_platform" :
      blocked.length && blocked.length === visited.length + blocked.length ? "pages_blocked" : "no_route_found";
    if (unsupported.size && !added.length)
      await event(db, "unsupported_platform", firmId, "attention", { platforms: [...unsupported] }, now);
    const hasVerified = await bind(db, `SELECT 1 FROM source_health INDEXED BY source_verified_firm WHERE firm=? AND validations>=2 AND quarantined_at IS NULL
      AND registry_state='enabled' AND enabled=1 LIMIT 1`, firmId).first();
    const next = now + (added.length ? 30 : hasVerified ? 60 : 14) * day;
    await bind(db, `UPDATE tracker_firm_state SET next_discovery=?,last_discovery=?,failures=0,outcome=?,detail=? WHERE firm=?`,
      next, now, outcome, JSON.stringify({ visited, added, candidates: [...found.keys()].slice(0, 10),
        unsupported: [...unsupported], blocked: blocked.slice(0, 6), requests: metrics.requests }), firmId).run();
    return { outcome, added, unsupported: [...unsupported], visited };
  } catch (e) {
    error = e instanceof SourceError ? e.code : "database_or_runtime";
    const failures = (lease.failures || 0) + 1;
    const next = error.endsWith("_budget") ? (Math.floor(now / day) + 1) * day : now + Math.min(30, 2 ** Math.min(failures, 5)) * day;
    await bind(db, `UPDATE tracker_firm_state SET next_discovery=?,last_discovery=?,failures=?,outcome=?,detail=? WHERE firm=?`,
      next, now, error.endsWith("_budget") ? lease.failures || 0 : failures, "error:" + error,
      JSON.stringify({ visited, requests: metrics.requests }), firmId).run();
    return { outcome: "error", error };
  }
}

// One firm is due when it has no discovery record yet, or its next time has passed.
// Firms without any verified route are always considered first. Compute the
// verified firm set once instead of scanning enabled sources for each firm.
export async function dueFirm(db, now) {
  // Competition organisers are not employers, so careers-portal discovery skips them.
  const firms = JSON.stringify([...firmById].filter(([, firm]) => firm.sector !== "Misc. Competitions").map(([id]) => id));
  return bind(db, `WITH registered AS MATERIALIZED (SELECT value AS firm FROM json_each(?)),
    due AS (
      SELECT s.firm,s.next_discovery FROM tracker_firm_state s INDEXED BY tracker_firm_due
      WHERE s.next_discovery<=? AND s.firm IN (SELECT firm FROM registered)
      UNION ALL SELECT r.firm,0 FROM registered r LEFT JOIN tracker_firm_state s ON s.firm=r.firm
      WHERE 0<=? AND s.firm IS NULL
    )
    SELECT firm FROM due ORDER BY firm IN (SELECT h.firm FROM source_health h INDEXED BY source_verified_firm WHERE h.validations>=2 AND h.quarantined_at IS NULL
      AND h.registry_state='enabled' AND h.enabled=1),next_discovery,firm LIMIT 1`, firms, now, now).first();
}
