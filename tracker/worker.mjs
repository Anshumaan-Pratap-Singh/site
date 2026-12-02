import { processCheck, schedule } from "./ingestion.mjs";
import { firmById, sourceById } from "./registry.mjs";

const day = 86_400_000;
const bind = (db, sql, ...args) => db.prepare(sql).bind(...args);
function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: {
    "cache-control": "private, no-store", "x-content-type-options": "nosniff", ...headers,
  } });
}

async function listings(request, db) {
  const params = new URL(request.url).searchParams;
  const cursor = params.get("after") || "";
  const view = params.get("view") || "legacy";
  if (!["legacy", "recent", "archive", "saved"].includes(view)) return json({ error: "Invalid view" }, 400);
  const sorted = view !== "legacy", now = Date.now();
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
  const version = await bind(db, "SELECT MAX(attempted) AS revision FROM source_health").first();
  const fingerprint = [view, cursor, query, ...ids].join("|");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fingerprint)));
  const tag = [...digest.slice(0, 10)].map(b => b.toString(16).padStart(2,"0")).join("");
  const etag = `W/"tracker-2-${version?.revision || 0}-${Math.floor(now / 300000)}-${tag}"`;
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { etag } });
  const filter = [], args = [];
  if (view === "recent") {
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
      ORDER BY ${order} LIMIT 61
    )
    SELECT p.*,ob.source,ob.url,ob.payload,ob.state,ob.seen_at,ob.missing_since,
      h.succeeded,h.error,h.enabled,h.registry_state,h.paused_until,
      (SELECT MAX(at) FROM opportunity_history WHERE opportunity=p.id AND state='open'
        AND reason<>'first_observation') AS opened_at
    FROM page p JOIN observation ob ON ob.rowid=(
      SELECT candidate.rowid FROM observation candidate
      LEFT JOIN source_health health ON health.id=candidate.source
      WHERE candidate.opportunity=p.id
      ORDER BY (candidate.missing_since IS NULL AND candidate.state IN ('open','soon')
        AND COALESCE(candidate.payload->>'deadlineAt',?)>?
        AND (health.id IS NULL OR health.registry_state='enabled' AND health.enabled=1 AND health.error IS NULL)) DESC,
        candidate.priority DESC,candidate.seen_at DESC,candidate.source ASC LIMIT 1
    )
    LEFT JOIN source_health h ON h.id=ob.source
    ORDER BY ${sorted ? "p.created_at DESC,p.id" : "p.id"}`, ...args, now + day, now).all();

  const tail = page.results.length > 60 ? page.results[59] : null;
  const after = tail ? sorted ? tail.created_at + "." + tail.id : tail.id : null;
  const rows = page.results.slice(0, 60).map(row => {
    const p = JSON.parse(row.payload);
    const firm = firmById.get(row.firm);
    const source = sourceById.get(row.source);
    const verifiedAt = row.missing_since || row.state === "closed" || !source?.exhaustive ? row.seen_at : row.succeeded || row.seen_at;
    const state = p.deadlineAt && now >= p.deadlineAt ? "closed" :
      row.state === "soon" && p.opens && Date.parse(p.opens) + day <= now ||
      row.state === "open" && !row.succeeded && now - row.seen_at > 3 * day ? "unknown" : row.state;
    const verification = row.missing_since && state !== "closed" ? "unverified" :
      source && (row.error || row.paused_until > now) ? "unavailable" :
        (!source && !p.sourceUrl) || row.enabled === 0 || row.registry_state && row.registry_state !== "enabled" || now - verifiedAt > 3 * day ? "unverified" : "verified";
    return {
      ...p, id: row.id, firm: firm?.name || row.firm, cat: firm?.sector, url: row.url, state, verifiedAt, verification,
      discoveredAt: row.created_at, openedAt: row.opened_at, source: source?.evidence || p.sourceUrl,
    };
  });
  return json({ rows, after }, 200, { etag });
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

export default {
  async fetch(request, env) {
    try {
      const path = new URL(request.url).pathname;
      if (path === "/listings" && request.method === "GET") return await listings(request, env.TRACKER_DB);
      if (path === "/report" && request.method === "POST") return await report(request, env.TRACKER_DB);
      return json({ error: "Not found" }, 404);
    } catch {
      console.error(JSON.stringify({ event: "tracker_delivery_failure" }));
      return json({ error: "Tracker temporarily unavailable" }, 503);
    }
  },
  scheduled(controller, env, ctx) {
    ctx.waitUntil(schedule(env, controller.scheduledTime));
  },
  async queue(batch, env) {
    for (const message of batch.messages) {
      try {
        await processCheck(env.TRACKER_DB, message.body);
        message.ack();
      } catch {
        console.error(JSON.stringify({ event: "tracker_check_interrupted", type: ["source","link","audit"].includes(message.body?.kind) ? message.body.kind : "unknown" }));
        message.retry();
      }
    }
  },
};
