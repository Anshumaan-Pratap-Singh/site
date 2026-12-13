// Re-checks of listings that no scanned careers board covers: researched seeds and the
// imported legacy/Trackr rows (sources "evidence:*", with no source_health row). Without
// this they were added once and never looked at again (Zoom, 13 Dec 2026).
//
// Each check reads the listing's own employer link, politely (robots.txt, per-origin lease,
// daily budget), and:
//  - closes it when a specific posting is gone (404/410 or a redirect away, seen twice) or
//    the page says it is closed / no longer accepting applications;
//  - updates the closing date (JSON-LD validThrough or a written "application deadline")
//    and the opening date when the page states them, recording a field_change;
//  - marks an "unknown" posting open when the page is live and offers an application.
// A general careers page is only checked for reachability: it cannot say whether one
// programme closed. Job sites and platforms that refuse automated readers (Workday,
// Oracle Cloud) are skipped rather than disguised.
import { body, request, retryAfter, SourceError } from "./http.mjs";
import { deadlines, plain, writtenDate } from "./listings.mjs";
import { originLease, originRelease, originRetry, reserve } from "./operations.mjs";

const minute = 60_000, hour = 60 * minute, day = 24 * hour;
const bind = (db, sql, ...values) => db.prepare(sql).bind(...values);
export const postingMax = 4;

const jobSites = /(?:^|\.)(?:jorb\.ai|brightnetwork\.co\.uk|targetjobs\.co\.uk|gradcracker\.com|efinancialcareers\.[a-z.]+|linkedin\.com|indeed\.[a-z.]+|glassdoor\.[a-z.]+|trackr\.uk|the-trackr\.com)$/i;
// Platforms that answer datacenter clients with a bot challenge. Not bypassed on purpose.
const refusing = /(?:^|\.)(?:myworkdayjobs\.com|myworkdaysite\.com|oraclecloud\.com|taleo\.net|successfactors\.(?:com|eu))$/i;

// "posting": the link names one vacancy or programme, so its disappearance means it closed.
// "page": a general careers page; only reachability is recorded. null: not checked.
export function postingKind(raw) {
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  if (jobSites.test(url.hostname) || refusing.test(url.hostname)) return null;
  const path = url.pathname.replace(/\/+$/, "");
  const parts = path.split("/").filter(Boolean);
  const last = parts.at(-1) || "";
  const host = url.hostname.toLowerCase();
  if (url.searchParams.has("gh_jid")) return "posting";
  if (/(?:^|\.)greenhouse\.io$/.test(host)) return /\/jobs\/\d+$/.test(path) ? "posting" : "page";
  if (/(?:^|\.)(?:lever\.co|ashbyhq\.com)$/.test(host)) return /^[\da-f-]{36}$/i.test(parts[1] || "") ? "posting" : "page";
  if (host === "apply.workable.com") return parts[1] === "j" && /^[a-z0-9]{8,16}$/i.test(parts[2] || "") ? "posting" : "page";
  if (/\.recruitee\.com$/.test(host)) return parts[0] === "o" && parts[1] ? "posting" : "page";
  if (/(?:^|\.)smartrecruiters\.com$/.test(host)) return /^\d{6,}/.test(parts[1] || "") ? "posting" : "page";
  if (/\.tal\.net$/.test(host)) return /\/opp\/\d+/.test(path) ? "posting" : "page";
  // Searches and filtered lists are pages, whatever their path looks like.
  if ([...url.searchParams.keys()].some(key => /^(?:q|query|keyword|keywords|search|location|category|department|team)$/i.test(key))) return "page";
  if (/\b(?:job|jobs|vacanc(?:y|ies)|requisition|opening|position|posting|details?|opportunit(?:y|ies)|programmes?|programs?|internships?|placements?|roles?)\b/i.test(parts.slice(0, -1).join(" ")) &&
    parts.length >= 2 && (/\d{4,}/.test(last) || (last.match(/-/g) || []).length >= 2)) return "posting";
  if (/^(?:r|req|jr|job)?[_-]?\d{5,}$/i.test(last)) return "posting";
  if ((last.match(/-/g) || []).length >= 3 && /intern|programme|program|placement|insight|spring|summer|graduate|analyst|trader|trading|research|competition|challenge|week/i.test(last)) return "posting";
  return "page";
}

const closedPhrases = [
  /\b(?:this|the) (?:job|position|role|vacancy|posting|opportunity|programme|program|requisition|job posting|job advert|advert) (?:is no longer (?:available|open|active|accepting applications|live)|has (?:now )?(?:closed|expired|been filled|been removed|been closed))/i,
  /\bno longer (?:accepting|taking|receiving) applications\b/i,
  /\b(?:job|position|role|vacancy|posting|page) (?:not found|does not exist|could not be found|you are looking for (?:is|has) no longer)/i,
  /\bapplications (?:for this (?:job|role|position|vacancy|programme|program|opportunity) )?(?:are|have) (?:now )?closed\b/i,
  /\b(?:this|the) (?:job|vacancy|position) (?:you (?:are|were) looking for )?(?:is|has) (?:closed|expired)\b/i,
];
const softMissing = /<title[^>]*>[^<]{0,120}\b(?:page not found|404|job not found|not found)\b[^<]{0,120}<\/title>/i;
const applyOffer = /<(?:a|button)\b[^>]*>\s*(?:<[^>]{0,300}>\s*)*(?:apply(?: now| for this (?:job|role|position))?|start (?:your )?application)\s*(?:<[^>]{0,300}>\s*)*<\/(?:a|button)>/i;

function jsonLdPostings(html) {
  const found = [];
  for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    let data;
    try { data = JSON.parse(match[1].trim()); } catch { continue; }
    const visit = value => {
      if (!value || typeof value !== "object" || found.length > 5) return;
      if (Array.isArray(value)) return value.forEach(visit);
      const type = [].concat(value["@type"] || []);
      if (type.includes("JobPosting")) found.push(value);
      if (value["@graph"]) visit(value["@graph"]);
    };
    visit(data);
  }
  return found;
}

// Reads what the page says about this listing. Pure, so it can be tested on saved pages.
export function readPosting(html, now) {
  const text = plain(html, 40_000);
  const result = { closed: null, closes: null, deadlineAt: null, opens: null, live: false };
  const missing = softMissing.test(html);
  const phrase = closedPhrases.find(pattern => pattern.test(text));
  if (missing) result.closed = "page_not_found";
  else if (phrase) result.closed = "page_says_closed";
  const postings = jsonLdPostings(html);
  // Only trust a page's structured data when it describes a single posting.
  const ld = postings.length === 1 ? postings[0] : null;
  if (ld?.validThrough && typeof ld.validThrough === "string") {
    const date = writtenDate(ld.validThrough.slice(0, 10));
    if (date) {
      result.closes = date;
      const instant = /T\d\d:\d\d/.test(ld.validThrough) ? Date.parse(ld.validThrough) : NaN;
      if (Number.isFinite(instant) && /(?:Z|[+-]\d\d:?\d\d)$/.test(ld.validThrough)) result.deadlineAt = instant;
    }
  }
  // A written date with no year is read as this year, or next year if that is long past
  // (a January deadline read in December).
  let written = deadlines(text, null);
  if (!written.closes) {
    const year = new Date(now).getUTCFullYear();
    written = deadlines(text, null, { deadlineYear: year });
    if (written.closes && !written.deadlineEstimated && Date.parse(written.closes) < now - 60 * day) written = deadlines(text, null, { deadlineYear: year + 1 });
  }
  if (!result.closes && written.closes && !written.deadlineEstimated) {
    result.closes = written.closes;
    result.deadlineAt = written.deadlineAt;
  }
  if (written.opens) result.opens = written.opens;
  const pastDeadline = result.deadlineAt ? result.deadlineAt <= now : result.closes ? Date.parse(result.closes) + 2 * day <= now : false;
  if (!result.closed && pastDeadline) result.closed = "deadline_passed";
  result.live = !result.closed && (!!ld || applyOffer.test(html));
  return result;
}

const redirectStatus = new Set([301, 302, 303, 307, 308]);

export async function recheckPosting(db, sourceId, external, deps = {}) {
  const { clock = Date.now, fetcher = fetch, checkRobots, metered } = deps;
  const now = clock();
  // Claim the row; a second delivery of the same message finds next_link moved on.
  const row = await bind(db, `UPDATE observation SET next_link=?,pending_until=0 WHERE source=? AND external=?
    AND next_link<=? AND state<>'closed'
    AND NOT EXISTS (SELECT 1 FROM source_health h WHERE h.id=observation.source)
    RETURNING opportunity,url,payload,state,link_status`, now + 15 * minute, sourceId, external, now).first();
  if (!row) return false;
  const claim = now + 15 * minute;
  const kind = postingKind(row.url);
  const payload = JSON.parse(row.payload);
  const metrics = { requests: 0 };
  let status = "unsupported", retry = 0, verdict = null, final = row.url;
  const owner = crypto.randomUUID();
  if (kind) {
    try {
      if (!await reserve(db, "posting", 1, now)) throw new SourceError("posting_budget");
      const upstream = metered(db, clock, fetcher, metrics);
      let target = new URL(row.url), response;
      if (!await originLease(db, target.origin, owner, now)) throw new SourceError("host_cooldown", await originRetry(db, target.origin, now));
      for (let hop = 0; ; hop++) {
        await checkRobots(db, target.href, clock, upstream, metrics);
        response = await request(target.href, { phase: "posting", metrics, headers: { accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5" } }, upstream);
        if (!redirectStatus.has(response.status) || !response.headers.get("location") || hop >= 3) break;
        const next = new URL(response.headers.get("location"), target);
        await response.body?.cancel();
        // A posting that now redirects to a general page (the board, a search, an error) is gone.
        if (kind === "posting" && (next.searchParams.has("error") || postingKind(next.href) !== "posting")) {
          status = ["missing_once", "broken"].includes(row.link_status) ? "broken" : "missing_once";
          response = null;
          break;
        }
        if (next.origin !== target.origin) {
          await originRelease(db, owner, clock());
          if (!await originLease(db, next.origin, owner, clock())) throw new SourceError("host_cooldown", await originRetry(db, next.origin, clock()));
        }
        target = next;
      }
      if (response) {
        final = target.href;
        retry = retryAfter(response.headers.get("retry-after"), now);
        if (response.status === 404 || response.status === 410) {
          status = ["missing_once", "broken"].includes(row.link_status) ? "broken" : "missing_once";
          await response.body?.cancel();
        } else if (response.ok) {
          status = "reachable";
          if (kind === "posting" && /html|xml/i.test(response.headers.get("content-type") || "text/html")) {
            verdict = readPosting(await body(response, 800_000, metrics), now);
          } else await response.body?.cancel();
        } else {
          status = redirectStatus.has(response.status) ? "redirect" : "unavailable";
          await response.body?.cancel();
        }
      }
    } catch (e) {
      status = e.code === "robots_disallowed" ? "restricted" : "unavailable";
      retry = e.retry || 0;
      if (e.code === "host_cooldown" || e.code?.endsWith("_budget")) {
        await bind(db, "UPDATE observation SET next_link=? WHERE source=? AND external=? AND next_link=?",
          e.code === "host_cooldown" ? now + Math.max(15 * minute, retry) : (Math.floor(now / day) + 1) * day + Math.floor(Math.random() * 6 * hour),
          sourceId, external, claim).run();
        return false;
      }
    } finally { await originRelease(db, owner, clock()); }
  }

  // Decide the new state and fields.
  const updated = { ...payload };
  const fields = {};
  let state = row.state, closeReason = null;
  if (kind === "posting" && status === "broken") closeReason = "posting_removed";
  if (verdict?.closed) closeReason = verdict.closed;
  if (verdict && !verdict.closed) {
    if (verdict.closes && verdict.closes !== payload.closes) {
      fields.closes = [payload.closes ?? null, verdict.closes];
      updated.closes = verdict.closes;
      updated.deadlineKind = "fixed";
      updated.deadlineEstimated = false;
      updated.deadlinePrecision = verdict.deadlineAt ? "instant" : "date";
      if (verdict.deadlineAt) updated.deadlineAt = verdict.deadlineAt; else delete updated.deadlineAt;
      if (payload.deadlineAt !== updated.deadlineAt) fields.deadlineAt = [payload.deadlineAt ?? null, updated.deadlineAt ?? null];
    }
    if (verdict.opens && verdict.opens !== payload.opens) {
      fields.opens = [payload.opens ?? null, verdict.opens];
      updated.opens = verdict.opens;
    }
    if (verdict.live && row.state === "unknown" && !(updated.opens && Date.parse(updated.opens) > now)) state = "open";
  }
  if (closeReason) state = "closed";
  if (status === "reachable" || closeReason) updated.checkedAt = new Date(now).toISOString().slice(0, 10);
  if (closeReason) updated.checkNote = "Closed by automatic re-check: " + closeReason.replace(/_/g, " ");
  if (final !== row.url && kind === "posting" && status === "reachable") updated.checkedUrl = final;
  const changedPayload = JSON.stringify(updated) !== row.payload;
  const deadline = updated.deadlineAt || (updated.closes ? Date.parse(updated.closes) : null);
  const next = state === "closed" ? null :
    status === "missing_once" ? now + 6 * hour :
    ["unsupported", "restricted"].includes(status) ? now + 14 * day :
    status === "unavailable" ? now + Math.max(day, Math.min(3 * day, retry)) :
    deadline && deadline - now < 14 * day ? now + day : now + 3 * day;
  const statements = [bind(db, `UPDATE observation SET link_status=?,link_checked=?,next_link=?,payload=?,state=?,
      seen_at=CASE WHEN ? THEN ? ELSE seen_at END,
      confirmed_at=CASE WHEN ? THEN ? ELSE confirmed_at END,
      changed_at=CASE WHEN ? THEN ? ELSE changed_at END,
      missing_since=CASE WHEN ?='posting_removed' THEN COALESCE(missing_since,?) ELSE missing_since END
    WHERE source=? AND external=? AND next_link=?`,
  status, now, next, changedPayload ? JSON.stringify(updated) : row.payload, state,
  Number(state !== row.state), now,
  Number(state !== row.state || !!verdict), now,
  Number(state !== row.state || Object.keys(fields).length > 0), now,
  closeReason, now,
  sourceId, external, claim)];
  if (Object.keys(fields).length) statements.push(bind(db, `INSERT INTO opportunity_history(opportunity,source,external,at,state,reason,detail)
    SELECT ?,?,?,?,?,'field_change',? WHERE EXISTS (SELECT 1 FROM observation WHERE source=? AND external=? AND link_checked=?)`,
  row.opportunity, sourceId, external, now, state, JSON.stringify({ fields, by: "posting_recheck" }), sourceId, external, now));
  await db.batch(statements);
  return { status, state, closeReason, fields: Object.keys(fields) };
}
