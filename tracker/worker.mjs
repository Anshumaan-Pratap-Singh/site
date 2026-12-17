import { processCheck, schedule } from "./ingestion.mjs";
import { firmById, sourceById } from "./registry.mjs";
import { ensureRoutes } from "./routes.mjs";
import { d1Budget, rawDatabase } from "./d1-usage.mjs";
import { trackDelivery } from "./performance.mjs";
import { archiveCandidates } from "./archive-search.mjs";
import { CATEGORY_LABELS, KINDS, categoryOf, legacyKind } from "./taxonomy.mjs";

// Job aggregators and listing sites. Their pages are not the employer's posting.
const aggregatorHosts = /(?:^|\.)(?:jorb\.ai|brightnetwork\.co\.uk|targetjobs\.co\.uk|gradcracker\.com|efinancialcareers\.[a-z.]+|grb\.uk\.com|nablacareers\.com|the-trackr\.com|ratemyplacement\.co\.uk|prospects\.ac\.uk|glassdoor\.[a-z.]+|indeed\.[a-z.]+|linkedin\.com|freehire\.me|outforundergrad\.org|doubleclick\.net)$/i;
export function aggregatorLink(value) {
  try { const u = new URL(value); return aggregatorHosts.test(u.hostname) || (u.hostname.endsWith("greenhouse.io") && u.pathname.startsWith("/embed/job_board")); } catch { return false; }
}

// Referral and tracking tags that job sites append to employer links. Removing them leaves the
// employer's own posting URL, so the link opens the posting itself and credits no third party.
const trackingParams = /^(?:utm_[a-z]+|lever-source|lever-origin|gh_src|trid|dcr_ci)$/i;
const referralValue = /trackr|jorb|brightnetwork|targetjobs|gradcracker|efinancial|linkedin|indeed|glassdoor/i;
export function cleanLink(value) {
  if (!value) return value;
  try {
    const u = new URL(value);
    for (const key of [...u.searchParams.keys()]) if (trackingParams.test(key) || /^(?:source|src|ref|iis|stype|previouslocale)$/i.test(key) && referralValue.test(u.searchParams.get(key))) u.searchParams.delete(key);
    return u.href;
  } catch { return value; }
}

const day = 86_400_000;
// Listing page size. Larger pages mean fewer statements, each re-reading shared subqueries.
const PAGE = 200;
const bind = (db, sql, ...args) => db.prepare(sql).bind(...args);
function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: {
    "cache-control": "private, no-store", "x-content-type-options": "nosniff", ...headers,
  } });
}

async function listings(request, db, internal = null, searchBucket = null) {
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
  // The body includes time-dependent state and source health, not merely history.
  // A content-derived validator prevents false 304s when either changes.
  if (!internal) await ensureRoutes(db, now);
  const filter = [], args = [];
  if(internal?.ids) {
    filter.push("id IN (SELECT value FROM json_each(?))");
    args.push(JSON.stringify(internal.ids));
  }
  if (kinds.length < KINDS.length) {
    filter.push("EXISTS (SELECT 1 FROM observation kind_match WHERE kind_match.opportunity=opportunity.id AND kind_match.payload->>'kind' IN (SELECT value FROM json_each(?)))");
    args.push(JSON.stringify(kinds));
  }
  if (view === "recent") {
    filter.push("EXISTS (SELECT 1 FROM observation eligible WHERE eligible.opportunity=opportunity.id AND eligible.review_required=0)");
    filter.push(`(created_at>=? OR EXISTS (
      SELECT 1 FROM observation active JOIN source_health fresh ON fresh.id=active.source
      WHERE active.opportunity=opportunity.id AND active.state IN ('open','soon') AND active.missing_since IS NULL AND fresh.succeeded>=?
        AND fresh.registry_state='enabled' AND fresh.enabled=1 AND fresh.error IS NULL))`);
    args.push(now - 400 * day, now - 7 * day);
  }
  if (view === "saved") {
    filter.push("id IN (SELECT value FROM json_each(?))");
    args.push(JSON.stringify(ids));
  }
  if (words.length && view === "archive") {
    const exact=`EXISTS (SELECT 1 FROM observation find WHERE find.opportunity=opportunity.id AND NOT EXISTS (
        SELECT 1 FROM json_each(?) word WHERE instr(lower(find.payload),word.value)=0))`;
    const candidate=await archiveCandidates(db,searchBucket,words,!!cursor,now);
    if(candidate){
      filter.push(`(firm IN (SELECT value FROM json_each(?)) OR CASE WHEN (SELECT value FROM scheduler WHERE key='archive-search-revision')=? THEN id IN (SELECT value FROM json_each(?)) ELSE ${exact} END)`);
      args.push(JSON.stringify(matchingFirms),candidate.revision,JSON.stringify(candidate.ids),JSON.stringify(words));
    }else{
      filter.push(`(firm IN (SELECT value FROM json_each(?)) OR ${exact})`);
      args.push(JSON.stringify(matchingFirms),JSON.stringify(words));
    }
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
      COALESCE(lp.sibling,(SELECT json_object('opens',MIN(sib.payload->>'opens'),'closes',MAX(sib.payload->>'closes'),'deadlineAt',MAX(sib.payload->>'deadlineAt'),
        'postedOn',MIN(sib.payload->>'postedOn'),'rolling',MAX(sib.payload->>'deadlineKind'='rolling'))
        FROM observation sib WHERE sib.opportunity=p.id AND sib.rowid<>ob.rowid AND sib.review_required=0)) AS sibling,ob.seen_at,ob.missing_since,ob.confirmed_at,ob.changed_at,ob.review_required,ob.evidence_seed,ob.initial_seed,h.snapshot_at,
      h.succeeded,h.error,h.enabled,h.registry_state,h.paused_until,h.validations,h.quarantined_at,
      COALESCE(lp.aliases,(SELECT json_group_array(alias) FROM (
        SELECT DISTINCT token.value AS alias FROM observation alias_source,
          json_each(alias_source.payload,'$.legacyKeys') token
        WHERE alias_source.opportunity=p.id AND token.type='text' LIMIT 30))) AS aliases,
      hs.opened_at,CASE WHEN hs.last_open_at>hs.first_closed_at THEN hs.last_open_at END AS reopened_at,
      hs.fields_changed_at
    FROM page p JOIN observation ob ON ob.rowid=(
      SELECT candidate.rowid FROM observation candidate
      LEFT JOIN source_health health ON health.id=candidate.source
      WHERE candidate.opportunity=p.id
      ORDER BY candidate.review_required ASC,
        -- The employer's own posting always wins over tracker and researched copies (Zoom, 11 Dec 2026).
        (candidate.evidence_seed=1 OR candidate.initial_seed=1 OR candidate.source GLOB 'evidence:*') ASC,
        (candidate.missing_since IS NULL AND candidate.state IN ('open','soon')
        AND candidate.confirmed_at IS NOT NULL AND COALESCE(CASE WHEN candidate.payload->>'deadlinePrecision'='instant' THEN candidate.payload->>'deadlineAt' END,?)>?
        AND (health.id IS NULL OR health.registry_state='enabled' AND health.enabled=1 AND health.error IS NULL)) DESC,
        (candidate.url GLOB '*jorb.ai/*' OR candidate.url GLOB '*brightnetwork.co.uk/*' OR candidate.url GLOB '*targetjobs.co.uk/*' OR
          candidate.url GLOB '*gradcracker.com/*' OR candidate.url GLOB '*efinancialcareers.*' OR candidate.url GLOB '*/embed/job_board*') ASC,
        candidate.priority DESC,candidate.seen_at DESC,candidate.source ASC LIMIT 1
    )
    LEFT JOIN source_health h ON h.id=ob.source
    LEFT JOIN tracker_history_summary hs ON hs.opportunity=p.id
    LEFT JOIN tracker_listing_projection lp ON lp.source=ob.source AND lp.external=ob.external AND lp.opportunity=p.id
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
    // A stated closing date that has passed closes the listing (a day's grace covers time zones).
    const pastDate = p.deadlinePrecision === "date" && !p.deadlineEstimated && p.closes && Date.parse(p.closes) + 2 * day <= now;
    const state = row.review_required ? "unknown" : p.deadlinePrecision === "instant" && p.deadlineAt && now >= p.deadlineAt || pastDate ? "closed" :
      row.state === "soon" && p.opens && Date.parse(p.opens) + day <= now ||
      row.state === "open" && !seeded && (!row.confirmed_at || row.missing_since || now - row.confirmed_at > 3 * day) ? "unknown" :
      seeded && row.state === "open" && p.opens && Date.parse(p.opens) > now ? "soon" : row.state;
    // A route that has not yet passed two structurally valid scans, or is quarantined,
    // cannot make a listing "verified".
    const routeUnproven = source && (row.validations ?? 2) < 2 || !!row.quarantined_at;
    const verification = row.review_required ? "unverified" : row.missing_since && state !== "closed" ? "unverified" :
      source && (row.error || row.paused_until > now) ? "unavailable" :
        (!source && !p.sourceUrl) || routeUnproven || row.enabled === 0 || row.registry_state && row.registry_state !== "enabled" || now - verifiedAt > 3 * day ? "unverified" : "verified";
    // Never send students to another job site's listing page: use the employer's own site instead.
    const own = value => aggregatorLink(value) ? firm?.website || null : cleanLink(value);
    return {
      ...p, kind: scope === "all" ? p.kind : legacyKind(p.kind) || p.kind,
      legacyKeys:JSON.parse(row.aliases || "[]"), id: row.id, firm: firm?.name || row.firm, cat: firm?.sector, url: own(row.url), state, verifiedAt, verification,
      discoveredAt: row.created_at, confirmedAt: row.confirmed_at, changedAt: row.changed_at, openedAt: row.opened_at, source: own(source?.evidence || p.sourceUrl),
      ...(scope === "all" ? {
        category: categoryOf(p.kind), categoryLabel: CATEGORY_LABELS[categoryOf(p.kind)] || null,
        classifications: firm?.classifications || [], reopenedAt: row.reopened_at || null, fieldsChangedAt: row.fields_changed_at || null,
        status: applicationStatus({ row, p, state, verification, now }),
      } : {}),
    };
  });
  const body=JSON.stringify({rows,after});
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(body)));
  const etag='W/"tracker-5-'+[...digest].map(b=>b.toString(16).padStart(2,"0")).join("")+'"';
  if(request.headers.get("if-none-match")===etag)return new Response(null,{status:304,headers:{etag}});
  return new Response(body,{headers:{"content-type":"application/json","cache-control":"private, no-store","x-content-type-options":"nosniff",etag}});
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
  let uid;try{uid=decodeURIComponent(request.headers.get("x-tracker-reporter-uid")||"");}catch{}
  if (!/^[a-f0-9]{64}$/.test(reporter)||!uid||uid.length>128||/[\x00-\x1f\x7f]/.test(uid)) return json({ error: "Sign in required" }, 401);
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
    bind(db, "INSERT INTO report_identity(id,uid) SELECT id,? FROM report WHERE id=?",uid,id),
  ]);
  return result[1].meta.changes ? json({ ok: true, id }, 201) : json({ error: "Daily report limit reached (5 reports per UTC day)" }, 429,{"retry-after":String(Math.ceil(((period+1)*day-now)/1000))});
}

// ---- Pre-built feed in R2 ----
// The full recent feed (every programme, all kinds) is built at most every 10 minutes
// after a change, plus every 2 hours for date-driven states, and written to R2 as one
// file. Visitors are served that file, so viewing the tracker reads nothing from D1.
const FEED_KEY = "feed/recent-all.json", FEED_STATE_KEY="feed/recent-all-state-v1.json";
const FEED_MIN_GAP = 10 * 60_000, FEED_PERIOD = 2 * 3_600_000;
// Per-source metadata affecting selected observations or verification. Stored privately
// in a sidecar; the public feed JSON is unchanged.
async function sourceVersions(db) {
  const result=await bind(db,`SELECT id,snapshot_at,succeeded,error,enabled,registry_state,paused_until,validations,quarantined_at
    FROM source_health ORDER BY id`).all();
  return Object.fromEntries(result.results.map(({id,...rest})=>[id,JSON.stringify(rest)]));
}
async function readObject(bucket,key) {
  const item=await bucket.get(key);
  return item?{data:await new Response(item.body).json(),etag:item.etag,meta:item.customMetadata}:null;
}
const orderRows=(a,b)=>b.discoveredAt-a.discoveredAt||(a.id<b.id?-1:a.id>b.id?1:0);
export async function publishFeed(env, now = Date.now(), force = false) {
  if (!env.FEED || !env.TRACKER_DB) return null;
  const db=env.TRACKER_DB,period=Math.floor(now/FEED_PERIOD);
  let meta=(await env.FEED.head(FEED_KEY))?.customMetadata;
  if(!force&&meta&&now>=Number(meta.builtAt||0)&&now-Number(meta.builtAt||0)<FEED_MIN_GAP)return null;
  const revision=(await bind(db,"SELECT MAX(seq) AS revision FROM opportunity_history").first())?.revision||0;
  // Health changes can affect verification even without an opportunity history row.
  // Hash only health flags here; successful timestamp refreshes are handled by the
  // regular two-hour rebuild, avoiding a full feed refresh after every normal scan.
  const versions=await sourceVersions(db);
  const flags=JSON.stringify(Object.entries(versions).map(([id,value])=>{
    const {snapshot_at,succeeded,...state}=JSON.parse(value);
    return [id,state.error,state.enabled,state.registry_state,state.paused_until,
      (state.validations??0)>=2,state.quarantined_at];
  }));
  const health=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(flags))),b=>b.toString(16).padStart(2,"0")).join("");
  if(!force&&meta&&Number(meta.revision)===revision&&Number(meta.period)===period&&meta.health===health)return null;
  // The lease is shared across isolates. A crashed invocation expires automatically.
  const lease=Date.now()+10*60_000;
  const claimed=await bind(db,`INSERT INTO scheduler(key,value) VALUES('feed-lease',?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE value<=?`,lease,Date.now()).run();
  if(!claimed.meta.changes)return null;
  try {
    meta=(await env.FEED.head(FEED_KEY))?.customMetadata;
    if(!force&&meta&&Number(meta.revision)===revision&&Number(meta.period)===period&&meta.health===health)return null;
    const buildNow=Date.now();
    await ensureRoutes(db,buildNow,false,true);
    let rows=[],mode="full",changedCount=null;
    const oldRevision=Number(meta?.revision);
    // Only incremental within the same time period; full rebuilds account for
    // date-driven status changes, deletes and migration/registry changes.
    if(!force&&meta&&Number(meta.period)===period&&Number.isSafeInteger(oldRevision)&&oldRevision<=revision&&meta.version==="1"&&!!meta.health){
      const side=await readObject(env.FEED,FEED_STATE_KEY);
      if(side?.data?.builtAt===meta.builtAt&&side.data.revision===oldRevision&&side.data.versions){
        const before=side.data.versions;
        const sources=[...new Set([...Object.keys(before),...Object.keys(versions)])].filter(id=>before[id]!==versions[id]);
        const history=await bind(db,`SELECT DISTINCT opportunity AS id FROM opportunity_history WHERE seq>? AND seq<=? LIMIT 401`,oldRevision,revision).all();
        const affected= sources.length?await bind(db,`SELECT DISTINCT opportunity AS id FROM observation WHERE source IN (SELECT value FROM json_each(?)) LIMIT 401`,JSON.stringify(sources)).all():{results:[]};
        const ids=[...new Set([...history.results,...affected.results].map(x=>x.id))];
        if(ids.length<=400){
          const old=await readObject(env.FEED,FEED_KEY);
          if(old?.meta?.builtAt===meta.builtAt&&Array.isArray(old.data.rows)){
            let body={rows:[]};
            if(ids.length){
              const response=await listings(new Request("https://tracker.internal/listings?view=recent&scope=all"),db,{pageSize:400,revision,now:buildNow,ids});
              body=await response.json();
              if(!response.ok||body.after||!Array.isArray(body.rows))throw Error("delta build failed");
            }
            const remove=new Set(ids);
            rows=[...old.data.rows.filter(row=>!remove.has(row.id)),...body.rows].sort(orderRows);
            mode="incremental";changedCount=ids.length;
          }
        }
      }
    }
    if(mode==="full"){
      let after="";
      for(let page=0;page<20;page++){
        const url=new URL("https://tracker.internal/listings?view=recent&scope=all");
        if(after)url.searchParams.set("after",after);
        const response=await listings(new Request(url),db,{pageSize:400,revision,now:buildNow});
        const body=await response.json();
        if(!response.ok||!Array.isArray(body.rows))throw Error("feed build failed");
        rows.push(...body.rows);after=body.after;
        if(!after)break;
      }
      if(after)throw Error("feed exceeds safe build size");
    }
    const latest=(await bind(db,"SELECT MAX(seq) AS revision FROM opportunity_history").first())?.revision||0;
    if(latest!==revision)return null;
    const builtAt=String(now),payload=JSON.stringify({rows,after:null});
    // Write sidecar first; if public write fails, mismatched sidecar forces a full rebuild.
    await env.FEED.put(FEED_STATE_KEY,JSON.stringify({builtAt,revision,versions}),{httpMetadata:{contentType:"application/json"},customMetadata:{builtAt}});
    await env.FEED.put(FEED_KEY,payload,{httpMetadata:{contentType:"application/json"},customMetadata:{version:"1",health,revision:String(revision),period:String(period),builtAt,count:String(rows.length),mode,changed:String(changedCount??rows.length),bytes:String(new TextEncoder().encode(payload).length)}});
    return rows.length;
  }finally{
    await bind(db,"DELETE FROM scheduler WHERE key='feed-lease' AND value=?",lease).run();
  }
}
async function servedFeed(request, env) {
  const params = new URL(request.url).searchParams;
  if (!env.FEED || params.get("view") !== "recent" || params.get("scope") !== "all" || params.get("after") || params.get("kind") || params.get("q") || params.get("ids")) return null;
  const incoming=request.headers.get("if-none-match");
  // Pass our own ETag back to R2 as a conditional read, avoiding retrieval of the
  // entire body when unchanged. Restrict to our known format, not arbitrary headers.
  const match=incoming?.match(/^W\/"tracker-feed-([A-Za-z0-9-]{1,128})"$/);
  const object = await env.FEED.get(FEED_KEY,match?{onlyIf:{etagDoesNotMatch:match[1]}}:undefined);
  if (!object) return null;
  const etag = `W/"tracker-feed-${object.etag}"`;
  if (incoming === etag) {
    if(object.body?.cancel)await object.body.cancel().catch(()=>{});
    return new Response(null, { status: 304, headers: { etag } });
  }
  if(!object.body)return null;
  return new Response(object.body, { status: 200, headers: {
    "content-type": "application/json", "cache-control": "private, no-store", "x-content-type-options": "nosniff", etag,
  } });
}

// Short, bounded isolate-local cache for identical listing requests. No auth,
// identity or saved-list membership is stored: saved IDs are excluded.
const pageCaches=new WeakMap(),pageFlights=new WeakMap();
async function cachedPage(request,env,allowBuild){
  const db=rawDatabase(env.TRACKER_DB),url=new URL(request.url),searchBucket=env.TRACKER_BACKEND==="turso"?null:env.FEED;
  if(url.searchParams.get("view")==="saved"||url.searchParams.has("ids"))return allowBuild?listings(request,env.TRACKER_DB,null,searchBucket):null;
  const canonical=new URLSearchParams();
  for(const name of ["view","scope","after","kind","q"])if(url.searchParams.has(name))canonical.set(name,url.searchParams.get(name));
  const key=canonical.toString();
  let cache=pageCaches.get(db);
  if(!cache){cache=new Map();pageCaches.set(db,cache);}
  const hit=cache.get(key),now=Date.now();
  if(hit&&now-hit.at<60_000){
    if(request.headers.get("if-none-match")===hit.etag)return new Response(null,{status:304,headers:{etag:hit.etag}});
    return new Response(hit.body,{status:200,headers:hit.headers});
  }
  if(hit)cache.delete(key);
  if(!allowBuild)return null;
  let flights=pageFlights.get(db);
  if(!flights){flights=new Map();pageFlights.set(db,flights);}
  let flight=flights.get(key);
  if(!flight&&flights.size>=24)return listings(request,env.TRACKER_DB,null,searchBucket);
  if(!flight){
    const headers=new Headers(request.headers);headers.delete("if-none-match");
    flight=(async()=>{
      const response=await listings(new Request(request,{headers}),env.TRACKER_DB,null,searchBucket);
      const entry={at:Date.now(),body:await response.text(),etag:response.headers.get("etag"),headers:[...response.headers],status:response.status};
      if(entry.status===200&&entry.body.length<=250_000){
        if(cache.size>=24)cache.delete(cache.keys().next().value);
        cache.set(key,entry);
      }
      return entry;
    })();
    flights.set(key,flight);
  }
  try{
    const entry=await flight;
    if(entry.status===200&&request.headers.get("if-none-match")===entry.etag)return new Response(null,{status:304,headers:{etag:entry.etag}});
    return new Response(entry.body,{status:entry.status,headers:entry.headers});
  }finally{if(flights.get(key)===flight)flights.delete(key);}
}
export default {
  async fetch(request, env) {
    const started=performance.now();
    const path=new URL(request.url).pathname;
    const measured=(response,source)=>{
      if(path==="/listings"&&request.method==="GET")trackDelivery(env,source,response.status,performance.now()-started);
      return response;
    };
    try {
      if (path === "/listings" && request.method === "GET") {
        let cached = null;
        try { cached = await servedFeed(request, env); } catch { cached = null; }
        if(cached) return measured(cached,"r2");
        if(env.D1_METERED){
          const hit=await cachedPage(request,env,false);
          if(hit)return measured(hit,"memory");
          const budget=await d1Budget(env.TRACKER_DB,Date.now(),env.D1_POLICY);
          if(!budget.headroom)return measured(json({error:"Tracker database budget temporarily reserved"},503,{"retry-after":"900"}),"guarded");
          return measured(await cachedPage(request,env,true),"d1");
        }
        if(env.TRACKER_BACKEND==="turso")return measured(await cachedPage(request,env,true),"turso");
        return measured(await listings(request,env.TRACKER_DB,null,env.FEED),"d1");
      }
      if (path === "/report" && request.method === "POST") return await report(request, env.TRACKER_DB);
      return json({ error: "Not found" }, 404);
    } catch {
      console.error(JSON.stringify({ event: "tracker_delivery_failure" }));
      return measured(json({ error: "Tracker temporarily unavailable" }, 503),"error");
    }
  },
  scheduled(controller, env, ctx) {
    ctx.waitUntil((async()=>{
      const budget=env.D1_METERED?await d1Budget(env.TRACKER_DB,Date.now(),env.D1_POLICY):{headroom:true,stage:"normal"};
      if(!budget.headroom){
        console.warn(JSON.stringify({event:"tracker_d1_soft_budget",at:controller.scheduledTime,stage:budget.stage}));
        return;
      }
      const conservation=budget.stage==="conservation";
      // Keep source polling at normal cadence; defer low-priority discovery/link/audit
      // work and rebuild the feed on its regular two-hour boundary in conservation.
      // In conservation, build only at the boundary (or if the prior feed is missing).
      const feedWork=conservation?(async()=>{
        const meta=(await env.FEED?.head(FEED_KEY))?.customMetadata;
        if(!meta||Number(meta.period)!==Math.floor(controller.scheduledTime/FEED_PERIOD))return publishFeed(env,controller.scheduledTime);
        return null;
      })():publishFeed(env,controller.scheduledTime);
      const results=await Promise.allSettled([schedule(env,controller.scheduledTime,{conservation}),feedWork]);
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
        console.error(JSON.stringify({ event: "tracker_check_interrupted", type: ["source","link","audit","posting"].includes(message.body?.kind) ? message.body.kind : "unknown" }));
        message.retry();
      }
    }
  },
};
