import { processCheck, schedule } from "./ingestion.mjs";
import { firmById, sourceById } from "./registry.mjs";
import { ensureRoutes } from "./routes.mjs";
import { hasD1Headroom } from "./d1-usage.mjs";
import { CATEGORY_LABELS, KINDS, categoryOf, legacyKind } from "./taxonomy.mjs";

const day = 86_400_000;
// Listing page size. Larger pages mean fewer statements, each re-reading shared subqueries.
const PAGE = 200;
const bind = (db, sql, ...args) => db.prepare(sql).bind(...args);
function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: {
    "cache-control": "private, no-store", "x-content-type-options": "nosniff", ...headers,
  } });
}

async function listings(request, db, internal = null) {
  const pageSize = internal?.pageSize ?? PAGE;
  const params = new URL(request.url).searchParams;
  const cursor = params.get("after") || "";
  const view = params.get("view") || "legacy";
  if (!["legacy", "recent", "archive", "saved"].includes(view)) return json({ error: "Invalid view" }, 400);
  // scope=all opts in to all four programme types. Without it the response keeps the
  // historical Spring/Summer contract that installed clients validate strictly:
  // insights are reported as Spring and competitions are omitted.
  const scope = params.get("scope") || "legacy";
  if (!["legacy", "all"].includes(scope)) return json({ error: "Invalid scope" }, 400);
  const kindFilter = (params.get("kind") || "").split(",").filter(Boolean);
  if (kindFilter.some(kind => !KINDS.includes(kind)) || kindFilter.length > KINDS.length) return json({ error: "Invalid kind" }, 400);
  const legacyStored = { Spring: ["Spring", "Insight"], Summer: ["Summer"] };
  const kinds = scope === "legacy" ? (kindFilter.length ? kindFilter : ["Spring", "Summer"]).flatMap(kind => legacyStored[kind] || [])
    : (kindFilter.length ? kindFilter : KINDS);
  const sorted = view !== "legacy", now = internal?.now ?? Date.now();
  const start = cursor.match(/^(\d{13})\.([\w.:-]{1,150})$/);
  if (cursor && (sorted ? !start : !/^[\w.:-]{1,150}$/.test(cursor))) return json({ error: "Invalid cursor" }, 400);
  const query = params.get("q") || "", ids = (params.get("ids") || "").split(",").filter(Boolean);
  if (query.length > 120 || ids.length > 40 || ids.some(id => !/^[\w.:-]{1,150}$/.test(id))) return json({ error: "Invalid listing filter" }, 400);
  if (view === "saved" && !ids.length) return json({ rows: [], after: null });
  const words = query.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 8) || [];
  const matchingFirms = words.length ? [...firmById.values()].filter(firm => {
    const label = [firm.name, ...firm.aliases || []].join(" ").toLowerCase();
    return words.every(word => label.includes(word));
  }).map(firm => firm.id) : [];
  // Revision changes only when a programme's state or fields change (every change writes history),
  // so unchanged polls get a cheap 304 instead of re-reading the whole feed.
  const version = internal ? {revision:internal.revision} : await bind(db, "SELECT MAX(seq) AS revision FROM opportunity_history").first();
  if (!internal) await ensureRoutes(db, now);
  const fingerprint = [view, scope, kinds.join(","), cursor, query, ...ids].join("|");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fingerprint)));
  const tag = [...digest.slice(0, 10)].map(b => b.toString(16).padStart(2,"0")).join("");
  const etag = `W/"tracker-4-${version?.revision || 0}-${Math.floor(now / 3600000)}-${tag}"`;
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { etag } });
  const filter = [], args = [];
  if (kinds.length < KINDS.length) {
    filter.push("EXISTS (SELECT 1 FROM observation kind_match WHERE kind_match.opportunity=opportunity.id AND kind_match.payload->>'kind' IN (SELECT value FROM json_each(?)))");
    args.push(JSON.stringify(kinds));
  }
  if (view === "recent") {
    filter.push("EXISTS (SELECT 1 FROM observation eligible WHERE eligible.opportunity=opportunity.id AND eligible.review_required=0)");
    filter.push(`(created_at>=? OR id IN (
      SELECT active.opportunity FROM observation active JOIN source_health fresh ON fresh.id=active.source
      WHERE active.state IN ('open','soon') AND active.missing_since IS NULL AND fresh.succeeded>=?
        AND fresh.registry_state='enabled' AND fresh.enabled=1 AND fresh.error IS NULL))`);
    args.push(now - 400 * day, now - 7 * day);
  }
  if (view === "saved") {
    filter.push("id IN (SELECT value FROM json_each(?))");
    args.push(JSON.stringify(ids));
  }
  if (words.length && view === "archive") {
    filter.push(`(firm IN (SELECT value FROM json_each(?)) OR EXISTS
      (SELECT 1 FROM observation find WHERE find.opportunity=opportunity.id AND NOT EXISTS (
        SELECT 1 FROM json_each(?) word WHERE instr(lower(find.payload),word.value)=0)))`);
    args.push(JSON.stringify(matchingFirms), JSON.stringify(words));
  }
  if (sorted && start) {
    filter.push("(created_at<=? AND (created_at<? OR id>?))");
    args.push(Number(start[1]), Number(start[1]), start[2]);
  }
  if (!sorted) {
    filter.push("id>?");
    args.push(cursor);
  }
  const order = sorted ? "created_at DESC,id" : "id";
  const page = await bind(db, `WITH page AS (
      SELECT id,firm,created_at FROM opportunity ${filter.length ? "WHERE " + filter.join(" AND ") : ""}
      ORDER BY ${order} LIMIT ${pageSize + 1}
    )
    SELECT p.*,ob.source,ob.url,ob.payload,ob.state,
      (SELECT json_object('opens',MIN(sib.payload->>'opens'),'closes',MAX(sib.payload->>'closes'),'deadlineAt',MAX(sib.payload->>'deadlineAt'),
        'postedOn',MIN(sib.payload->>'postedOn'),'rolling',MAX(sib.payload->>'deadlineKind'='rolling'))
        FROM observation sib WHERE sib.opportunity=p.id AND sib.rowid<>ob.rowid AND sib.review_required=0) AS sibling,ob.seen_at,ob.missing_since,ob.confirmed_at,ob.changed_at,ob.review_required,ob.evidence_seed,ob.initial_seed,h.snapshot_at,
      h.succeeded,h.error,h.enabled,h.registry_state,h.paused_until,h.validations,h.quarantined_at,
      (SELECT json_group_array(alias) FROM (
        SELECT DISTINCT token.value AS alias FROM observation alias_source,
          json_each(alias_source.payload,'$.legacyKeys') token
        WHERE alias_source.opportunity=p.id AND token.type='text' LIMIT 30)) AS aliases,
      (SELECT MAX(at) FROM opportunity_history WHERE opportunity=p.id AND state='open'
        AND reason<>'first_observation') AS opened_at,
      (SELECT MAX(reopen.at) FROM opportunity_history reopen WHERE reopen.opportunity=p.id AND reopen.state='open'
        AND EXISTS (SELECT 1 FROM opportunity_history prior WHERE prior.opportunity=p.id AND prior.state='closed' AND prior.at<reopen.at)) AS reopened_at,
      (SELECT MAX(at) FROM opportunity_history WHERE opportunity=p.id AND reason='field_change') AS fields_changed_at
    FROM page p JOIN observation ob ON ob.rowid=(
      SELECT candidate.rowid FROM observation candidate
      LEFT JOIN source_health health ON health.id=candidate.source
      WHERE candidate.opportunity=p.id
      ORDER BY candidate.review_required ASC, (candidate.missing_since IS NULL AND candidate.state IN ('open','soon')
        AND candidate.confirmed_at IS NOT NULL AND COALESCE(CASE WHEN candidate.payload->>'deadlinePrecision'='instant' THEN candidate.payload->>'deadlineAt' END,?)>?
        AND (health.id IS NULL OR health.registry_state='enabled' AND health.enabled=1 AND health.error IS NULL)) DESC,
        candidate.priority DESC,candidate.seen_at DESC,candidate.source ASC LIMIT 1
    )
    LEFT JOIN source_health h ON h.id=ob.source
    ORDER BY ${sorted ? "p.created_at DESC,p.id" : "p.id"}`, ...args, now + day, now).all();

  const tail = page.results.length > pageSize ? page.results[pageSize - 1] : null;
  const after = tail ? sorted ? tail.created_at + "." + tail.id : tail.id : null;
  const rows = page.results.slice(0, pageSize).map(row => {
    const p = JSON.parse(row.payload);
    // Another source for the same programme may hold dates this one lacks.
    const sib = row.sibling ? JSON.parse(row.sibling) : {};
    if (!p.opens && sib.opens) p.opens = sib.opens;
    if (!p.postedOn && sib.postedOn) p.postedOn = sib.postedOn;
    if (!p.closes && !p.deadlineAt && sib.closes) {
      p.closes = sib.closes;
      if (sib.deadlineAt) { p.deadlineAt = Number(sib.deadlineAt); p.deadlinePrecision = p.deadlinePrecision || "instant"; }
      if (p.deadlineKind !== "rolling") p.deadlineKind = "fixed";
    } else if (!p.closes && !p.deadlineAt && sib.rolling) p.deadlineKind = "rolling";
    const firm = firmById.get(row.firm);
    const source = sourceById.get(row.source);
    const verifiedAt = Math.max(row.seen_at, source?.exhaustive && !row.missing_since && row.state !== "closed" ? row.snapshot_at || 0 : 0);
    // Researched seeds (built-in list, aggregator snapshot) are never scanned: show the
    // state their own dates give. Their verification stays "unverified".
    const seeded = !source && (row.evidence_seed === 1 || row.initial_seed === 1) && !row.missing_since;
    const state = row.review_required ? "unknown" : p.deadlinePrecision === "instant" && p.deadlineAt && now >= p.deadlineAt ? "closed" :
      row.state === "soon" && p.opens && Date.parse(p.opens) + day <= now ||
      row.state === "open" && !seeded && (!row.confirmed_at || row.missing_since || now - row.confirmed_at > 3 * day) ? "unknown" :
      seeded && row.state === "open" && p.opens && Date.parse(p.opens) > now ? "soon" : row.state;
    // A route that has not yet passed two structurally valid scans, or is quarantined,
    // cannot make a listing "verified".
    const routeUnproven = source && (row.validations ?? 2) < 2 || !!row.quarantined_at;
    const verification = row.review_required ? "unverified" : row.missing_since && state !== "closed" ? "unverified" :
      source && (row.error || row.paused_until > now) ? "unavailable" :
        (!source && !p.sourceUrl) || routeUnproven || row.enabled === 0 || row.registry_state && row.registry_state !== "enabled" || now - verifiedAt > 3 * day ? "unverified" : "verified";
    return {
      ...p, kind: scope === "all" ? p.kind : legacyKind(p.kind) || p.kind,
      legacyKeys:JSON.parse(row.aliases || "[]"), id: row.id, firm: firm?.name || row.firm, cat: firm?.sector, url: row.url, state, verifiedAt, verification,
      discoveredAt: row.created_at, confirmedAt: row.confirmed_at, changedAt: row.changed_at, openedAt: row.opened_at, source: source?.evidence || p.sourceUrl,
      ...(scope === "all" ? {
        category: categoryOf(p.kind), categoryLabel: CATEGORY_LABELS[categoryOf(p.kind)] || null,
        classifications: firm?.classifications || [], reopenedAt: row.reopened_at || null, fieldsChangedAt: row.fields_changed_at || null,
        status: applicationStatus({ row, p, state, verification, now }),
      } : {}),
    };
  });
  return json({ rows, after }, 200, { etag });
}

// Differentiated application status. Source health is separate from vacancy status:
// an unavailable source never turns a listing into "closed".
export function applicationStatus({ row, p, state, verification, now }) {
  if (row.review_required) return "pending_verification";
  if (state === "closed") return "confirmed_closed";
  if (row.missing_since) return "potentially_closed";
  if (verification === "unavailable") return "temporarily_unavailable";
  if (state === "soon") return verification === "verified" ? "confirmed_upcoming" : "pending_verification";
  if (state === "open") {
    if (verification !== "verified") return "pending_verification";
    if (row.reopened_at && now - row.reopened_at < 30 * day) return "confirmed_reopened";
    return p.deadlineKind === "rolling" ? "rolling" : "confirmed_open";
  }
  // state "unknown": stale previously-open evidence versus never-confirmed evidence.
  if (row.state === "open" && row.confirmed_at && now - row.confirmed_at > 3 * day) return "stale";
  return p.deadlineKind === "rolling" && verification === "verified" ? "rolling" : "unknown";
}

async function report(request, db) {
  // The gateway supplies a stable, hashed rate-limit key. It does not forward any session credentials.
  const reporter = request.headers.get("x-tracker-reporter") || "";
  if (!/^[a-f0-9]{64}$/.test(reporter)) return json({ error: "Sign in required" }, 401);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "JSON required" }, 415);
  const reader = request.body?.getReader();
  if (!reader) return json({ error: "Details required" }, 400);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let details, text = "", size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 3000) {
        await reader.cancel();
        return json({ error: "Report is too long" }, 413);
      }
      text += decoder.decode(value, { stream: true });
    }
    details = JSON.parse(text + decoder.decode()).details?.trim();
  } catch {
    return json({ error: "Invalid report" }, 400);
  } finally { reader.releaseLock(); }
  if (!details || details.length < 10 || details.length > 1000) return json({ error: "Enter 10 to 1,000 characters" }, 400);
  const now = Date.now(), period = Math.floor(now / day);
  const id = crypto.randomUUID();
  const result = await db.batch([
    bind(db, `INSERT INTO report_quota(reporter,last_report,period,count) VALUES(?,?,?,1)
      ON CONFLICT(reporter) DO UPDATE SET period=excluded.period,last_report=excluded.last_report,
        count=CASE WHEN period=excluded.period THEN count+1 ELSE 1 END
      WHERE period<excluded.period OR (period=excluded.period AND count<5)`, reporter, id, period),
    bind(db, "INSERT INTO report(id,submitted,details) SELECT ?,?,? WHERE (SELECT last_report FROM report_quota WHERE reporter=?)=?", id, now, details, reporter, id),
  ]);
  return result[1].meta.changes ? json({ ok: true }, 201) : json({ error: "Daily report limit reached" }, 429);
}

// ---- Pre-built feed in R2 ----
// The full recent feed (every programme, all kinds) is built at most every 10 minutes
// after a change, plus every 2 hours for date-driven states, and written to R2 as one
// file. Visitors are served that file, so viewing the tracker reads nothing from D1.
const FEED_KEY = "feed/recent-all.json";
const FEED_MIN_GAP = 10 * 60_000, FEED_PERIOD = 2 * 3_600_000;
export async function publishFeed(env, now = Date.now(), force = false) {
  if (!env.FEED || !env.TRACKER_DB) return null;
  const period = Math.floor(now / FEED_PERIOD);
  const meta = (await env.FEED.head(FEED_KEY))?.customMetadata;
  if (!force && meta && now>=Number(meta.builtAt||0) && now-Number(meta.builtAt||0)<FEED_MIN_GAP) return null;
  const revision = (await bind(env.TRACKER_DB, "SELECT MAX(seq) AS revision FROM opportunity_history").first())?.revision || 0;
  if (!force && meta && Number(meta.revision)===revision && Number(meta.period)===period) return null;
  const buildNow=Date.now();
  await ensureRoutes(env.TRACKER_DB,buildNow,false,true);
  const internal={pageSize:400,revision,now:buildNow};
  const rows = [];
  let after = "";
  for (let page = 0; page < 20; page++) {
    const url = new URL("https://tracker.internal/listings?view=recent&scope=all");
    if (after) url.searchParams.set("after", after);
    const response = await listings(new Request(url), env.TRACKER_DB, internal);
    const body = await response.json();
    if (!response.ok || !Array.isArray(body.rows)) throw new Error("feed build failed");
    rows.push(...body.rows);
    after=body.after;
    if (!after) break;
  }
  // Preserve the last complete feed if pagination is truncated or the revision changes.
  if (after) throw new Error("feed exceeds safe build size");
  const latest=(await bind(env.TRACKER_DB,"SELECT MAX(seq) AS revision FROM opportunity_history").first())?.revision||0;
  if(latest!==revision) return null;
  await env.FEED.put(FEED_KEY, JSON.stringify({ rows, after: null }), {
    httpMetadata: { contentType: "application/json" },
    customMetadata: { revision: String(revision), period: String(period), builtAt: String(now), count: String(rows.length) },
  });
  return rows.length;
}
async function servedFeed(request, env) {
  const params = new URL(request.url).searchParams;
  if (!env.FEED || params.get("view") !== "recent" || params.get("scope") !== "all" || params.get("after") || params.get("kind")) return null;
  const object = await env.FEED.get(FEED_KEY);
  if (!object) return null;
  const etag = `W/"tracker-feed-${object.etag}"`;
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { etag } });
  return new Response(object.body, { status: 200, headers: {
    "content-type": "application/json", "cache-control": "private, no-store", "x-content-type-options": "nosniff", etag,
  } });
}

export default {
  async fetch(request, env) {
    try {
      const path = new URL(request.url).pathname;
      if (path === "/listings" && request.method === "GET") {
        let cached = null;
        try { cached = await servedFeed(request, env); } catch { cached = null; }
        if(cached) return cached;
        if(env.D1_METERED && !await hasD1Headroom(env.TRACKER_DB)) return json({error:"Tracker database budget temporarily reserved"},503,{"retry-after":"900"});
        return await listings(request, env.TRACKER_DB);
      }
      if (path === "/report" && request.method === "POST") return await report(request, env.TRACKER_DB);
      return json({ error: "Not found" }, 404);
    } catch {
      console.error(JSON.stringify({ event: "tracker_delivery_failure" }));
      return json({ error: "Tracker temporarily unavailable" }, 503);
    }
  },
  scheduled(controller, env, ctx) {
    ctx.waitUntil((async()=>{
      if(env.D1_METERED && !await hasD1Headroom(env.TRACKER_DB)) {
        console.warn(JSON.stringify({event:"tracker_d1_soft_budget",at:controller.scheduledTime}));
        return;
      }
      const results=await Promise.allSettled([schedule(env,controller.scheduledTime),publishFeed(env,controller.scheduledTime)]);
      if(results[1].status==="rejected") console.error(JSON.stringify({event:"tracker_feed_publish_failed"}));
      if(results[0].status==="rejected") throw results[0].reason;
    })());
  },
  async queue(batch, env) {
    for (const message of batch.messages) {
      try {
        await processCheck(env.TRACKER_DB, message.body, message.attempts);
        message.ack();
      } catch {
        console.error(JSON.stringify({ event: "tracker_check_interrupted", type: ["source","link","audit"].includes(message.body?.kind) ? message.body.kind : "unknown" }));
        message.retry();
      }
    }
  },
};
