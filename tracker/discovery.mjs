import { reserve } from "./operations.mjs";
import { sources } from "./registry.mjs";

const greenhouseHosts = new Set(["boards.greenhouse.io","job-boards.greenhouse.io","job-boards.eu.greenhouse.io"]);
const tenant = /^[a-z0-9][a-z0-9_-]{0,80}$/i;
const postingId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function publicPortal(value, boardOnly = false) {
  if (typeof value !== "string" || value.length>400) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol!=="https:" || url.username || url.password || url.port) return null;
  const {hostname, pathname}=url;
  const parts = pathname.replace(/\/$/,"").split("/");
  const [,slug,posting,detail,extra]=parts;
  if (greenhouseHosts.has(hostname) && tenant.test(slug || "")) {
    if (!(boardOnly && parts.length===2) && !(parts.length===4 && posting==="jobs" && /^\d{1,20}$/.test(detail || "")) &&
        !(parts.length===2 && /^\d{1,20}$/.test(url.searchParams.get("gh_jid") || ""))) return null;
    const host = hostname === "boards.greenhouse.io" ? "job-boards.greenhouse.io" : hostname;
    return { platform:"greenhouse", candidate:"https://"+host+"/"+slug.toLowerCase() };
  }
  if (["jobs.lever.co","jobs.eu.lever.co","jobs.ashbyhq.com"].includes(hostname) && tenant.test(slug || "")) {
    const platform = hostname==="jobs.ashbyhq.com" ? "ashby" : "lever";
    const suffix = platform==="ashby" ? "application" : "apply";
    if (!(boardOnly && parts.length===2) && !(postingId.test(posting || "") && (parts.length===3 || parts.length===4 && detail===suffix))) return null;
    return { platform,candidate:url.origin+"/"+slug.toLowerCase() };
  }
  if (hostname==="apply.workable.com" && tenant.test(slug || "") && slug!=="j" &&
      ((boardOnly && parts.length===2) || (posting==="j" && /^[a-z0-9]{8,16}$/i.test(detail || "") && (!extra || extra==="apply") &&
        /^\/[^/]+\/j\/[^/]+(?:\/apply)?\/?$/.test(pathname))))
    return { platform:"workable",candidate:url.origin+"/"+slug.toLowerCase() };
  if (/^[a-z0-9-]+\.recruitee\.com$/.test(hostname) && ((boardOnly && pathname==="/") ||
      (slug==="o" && tenant.test(posting || "") && (parts.length===3 || parts.length===4 && detail==="apply" || parts.length===5 && detail==="c" && extra==="new"))))
    return { platform:"recruitee",candidate:url.origin };
  return null;
}

const known = new Set(sources.map(source=>publicPortal(source.evidence,true)?.candidate).filter(Boolean));
const knownPages = new Set(sources.map(source=>source.evidence));

// Cross-publisher canonical links can name a different employer. Keep the referring document,
// require identity review, and never enqueue or fetch a discovered tenant from this module.
export function candidateBoard(current, absoluteUrl) {
  const found=publicPortal(absoluteUrl);
  return found && !known.has(found.candidate) && found.candidate!==publicPortal(current.evidence,true)?.candidate ?
    found.candidate : null;
}

export async function noteCandidates(db, source, rows, now, publisher = []) {
  const candidates=new Map();
  for (const candidate of publisher) {
    if (!knownPages.has(candidate)) {
      candidates.set(candidate,{ candidate, platform:"publisher-programme", evidence:source.evidence });
      if (candidates.size===4) break;
    }
  }
  for (const row of rows) {
    if (candidates.size>=4) break;
    const found=publicPortal(row.publisherUrl);
    if (found && !known.has(found.candidate) && found.candidate!==publicPortal(source.evidence,true)?.candidate) {
      candidates.set(found.candidate,{...found, evidence:row.url});
    }
  }
  if (!candidates.size) return;
  const old = await db.prepare(`SELECT candidate FROM tracker_discovery WHERE source=? AND last_seen>=?
    AND candidate IN (SELECT value FROM json_each(?))`)
    .bind(source.id,now-604800000,JSON.stringify([...candidates.keys()])).all();
  for(const row of old.results)candidates.delete(row.candidate);
  if (!candidates.size || !await reserve(db,"discovery",candidates.size,now)) return;
  await db.prepare(`INSERT INTO tracker_discovery(source,candidate,status,first_seen,last_seen,platform,evidence_url)
    SELECT ?, value->>'candidate','review',?,?,value->>'platform',value->>'evidence' FROM json_each(?) WHERE true
    ON CONFLICT(source,candidate) DO UPDATE SET last_seen=excluded.last_seen,
      platform=excluded.platform,evidence_url=excluded.evidence_url
    WHERE tracker_discovery.last_seen<excluded.last_seen-604800000`)
    .bind(source.id,now,now,JSON.stringify([...candidates.values()])).run();
}
