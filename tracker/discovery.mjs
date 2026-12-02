import { reserve } from "./operations.mjs";
import { sources } from "./registry.mjs";

const boards = new Set(["job-boards.greenhouse.io","job-boards.eu.greenhouse.io","boards.greenhouse.io"]);
const known = new Set(sources.map(source => new URL(source.evidence).hostname + "/" + new URL(source.evidence).pathname.split("/")[1].toLowerCase()));

// Candidates are derived from an employer's already-authorised Greenhouse canonical listing links.
// The scheduler never follows or enables them. Employer attribution and permission need separate review.
export function candidateBoard(current, absoluteUrl) {
  if (typeof absoluteUrl !== "string" || absoluteUrl.length>500) return null;
  try {
    const link = new URL(absoluteUrl), parts=link.pathname.split("/");
    if (link.protocol!=="https:" || link.username || link.password || link.port || !boards.has(link.hostname) ||
      !/^[a-z0-9][a-z0-9_-]{0,100}$/i.test(parts[1] || "") ||
      !((parts.length===4 && parts[2]==="jobs" && /^\d+$/.test(parts[3])) ||
        (parts.length===3 && parts[2]==="" && /^\d+$/.test(link.searchParams.get("gh_jid") || "")))) return null;
    const canonicalHost=link.hostname==="boards.greenhouse.io"?"job-boards.greenhouse.io":link.hostname;
    const board=canonicalHost+"/"+parts[1].toLowerCase();
    if (known.has(board) || new URL(current.evidence).hostname+"/"+new URL(current.evidence).pathname.split("/")[1].toLowerCase()===board) return null;
    return "https://"+board;
  } catch { return null; }
}

export async function noteCandidates(db, source, rows, now) {
  const urls = [...new Set(rows.map(row=>candidateBoard(source,row.publisherUrl)).filter(Boolean))].slice(0,4);
  if(!urls.length || !await reserve(db,"discovery",urls.length,now))return;
  await db.prepare(`INSERT INTO tracker_discovery(source,candidate,status,first_seen,last_seen)
    SELECT ?,value,'review',?,? FROM json_each(?) WHERE true
    ON CONFLICT(source,candidate) DO UPDATE SET last_seen=excluded.last_seen
    WHERE tracker_discovery.last_seen<excluded.last_seen-604800000`).bind(source.id,now,now,JSON.stringify(urls)).run();
}
