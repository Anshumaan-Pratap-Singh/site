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
  const cursor = new URL(request.url).searchParams.get("after") || "";
  if (!/^[\w:-]{0,150}$/.test(cursor)) return json({ error: "Invalid cursor" }, 400);
  const now = Date.now();
  const version = await bind(db, "SELECT MAX(succeeded) AS revision FROM source_health").first();
  const etag = `W/"tracker-1-${version?.revision || 0}-${Math.floor(now / 300000)}-${cursor}"`;
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { etag } });
  const page = await bind(db, `WITH page AS (
      SELECT id,firm,created_at FROM opportunity WHERE id>? ORDER BY id LIMIT 61
    )
    SELECT p.*,ob.source,ob.url,ob.payload,ob.state,ob.seen_at,ob.missing_since,
      h.succeeded,h.error,
      (SELECT MAX(at) FROM opportunity_history WHERE opportunity=p.id AND state='open'
        AND reason<>'first_observation') AS opened_at
    FROM page p JOIN observation ob ON ob.rowid=(
      SELECT candidate.rowid FROM observation candidate
      WHERE candidate.opportunity=p.id
      ORDER BY (candidate.missing_since IS NULL AND candidate.state IN ('open','soon')
        AND COALESCE(candidate.payload->>'deadlineAt',?)>?) DESC,
        candidate.priority DESC,candidate.seen_at DESC,candidate.source ASC LIMIT 1
    )
    LEFT JOIN source_health h ON h.id=ob.source
    ORDER BY p.id`, cursor, now + day, now).all();

  const after = page.results.length > 60 ? page.results[59].id : null;
  const rows = page.results.slice(0, 60).map(row => {
    const p = JSON.parse(row.payload);
    const firm = firmById.get(row.firm);
    const source = sourceById.get(row.source);
    const verifiedAt = row.missing_since || row.state === "closed" || !source?.exhaustive ? row.seen_at : row.succeeded || row.seen_at;
    const state = p.deadlineAt && now >= p.deadlineAt ? "closed" :
      row.state === "soon" && p.opens && Date.parse(p.opens) + day <= now ? "unknown" : row.state;
    const verification = row.missing_since && state !== "closed" ? "unverified" :
      source && row.error ? "unavailable" : !source || now - verifiedAt > day ? "unverified" : "verified";
    return {
      ...p, id: row.id, firm: firm?.name || row.firm, cat: firm?.sector, url: row.url, state, verifiedAt, verification,
      discoveredAt: row.created_at, openedAt: row.opened_at, source: source?.evidence,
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
        console.error(JSON.stringify({ event: "tracker_check_interrupted", type: message.body?.kind }));
        message.retry();
      }
    }
  },
};
