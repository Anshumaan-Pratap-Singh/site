import { generateKeyPairSync, sign } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import gateway from "../worker/billing.mjs";
import worker from "../tracker/worker.mjs";
import { publishFeed } from "../tracker/worker.mjs";
import { meterDatabase,hasD1Headroom,D1_SOFT_READS,budgetStage,d1Policy,d1Budget } from "../tracker/d1-usage.mjs";
import { admin } from "../tracker/admin.mjs";
import { deshawCampus, snapshot } from "../tracker/adapters.mjs";
import { category, deadlines, httpsUrl, locations, normalise, plain } from "../tracker/listings.mjs";
import { postingKind, readPosting, recheckPosting } from "../tracker/postings.mjs";
import { checkRobots, metered } from "../tracker/ingestion.mjs";
import { backoff, configure, dispatchBudget, sourceBudget, nextInterval, schedule, checkSource, checkLink, audit, canCheckLink, processCheck } from "../tracker/ingestion.mjs";
import { firmId, firmById, sources, sourceById } from "../tracker/registry.mjs";
import { body, robotsAllows, retryAfter, request } from "../tracker/http.mjs";

import { limits, reserve } from "../tracker/operations.mjs";
import { candidateBoard, noteCandidates } from "../tracker/discovery.mjs";
import { coverageRevision } from "../tracker/operations.mjs";

const hour = 3600000, day = 24 * hour;
const at = Date.parse("2026-12-02T12:00:00Z");
const greenhouse = sourceById.get("greenhouse:imc");
const lever = sourceById.get("lever:belvederetrading");
const ashby = sourceById.get("ashby:keyrock");
const campus = sourceById.get("careers:deshaw-campus");
const uuid = "cbde47db-c60b-4339-a8f4-a8e4f30505ab";
const text = "This summer internship offers ten weeks of research for students.";
const campusHtml = `<h2>Insight Programme</h2>
<p>Our Insight Programme on 8 April 2027 offers students a one-day introduction to investing in London.
Applications are open until 11:59 PM BST on 4 January. <a href="https://apply.deshaw.com/programs/Adv/IP27/InsightProgram2027">Apply</a></p>
<p>Full-time undergraduate or master’s students at a UK or European institution graduating in 2029.</p><h2>Other</h2>`;
const raw = (id, title = "Quantitative Research Intern – Summer 2027") => ({
  id, internal_job_id: id, title, content: text + " Applications are now open.", location: { name: "London" }, absolute_url: "https://untrusted.invalid/",
});
const board = (...jobs) => Response.json({ jobs, meta: { total: jobs.length } }, { headers: { etag: '"board"' } });

function local(seed = false, upgrade = true) {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../tracker/migrations/0001_tracker.sql", import.meta.url), "utf8"));
  db.exec(readFileSync(new URL("../tracker/migrations/0005_source_policy.sql", import.meta.url), "utf8"));
  if (seed) for (const migration of ["0002_verified_london_insight.sql", "0003_verified_imc.sql", "0004_verified_graham.sql", "0006_verified_expansion.sql"]) {
    db.exec(readFileSync(new URL("../tracker/migrations/" + migration, import.meta.url), "utf8"));
  }
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0007_operations.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0009_discovery_evidence.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0011_autonomous_routes.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0017_d1_efficiency.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0018_report_review.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0019_tracker_query_indexes.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0020_report_identity.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0021_tracker_materialised_history.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0022_tracker_discovery_cache.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0023_tracker_listing_projection.sql", import.meta.url), "utf8"));
  if (upgrade) db.exec(readFileSync(new URL("../tracker/migrations/0024_tracker_incremental_admin.sql", import.meta.url), "utf8"));
  const sql = { prepare(query) {
    return { bind(...args) {
      const stmt = db.prepare(query);
      const read = () => ({ results: stmt.all(...args), meta: { rows_read: 0 } });
      return {
        all: async () => read(),
        first: async () => stmt.get(...args) || null,
        run: async () => ({ meta: stmt.run(...args) }),
        execute: () => /^(SELECT|WITH)\b/i.test(query) ? read() : ({ meta: stmt.run(...args) }),
      };
    } };
  }, async batch(statements) {
    db.exec("BEGIN");
    try {
      const results = statements.map(statement => statement.execute());
      db.exec("COMMIT");
      return results;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  } };
  return { db, sql };
}

function addSource(db, source, at = 0) {
  db.prepare("INSERT INTO source_health(id,firm,interval_minutes,next_at) VALUES(?,?,?,?)")
    .run(source.id, source.firm, source.interval, at);
}

const allow = async () => {};
const mock = response => async url => new URL(url).pathname === "/robots.txt" ? new Response(null, { status: 404 }) : response();

test("firm registry covers every tracker and profile name, including firm aliases", () => {
  const app = readFileSync(new URL("../app-orbital-v21.js", import.meta.url), "utf8");
  // The former built-in tracker rows now live in D1 (migration 0012); their legacy keys keep the original firm names.
  const imported = readFileSync(new URL("../tracker/migrations/0012_legacy_tracker_import.sql", import.meta.url), "utf8");
  const legacy = [...imported.matchAll(/"trk:([^"|]+)\|/g)].map(m => m[1]);
  const profiles = [...app.slice(app.indexOf("  const FIRMS = [")).matchAll(/\bF\("[^"]+", "([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(legacy).size, 151);
  for (const name of new Set([...legacy, ...profiles])) assert.ok(firmById.has(firmId(name)), name);
  assert.equal(firmId("  The D. E. Shaw Group "), "deshaw");
  assert.equal(firmId("Societe Generale"), "socgen");
  assert.equal(new Set(sources.map(s => s.id)).size, sources.length);
  const inventory = JSON.parse(readFileSync(new URL("../tracker/sources.json", import.meta.url), "utf8"));
  assert.deepEqual(inventory, sources);
  assert.equal(firmById.size, 533);
  assert.equal(firmId("Gunvor Group"), "gunvor");
  assert.equal(firmId("Redburn Atlantic"), "rothschild-co");
  for (const firm of firmById.values()) {
    assert.deepEqual(firm.configuredSourceIds, sources.filter(s => s.firm === firm.id).map(s => s.id), firm.id);
    assert.equal(firm.lastSuccessfulPoll, null);
  }
});

test("classifies alternative insight names and contextual summer roles, excludes other employment", () => {
  assert.equal(category("FutureFocus: Quants", "A five-day workshop for university students."), "Spring");
  assert.equal(category("Open House", "Our discovery day introduces first-year students to trading."), "Spring");
  assert.equal(category("London Insight Programme", "A one-day programme for first-year students."), "Spring");
  assert.equal(category("Technology Analyst Intern", text), "Summer");
  assert.equal(category("Software Engineering Intern", "Internship starts in June. Applicants may be students."), "Summer");
  for (const title of ["Summer Apprenticeship", "Quantitative Research Off-cycle Intern", "Summer Industrial Placement", "Winter Quarter Intern", "Graduate Programme", "Summer Internship – Expression of Interest"]) assert.equal(category(title, text), null, title);
  assert.equal(category("Permanent analyst", "You may have completed a summer internship."), null);
  assert.equal(category("Technical Analyst", "The team provides insight into market conditions."), null);
});

test("dates are type checked and evidence-specific, and URLs reject external origins", () => {
  assert.equal(deadlines("Application deadline: 1 December 2026.", null).closes, "2026-12-01");
  assert.equal(deadlines("Applications open 18 Nov 2026. Apply by January 4, 2027.", null).opens, "2026-11-18");
  assert.equal(deadlines("Apply by 4 January.", null).closes, null);
  assert.equal(deadlines("No deadline published.", null).deadlineKind, "unknown");
  assert.equal(deadlines("Reviewed on a rolling basis.", null).deadlineKind, "rolling");
  assert.equal(deadlines("", "2027-02-30").closes, null);
  assert.equal(deadlines("", "2027-01-04T10:00:00+02:00").deadlineAt, Date.parse("2027-01-04T08:00:00Z"));
  assert.equal(plain("&amp;lt;p&amp;gt;Hello&lt;/p&gt;<script>alert(1)</script>"), "Hello");
  assert.equal(httpsUrl("https://apply.deshaw.com@private.internal/", "", ["https://apply.deshaw.com"]), null);
  assert.equal(httpsUrl("javascript:alert(1)", "", ["https://apply.deshaw.com"]), null);
});

test("D. E. Shaw extracts the official link, spring category, eligibility and deadline without inventing opening", () => {
  const [raw] = deshawCampus(campusHtml);
  const listing = normalise(raw, at);
  assert.equal(listing.external, "london-insight-2027");
  assert.equal(listing.kind, "Insight");
  assert.equal(listing.opens, null);
  assert.equal(listing.closes, "2027-01-04");
  assert.equal(listing.programmeDate, "2027-04-08");
  assert.equal(listing.url, "https://apply.deshaw.com/programs/Adv/IP27/InsightProgram2027");
  assert.match(listing.eligibility, /2029/);
  assert.deepEqual(listing.legacyKeys, ["trk:D. E. Shaw|Insight Programme (London)"]);
  assert.throws(() => deshawCampus("<h2>Insight Programme</h2>Applications are currently closed."), /campus_cycle_unconfirmed/);
  assert.equal(campus.enabled, false);
});

test("Greenhouse validates completeness and preserves distinct roles", async () => {
  const results = await snapshot(greenhouse, {}, mock(() => board(raw(1), raw(2))), allow);
  assert.deepEqual(results.jobs.map(job => job.id), ["1", "2"]);
  assert.ok(results.jobs.every(job => job.url.startsWith("https://job-boards.greenhouse.io/imc/jobs/")));
  await assert.rejects(snapshot(greenhouse, {}, mock(() => board(raw(1), raw(1))), allow), /duplicate_source_ids/);
  await assert.rejects(snapshot(greenhouse, {}, mock(() => Response.json({ jobs: [], meta: { total: 1 } })), allow), /incomplete_snapshot/);
  const unchanged = await snapshot(greenhouse, { etag: '"board"' }, async (_, options) => {
    assert.equal(options.headers["if-none-match"], '"board"');
    return new Response(null, { status: 304 });
  }, allow);
  assert.equal(unchanged.unchanged, true);
});

test("Lever handles bounded pagination, Ashby excludes unlisted roles, and campus treats redirects as failures", async () => {
  const fetches = [];
  const row = i => ({ id: uuid.slice(0, -4) + String(i).padStart(4, "0"), text: "Summer Intern", descriptionPlain: text, categories: { location: "Chicago" } });
  const result = await snapshot(lever, {}, async url => {
    fetches.push(url.searchParams.get("skip"));
    return Response.json(fetches.length === 1 ? Array.from({ length: 100 }, (_, i) => row(i)) : [row(100)]);
  }, allow);
  assert.deepEqual(fetches, ["0", "100"]);
  assert.equal(result.count, 101);
  const active = { title: "Summer Intern", descriptionPlain: text, location: "London", applyUrl: "https://jobs.ashbyhq.com/Keyrock/" + uuid + "/application" };
  const resultAshby = await snapshot(ashby, {}, mock(() => Response.json({ jobs: [active, { isListed: false }] })), allow);
  assert.equal(resultAshby.count, 1);
  await assert.rejects(snapshot(ashby, {}, mock(() => Response.json({ jobs: [{ ...active, applyUrl: "https://outside.invalid/" }] })), allow), /format/);
  await assert.rejects(snapshot(campus, {}, mock(() => Response.redirect("https://outside.invalid/")), allow), /redirect/);
});

test("Workable preserves descriptions and SmartRecruiters bounds a durable rolling cursor", async () => {
  const workable = sourceById.get("workable:capula-investment-management-ltd");
  const wk = await snapshot(workable, {}, mock(() => Response.json({ jobs: [{
    shortcode: "A15A62A8BE", title: "Summer Trading Internship", description: text,
    requirements: "First-year students", location: { city: "London", country: "United Kingdom" },
  }] })), allow);
  assert.equal(normalise(wk.jobs[0], at).kind, "Summer");
  assert.equal(canCheckLink(workable, wk.jobs[0].url), true);

  const source = sourceById.get("smartrecruiters:SocieteGenerale4");
  const result = await snapshot(source, { cursor: 8 }, async url => {
    if (url.pathname.endsWith("/postings")) {
      assert.equal(url.searchParams.get("offset"), "8");
      assert.equal(url.searchParams.get("country"), "gb");
      return Response.json({ totalFound: 17, content: [{ id: "job-8" }] });
    }
    assert.ok(url.pathname.endsWith("/job-8"));
    return Response.json({ name: "Summer Analyst Internship", postingUrl: "https://jobs.smartrecruiters.com/SocieteGenerale4/1",
      jobAd: { sections: { qualifications: { text } } }, location: { city: "London", country: "gb" } });
  }, allow);
  assert.equal(result.cursor, 16);
  assert.equal(normalise(result.jobs[0], at).kind, "Summer");
});

test("start and deadline transitions do not confuse observation and application dates", async () => {
  assert.equal(normalise({ ...raw("one"), title: "Summer internship", description: "Applications open 4 January 2027.", url: "https://example.com" }, at).state, "soon");
  const { db, sql } = local(true);
  const date = Date.parse("2027-01-06");
  await audit(sql, date);
  const close = db.prepare("SELECT seen_at,state FROM observation WHERE source=?").get(campus.id);
  assert.equal(close.seen_at, Date.parse("2026-12-02"));
  assert.equal(close.state, "open");
  assert.equal(db.prepare("SELECT at FROM opportunity_history WHERE opportunity=? AND reason='published_deadline'").get("deshaw-london-insight-2027"), undefined);
  db.prepare("UPDATE observation SET payload=json_set(payload,'$.deadlinePrecision','instant') WHERE source=?").run(campus.id);
  await audit(sql, date + day);
  assert.equal(db.prepare("SELECT at FROM opportunity_history WHERE opportunity=? AND reason='published_deadline'").get("deshaw-london-insight-2027").at, date + day);
});

test("robots policies enforce longest rules and bounded backoff respects Retry-After", async () => {
  const robots = "User-agent: *\nDisallow: /jobs/*\nAllow: /jobs/123$\nCrawl-delay: 2";
  assert.deepEqual(robotsAllows(robots, "https://example.com/jobs/123"), { allow: true, delay: 2 });
  assert.equal(robotsAllows(robots, "https://example.com/jobs/123?x=1").allow, false);
  assert.equal(robotsAllows("User-agent: OrbiTradingTracker\nDisallow: /\nUser-agent: *\nAllow: /", "https://example.com/jobs").allow, false);
  assert.equal(backoff(30, 2), 2 * hour);
  assert.equal(backoff(30, 2, 4 * hour), 4 * hour);
  assert.equal(retryAfter("120", at), 120000);
  assert.equal(retryAfter(new Date(at + 60000).toUTCString(), at), 60000);
  await assert.rejects(request("https://fixture.example.com", {}, async () => {
    throw new DOMException("Timed out", "TimeoutError");
  }), /timeout/);
});

test("cron deduplicates invocations, staggers sources, and interfaces without enabling the campus check", async () => {
  const { db, sql } = local();
  const queued = [];
  const env = { TRACKER_DB: sql, TRACKER_CHECKS: { async sendBatch(batch) { queued.push(...batch.map(entry => entry.body)); } } };
  await schedule(env, at);
  const first = queued.length;
  assert.equal(await schedule(env, at + 1), 0);
  assert.equal(first, queued.length);
  assert.equal(db.prepare("SELECT registry_state FROM source_health WHERE id=?").get(campus.id).registry_state, "permission");
  await schedule(env, at + hour);
  assert.ok(queued.some(item => item.kind === "source"));
  assert.ok(queued.slice(first).length <= 21);
  await audit(sql, at);
  assert.ok(db.prepare("SELECT COUNT(*) AS n FROM coverage WHERE code='no_source'").get().n > 100);
});

test("source policy transitions block queued work, preserve admin pauses and retain historical rows", async () => {
  const { db, sql } = local();
  const state = () => db.prepare("SELECT * FROM source_health WHERE id=?").get(greenhouse.id);
  const disabled = { ...greenhouse, enabled: false, blocked: "permission" };
  await configure(sql, at, [greenhouse]);
  assert.equal(state().registry_state, "enabled");
  db.prepare("UPDATE source_health SET next_at=? WHERE id=?").run(at, greenhouse.id);
  await checkSource(sql, greenhouse, () => at, mock(() => board(raw(1))));
  db.prepare("UPDATE source_health SET enabled=0,lease='prior',lease_until=? WHERE id=?").run(at + hour, greenhouse.id);
  await configure(sql, at + hour, [disabled]);
  assert.equal(state().enabled, 0);
  assert.equal(state().registry_state, "permission");
  assert.equal(state().lease, null);
  await configure(sql, at + 2 * hour, [{ ...disabled, blocked: "technical" }]);
  assert.equal(state().registry_state, "technical");
  await configure(sql, at + 3 * hour, [greenhouse]);
  assert.equal(state().registry_state, "enabled");
  assert.equal(state().enabled, 0);
  const forbidden = () => { throw Error("disabled source fetched"); };
  assert.equal(await checkSource(sql, greenhouse, () => at + 4 * hour, forbidden), false);
  assert.equal(await checkLink(sql, greenhouse, "1", () => at + day, forbidden), false);
  db.prepare("UPDATE source_health SET enabled=1 WHERE id=?").run(greenhouse.id);
  await configure(sql, at + 4 * hour, []);
  assert.equal(state().registry_state, "removed");
  assert.equal(await checkSource(sql, greenhouse, () => at + 5 * hour, forbidden), false);
  assert.equal(db.prepare("SELECT state FROM observation").get().state, "open");
  await configure(sql, at + 6 * hour, [{ ...greenhouse, interval: 45 }]);
  assert.equal(state().registry_state, "enabled");
  assert.equal(state().interval_minutes, 45);
});

test("expanded scheduling remains bounded and automatic backoff probes recover", async () => {
  const { db, sql } = local();
  await configure(sql, at);
  db.exec("UPDATE source_health SET next_at=0");
  const env = { TRACKER_DB: sql, TRACKER_CHECKS: { async sendBatch(messages) {
    assert.ok(messages.length <= dispatchBudget);
    const bySource = messages.filter(m => m.body.kind === "source").map(m => sourceById.get(m.body.id));
    assert.equal(new Set(bySource.map(source => source.firm)).size, bySource.length);
    assert.ok(bySource.every(source => source.enabled !== false));
  } } };
  // Every source slot is used and one firm discovery is queued; links and audit share the rest.
  assert.equal(await schedule(env, at), sourceBudget + 1);
  db.prepare("UPDATE source_health SET failures=4,next_at=0 WHERE id=?").run(greenhouse.id);
  await checkSource(sql, greenhouse, () => at, mock(() => new Response(null,{status:503})));
  const read = () => db.prepare("SELECT failures,paused_until FROM source_health WHERE id=?").get(greenhouse.id);
  assert.ok(read().paused_until > at + day);
  assert.equal(await checkSource(sql, greenhouse, () => at + day, mock(() => board(raw(1)))), false);
  assert.equal(await checkSource(sql, greenhouse, () => at + 3 * day, mock(() => board(raw(1)))), true);
  assert.equal(read().paused_until, 0);
  assert.equal(nextInterval(lever,{ interval_minutes: 60, accepted: 0 },at),180);
  assert.equal(nextInterval(lever,{ interval_minutes: 60, accepted: 1 },at,false,1,true),60);
});

test("unknown availability is not an open state and deadlines preserve explicit timezone evidence", () => {
  const offer = normalise({ id:"unannounced", title:"Explore Trading Insight Day", description:"A workshop for students.", url:"https://example.com" },at);
  assert.equal(offer.state,"unknown");
  const date = deadlines("Applications close at 2:15 pm GMT on 4 January 2027.",null);
  assert.equal(date.deadlineAt,Date.parse("2027-01-04T14:15:00Z"));
  assert.equal(date.deadlinePrecision,"instant");
  assert.equal(deadlines("Applications close 11:59 PM BST on 4 January 2027.",null).deadlinePrecision,"date");
  assert.equal(deadlines("Applications close 11:59 PM BST on 4 July 2027.",null).deadlineAt,Date.parse("2027-07-04T22:59:00Z"));
  assert.equal(deadlines("Applications close at 2:15 PM ET on 4 July 2027.",null).deadlineAt,Date.parse("2027-07-04T18:15:00Z"));
  assert.equal(deadlines("Applications close at 1:30 AM ET on 1 November 2026.",null).deadlineAt,null);
});

test("recent delivery is stable under archived growth, and saved IDs and search retrieve older rows", async () => {
  const { db,sql } = local(true);
  const prior = Date.now() - 600 * day;
  const seed = db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?,?,?)");
  const observation = db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at) VALUES('fixture',?,?,100,'https://example.com',?,'closed',?)");
  for (let n=0;n<250;n++) {
    const id="old-"+n;
    seed.run(id,"imc",prior);
    observation.run(id,id,JSON.stringify({prog:"Historical Quant Intern "+n,kind:"Summer",loc:["London"]}),prior);
  }
  const get = async params => (await worker.fetch(new Request("https://tracker.internal/listings?"+params),{TRACKER_DB:sql})).json();
  assert.ok((await get("view=recent")).rows.every(row=>!row.id.startsWith("old-")));
  assert.equal((await get("view=saved&ids=old-3")).rows[0].id,"old-3");
  assert.ok((await get("view=archive&q=historical")).rows.every(row=>row.id.startsWith("old-")));
  const page=await get("view=archive");
  const following=await get("view=archive&after="+encodeURIComponent(page.after));
  assert.equal(page.rows.length,200);
  assert.equal(new Set([...page.rows,...following.rows].map(row=>row.id)).size,268);
});

test("rate-limit, schema failures and interrupted work preserve listings; absence must persist before closure", async () => {
  const { db, sql } = local();
  addSource(db, greenhouse);
  const clock = { now: at };
  const ingest = (later, response) => { clock.now = later; return checkSource(sql, greenhouse, () => clock.now, mock(response)); };
  const status = () => db.prepare("SELECT state, missing_since FROM observation WHERE source=? AND external='1'").get(greenhouse.id);
  assert.equal(await ingest(at, () => board(raw(1), raw(2))), true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n, 2);
  assert.equal(await ingest(at + hour, () => new Response(null, { status: 429, headers: { "Retry-After": "10800" } })), false);
  assert.equal(db.prepare("SELECT next_at FROM source_health").get().next_at, at + 4 * hour);
  assert.equal(status().state, "open");
  assert.equal(status().missing_since, null);
  assert.equal(await ingest(at + 4 * hour, () => Response.json({ renamed: [] })), false);
  assert.equal(status().state, "open");
  db.prepare("UPDATE source_health SET lease='interrupted',lease_until=?").run(at + 8 * hour + 1000);
  assert.equal(await ingest(at + 8 * hour, () => board(raw(2))), false);
  assert.equal(await ingest(at + 9 * hour, () => board(raw(2))), true);
  assert.equal(status().state, "open");
  assert.equal(status().missing_since, at + 9 * hour);
  assert.equal(await ingest(at + 10 * hour, () => board(raw(2))), true);
  assert.equal(status().state, "open");
  assert.equal(await ingest(at + 22 * hour, () => board(raw(2))), true);
  assert.equal(status().state, "closed");
  assert.equal(await ingest(at + 23 * hour, () => board(raw(1), raw(2))), true);
  assert.equal(status().state, "open");
  assert.deepEqual(db.prepare("SELECT reason FROM opportunity_history WHERE external='1' ORDER BY seq").all().map(r => r.reason),
    ["first_observation", "confirmed_absence", "reappeared"]);
});

test("database transaction failure leaves the previous successful snapshot unchanged", async () => {
  const { db, sql } = local();
  addSource(db, greenhouse);
  await checkSource(sql, greenhouse, () => at, mock(() => board(raw(1))));
  const database = {
    ...sql,
    batch: statements => sql.batch([...statements, { execute() { throw Error("simulated interruption"); } }]),
  };
  assert.equal(await checkSource(database, greenhouse, () => at + hour, mock(() => board(raw(2)))), false);
  assert.deepEqual(db.prepare("SELECT external,state FROM observation").get(), Object.assign(Object.create(null), { external: "1", state: "open" }));
  const health = db.prepare("SELECT succeeded,error FROM source_health").get();
  assert.equal(health.succeeded, at);
  assert.equal(health.error, "database_or_runtime");
});

test("unexpected board-wide count changes do not start closure on the first reduced snapshot", async () => {
  const { db, sql } = local();
  addSource(db, greenhouse);
  assert.equal(await checkSource(sql, greenhouse, () => at, mock(() => board(...Array.from({ length: 6 }, (_, i) => raw(i + 1))))), true);
  assert.equal(await checkSource(sql, greenhouse, () => at + hour, mock(() => board())), false);
  assert.equal(db.prepare("SELECT error FROM source_health").get().error, "unexpected_empty_board");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM observation WHERE missing_since IS NOT NULL").get().n, 0);
});

test("per-firm lease prevents concurrent updates and similar jobs from a regional board retain distinct stable identities", async () => {
  const { db, sql } = local();
  const mirror = { ...greenhouse, id: "greenhouse:imc-london" };
  addSource(db, greenhouse);
  addSource(db, mirror);
  const pending = Promise.withResolvers();
  const first = checkSource(sql, greenhouse, () => at, async url => new URL(url).pathname === "/robots.txt" ?
    new Response(null, { status: 404 }) : pending.promise);
  assert.equal(await checkSource(sql, mirror, () => at, mock(() => board(raw(5)))), false);
  pending.resolve(board(raw(3)));
  assert.equal(await first, true);
  assert.equal(await checkSource(sql, mirror, () => at + hour, mock(() => board(raw(5)))), true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n, 2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM observation").get().n, 2);
  assert.equal(await checkSource(sql, greenhouse, () => at + 2 * hour, mock(() => board(raw(3, "Research Intern – Summer 2027")))), true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n, 2);
});

test("link results cannot close a listing and use only an approved path and origin", async () => {
  const { db, sql } = local();
  addSource(db, greenhouse);
  await checkSource(sql, greenhouse, () => at, mock(() => board(raw(1))));
  const good = "https://job-boards.greenhouse.io/imc/jobs/1";
  assert.equal(canCheckLink(greenhouse, good), true);
  for (const url of [good + "?redirect=https://other.invalid/", good.replace("/imc/", "/other/"), "https://127.0.0.1/jobs/1"]) {
    assert.equal(canCheckLink(greenhouse, url), false);
  }
  assert.equal(await checkLink(sql, greenhouse, "1", () => at + 7 * hour, mock(() => new Response(null, { status: 404 }))), true);
  assert.equal(await checkLink(sql, greenhouse, "1", () => at + 32 * hour, mock(() => new Response(null, { status: 410 }))), true);
  assert.equal(db.prepare("SELECT link_status FROM observation").get().link_status, "broken");
  assert.equal(db.prepare("SELECT state FROM observation").get().state, "open");
});

test("private delivery supports cursors, conditional reads and a capped report quota", async () => {
  const { db, sql } = local(true);
  const env = { TRACKER_DB: sql };
  const listing = await worker.fetch(new Request("https://tracker.internal/listings"), env);
  assert.equal(listing.status, 200);
  assert.equal((await listing.json()).rows[0].id, "deshaw-london-insight-2027");
  const etag = listing.headers.get("etag");
  assert.equal((await worker.fetch(new Request("https://tracker.internal/listings", { headers: { "if-none-match": etag } }), env)).status, 304);
  assert.equal((await worker.fetch(new Request("https://tracker.internal/listings?after=%27%3B"), env)).status, 400);
  assert.equal((await worker.fetch(new Request("https://tracker.internal/admin"), env)).status, 404);
  const reporter = "a".repeat(64);
  const report = (key = reporter) => worker.fetch(new Request("https://tracker.internal/report", {
    method: "POST", headers: { "content-type": "application/json", "x-tracker-reporter": key, "x-tracker-reporter-uid":"fixture-user" },
    body: JSON.stringify({ details: "Example missing programme" }),
  }), env);
  assert.equal((await report("forged")).status, 401);
  const output = await Promise.all(Array.from({ length: 6 }, () => report()));
  assert.deepEqual(output.map(r => r.status).sort(), [201, 201, 201, 201, 201, 429]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM report").get().n, 5);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM report_identity WHERE uid='fixture-user'").get().n,5);
  for(const res of output.filter(x=>x.status===201)){const ack=await res.json();assert.equal(ack.ok,true);assert.ok(db.prepare("SELECT id FROM report WHERE id=?").get(ack.id));}
});

test("website tracker routes gate every service call and strip user credentials", async () => {
  let requests = 0;
  const env = {
    PAYWALL_MODE: "enforced", ORBI_ENVIRONMENT: "production", STRIPE_MODE: "live",
    BILLING_DB: { prepare: () => ({ bind: () => ({ first: async () => ({
      uid: "verified-user", expires_at: Date.now() + 60000, checked_at: Date.now(),
    }) }) }) },
    TRACKER: { async fetch(req) {
      requests++;
      assert.equal(req.headers.get("cookie"), null);
      assert.equal(req.headers.get("authorization"), null);
      assert.equal(new URL(req.url).origin, "https://tracker.internal");
      if (req.method === "POST") {assert.match(req.headers.get("x-tracker-reporter"), /^[a-f0-9]{64}$/);assert.equal(req.headers.get("x-tracker-reporter-uid"),"verified-user");}
      return new Response("{}", { headers: { "set-cookie": "discard", etag: '"ok"' } });
    } },
  };
  const path = "https://orbitrading.org/api/tracker/";
  const cookie = "__Host-orbi_session=" + "a".repeat(64);
  const get = (url, headers = {}) => gateway.fetch(new Request(path + url, { headers }), env);
  assert.equal((await get("listings")).status, 403);
  assert.equal((await get("admin", { cookie })).status, 404);
  assert.equal((await get("listings", { cookie, "sec-fetch-site": "cross-site" })).status, 403);
  assert.equal(requests, 0);
  const response = await get("listings", { cookie, authorization: "secret" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const report = origin => gateway.fetch(new Request(path + "report", {
    method: "POST", headers: { origin, cookie, "content-type": "application/json" }, body: "{}",
  }), env);
  assert.equal((await report("https://outside.invalid")).status, 403);
  assert.equal((await report("https://orbitrading.org")).status, 200);
  assert.equal(requests, 2);
  const sandbox = "https://orbitrading-paywall-test.amsmzk07.workers.dev";
  const sandboxEnv = { ...env, ORBI_ENVIRONMENT: "sandbox", STRIPE_MODE: "test" };
  assert.equal((await gateway.fetch(new Request(sandbox + "/api/tracker/listings", { headers: { cookie } }), sandboxEnv)).status, 200);
  assert.equal((await gateway.fetch(new Request(sandbox + "/api/tracker/report", {
    method: "POST", headers: { cookie, origin: sandbox },
  }), sandboxEnv)).status, 404);
  const freeSandbox={...sandboxEnv,PAYWALL_MODE:"disabled",BILLING_DB:undefined};
  const freeGet=(url,headers={})=>gateway.fetch(new Request(sandbox+"/api/tracker/"+url,{headers}),freeSandbox);
  const beforeFree=requests;
  const freeListings=await freeGet("listings?view=recent",{"sec-fetch-site":"same-origin"});
  assert.equal(freeListings.status,200);
  assert.equal(freeListings.headers.get("cache-control"),"private, no-store");
  assert.equal(freeListings.headers.get("x-tracker-reporting"),null);
  assert.equal((await freeGet("listings",{"sec-fetch-site":"cross-site"})).status,403);
  assert.equal((await freeGet("admin")).status,404);
  assert.equal((await gateway.fetch(new Request(sandbox+"/api/tracker/report",{method:"POST",headers:{origin:sandbox}}),freeSandbox)).status,404);
  assert.equal((await gateway.fetch(new Request(path+"listings"),{...env,PAYWALL_MODE:"disabled"})).status,503);
  assert.equal((await gateway.fetch(new Request(sandbox+"/api/tracker/listings"),{...freeSandbox,STRIPE_MODE:"live"})).status,503);
  assert.equal((await gateway.fetch(new Request(sandbox+"/api/tracker/listings"),{...freeSandbox,ORBI_ENVIRONMENT:"production"})).status,503);
  assert.equal((await gateway.fetch(new Request(sandbox+"/api/tracker/listings"),{...freeSandbox,TRACKER:undefined})).status,503);
  assert.equal(requests,beforeFree+1);
  delete env.TRACKER;
  assert.equal((await get("listings", { cookie })).status, 503);
});

test("metadata-first Greenhouse persists bounded details, reuses validators, and never closes unseen postings", async () => {
  const { db, sql }=local();
  const source={...sourceById.get("greenhouse:quberesearchandtechnologies"),metadataFirst:false};
  addSource(db,source);
  await checkSource(sql,source,()=>at,mock(()=>board(raw(99))));
  const metadata=Array.from({length:6},(_,i)=>({...raw(i+1),updated_at:"2026-12-02T09:00:00Z", content:undefined}));
  const requested=[];
  const fetcher=async (url, options) => {
    const {pathname,search}=new URL(url);
    if(pathname==="/robots.txt")return new Response(null,{status:404});
    if(search) return new Response(null,{headers:{"content-type":"application/json","content-length":2000001}});
    const id=pathname.match(/\/jobs\/(\d+)$/)?.[1];
    if(id){requested.push(Number(id));return Response.json(raw(Number(id)));}
    if(options.headers["if-none-match"]==='"metadata"')return new Response(null,{status:304});
    return Response.json({jobs:metadata,meta:{total:metadata.length}},{headers:{etag:'"metadata"'}});
  };
  assert.equal(await checkSource(sql,source,()=>at+hour,fetcher),true);
  assert.deepEqual(requested,[1,2,3,4]);
  assert.equal(await checkSource(sql,source,()=>at+2*hour,fetcher),true);
  assert.deepEqual(requested,[1,2,3,4,5,6]);
  assert.equal(db.prepare("SELECT missing_since FROM observation WHERE external='99'").get().missing_since,null);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n,7);
  assert.equal(db.prepare("SELECT snapshot_at FROM source_health").get().snapshot_at,at);
});

test("publisher robots, authentication, DNS, TLS and Workable redirects are diagnosed by stage", async () => {
  const workable=sourceById.get("workable:capula-investment-management-ltd");
  // Workable now reads the public careers widget endpoint directly. Any redirect is refused.
  assert.equal(workable.url,"https://apply.workable.com/api/v1/widget/accounts/capula-investment-management-ltd?details=true");
  const opened=[],robots=[];
  const response=await snapshot(workable,{etag:'"stale"'},async(url,opt)=>{
    opened.push([url.hostname,opt.headers["if-none-match"] || null]);
    return Response.json({jobs:[{shortcode:"ABC12345",title:"Investment Analyst Intern - Summer 2027",description:"Summer 2027 internship for students.",city:"London",country:"United Kingdom"}]});
  },async url=>robots.push(url.hostname));
  assert.equal(response.count,1);
  assert.equal(response.jobs[0].url,"https://apply.workable.com/capula-investment-management-ltd/j/ABC12345");
  assert.deepEqual(opened,[["apply.workable.com",'"stale"']]);
  assert.deepEqual(robots,["apply.workable.com"]);
  for(const target of ["http://apply.workable.com/api/accounts/a?details=true","https://169.254.169.254/latest","https://apply.workable.com/api/v1/widget/accounts/someone-else?details=true","https://evil.com/",workable.url]) {
    await assert.rejects(snapshot(workable,{},async()=>new Response(null,{status:302,headers:{location:target}}),allow),
      error=>["redirect_rejected","redirect_loop"].includes(error.code) && error.phase==="board");
  }
  for(const [phase,status,category] of [["robots",403,"restricted"],["board",401,"authentication_required"],["board",404,"endpoint_missing"],["board",503,"upstream"]]){
    const {db,sql}=local();addSource(db,greenhouse);
    await checkSource(sql,greenhouse,()=>at,async url=>new Response(null,{status:url.pathname==="/robots.txt" && phase==="board" ? 404:status}));
    const detail=JSON.parse(db.prepare("SELECT diagnostics FROM source_health").get().diagnostics);
    assert.equal(detail.phase,phase);
    assert.equal(detail.status,status);
    assert.equal(detail.category,category);
  }
  for(const [network,code] of [["EAI_AGAIN","dns"],["ERR_TLS_CERT_ALTNAME_INVALID","tls"]]){
    await assert.rejects(request("https://example.com",{},async()=>{throw new Error("secret",{cause:{code:network}});}),
      error=>error.code===code&&!error.message.includes("secret"));
  }
  const {db,sql}=local();
  const smart={...sourceById.get("smartrecruiters:SocieteGenerale4"),enabled:true};
  addSource(db,smart);
  let wire=0;
  assert.equal(await checkSource(sql,smart,()=>at,async()=>{wire++;return new Response("User-agent: *\nDisallow: /", {headers:{"content-type":"text/plain"}});}),false);
  assert.equal(wire,1);
  assert.equal(db.prepare("SELECT paused_until FROM source_health").get().paused_until,Number.MAX_SAFE_INTEGER);
  await assert.rejects(body(new Response("large"),2),/response_too_large/);
});

test("concurrent UTC daily budget reservations and approved validation requests share ordinary scheduling", async () => {
  const { db,sql }=local();
  const grants=await Promise.all(Array.from({length:8},()=>reserve(sql,"audit",1,at)));
  assert.equal(grants.filter(Boolean).length,limits.audit);
  assert.equal(await reserve(sql,"audit",1,at+day),true);
  await configure(sql,at);
  db.prepare("UPDATE source_health SET next_at=?").run(at+day);
  db.prepare("UPDATE source_health SET next_at=? WHERE id IN (?,?)").run(at,greenhouse.id,campus.id);
  db.prepare("INSERT INTO tracker_manual VALUES('local','adapter','greenhouse',?,?,1)").run(at,at+day);
  const messages=[];
  const e={TRACKER_DB:sql,TRACKER_CHECKS:{async sendBatch(batch){messages.push(...batch.map(entry=>entry.body));}}};
  await Promise.all([schedule(e,at),schedule(e,at)]);
  await schedule(e,at+15*60000);
  assert.equal(messages.filter(m=>m.id===greenhouse.id).length,1);
  assert.equal(messages.filter(m=>m.id===campus.id).length,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM tracker_manual_dispatch").get().n,1);
  assert.equal(db.prepare("SELECT used FROM tracker_usage WHERE kind='dispatch'").get().used,messages.length);
});

test("programme evidence preserves stages, explicit degrees, locations and review items", async () => {
  assert.equal(category("2027 Software Developer Intern (DV QES)","We seek a student for the 2027 Summer Internship."),"Summer");
  assert.equal(category("2027 Investment Internship (London)","Mentors support your growth throughout the summer."),"Summer");
  assert.equal(category("Systems Support Analyst Intern","We are looking for students to join our systems support team for a systems support analyst apprenticeship next year."),null);
  assert.equal(category("Academy","Professional training for students."),null);
  assert.equal(category("Trading Competition","The winning student may be offered a summer internship."),null);
  assert.equal(category("Trading Intern","Internship Duration: June 2027 - July 2027/ December 2027 - January 2028"),"Summer");
  assert.equal(category("2027 LLR Diversity Collaborate - Summer 2028 Investment Team Internship",
    "The virtual event has a Day in the Life panel and networking with the investment team. Selected participants will have the opportunity to attend an early Superday for our Summer 2028 internship."),"Spring");
  assert.equal(category("Quant Research Intern","The Schonfeld Summer Internship runs over the course of 3-6 months."),null);
  assert.equal(deadlines("Application expected to close: 11/23/2026.",null).closes,"2026-11-23");
  assert.equal(deadlines("Application expected to close: 11/23/2026.",null).deadlineEstimated,true);
  assert.equal(deadlines("Application expected to close: 11/23/2026.",null).deadlineAt,null);
  assert.equal(category("Quant Researcher Intern","PhD candidates with experience in research. Applications are rolling."),null);
  assert.equal(category("暑期实习","工程学院学生"),"Summer");
  assert.equal(category("Investment Summer Associate 2027","This investment programme is a 10-week internship during Summer 2027."),"Summer");
  assert.equal(category("Campus Quantitative Trader (Intern)","Our interns take part in an intensive 10-week program for university students."),"Summer");
  assert.equal(category("Research Intern","A ten-week internship programme for students."),"Summer");
  assert.equal(category("Quant Research Off-cycle Intern","An intensive 10-week program."),null);
  assert.equal(category("Research Intern","You will join for 6 weeks."),null);
  const data=locations(["NYC; Stamford, Connecticut; London, Singapore","Chicago, IL, United States","Hong Kong Japan"]);
  assert.deepEqual(data.loc,["New York City","Stamford, Connecticut","London","Singapore","Chicago, IL, United States","Hong Kong Japan"]);
  assert.deepEqual(data.locationDetails[4],{label:"Chicago, IL, United States",city:"Chicago",region:"IL",country:"United States",mode:null});
  assert.equal(data.locationDetails[5].country,null);
  assert.equal(normalise({id:"1",title:"Summer internship",description:"Applicants graduating in 2028.",url:"https://example.com/job",state:"open"},at).state,"unknown");
  const {db,sql}=local();
  addSource(db,greenhouse);
  await checkSource(sql,greenhouse,()=>at,mock(()=>board(raw(1))));
  await checkSource(sql,greenhouse,()=>at+hour,mock(()=>board({...raw(1),title:"Graduate scheme",content:"Full-time position."})));
  assert.equal(db.prepare("SELECT review_required FROM observation").get().review_required,1);
  assert.equal(db.prepare("SELECT missing_since FROM observation").get().missing_since,null);
  assert.equal(candidateBoard(greenhouse,"https://boards.greenhouse.io/new-public/jobs/123"),"https://job-boards.greenhouse.io/new-public");
  assert.equal(candidateBoard(greenhouse,"https://job-boards.greenhouse.io/imc/jobs/123"),null);
  assert.equal(candidateBoard(greenhouse,"https://evilhiring.com/new-public/jobs/123"),null);
});

test("new migration upgrades a populated database and preserves seed, prior history and admin disables", async () => {
  const {db,sql}=local(true,false);
  addSource(db,greenhouse);
  db.exec("UPDATE source_health SET enabled=0,failures=3 WHERE id='greenhouse:imc'");
  const populated=Date.parse("2026-12-02T04:06:26Z");
  db.exec("BEGIN");
  for(let n=0;n<111;n++){
    const id="fixture:"+n;
    db.prepare("INSERT INTO opportunity VALUES(?,?,?)").run(id,"imc",populated);
    db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at) VALUES(?,?,?,?,?,?,?,?)")
      .run(greenhouse.id,"fixture-"+n,id,100,"https://job-boards.greenhouse.io/imc/jobs/"+(n+1),JSON.stringify({prog:"Fixture "+n,kind:n<5?"Spring":"Summer"}),"open",populated);
  }
  db.exec("COMMIT");
  const before=db.prepare("SELECT opportunity,at,state,reason FROM opportunity_history ORDER BY seq").all();
  const newMigration=readFileSync(new URL("../tracker/migrations/0007_operations.sql",import.meta.url),"utf8");
  db.exec(newMigration);
  assert.deepEqual(db.prepare("SELECT opportunity,at,state,reason FROM opportunity_history ORDER BY seq").all(),before);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n,129);
  assert.equal(db.prepare("SELECT COUNT(DISTINCT opportunity) AS n FROM observation WHERE initial_seed=1").get().n,18);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM observation WHERE confirmed_at IS NULL").get().n,111);
  assert.equal(db.prepare("SELECT enabled,failures FROM source_health WHERE id=?").get(greenhouse.id).enabled,0);
  assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check,"ok");
  db.prepare("INSERT INTO opportunity VALUES(?,?,?)").run("old-worker-new-row","imc",populated);
  // The current Worker requires migrations 0009 and 0011; rollout applies them before deployment.
  for (const later of ["0009_discovery_evidence.sql","0011_autonomous_routes.sql","0021_tracker_materialised_history.sql" ,"0022_tracker_discovery_cache.sql","0023_tracker_listing_projection.sql"]) db.exec(readFileSync(new URL("../tracker/migrations/"+later,import.meta.url),"utf8"));
  assert.equal((await worker.fetch(new Request("https://tracker.internal/listings"),{TRACKER_DB:sql})).status,200);
});

test("dashboard admin access uses verified Firebase UID and a private service credential independently of subscription", async() => {
  const { db, sql }=local(true);
  await configure(sql,at);await audit(sql,at);
  const {default: isolated}=await import("../worker/billing.mjs?tracker-admin-test");
  const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
  const jwk={...publicKey.export({format:"jwk"}),kid:"test-administration"};
  const time=Math.floor(Date.now()/1000);
  const b64=data=>Buffer.from(JSON.stringify(data)).toString("base64url");
  const mint=(sub,exp=time+1800)=>{
    const raw=b64({alg:"RS256",kid:jwk.kid})+"."+b64({sub,exp,iat:time,auth_time:time,
      aud:"trading-practice-aps",iss:"https://securetoken.google.com/trading-practice-aps",email_verified:true,
      firebase:{sign_in_provider:"password"}});
    return raw+"."+sign("RSA-SHA256",Buffer.from(raw),privateKey).toString("base64url");
  };
  let calls=0;
  const bindings={ADMIN_2FA:"off",ADMIN_UIDS:'["admin"]',TRACKER:worker,TRACKER_ADMIN:{
    fetch(req){calls++;assert.equal(req.headers.has("authorization"),false);
      assert.equal(req.headers.has("cookie"),false);return admin(req,{TRACKER_DB:sql});}
  }};
  const get=(path,token,env=bindings,extra={})=>isolated.fetch(new Request("https://preview.example.com"+path,
    {headers:{...(token?{authorization:"Bearer "+token}:{}),cookie:"secret-ignored",...extra}}),env);
  const original=globalThis.fetch;globalThis.fetch=async()=>Response.json({keys:[jwk]});
  try{
    const path="/api/tracker-admin/overview";
    for(const [token,status] of [[null,401],["broken",401],[mint("admin",time-1),401],[mint("subscriber"),403]])
      assert.equal((await get(path,token)).status,status);
    assert.equal((await get(path,mint("admin"),{...bindings,ADMIN_UIDS:'["someone-else"]'})).status,403);
    assert.equal((await get(path,mint("admin"),{...bindings,ADMIN_UIDS:undefined,TRACKER_ADMIN_UIDS:'["admin"]'})).status,403);
    assert.equal((await get(path,mint("admin"),{...bindings,ADMIN_UIDS:"not-json"})).status,403);
    assert.equal((await get(path,mint("admin"),bindings,{"sec-fetch-site":"cross-site"})).status,403);
    assert.equal((await get(path,mint("admin"),{...bindings,TRACKER_ADMIN:undefined})).status,503);
    assert.equal(calls,0);
    const overview=await get(path,mint("admin"));
    assert.equal(overview.status,200);
    assert.equal(overview.headers.get("cache-control"),"private, no-store");
    const data=await overview.json();assert.equal(data.audit.at,at);assert.equal(data.initialSeeds,18);assert.equal(data.usage.workerCpu,null);
    const list=await (await get("/api/tracker-admin/sources",mint("admin"))).json();
    assert.equal(list.rows.length,25);assert.ok(list.after);
    const more=await (await get("/api/tracker-admin/sources?after="+encodeURIComponent(list.after),mint("admin"))).json();
    assert.notEqual(list.rows[0].id,more.rows[0].id);
    const q=await (await get("/api/tracker-admin/sources?filter=permission&q=shaw",mint("admin"))).json();
    assert.equal(q.rows[0].id,campus.id);
    for(const route of ["opportunities","history?id=deshaw-london-insight-2027","audit","discovery"])
      assert.equal((await get("/api/tracker-admin/"+route,mint("admin"))).status,200,route);
    for(const legacy of ["/tracker-admin","/tracker-admin/"]){
      const redirect=await get(legacy,null);
      assert.equal(redirect.status,302);
      assert.equal(redirect.headers.get("location"),"https://preview.example.com/admin/#tracker");
      assert.equal((await get(legacy,null,{})).status,404);
    }
    const shell=await get("/admin/",null);
    assert.equal(shell.status,200);
    const markup=await shell.text();
    assert.match(markup,/href="\/admin\/#tracker"/);
    assert.match(markup,/id="admin-tracker" hidden/);
    assert.equal((await get("/admin/",null,{})).status,404);
    assert.equal((await worker.fetch(new Request("https://tracker.internal/admin/overview"),{TRACKER_DB:sql})).status,404);
    assert.equal((await worker.fetch(new Request("https://tracker.internal/admin/overview",{headers:{authorization:"Bearer forged"}}),{TRACKER_DB:sql})).status,404);
    assert.equal((await admin(new Request("https://tracker.internal/admin/overview",{method:"POST"}),{TRACKER_DB:sql})).status,405);
    assert.equal((await admin(new Request("https://untrusted.example/admin/overview"),{TRACKER_DB:sql})).status,403);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM tracker_usage WHERE kind='external'").get().n,0);
  }finally{globalThis.fetch=original;}
});

test("reviewed corrections are idempotent, preserve LLR and evidence identity, and never invent an opening", async () => {
  const {db,sql}=local(true);
  const original = "greenhouse:llrpartnersjobs:4479187009", contest = "greenhouse:llrpartnersjobs:4512321009";
  for (const id of [original,contest]) {
    const external=id.split(":").at(-1);
    db.prepare("INSERT INTO opportunity VALUES(?,?,?)").run(id,"llr-partners",at);
    db.prepare(`INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at)
      VALUES('greenhouse:llrpartnersjobs',?,?,100,?,?,'open',?)`).run(external,id,
      "https://job-boards.greenhouse.io/llrpartnersjobs/jobs/"+external,
      JSON.stringify({prog:"Historical title",kind:"Summer",loc:["Philadelphia"]}),at);
  }
  const migration=readFileSync(new URL("../tracker/migrations/0008_verified_corrections.sql",import.meta.url),"utf8");
  db.exec(migration);
  db.exec(migration);
  const ledgers=db.prepare("SELECT opportunity,initial_seed,evidence_seed,state,payload FROM observation ORDER BY opportunity").all();
  assert.equal(ledgers.filter(row=>row.evidence_seed).length,22);
  assert.equal(ledgers.filter(row=>row.initial_seed).length,18);
  assert.ok(ledgers.filter(row=>row.evidence_seed).every(row=>row.state==="unknown"&&!JSON.parse(row.payload).opens));
  assert.equal(JSON.parse(ledgers.find(row=>row.opportunity===original).payload).kind,"Spring");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity_history WHERE opportunity=?").get(original).n,1);
  const dbFetch=route=>worker.fetch(new Request("https://tracker.internal/listings?"+route),{TRACKER_DB:sql}).then(r=>r.json());
  assert.ok(!(await dbFetch("view=recent")).rows.some(row=>row.id===contest));
  const saved=(await dbFetch("view=saved&ids="+contest)).rows[0];
  assert.equal(saved.id,contest);assert.equal(saved.state,"unknown");
});

test("independent firms share an origin lease while unrelated hosts can proceed", async () => {
  const {db,sql}=local();
  const other=sourceById.get("greenhouse:drweng");
  for(const source of [greenhouse,other,lever])addSource(db,source);
  const blocker=Promise.withResolvers(), started=Promise.withResolvers();
  const base=checkSource(sql,greenhouse,()=>at,async(url)=>{
    if(url.pathname==="/robots.txt")return new Response(null,{status:404});
    started.resolve();return blocker.promise;
  });
  await started.promise;
  assert.equal(await checkSource(sql,other,()=>at,async()=>{throw Error("origin not exclusive");}),false);
  assert.equal(db.prepare("SELECT error,failures FROM source_health WHERE id=?").get(other.id).error,"host_cooldown");
  assert.equal(db.prepare("SELECT failures FROM source_health WHERE id=?").get(other.id).failures,0);
  assert.equal(await checkSource(sql,lever,()=>at,mock(()=>Response.json([]))),true);
  blocker.resolve(board(raw(1)));
  assert.equal(await base,true);
  assert.equal(await checkSource(sql,other,()=>at+hour,mock(()=>board(raw(2)))),true);
});

test("duplicate audit messages reconcile once while each retry consumes a persistent reservation",async()=>{
  const {db,sql}=local();
  const stamp=Math.floor(Date.now()/day);
  await Promise.all([processCheck(sql,{kind:"audit",day:stamp},1),processCheck(sql,{kind:"audit",day:stamp},2)]);
  assert.equal(db.prepare("SELECT used FROM tracker_usage WHERE kind='audit'").get().used,1);
  assert.equal(db.prepare("SELECT used FROM tracker_usage WHERE kind='consume'").get().used,2);
  assert.equal(db.prepare("SELECT used FROM tracker_usage WHERE kind='retry'").get().used,1);
  assert.equal(db.prepare("SELECT value FROM scheduler WHERE key='audit'").get().value,stamp);
  assert.equal(db.prepare("SELECT count(*) AS n FROM scheduler WHERE key='audit-lease'").get().n,0);
});

test("exact cross-board identity preserves saved aliases and never folds separate jobs sharing a link",async()=>{
  const {db,sql}=local();
  const a={...greenhouse,applyOrigin:"https://www.imc.com",applyPath:"/careers/jobs/"};
  const b={...a,id:"greenhouse:imc-example-mirror"};
  const c={...a,id:"greenhouse:imc-example-other"};
  for(const source of [a,b,c])addSource(db,source);
  const absolute_url="https://www.imc.com/careers/jobs/global/quant/2027";
  const job=id=>({...raw(id),absolute_url});
  assert.equal(await checkSource(sql,a,()=>at,mock(()=>board(job(10)))),true);
  db.exec(`UPDATE observation SET payload=json_set(payload,'$.legacyKeys',json('["trk:IMC|Original role name"]'))`);
  assert.equal(await checkSource(sql,b,()=>at+hour,mock(()=>board(job(20)))),true);
  const stable="greenhouse:imc:10";
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n,1);
  assert.equal(db.prepare("SELECT opportunity FROM observation WHERE source=?").get(b.id).opportunity,stable);
  const page=await worker.fetch(new Request("https://tracker.internal/listings?view=saved&ids="+stable),{TRACKER_DB:sql});
  assert.deepEqual((await page.json()).rows[0].legacyKeys,["trk:IMC|Original role name"]);
  assert.equal(await checkSource(sql,a,()=>at+2*hour,mock(()=>board({...job(10),title:"Renamed Research Summer Intern"}))),true);
  assert.equal(db.prepare(`SELECT payload->>'$.legacyKeys[0]' AS alias FROM observation WHERE source=?`).get(a.id).alias,"trk:IMC|Original role name");
  assert.equal(await checkSource(sql,c,()=>at+3*hour,mock(()=>board(job(30),job(31)))),true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n,3);
});

test("an employer posting replaces a researched seed with the same title and place, not a different office",async()=>{
  const {db,sql}=local();
  addSource(db,greenhouse);
  const seed=(id,prog,loc,url)=>{db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?,?,?)").run(id,"imc",at);
    db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,evidence_seed) VALUES(?,?,?,?,?,?,?,?,1)")
      .run("evidence:legacy-tracker",id,id,90,url,JSON.stringify({prog,kind:"Summer",cycle:"2027",loc}),"open",at);};
  seed("seed-london","Quantitative Research Intern – London",["London"],"https://www.efinancialcareers.com/jobs-1");
  seed("seed-hk","Quantitative Research Intern – Hong Kong",["Hong Kong"],"https://www.efinancialcareers.com/jobs-2");
  const job=(id,location)=>({...raw(id,"Quantitative Research Intern"),location:{name:location}});
  assert.equal(await checkSource(sql,greenhouse,()=>at,mock(()=>board(job(10,"London"),job(11,"Chicago")))),true);
  const rows=db.prepare("SELECT external,opportunity FROM observation WHERE source=? ORDER BY external").all(greenhouse.id).map(r=>({...r}));
  assert.deepEqual(rows,[{external:"10",opportunity:"seed-london"},{external:"11",opportunity:"greenhouse:imc:11"}]);
  const page=await worker.fetch(new Request("https://tracker.internal/listings?view=saved&ids=seed-london"),{TRACKER_DB:sql});
  assert.match((await page.json()).rows[0].url,/greenhouse|imc/);
});

test("a listing never links to a job aggregator page: an employer link wins, else the employer's website",async()=>{
  const {db,sql}=local();
  const add=(opp,source,url,priority)=>{db.prepare("INSERT OR IGNORE INTO opportunity(id,firm,created_at) VALUES(?,?,?)").run(opp,"jefferies",at);
    db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,evidence_seed) VALUES(?,?,?,?,?,?,?,?,1)")
      .run(source,opp+source,opp,priority,url,JSON.stringify({prog:"2027 Summer Analyst",kind:"Summer",loc:["London"],sourceUrl:url}),"open",at);};
  add("only-aggregator","evidence:legacy-tracker","https://www.jorb.ai/firms/jefferies",95);
  add("both","evidence:legacy-tracker","https://www.jorb.ai/jobs/investment-banking",95);
  add("both","evidence:trackr","https://jefferies.tal.net/candidate/so/pm/1/pl/2/opp/1-x/en-GB",80);
  const rows=(await (await worker.fetch(new Request("https://tracker.internal/listings?view=saved&ids=only-aggregator,both"),{TRACKER_DB:sql})).json()).rows;
  const byId=Object.fromEntries(rows.map(r=>[r.id,r]));
  assert.equal(byId["only-aggregator"].url,firmById.get("jefferies").website);
  assert.doesNotMatch(byId["only-aggregator"].source,/jorb/);
  assert.equal(byId.both.url,"https://jefferies.tal.net/candidate/so/pm/1/pl/2/opp/1-x/en-GB");
  // An employer posting wins even when a researched copy looks more current.
  db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?,?,?)").run("official","jefferies",at);
  db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,evidence_seed) VALUES(?,?,?,?,?,?,?,?,?)")
    .run("evidence:legacy-tracker","copy","official",200,"https://jefferies.tal.net/copy",JSON.stringify({prog:"2027 Summer Analyst",kind:"Summer"}),"open",at+day,1);
  db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,evidence_seed) VALUES(?,?,?,?,?,?,?,?,?)")
    .run("greenhouse:imc","9","official",50,"https://job-boards.greenhouse.io/imc/jobs/9",JSON.stringify({prog:"2027 Summer Analyst",kind:"Summer",closes:"2027-01-20"}),"open",at,0);
  const official=(await (await worker.fetch(new Request("https://tracker.internal/listings?view=saved&ids=official"),{TRACKER_DB:sql})).json()).rows[0];
  assert.equal(official.url,"https://job-boards.greenhouse.io/imc/jobs/9");
  assert.equal(official.closes,"2027-01-20");
  db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?,?,?)").run("past","jefferies",at);
  db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,evidence_seed) VALUES(?,?,?,?,?,?,?,?,1)")
    .run("evidence:legacy-tracker","past","past",90,"https://jefferies.tal.net/x",JSON.stringify({prog:"2027 Summer Analyst",kind:"Summer",closes:"2020-01-05",deadlinePrecision:"date",deadlineKind:"fixed"}),"open",at);
  const past=(await (await worker.fetch(new Request("https://tracker.internal/listings?view=saved&ids=past"),{TRACKER_DB:sql})).json()).rows[0];
  assert.equal(past.state,"closed");
});

const htmlResponse = body => new Response(body,{headers:{"content-type":"text/html; charset=utf-8","etag":"reviewed"}});

test("Jane Street programme polling ignores catalogue badges and preserves distinct dated application windows",async()=>{
  const source=sourceById.get("jane-street-programme:see");
  assert.equal(source.exhaustive,false);
  const notice='<title>SEE :: Jane Street</title><p>University students.</p><p>Accepting applications</p><a href="https://docs.google.com/forms/example">Sign up to be notified</a>';
  const checked=[];
  const read=body=>snapshot(source,{},async url=>{checked.push(url.href);return htmlResponse(body);},allow);
  const pending=await read(notice);
  assert.equal(pending.partial,true);assert.deepEqual(pending.jobs,[]);
  const cohorts=notice+`
    <article><p>University students. Programme dates: 29 March – 3 April 2027.</p>
    <p>Applications are open until January 9, 2027.</p>
    <a href="/apply-see-ldn/">Apply to London</a></article>
    <article><p>University students. Event dates: April 8, 2027 to April 10, 2027.</p>
    <p>Applications open 2 January 2027.</p><a href="/apply-see-hkg/">Apply to Hong Kong</a></article>`;
  // Review the actual CTA cards. A neighbouring notice or an apply form status is not used.
  const result=await read(cohorts.replace("<p>Accepting applications</p>",""));
  assert.equal(result.jobs.length,2);
  assert.deepEqual(result.jobs.map(job=>job.programmeDate),["2027-03-29","2027-04-08"]);
  const parsed=result.jobs.map(job=>normalise(job,at));
  assert.deepEqual(parsed.map(x=>[x.kind,x.state,x.closes,x.opens]),[
    ["Spring","open","2027-01-09",null], // multi-day programmes count as spring weeks
    ["Spring","soon",null,"2027-01-02"],
  ]);
  assert.equal(parsed[0].programmeEnd,"2027-04-03");
  assert.ok(checked.every(url=>url===source.url));
  for(const invalid of [
    notice.replace("SEE ::","INSIGHT ::"),
    '<title>SEE :: Jane Street</title><p>University students.</p><a href="/apply-see-ldn/">Apply now</a>',
    cohorts.replace("29 March","31 February").replace("3 April 2027","31 February 2027"),
  ])await assert.rejects(read(invalid),/campus_(?:format|window_unverified)/);
  const attacked=notice+'<!-- <a href="/apply-see-ldn/">Apply now</a> --><a href="https://www.janestreet.com.evil.com/apply-see-ldn/">Apply now</a>';
  assert.equal((await read(attacked)).jobs.length,0);
  assert.equal((await snapshot(source,{etag:'reviewed'},async (_,opt)=>{
    assert.equal(opt.headers["if-none-match"],"reviewed");return new Response(null,{status:304});
  },allow)).unchanged,true);
});

test("HRT student board uses its summer section and cohort evidence with no vacancy-open inference",async()=>{
  const source=sourceById.get("hrt-summer:students");
  const markup=`<title>Student Opportunities | Hudson River Trading</title>
    <h2>Summer Internships</h2>
    <p>For 2028 Grads</p><h4>Software Engineering Internship</h4>
    <p>Summer 2027</p><p>NYC, London, Singapore &amp; Chicago</p>
    <p>Interns contribute to trading technology.</p>
    <a href="/hrt-job/software-engineering-internship-c-or-python-summer-2027/">↳ Apply Here</a>
    <p>For PhD Students</p><h4>Algorithm Development PhD Internship</h4>
    <p>Summer 2027</p><p>NYC, London &amp; Singapore</p>
    <a href="/hrt-job/algorithm-development-quant-research-trading-phd-internship-summer-2027/">↳ Apply Here</a>
    <h2>Winter Internships</h2><h4>Quant Research Internship</h4><p>Winter 2027</p>
    <a href="/hrt-job/quant-research-internship-winter-2027/">Apply Here</a>`;
  const result=await snapshot(source,{},mock(()=>htmlResponse(markup)),allow);
  assert.equal(result.partial,true);assert.equal(result.jobs.length,2);
  const [software,phd]=result.jobs.map(row=>normalise(row,at));
  assert.deepEqual(software.loc,["New York City","London","Singapore","Chicago"]);
  assert.deepEqual(software.graduationYears,["2028"]);
  assert.equal(phd.eligibility,"For PhD students");
  assert.equal(phd.state,"unknown");
  await assert.rejects(snapshot(source,{},mock(()=>htmlResponse(markup.replace("/hrt-job/software-engineering","https://evil.com/hrt-job/software-engineering"))),allow),/campus_window_unverified/);
  await assert.rejects(snapshot(source,{},mock(()=>htmlResponse(markup.replace("Summer Internships","Annual recruitment"))),allow),/campus_format/);
});

test("G-Research publisher scope retains the summer cohort when one application offers a longer spring start",async()=>{
  const source=sourceById.get("g-research-summer:software-engineering");
  const markup=`<h1>Software Engineering Internship</h1><p>London.</p>
    <p>30th March 2027 - 17th September 2027</p>
    <p>28th June 2027 - 17th September 2027</p>
    <p>Students join a 12- week summer internship.</p>
    <a href="https://gresearch.wd103.myworkdayjobs.com/G-Research/job/London-UK/Software-Engineering-Intern_R3746/apply">Apply Now</a>`;
  const result=await snapshot(source,{},mock(()=>htmlResponse(markup)),allow);
  assert.equal(result.partial,true);
  const [raw]=result.jobs;
  assert.equal(raw.id,"R3746-2027-06-28");
  const listing=normalise(raw,at);
  assert.equal(listing.kind,"Summer");assert.equal(listing.state,"unknown");
  assert.equal(listing.programmeDate,"2027-06-28");assert.equal(listing.programmeEnd,"2027-09-17");
  assert.deepEqual(listing.loc,["London"]);
  for(const malformed of [
    markup.replace("Software Engineering Internship","Generic Career Placement"),
    markup.replace("28th June 2027 - 17th September 2027",""),
    markup.replace("gresearch.wd103.myworkdayjobs.com","other.wd103.myworkdayjobs.com"),
    markup.replace("12- week summer internship","12- week off-cycle internship"),
  ])await assert.rejects(snapshot(source,{},mock(()=>htmlResponse(malformed)),allow),/campus_(?:format|window_unverified)/);
});

test("new publisher parsers fail closed on robots, timeouts, oversized pages, rate limits and redirects",async()=>{
  for(const id of ["jane-street-programme:bridge","hrt-summer:students","g-research-summer:quant-research","citadel-discover:us","optiver-futurefocus:emea-quants"]){
    const source={...sourceById.get(id),enabled:true},{db,sql}=local();
    addSource(db,source);
    let requests=0;
    assert.equal(await checkSource(sql,source,()=>at,async url=>{
      requests++;assert.equal(url.pathname,"/robots.txt");
      return new Response("User-agent: *\nDisallow: /",{headers:{"content-type":"text/plain"}});
    }),false);
    assert.equal(requests,1);
    assert.equal(db.prepare("SELECT error FROM source_health").get().error,"robots_disallowed");
    for(const [response,code] of [
      [()=>new Response(null,{status:429,headers:{"retry-after":"60"}}),"rate_limit"],
      [()=>new Response(null,{status:503}),"upstream"],
      [()=>Response.redirect("https://external.com/"),"redirect_rejected"],
      [()=>new Response(null,{headers:{"content-type":"text/html","content-length":"500001"}}),"response_too_large"],
      [()=>Response.json({untrusted:true}),"format"],
      [()=>{throw new DOMException(" timed out","TimeoutError");},"timeout"],
    ])await assert.rejects(snapshot(source,{},response,allow),error=>error.code===code);
  }
});

test("joint Discover windows keep regional applications and deadline precision separate", async () => {
  const us=sourceById.get("citadel-discover:us"), india=sourceById.get("citadel-discover:india");
  const html=(name,location,date,deadline,eligibility)=>`<h1>Apply For Discover Citadel - ${name}</h1>
    <p>Location: In-person in ${location}</p><p>Event Date: ${date}</p>
    <p>Application Deadline: ${deadline}</p><p>Eligibility: ${eligibility}.</p>
    <a href="https://169.254.169.254/latest/meta-data">Apply</a>`;
  const parse=async(source,html)=>snapshot(source,{},async()=>new Response(html,{headers:{"content-type":"text/html"}}),allow);
  const first=html("US","New York","Early April 2027","March 5, 2027","Undergraduates with an expected graduation date between December 2028 and June 2030");
  const second=html("India","Hong Kong","End of March 2027","February 14, 2027","Undergraduates at an IIT with an expected graduation date from Dec 2028 onwards");
  const a=normalise((await parse(us,first)).jobs[0],at), b=normalise((await parse(india,second)).jobs[0],at);
  assert.equal(a.kind,"Insight");
  assert.equal(a.url,us.evidence);
  assert.equal(a.attendanceText,"Early April 2027");
  assert.equal(a.programmeDate,null);
  assert.equal(a.deadlinePrecision,"date");
  assert.equal(a.deadlineAt,null);
  assert.equal(a.state,"unknown");
  assert.equal(b.closes,"2027-02-14");
  assert.deepEqual(b.graduationYears,["2028"]);
  assert.deepEqual(b.loc,["Hong Kong"]);
  assert.notEqual(a.url,b.url);
  await assert.rejects(parse(us,first+"<p>Application Deadline: March 7, 2027</p>"),{code:"campus_window_unverified"});
});

test("programme portal leads only include same-publisher programme pages and never schedule a candidate", async () => {
  const source=sourceById.get("jane-street-programme:see");
  const programme="https://www.janestreet.com/join-jane-street/programs-and-events/preview/";
  const fixture=`<title>SEE :: Jane Street</title><p>Students: Sign up to be notified.</p>
    <a href="${programme}">Preview</a><a href="${programme}?secret=no">Preview</a>
    <a href="/join-jane-street/programs-and-events/insight/">Insight Programme</a>
    <a href="https://external.invalid/join-jane-street/programs-and-events/preview/">Preview</a>
    <a href="https://www.janestreet.com/apply-see-ldn/">Insight Programme</a>
    <script><a href="/join-jane-street/programs-and-events/fake/">Preview</a></script>`;
  const {db,sql}=local();
  addSource(db,source);
  let boardRequests=0;
  assert.equal(await checkSource(sql,source,()=>at,async url=>{
    if (url.pathname==="/robots.txt")return new Response(null,{status:404});
    assert.equal(url.href,source.url);
    boardRequests++;
    return new Response(fixture,{headers:{"content-type":"text/html",etag:'"only-official"'}});
  }),true);
  assert.equal(boardRequests,1);
  const found=db.prepare("SELECT candidate,evidence_url,status FROM tracker_discovery").all();
  assert.deepEqual(found.map(row=>({...row})),[{candidate:programme,evidence_url:source.evidence,status:"review"}]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM observation").get().n,0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM source_health").get().n,1);
  await noteCandidates(sql,source,[],at+hour,[programme]);
  assert.equal(db.prepare("SELECT SUM(used) AS n FROM tracker_usage WHERE kind='discovery'").get().n,1);
});

test("stale audit revisions refresh and verified category evidence requires recency", async () => {
  const {db,sql}=local(true);
  const current=Math.floor(at/day);
  db.prepare("INSERT INTO scheduler(key,value) VALUES('audit',?),('audit-revision',1)").run(current);
  db.prepare("INSERT INTO coverage(code,subject,detail,detected_at) VALUES('coverage_summary','registry','{}',?)").run(at-day);
  const messages=[];
  await schedule({TRACKER_DB:sql,TRACKER_CHECKS:{sendBatch:async batch=>messages.push(...batch)}},at);
  assert.ok(messages.some(({body})=>body.kind==="audit"),"same UTC day still requeues stale audit revision");
  assert.equal(db.prepare("SELECT value FROM scheduler WHERE key='audit-revision'").get().value,1);
  db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES('fresh','blackrock',?),('expired','hsbc',?)").run(at,at-401*day);
  const observation=db.prepare(`INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at)
    VALUES('fixture',?,?,100,'https://example.com/', '{"kind":"Spring"}','unknown',?)`);
  observation.run("fresh","fresh",at);
  observation.run("expired","expired",at-401*day);
  await audit(sql,at);
  assert.equal(db.prepare("SELECT value FROM scheduler WHERE key='audit-revision'").get().value,coverageRevision);
  const missing=db.prepare("SELECT subject FROM coverage WHERE code='missing_category' AND subject IN ('blackrock:Spring','blackrock:Summer','hsbc:Spring') ORDER BY subject");
  assert.deepEqual(missing.all().map(x=>x.subject),["blackrock:Summer","hsbc:Spring"]);
  const summary=JSON.parse(db.prepare("SELECT detail FROM coverage WHERE code='coverage_summary'").get().detail);
  // Competition organisers (Misc. Competitions) are not employers and are left out of the audit.
  assert.equal(summary.registered,[...firmById.values()].filter(firm=>firm.sector!=="Misc. Competitions").length);
  assert.equal(summary.registeredSources,sources.length);
  assert.equal(summary.enabledSources,sources.filter(x=>x.enabled!==false).length);
  assert.equal(summary.comprehensiveFirms,0);
});

test("publisher evidence migration upgrades a populated database and is safe to replay", () => {
  const {db}=local(true);
  const tracked=new URL("../tracker/migrations/0008_verified_corrections.sql", import.meta.url);
  db.exec(readFileSync(tracked,"utf8"));
  addSource(db,sourceById.get("greenhouse:imc"));
  db.prepare("UPDATE source_health SET enabled=0,registry_state='enabled'").run();
  const seedCount=db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n;
  const oldOpportunity=db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?, 'imc', ?)");
  const oldObservation=db.prepare(`INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at)
    VALUES('greenhouse:imc',?,?,100,'https://job-boards.greenhouse.io/imc','{"kind":"Summer","cycle":"2026"}','closed',?)`);
  for(let i=seedCount;i<151;i++){
    const id="synthetic-pre-upgrade:"+i;
    oldOpportunity.run(id,at-90*day);
    oldObservation.run(id,id,at-90*day);
  }
  const before=db.prepare("SELECT id,firm,created_at FROM opportunity ORDER BY id").all();
  const migration=readFileSync(new URL("../tracker/migrations/0010_publisher_opportunities.sql",import.meta.url),"utf8");
  const evidence=JSON.parse(readFileSync(new URL("../tracker/verified-publisher-2026-12-02.json",import.meta.url),"utf8"));
  db.exec("BEGIN;"+migration+"COMMIT");
  const count=db.prepare("SELECT COUNT(*) AS n FROM opportunity_history").get().n;
  db.exec("BEGIN;"+migration+"COMMIT");
  assert.equal(before.length,151);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n,before.length+evidence.length);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity_history").get().n,count);
  for (const row of before) assert.deepEqual(db.prepare("SELECT id,firm,created_at FROM opportunity WHERE id=?").get(row.id),row);
  assert.equal(db.prepare("SELECT enabled FROM source_health WHERE id='greenhouse:imc'").get().enabled,0);
  const read=db.prepare("SELECT payload,url,state,evidence_seed FROM observation WHERE source=? AND external=?");
  for (const entry of evidence) {
    const row=read.get(entry.source,entry.external);
    assert.equal(row.url,entry.url);
    assert.equal(row.state,"unknown");
    assert.equal(row.evidence_seed,1);
    assert.deepEqual(JSON.parse(row.payload),entry.programme);
  }
  const optiver=JSON.parse(read.get("optiver-futurefocus:emea-quants","2027").payload);
  assert.equal(optiver.closes,null);
  assert.equal(optiver.applicationWindows[0].deadlineAt,Date.parse("2026-12-06T22:59:00Z"));
  assert.equal(optiver.applicationWindows[1].deadlineAt,Date.parse("2027-02-01T22:59:00Z"));
  const shaw=[...before].find(row=>row.id==="deshaw-london-insight-2027");
  assert.ok(shaw);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM observation WHERE opportunity=?").get(shaw.id).n,1);
  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
});

test("individual audits and registry inventories describe every baseline coverage gap exactly once", () => {
  const review=JSON.parse(readFileSync(new URL("../tracker/firm-coverage-research-2026-12-02.json", import.meta.url),"utf8"));
  const published=JSON.parse(readFileSync(new URL("../tracker/sources.json", import.meta.url),"utf8"));
  assert.deepEqual(published,sources);
  assert.equal(review.length,144);
  assert.equal(new Set(review.map(row=>row.id)).size,144);
  for (const row of review) {
    assert.ok(row.query.includes(row.employer) && firmById.has(row.id) && row.finding && row.nextAction);
    assert.ok(row.registeredPortalsAtBaseline.every(portal=>portal.url.startsWith("https://")&&portal.reason&&portal.nextAction));
    // Portal routes added on 4 December (origin "registry") and boards from the 5 December
    // aggregator snapshot (origin "aggregator") post-date this 2 December review, as do the
    // competition pages added on 10 December.
    const gotEnabled=sources.some(source=>source.firm===row.id&&source.enabled!==false&&source.origin!=="registry"&&source.origin!=="aggregator"&&source.adapter!=="workable"&&source.adapter!=="competition-page");
    assert.equal(gotEnabled,row.coverage==="partial-configured-live-unverified",row.id);
  }
});

test("Optiver preserves separate regional windows and validates named CET offsets", async () => {
  const source=sourceById.get("optiver-futurefocus:emea-quants");
  const html=`<h1>FutureFocus: Quants 2027</h1><h2>Application deadline:</h2>
    <p>UK/Republic of Ireland participants Dec 6, 2026 | 23:59 CET</p>
    <p>EU participants Feb 1, 2027 | 23:59 CET</p>
    <p>Where: Optiver Amsterdam Headquarters</p><p>Apr 5, 2027 UK/Republic of Ireland Only</p>
    <p>Apr 12, 2027 UK/Republic of Ireland Only</p><p>May 10, 2027 EU Only</p>
    <p>Students gain first-hand experience over five days. Graduating in 2029.</p>
    <a href="${source.evidence}/apply/">Apply Apply</a>`;
  const fetchPage=html=>async()=>new Response(html,{headers:{"content-type":"text/html","etag":'"same"'}});
  const result=await snapshot(source,{},fetchPage(html),allow);
  const parsed=normalise(result.jobs[0],at);
  assert.equal(parsed.kind,"Spring");
  assert.equal(parsed.state,"unknown");
  assert.equal(parsed.closes,null);
  assert.equal(parsed.url,source.evidence+"/apply");
  assert.deepEqual(parsed.graduationYears,["2029"]);
  assert.deepEqual(parsed.applicationWindows.map(w=>[w.region,w.deadlineAt,w.programmeDates]),[
    ["UK / Ireland",Date.parse("2026-12-06T22:59:00Z"),["2027-04-05","2027-04-12"]],
    ["EU",Date.parse("2027-02-01T22:59:00Z"),["2027-05-10"]],
  ]);
  await assert.rejects(snapshot(source,{},fetchPage(html.replace("Feb 1, 2027","July 1, 2027")),allow),{code:"campus_window_unverified"});
  await assert.rejects(snapshot(source,{},fetchPage(html.replace("May 10, 2027 EU Only","Notifications available")),allow),{code:"campus_window_unverified"});
  assert.equal((await snapshot(source,{etag:'"same"'},async(_url,init)=>{
    assert.equal(init.headers["if-none-match"],'"same"');
    return new Response(null,{status:304});
  },allow)).unchanged,true);
});

test("publisher terms holds cannot be dispatched or checked before approval", async () => {
  const {db,sql}=local();
  await configure(sql,at);
  const held=sources.filter(source=>source.terms);
  // 12 publisher pages plus Citadel's and Citadel Securities' competition pages (10 Dec 2026).
  assert.equal(held.length,14);
  const fetcher=async()=>assert.fail("A permission-held publisher must never be requested");
  for (const source of held) {
    assert.equal(source.enabled,false);
    assert.equal(source.blocked,"permission");
    assert.equal(db.prepare("SELECT registry_state FROM source_health WHERE id=?").get(source.id).registry_state,"permission");
    assert.equal(await checkSource(sql,source,()=>at,fetcher),false);
    await processCheck(sql,{kind:"source",id:source.id});
    assert.equal(db.prepare("SELECT attempted FROM source_health WHERE id=?").get(source.id).attempted,null);
  }
});

test("a reused publisher application URL keeps separate annual programmes and old saved keys", async () => {
  const {db,sql}=local(), source=sourceById.get("jane-street-programme:see");
  const application="https://www.janestreet.com/apply-see-ldn/";
  addSource(db,source);
  const prior={kind:"Spring",cycle:"2026",programmeDate:"2026-03-30",legacyKeys:["trk:Jane Street|SEE, London 2026"]};
  db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES('previous-see','janestreet',?)").run(at-365*day);
  db.prepare(`INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at)
    VALUES('prior-publisher-evidence','see-2026','previous-see',100,?,?,'closed',?)`).run(application,JSON.stringify(prior),at-365*day);
  const fixture=`<title>SEE :: Jane Street</title><section><p>Students: Programme dates: 2027-03-29 to 2027-04-02</p>
      <a href="${application}">Apply now</a></section>`;
  assert.equal(await checkSource(sql,source,()=>at,mock(()=>htmlResponse(fixture))),true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n,2);
  assert.deepEqual(JSON.parse(db.prepare("SELECT payload FROM observation WHERE opportunity='previous-see'").get().payload),prior);
  const current=db.prepare("SELECT opportunity,state FROM observation WHERE source=?").get(source.id);
  assert.notEqual(current.opportunity,"previous-see");
  assert.equal(current.state,"unknown");
});

test("tracker Big 4 contains only Deloitte, EY, KPMG and PwC",()=>{const firms=JSON.parse(readFileSync(new URL("../tracker/firms.json",import.meta.url),"utf8"));assert.deepEqual(firms.filter(f=>f.sector==="Big 4").map(f=>f.id).sort(),["deloitte","ey","kpmg","pwc"]);assert.equal(firmById.get("bdo").sector,"Accounting & Advisory");});

test("a posting on a live job board is open unless its text or dates say otherwise", () => {
  const at = Date.parse("2026-12-05T12:00:00Z");
  const base = { id: "9", title: "Summer internship 2027", description: "A ten-week internship.", url: "https://example.com/job" };
  assert.equal(normalise({ ...base, liveBoard: true }, at).state, "open");
  assert.equal(normalise(base, at).state, "unknown");
  assert.equal(normalise({ ...base, liveBoard: true, description: "Applications are now closed." }, at).state, "closed");
});

test("an unchanged feed answers repeat polls with 304, even after more scan attempts", async () => {
  const { db, sql } = local(true);
  const get = headers => worker.fetch(new Request("https://tracker.internal/listings?view=recent", { headers }), { TRACKER_DB: sql });
  const first = await get({});
  const etag = first.headers.get("etag");
  assert.ok(etag);
  db.prepare("UPDATE source_health SET attempted=attempted+1").run();
  assert.equal((await get({ "if-none-match": etag })).status, 304);
});

function memoryBucket() {
  const store = new Map();
  return {
    store,
    async head(key) { const item = store.get(key); return item ? { customMetadata: item.meta, etag: item.etag } : null; },
    async get(key) { const item = store.get(key); return item ? { body: item.body, etag: item.etag, customMetadata: item.meta } : null; },
    async put(key, body, options) { store.set(key, { body, meta: options.customMetadata, etag: String(store.size + 1) + "-" + body.length }); },
  };
}

test("the pre-built feed serves visitors from R2 without reading D1, and rebuilds only after changes", async () => {
  const { db, sql } = local(true);
  const FEED = memoryBucket();
  const env = { TRACKER_DB: sql, FEED };
  const at = Date.parse("2026-12-05T08:00:00Z");
  const direct = await (await worker.fetch(new Request("https://tracker.internal/listings?view=recent&scope=all"), { TRACKER_DB: sql })).json();
  assert.equal(await publishFeed(env, at), direct.rows.length);
  assert.equal(await publishFeed(env, at + 60_000), null, "unchanged: no rebuild");
  db.prepare("INSERT INTO opportunity_history(opportunity,source,external,at,state,reason) SELECT id,'fixture','x',?, 'open','field_change' FROM opportunity LIMIT 1").run(at);
  assert.equal(await publishFeed(env, at + 5 * 60_000), null, "changed, but within 10 minutes of the last build");
  assert.equal(await publishFeed(env, at + 11 * 60_000), direct.rows.length);
  const noDb = { FEED, TRACKER_DB: { prepare() { throw new Error("D1 must not be read"); } } };
  const served = await worker.fetch(new Request("https://tracker.internal/listings?view=recent&scope=all"), noDb);
  assert.equal(served.status, 200);
  assert.deepEqual((await served.json()).rows.map(row => row.id), direct.rows.map(row => row.id));
  const again = await worker.fetch(new Request("https://tracker.internal/listings?view=recent&scope=all", { headers: { "if-none-match": served.headers.get("etag") } }), noDb);
  assert.equal(again.status, 304);
});

test("a scheduler marker left in the future cannot stop scanning", async () => {
  const { db, sql } = local();
  const queued = [];
  const env = { TRACKER_DB: sql, TRACKER_CHECKS: { async sendBatch(batch) { queued.push(...batch.map(entry => entry.body)); } } };
  const slot = Math.floor(at / (15 * 60_000));
  db.prepare("INSERT INTO scheduler(key,value) VALUES('cron',?)").run(slot + 69);
  await schedule(env, at);
  assert.equal(db.prepare("SELECT value FROM scheduler WHERE key='cron'").get().value, slot);
  assert.equal(db.prepare("SELECT value FROM scheduler WHERE key='cron-attempted'").get()?.value, at, "the cycle ran");
  assert.equal(db.prepare("SELECT kind,severity FROM tracker_event WHERE kind='scheduler_gate_reset'").get()?.severity, "attention");
  // Same slot again and one slot ahead (clock skew) still deduplicate.
  assert.equal(await schedule(env, at + 1), 0);
  db.prepare("UPDATE scheduler SET value=? WHERE key='cron'").run(slot + 1);
  assert.equal(await schedule(env, at), 0);
});

test("D1 metering counts rows and leaves cache-only invocations untouched",async()=>{
  const {db}=local();
  const raw={prepare(query){return {bind(...args){
    const stmt=db.prepare(query);
    return {all:async()=>({results:stmt.all(...args),meta:{rows_read:7,rows_written:0}}),run:async()=>({meta:stmt.run(...args)})};
  }};}};
  const meter=meterDatabase(raw,at);
  await meter.flush();
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM tracker_usage").get().n,0);
  assert.equal((await meter.db.prepare("SELECT 1 AS n").bind().first()).n,1);
  await meter.flush();
  assert.equal(db.prepare("SELECT used FROM tracker_usage WHERE kind='d1-read'").get().used,9);
  assert.equal(db.prepare("SELECT used FROM tracker_usage WHERE kind='d1-write'").get().used,2);
  assert.equal(await hasD1Headroom(raw,at),true);
  db.prepare("UPDATE tracker_usage SET used=? WHERE kind='d1-read'").run(D1_SOFT_READS);
  assert.equal(await hasD1Headroom(raw,at),false);
  assert.equal(await hasD1Headroom(raw,at+86400000),true);
});
test("D1 indexes are additive and replayable",()=>{
  const {db}=local(true);
  const before=db.prepare("SELECT COUNT(*) AS n FROM observation").get().n;
  const sql=readFileSync(new URL("../tracker/migrations/0017_d1_efficiency.sql",import.meta.url),"utf8");
  db.exec(sql);db.exec(sql);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM observation").get().n,before);
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name='observation_review_opportunity'").get());
});

test("D1 staged protection is monotonic and applies to either resource",()=>{
  assert.equal(budgetStage(2999999,0),"normal");
  assert.equal(budgetStage(3000000,0),"conservation");
  assert.equal(budgetStage(0,70000),"protection");
  assert.equal(budgetStage(4250000,0),"emergency");
});
test("incremental feed matches full rebuild and skips unaffected opportunity queries",async()=>{
  const {db,sql}=local(true),FEED=memoryBucket(),env={TRACKER_DB:sql,FEED};
  const clock=Date.parse("2026-12-05T08:00:00Z");
  await publishFeed(env,clock);
  const id=db.prepare("SELECT id FROM opportunity ORDER BY id LIMIT 1").get().id;
  db.prepare("INSERT INTO opportunity_history(opportunity,source,external,at,state,reason) VALUES(?,'fixture','x',?,'open','field_change')").run(id,clock);
  await publishFeed(env,clock+15*60000);
  const delta=JSON.parse(FEED.store.get("feed/recent-all.json").body);
  const meta=FEED.store.get("feed/recent-all.json").meta;
  assert.equal(meta.mode,"incremental");assert.equal(meta.changed,"1");
  await publishFeed(env,clock+15*60000,true);
  assert.deepEqual(JSON.parse(FEED.store.get("feed/recent-all.json").body),delta);
});
test("conservation retains source scheduling but skips discovery and links",async()=>{
  const {db,sql}=local();
  await configure(sql,at);db.prepare("UPDATE source_health SET next_at=0 WHERE registry_state='enabled'").run();
  const messages=[];
  await schedule({TRACKER_DB:sql,TRACKER_CHECKS:{sendBatch:async batch=>messages.push(...batch.map(x=>x.body))}},at,{conservation:true});
  assert.ok(messages.length>0);assert.ok(messages.every(x=>x.kind==="source"));
});


test("bounded archive cache avoids repeat database calls without caching saved-list membership",async()=>{
  const {sql}=local(true);
  let count=0;
  const raw={prepare(q){count++;return sql.prepare(q);},batch(stmts){count++;return sql.batch(stmts);}};
  const env={TRACKER_DB:raw,D1_METERED:true};
  const get=path=>worker.fetch(new Request("https://tracker.internal/listings?"+path),env);
  const first=await get("view=archive&scope=all&q=intern");
  assert.equal(first.status,200);const before=count;
  assert.equal((await get("view=archive&scope=all&q=intern")).status,200);
  assert.equal(count,before,"repeat query must hit cache without D1");
  await get("view=saved&scope=all&ids=example");
  assert.ok(count>before,"saved queries are not cached");
});
test("account infrastructure analytics are optional and do not require D1",async()=>{
  const {infrastructure}=await import("../worker/infrastructure.mjs");
  const now=Date.parse("2026-12-05T12:00:00Z");
  assert.equal((await infrastructure({},()=>{throw Error("no fetch");},now)).configured,false);
  const env={CF_ANALYTICS_ACCOUNT_ID:"a".repeat(32),CF_ANALYTICS_TOKEN:"test-only"};
  let calls=0;
  const fetcher=async (url,opts)=>{
    calls++;
    if(url.includes("/databases?"))return Response.json({success:true,result:[{database_name:"tracker",rows_read:200,rows_written:40}]});
    if(url.includes("/queries?"))return Response.json({success:true,result:[]});
    if(url.endsWith("/analytics_engine/sql"))return Response.json({data:String(opts.body).includes("d1-usage")?[{category:"scheduler",reads:100,writes:10,statements:12}]:[{source:"r2",requests:80,average_ms:3},{source:"d1",requests:20,average_ms:10}]});
    return new Response(null,{status:403});
  };
  const data=await infrastructure(env,fetcher,now);
  assert.equal(data.d1.reads,200);assert.equal(data.d1.remainingReads,4999800);
  assert.equal(data.workers,null);assert.equal(calls,7);assert.deepEqual(data.usageByCategory,[{category:"scheduler",reads:100,writes:10,statements:12}]);
  assert.equal(data.delivery.cacheHitRate,0.8);
  await infrastructure(env,fetcher,now+1000);assert.equal(calls,7);
});


test("R2 conditional feed retrieval avoids transferring unchanged bodies",async()=>{
  let condition;
  const etag="1234abcd";
  const FEED={async get(key,options){condition=options;return {etag};}};
  const res=await worker.fetch(new Request("https://tracker.internal/listings?view=recent&scope=all",{headers:{"if-none-match":'W/"tracker-feed-'+etag+'"'}}),{FEED,TRACKER_DB:{prepare(){throw Error("D1");}}});
  assert.equal(res.status,304);
  assert.deepEqual(condition,{onlyIf:{etagDoesNotMatch:etag}});
});
test("reopen history summary matches nested EXISTS including equal-time boundaries",()=>{
  const {db}=local();
  db.exec("INSERT INTO opportunity VALUES('history-test','imc',0)");
  const insert=db.prepare("INSERT INTO opportunity_history(opportunity,source,external,at,state,reason) VALUES('history-test','fixture','x',?,?,'fixture')");
  const old=db.prepare("SELECT MAX(reopen.at) AS at FROM opportunity_history reopen WHERE opportunity='history-test' AND state='open' AND EXISTS(SELECT 1 FROM opportunity_history prior WHERE prior.opportunity=reopen.opportunity AND prior.state='closed' AND prior.at<reopen.at)");
  const next=db.prepare("SELECT MAX(reopen.at) AS at FROM opportunity_history reopen WHERE opportunity='history-test' AND state='open' AND reopen.at>(SELECT MIN(prior.at) FROM opportunity_history prior WHERE prior.opportunity=reopen.opportunity AND prior.state='closed')");
  for(const [at,state] of [[10,"open"],[10,"closed"],[9,"open"],[11,"open"],[20,"closed"],[30,"open"]]){
    insert.run(at,state);assert.deepEqual(next.get(),old.get());
  }
});
test("source health flag changes invalidate cached feed even without new opportunity history",async()=>{
  const {db,sql}=local(true),FEED=memoryBucket(),env={TRACKER_DB:sql,FEED};
  await configure(sql,at);
  const clock=Date.parse("2026-12-05T08:00:00Z");
  await publishFeed(env,clock);
  const initial=FEED.store.get("feed/recent-all.json").meta;
  db.prepare("UPDATE source_health SET error='fixture-error' WHERE id='greenhouse:imc'").run();
  await publishFeed(env,clock+900000);
  const updated=FEED.store.get("feed/recent-all.json").meta;
  assert.equal(initial.revision,updated.revision);
  assert.notEqual(initial.health,updated.health);
  assert.equal(updated.mode,"incremental");
});

test("snapshot URL counts computed in one pass match correlated duplicate checks",()=>{
 const {db}=local(), candidates=JSON.stringify([{url:"a"},{url:"b"},{url:"a"},{url:"c"},{url:null}]);
 const old=db.prepare(`WITH incoming AS (SELECT key,value AS row FROM json_each(?))
 SELECT key, (SELECT COUNT(*) FROM incoming other WHERE other.row->>'url'=incoming.row->>'url')=1 AS unique_url FROM incoming ORDER BY key`);
 const optimized=db.prepare(`WITH incoming AS (SELECT key,value AS row,COUNT(*) OVER(PARTITION BY value->>'url') AS url_count FROM json_each(?))
 SELECT key,url_count=1 AND row->>'url' IS NOT NULL AS unique_url FROM incoming ORDER BY key`);
 assert.deepEqual(optimized.all(candidates),old.all(candidates));
 const plan=db.prepare(`EXPLAIN QUERY PLAN WITH incoming AS (SELECT key,value AS row,COUNT(*) OVER(PARTITION BY value->>'url') AS url_count FROM json_each(?))
 SELECT key,url_count FROM incoming`).all(candidates);
 assert.equal(plan.filter(row=>/SCAN .* VIRTUAL TABLE/i.test(row.detail)).length,1);
});

test("delivery metrics are sampled, anonymous and fail open",async()=>{
 const {trackDelivery}=await import("../tracker/performance.mjs");
 const events=[],env={TRACKER_PERFORMANCE:{writeDataPoint:x=>events.push(x)}};
 trackDelivery(env,"r2",304,2,()=>0.5);
 trackDelivery(env,"memory",200,5,()=>0.05);
 trackDelivery(env,"arbitrary-user-input",200,2,()=>0);
 assert.deepEqual(events,[{indexes:["listing"],blobs:["memory","200"],doubles:[5,10]}]);
 assert.doesNotThrow(()=>trackDelivery({TRACKER_PERFORMANCE:{writeDataPoint(){throw Error("telemetry");}}},"r2",200,1,()=>0));
});

 test("Paid D1 guard does not enforce the obsolete free-tier cutoff",async()=>{const {db,sql}=local();try{db.prepare("INSERT INTO tracker_usage(day,kind,used) VALUES(?,?,?)").run(Math.floor(at/day),"d1-read",6_000_000);assert.equal((await d1Budget(sql,at)).headroom,false);const paid=d1Policy("paid");assert.equal(paid.softReads,35_000_000);assert.equal(paid.softWrites,175_000);assert.equal((await d1Budget(sql,at,paid)).headroom,true);assert.equal(budgetStage(35_000_000,0,paid),"protection");}finally{db.close();}});


test("tracker reports can be searched, paginated, resolved and reopened only via the private admin path",async()=>{
 const {db,sql}=local(),env={TRACKER_DB:sql},now=Date.now();
 const insert=db.prepare("INSERT INTO report(id,submitted,details) VALUES(?,?,?)");
 for(let n=0;n<30;n++)insert.run("report-"+String(n).padStart(2,"0"),now-1000,"Missing programme "+n);
 const get=async params=>{const r=await admin(new Request("https://tracker.internal/admin/reports?"+new URLSearchParams(params)),env);assert.equal(r.status,200);return r.json();};
 const first=await get({filter:"open"}),second=await get({filter:"open",after:first.after});
 assert.equal(first.rows.length,25);assert.equal(second.rows.length,5);assert.equal(new Set([...first.rows,...second.rows].map(x=>x.id)).size,30);
 const review=(decision,actor="a".repeat(64))=>admin(new Request("https://tracker.internal/admin/action",{method:"POST",headers:{"x-tracker-actor":actor},body:JSON.stringify({action:"review_report",id:"report-00",decision})}),env);
 assert.equal((await review("resolved","forged")).status,401);
 assert.equal((await review("resolved")).status,200);
 const resolved=await get({filter:"resolved",q:"missing programme 0"});assert.equal(resolved.rows.length,1);assert.equal(resolved.rows[0].state,"resolved");assert.equal("actor" in resolved.rows[0],false);
 assert.equal((await review("open")).status,200);
 assert.equal((await get({filter:"resolved"})).rows.length,0);
 assert.equal((await worker.fetch(new Request("https://tracker.internal/admin/reports"),env)).status,404);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM report").get().n,30);
});

test("scheduler does not dispatch sources blocked for the entire next slot",async()=>{
  const {db,sql}=local();
  try{
    await configure(sql,at);db.prepare("UPDATE source_health SET next_at=?").run(at+day);
    for(const source of [greenhouse,lever])db.prepare("UPDATE source_health SET next_at=0 WHERE id=?").run(source.id);
    db.prepare("INSERT INTO tracker_origin(origin,owner,expires) VALUES(?,?,?)").run(new URL(greenhouse.url).origin,"",at+hour);
    const messages=[];
    const env={TRACKER_DB:sql,TRACKER_CHECKS:{sendBatch:async batch=>messages.push(...batch)}};
    await schedule(env,at);
    assert.ok(messages.some(m=>m.body.kind==="source"&&m.body.id===lever.id));
    assert.ok(!messages.some(m=>m.body.kind==="source"&&m.body.id===greenhouse.id));
    assert.equal(db.prepare("SELECT pending_until FROM source_health WHERE id=?").get(greenhouse.id).pending_until,0);
    await schedule(env,at+hour);
    assert.ok(messages.some(m=>m.body.kind==="source"&&m.body.id===greenhouse.id));
  }finally{db.close();}
});
test("blocked source retry respects known origin lease expiry",async()=>{
  const {db,sql}=local();try{
    addSource(db,greenhouse);
    db.prepare("INSERT INTO tracker_origin(origin,owner,expires) VALUES(?,?,?)").run(new URL(greenhouse.url).origin,"",at+hour);
    assert.equal(await checkSource(sql,greenhouse,()=>at,async()=>{throw Error("blocked host must not be fetched");}),false);
    const row=db.prepare("SELECT next_at,error,failures FROM source_health WHERE id=?").get(greenhouse.id);
    assert.equal(row.next_at,at+hour);assert.equal(row.error,"host_cooldown");assert.equal(row.failures,0);
  }finally{db.close();}
});

test("listing ETag changes when health changes without opportunity history",async()=>{
  const {db,sql}=local(true);
  const get=etag=>worker.fetch(new Request("https://tracker.internal/listings?view=archive&scope=all",{headers:etag?{"if-none-match":etag}:{}}),{TRACKER_DB:sql});
  const before=await get();assert.equal(before.status,200);
  db.exec("UPDATE observation SET review_required=1");
  const after=await get(before.headers.get("etag"));assert.equal(after.status,200);
  assert.notEqual(after.headers.get("etag"),before.headers.get("etag"));
});
test("failed enqueue releases pending source leases for the following cron",async()=>{
  const {db,sql}=local();await configure(sql,at);
  db.exec("UPDATE source_health SET next_at=0 WHERE registry_state='enabled'");
  await assert.rejects(schedule({TRACKER_DB:sql,TRACKER_CHECKS:{sendBatch:async()=>{throw Error("queue unavailable");}}},at));
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM source_health WHERE pending_until>0").get().n,0);
});

test("materialised history tracks inserts, corrections, deletions and equal-time reopening",()=>{
  const {db}=local();db.exec("INSERT INTO opportunity VALUES('material-history','imc',0)");
  const add=db.prepare("INSERT INTO opportunity_history(opportunity,source,external,at,state,reason) VALUES('material-history','fixture','x',?,?,?)");
  const check=()=>{
    const row=db.prepare("SELECT opened_at,CASE WHEN last_open_at>first_closed_at THEN last_open_at END AS reopened_at,fields_changed_at FROM tracker_history_summary WHERE opportunity='material-history'").get();
    const exact=db.prepare("SELECT MAX(CASE WHEN state='open' AND reason<>'first_observation' THEN at END) opened_at,CASE WHEN MAX(CASE WHEN state='open' THEN at END)>MIN(CASE WHEN state='closed' THEN at END) THEN MAX(CASE WHEN state='open' THEN at END) END reopened_at,MAX(CASE WHEN reason='field_change' THEN at END) fields_changed_at FROM opportunity_history WHERE opportunity='material-history'").get();
    assert.deepEqual(row,exact);
  };
  add.run(10,"open","first_observation");check();
  add.run(10,"closed","source_evidence");check();
  add.run(20,"open","field_change");check();
  db.exec("UPDATE opportunity_history SET at=9 WHERE opportunity='material-history' AND at=20");check();
  db.exec("DELETE FROM opportunity_history WHERE opportunity='material-history' AND state='closed'");check();
});

test("coverage audit writes only changed findings and retains the current audit timestamp",async()=>{
 const {db,sql}=local();await configure(sql,at);await audit(sql,at);
 const row=db.prepare("SELECT subject,detected_at FROM coverage WHERE code='missing_region' ORDER BY subject LIMIT 1").get();
 await audit(sql,at+day);
 assert.equal(db.prepare("SELECT detected_at FROM coverage WHERE code='missing_region' AND subject=?").get(row.subject).detected_at,row.detected_at);
 assert.equal(db.prepare("SELECT detected_at FROM coverage WHERE code='coverage_summary'").get().detected_at,at+day);
});
test("normalised snapshot fingerprints ignore object key order but preserve array order",async()=>{
 const {canonicalSnapshot}=await import("../tracker/ingestion.mjs");
 assert.equal(canonicalSnapshot({a:1,b:{x:2,y:3}}),canonicalSnapshot({b:{y:3,x:2},a:1}));
 assert.notEqual(canonicalSnapshot({a:[1,2]}),canonicalSnapshot({a:[2,1]}));
});

test("materialised listing fields match live sibling and alias queries after changes",()=>{
 const {db}=local();
 try{
  db.exec("INSERT INTO opportunity VALUES('projection-fixture','imc',1)");
  const insert=db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at) VALUES(?,?,?,?,?,?,?,?)");
  insert.run("projection","a","projection-fixture",100,"https://example.invalid",JSON.stringify({legacyKeys:["a"],opens:"2026-12-01"}),"open",1);
  insert.run("projection","b","projection-fixture",100,"https://example.invalid",JSON.stringify({legacyKeys:["b"],closes:"2027-01-01"}),"open",1);
  const expected=()=>db.prepare(`SELECT ob.source,ob.external,ob.opportunity,(SELECT json_object('opens',MIN(sib.payload->>'opens'),'closes',MAX(sib.payload->>'closes'),'deadlineAt',MAX(sib.payload->>'deadlineAt'),
        'postedOn',MIN(sib.payload->>'postedOn'),'rolling',MAX(sib.payload->>'deadlineKind'='rolling'))
        FROM observation sib WHERE sib.opportunity=ob.opportunity AND sib.rowid<>ob.rowid AND sib.review_required=0) AS sibling,(SELECT json_group_array(alias) FROM (
        SELECT DISTINCT token.value AS alias FROM observation alias_source,
          json_each(alias_source.payload,'$.legacyKeys') token
        WHERE alias_source.opportunity=ob.opportunity AND token.type='text' LIMIT 30)) AS aliases FROM observation ob ORDER BY ob.source,ob.external`).all();
  const actual=()=>db.prepare("SELECT source,external,opportunity,sibling,aliases FROM tracker_listing_projection ORDER BY source,external").all();
  assert.deepEqual(actual(),expected());
  db.exec("UPDATE observation SET review_required=1 WHERE external='b'");assert.deepEqual(actual(),expected());
  db.prepare("UPDATE observation SET payload=? WHERE external='b'").run(JSON.stringify({legacyKeys:["c"],closes:"2027-02-01"}));assert.deepEqual(actual(),expected());
  db.exec("DELETE FROM observation WHERE external='b'");assert.deepEqual(actual(),expected());
 }finally{db.close();}
});

test("administrator opportunity fast page preserves ranking, ties and cursor boundaries",async()=>{
  const {db,sql}=local(),now=Date.now(),env={TRACKER_DB:sql};
  const ins=db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?,?,?)");
  const ob=db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,confirmed_at) VALUES(?,?,?,?,?,?,?,?,?)");
  for(let i=0;i<54;i++){
    const id="page-"+String(i).padStart(2,"0"),created=now-1000-Math.floor(i/3);
    ins.run(id,"imc",created);
    // Empty programme records must not consume a result slot.
    if(i%13===0)continue;
    const p=JSON.stringify({kind:"Summer",prog:"Programme "+i});
    ob.run("test-a",id,id,1,"https://example.com/a",p,"closed",created,null);
    ob.run("test-b",id,id,2,"https://example.com/b",p,"open",created,created);
  }
  const get=async params=>{
    const res=await admin(new Request("https://tracker.internal/admin/opportunities?"+new URLSearchParams(params)),env);
    assert.equal(res.status,200);return res.json();
  };
  const first=await get({firm:"imc"}),second=await get({firm:"imc",after:first.after});
  const expected=db.prepare("SELECT o.id FROM opportunity o WHERE o.firm='imc' AND EXISTS(SELECT 1 FROM observation x WHERE x.opportunity=o.id) ORDER BY o.created_at DESC,o.id").all().map(x=>x.id);
  assert.deepEqual([...first.rows,...second.rows].map(x=>x.id),expected);
  assert.ok([...first.rows,...second.rows].every(x=>x.source==="test-b"));
  assert.equal(second.after,null);
  const filtered=await get({firm:"imc",filter:"Summer"});
  assert.deepEqual(filtered.rows.map(x=>x.id),first.rows.map(x=>x.id));
});
test("shared administrator overview cache preserves freshness and avoids database work on another binding",async()=>{
  const {sql}=local(),objects=new Map();
  const feed={head:async()=>null,get:async key=>objects.has(key)?{json:async()=>JSON.parse(objects.get(key))}:null,
    put:async(key,value)=>objects.set(key,value)};
  const url="https://tracker.internal/admin/overview";
  const first=await admin(new Request(url),{TRACKER_DB:sql,FEED:feed});
  assert.equal(first.status,200);const data=await first.json();
  const other={prepare(){throw Error("cache hit must not query D1");}};
  const second=await admin(new Request(url),{TRACKER_DB:other,FEED:feed});
  assert.equal(second.status,200);assert.deepEqual(await second.json(),data);
  const key=[...objects.keys()][0];
  objects.set(key,JSON.stringify({...data,at:Date.now()-61_000}));
  const {sql:thirdDb}=local();
  const third=await admin(new Request(url),{TRACKER_DB:thirdDb,FEED:feed});
  assert.equal(third.status,200);assert.ok((await third.json()).at>data.at-61_000);
});

test("incremental admin facts exactly match live ranking across expiry, changes and deletion",async()=>{
  const {db,sql}=local(),{factRefresh,factQueries}=await import("../tracker/admin-rollups.mjs");
  const now=Date.parse("2026-12-06T10:00:00Z");
  const ins=db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?,?,?)");
  const ob=db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,confirmed_at,link_status,initial_seed,evidence_seed,changed_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)");
  for(let i=0;i<12;i++){
    const id="fact-"+i;ins.run(id,"imc",now-i);
    ob.run("test-a",id,id,2,"https://example.invalid/a",JSON.stringify({kind:"Summer",opens:"2026-12-06"}),i%2?"soon":"open",now,now-day,i%3?"working":null,i%2,0,now);
    ob.run("test-b",id,id,1,"https://example.invalid/b",JSON.stringify({kind:"Spring"}),"closed",now,null,i%3?"broken":null,0,i%3===0?1:0,null);
  }
  const exact=t=>db.prepare(`WITH rows AS (SELECT payload->>'kind' AS kind,CASE WHEN review_required=1 THEN 'unknown' WHEN state='open' AND (confirmed_at IS NULL OR confirmed_at<? OR missing_since IS NOT NULL) THEN 'unknown' WHEN state='soon' AND payload->>'opens'<? THEN 'unknown' ELSE state END AS availability,link_status,ROW_NUMBER() OVER(PARTITION BY opportunity ORDER BY (missing_since IS NULL AND state IN ('open','soon') AND confirmed_at>=?) DESC,priority DESC,seen_at DESC,source) AS rank FROM observation) SELECT kind,availability,COUNT(*) AS total,SUM(link_status='broken') AS broken FROM rows WHERE rank=1 GROUP BY kind,availability`).all(t-3*day,new Date(t).toISOString().slice(0,10),t-3*day);
  async function check(t){
    const facts=factQueries(sql,t),r=await sql.batch([...factRefresh(sql,t),facts.availability,facts.ops,facts.provenance]);
    assert.deepEqual(r.at(-3).results.map(x=>({...x})),exact(t).map(x=>({...x})));
    assert.equal(r.at(-2).results[0].stored,db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n);
    assert.deepEqual({...r.at(-1).results[0]},{...db.prepare("SELECT COUNT(DISTINCT CASE WHEN initial_seed=1 THEN opportunity END) AS initialSeeds,COUNT(DISTINCT CASE WHEN evidence_seed=1 THEN opportunity END) AS reviewedSeeds FROM observation").get()});
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM tracker_admin_dirty").get().n,0);
  }
  // The scanner uses INSERT ... ON CONFLICT DO UPDATE. An inner OR IGNORE
  // trigger is overridden by the outer conflict policy; explicit DO NOTHING
  // must deduplicate repeated notifications for the same opportunity.
  const repeat=db.prepare(`INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,confirmed_at,link_status,initial_seed,evidence_seed,changed_at)
    SELECT source,external,opportunity,priority,url,payload,state,seen_at,confirmed_at,link_status,initial_seed,evidence_seed,changed_at
    FROM observation WHERE source='test-a' AND external='fact-1'
    ON CONFLICT(source,external) DO UPDATE SET seen_at=excluded.seen_at+1`);
  repeat.run();repeat.run();
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM tracker_admin_dirty").get().n,12);
  await check(now);await check(now+day);await check(now+3*day);await check(now);
  db.exec("UPDATE observation SET state='unknown',review_required=1 WHERE external='fact-1' AND source='test-a'; DELETE FROM observation WHERE opportunity='fact-2'");
  await check(now+day);
});
test("attempt histogram preserves exact percentile and null totals after edits and retention",async()=>{
  const {db,sql}=local(),{factQueries}=await import("../tracker/admin-rollups.mjs"),now=Date.parse("2026-12-06T10:00:00Z");
  const insert=db.prepare("INSERT INTO tracker_attempt VALUES(?,?,?,?,?,?)");
  for(let i=0;i<51;i++)insert.run("test",now+i,"success",i%7,i%3,JSON.stringify(i%2?{snapshotReads:i}:{}));
  const original=`WITH ranked AS (SELECT duration_ms,requests,detail,ROW_NUMBER() OVER(ORDER BY duration_ms) AS rank,COUNT(*) OVER() AS n FROM tracker_attempt WHERE attempted>=?) SELECT COUNT(*) AS attempts,ROUND(AVG(duration_ms)) AS averageMs,MIN(CASE WHEN rank*100>=n*95 THEN duration_ms END) AS p95Ms,SUM(requests) AS sourceRequests,SUM(json_extract(detail,'$.snapshotReads')) AS sourceSnapshotReads,SUM(json_extract(detail,'$.snapshotWrites')) AS sourceSnapshotWrites FROM ranked`;
  for(const mutation of ["","UPDATE tracker_attempt SET duration_ms=9,detail='{}' WHERE duration_ms=3","DELETE FROM tracker_attempt WHERE duration_ms=4","DELETE FROM tracker_attempt"]){
    if(mutation)db.exec(mutation);
    assert.deepEqual({...((await factQueries(sql,now).performance.all()).results[0])},{...db.prepare(original).get(Math.floor(now/day)*day)});
  }
});
test("archive candidate index keeps exact substring semantics, rejects stale revisions and bounds storage",async()=>{
  const {db,sql}=local(),{archiveCandidates}=await import("../tracker/archive-search.mjs");
  const now=Date.now(),objects=new Map(),bucket={get:async k=>objects.has(k)?{json:async()=>JSON.parse(objects.get(k))}:null,put:async(k,v)=>objects.set(k,v)};
  const ins=db.prepare("INSERT INTO opportunity VALUES(?,?,?)"),ob=db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at) VALUES(?,?,?,?,?,?,?,?)");
  for(const [id,p] of [["a","quantitative intern"],["b","quantitative research"],["c","intern"]]){ins.run(id,"imc",now);ob.run("s",id,id,1,"https://example.invalid/a",JSON.stringify({kind:"Summer",prog:p}),"closed",now);}
  assert.equal(await archiveCandidates(sql,bucket,["quant","intern"],false,now),null);
  const a=await archiveCandidates(sql,bucket,["quant","intern"],true,now);assert.deepEqual(a.ids,["a"]);
  assert.deepEqual((await archiveCandidates(sql,bucket,["intern","quant"],false,now)).ids,["a"]);
  db.exec("UPDATE observation SET payload=json_set(payload,'$.prog','quantitative intern') WHERE opportunity='b'");
  assert.equal(await archiveCandidates(sql,bucket,["quant","intern"],false,now),null);
  const b=await archiveCandidates(sql,bucket,["quant","intern"],true,now);assert.deepEqual([...b.ids].sort(),["a","b"]);
  assert.equal(objects.size,1);
});

test("archive pagination uses the exact candidate cache and remains correct after revisions",async()=>{
  const {db,sql}=local(),now=Date.now(),objects=new Map();
  const bucket={get:async k=>objects.has(k)?{json:async()=>JSON.parse(objects.get(k))}:null,put:async(k,v)=>objects.set(k,v)};
  const ins=db.prepare("INSERT INTO opportunity VALUES(?,?,?)"),ob=db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at) VALUES(?,?,?,?,?,?,?,?)");
  for(let i=0;i<205;i++){
    const id="archive-"+String(i).padStart(3,"0");ins.run(id,"imc",now-i);
    ob.run("source",id,id,1,"https://example.invalid/a",JSON.stringify({kind:"Summer",prog:"Quantitative intern"}),"closed",now);
  }
  const read=async (after,feed)=>{
    const query=new URLSearchParams({view:"archive",scope:"all",q:"quant intern",...(after?{after}:{})});
    const r=await worker.fetch(new Request("https://tracker.internal/listings?"+query),{TRACKER_DB:sql,FEED:feed});
    assert.equal(r.status,200);return r.json();
  };
  const first=await read("",bucket);assert.equal(first.rows.length,200);assert.ok(first.after);
  const direct=await read(first.after,null),cached=await read(first.after,bucket);
  assert.deepEqual(cached.rows.map(x=>x.id),direct.rows.map(x=>x.id));assert.equal(cached.rows.length,5);assert.equal(objects.size,1);
  db.exec("UPDATE observation SET payload=json_set(payload,'$.prog','Other role') WHERE opportunity='archive-204'");
  const revised=await read(first.after,bucket);assert.equal(revised.rows.length,4);
});
test("a rate-limited shared platform gets one probe per cycle and recovers on its own",async()=>{
  const {db,sql}=local();
  try{
    await configure(sql,at);db.prepare("UPDATE source_health SET next_at=?").run(at+30*day);
    const workday=[...sourceById.values()].filter(s=>s.id.startsWith("workday:")&&new URL(s.url).hostname.endsWith(".myworkdayjobs.com")&&
      db.prepare("SELECT 1 FROM source_health WHERE id=? AND registry_state='enabled' AND enabled=1").get(s.id));
    const firms=new Set(),tenants=workday.filter(s=>!firms.has(s.firm)&&firms.add(s.firm)).slice(0,5);
    assert.ok(tenants.length>=4,"fixture needs several Workday tenants");
    for(const s of [...tenants,lever])db.prepare("UPDATE source_health SET next_at=0 WHERE id=?").run(s.id);
    const ids=new Set(tenants.map(s=>s.id)),sent=[];
    const env={TRACKER_DB:sql,TRACKER_CHECKS:{sendBatch:async batch=>sent.push(...batch.map(m=>m.body))}};
    const sources=()=>sent.splice(0).filter(m=>m.kind==="source").map(m=>m.id);
    // Healthy platform: every due tenant is dispatched.
    await schedule(env,at);
    assert.equal(sources().filter(id=>ids.has(id)).length,tenants.length);
    // One tenant is answered 429: the platform is marked and its cooldown set.
    db.prepare("UPDATE source_health SET pending_until=0,next_at=0").run();
    db.prepare("UPDATE source_health SET next_at=? WHERE id NOT IN ("+[...ids,lever.id].map(()=>"?").join(",")+")").run(at+30*day,...ids,lever.id);
    const limited=tenants[0];
    assert.equal(await checkSource(sql,limited,()=>at+hour,async()=>new Response("",{status:429})),false);
    assert.equal(db.prepare("SELECT value FROM scheduler WHERE key='platform-limited:myworkdayjobs.com'").get().value,at+hour);
    // While the marker is fresh, exactly one tenant probes; unrelated sources are unaffected.
    db.prepare("UPDATE tracker_origin SET expires=0");
    db.prepare("UPDATE source_health SET next_at=0,pending_until=0,lease_until=0 WHERE id=?").run(limited.id);
    await schedule(env,at+hour+15*60000);
    const probe=sources();
    assert.equal(probe.filter(id=>ids.has(id)).length,1);
    assert.ok(probe.includes(lever.id));
    // Held-back tenants stay due, with no dispatch lease, for the next cycle.
    assert.equal(db.prepare("SELECT COUNT(*) n FROM source_health WHERE id IN ("+[...ids].map(()=>"?").join(",")+") AND pending_until=0 AND next_at=0").get(...ids).n,tenants.length-1);
    // With no further 429 the marker ages out and full dispatch resumes.
    db.prepare("UPDATE source_health SET pending_until=0,next_at=0 WHERE id IN ("+[...ids].map(()=>"?").join(",")+")").run(...ids);
    await schedule(env,at+2*hour+10*60000);
    assert.equal(sources().filter(id=>ids.has(id)).length,tenants.length);
  }finally{db.close();}
});

test("an expired robots.txt that is temporarily refused keeps its cached rules (RFC 9309) instead of failing the check", async () => {
  const { db, sql } = local();
  addSource(db, greenhouse);
  const origin = new URL(greenhouse.url).origin;
  db.prepare("INSERT INTO robots(origin,rules,expires) VALUES(?,?,?)").run(origin, "User-agent: *\nAllow: /", at - hour);
  let robotsCalls = 0;
  const fetcher = async url => {
    if (new URL(url).pathname === "/robots.txt") { robotsCalls++; return new Response("", { status: 429, headers: { "cf-mitigated": "challenge" } }); }
    return board(raw(3));
  };
  assert.equal(await checkSource(sql, greenhouse, () => at, fetcher), true);
  assert.equal(robotsCalls, 1);
  assert.ok(db.prepare("SELECT expires FROM robots WHERE origin=?").get(origin).expires > at, "retries robots.txt later, not on every check");
  // Cached rules older than 30 days are not trusted.
  db.prepare("UPDATE robots SET expires=? WHERE origin=?").run(at - 31 * day, origin);
  db.prepare("UPDATE source_health SET next_at=0,lease_until=0 WHERE id=?").run(greenhouse.id);
  assert.equal(await checkSource(sql, greenhouse, () => at + 2 * hour, fetcher), false);
  // A cached disallow still applies while robots.txt is unreachable.
  db.prepare("UPDATE robots SET rules=?,expires=? WHERE origin=?").run("User-agent: *\nDisallow: /", at - hour, origin);
  db.prepare("UPDATE source_health SET next_at=0,lease_until=0,paused_until=0 WHERE id=?").run(greenhouse.id);
  assert.equal(await checkSource(sql, greenhouse, () => at + 4 * day, fetcher), false);
  assert.equal(db.prepare("SELECT error FROM source_health WHERE id=?").get(greenhouse.id).error, "robots_disallowed");
});

test("listing links drop job-site referral tags but keep the posting", async () => {
  const { cleanLink } = await import("../tracker/worker.mjs");
  assert.equal(cleanLink("https://jobs.lever.co/harrisonst/98f7e3e7?lever-source=Trackr"), "https://jobs.lever.co/harrisonst/98f7e3e7");
  assert.equal(cleanLink("https://careers.smartrecruiters.com/SWGroup?search=x&trid=Trackr&dcr_ci=Trackr"), "https://careers.smartrecruiters.com/SWGroup?search=x");
  assert.equal(cleanLink("https://example.com/job?id=5&source=trackr&utm_medium=x"), "https://example.com/job?id=5");
  assert.equal(cleanLink("https://example.com/job?ref=12345"), "https://example.com/job?ref=12345");
  assert.equal(cleanLink("https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/job/210780555/?iis=Trackr&sType=Trackr"),
    "https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/job/210780555/");
  assert.equal(cleanLink("https://jobs.aon.com/jobs/107790?lang=en-us&previousLocale=en-US%3Futm_source%3Dtargetjobs"), "https://jobs.aon.com/jobs/107790?lang=en-us");
  const { aggregatorLink } = await import("../tracker/worker.mjs");
  assert.ok(aggregatorLink("https://ad.doubleclick.net/ddm/trackclk/N284201.140092TARGETJOBS/B36918713"));
});

test("seed listings no board covers are re-checked against their own posting", async () => {
  assert.equal(postingKind("https://job-boards.greenhouse.io/mwinternshipprogram/jobs/8598324002"), "posting");
  assert.equal(postingKind("https://job-boards.greenhouse.io/mwinternshipprogram"), "page");
  assert.equal(postingKind("https://www.citadelsecurities.com/careers/details/quantitative-trading-intern-europe/"), "posting");
  assert.equal(postingKind("https://careers.marsh.com/global/en/job/R_363389/Oliver-Wyman-Summer-Internship-2027-London"), "posting");
  assert.equal(postingKind("https://apply.workable.com/synthesisim/j/F5C1B9CC86"), "posting");
  assert.equal(postingKind("https://www.corient.com/careers"), "page");
  assert.equal(postingKind("https://jobs.gartner.com/early-careers/"), "page");
  assert.equal(postingKind("https://www.google.com/about/careers/applications/students/"), "page");
  assert.equal(postingKind("https://barclays.wd3.myworkdayjobs.com/External/job/London/Intern_123"), null);
  assert.equal(postingKind("https://www.brightnetwork.co.uk/graduate-jobs/x/y-z-w"), null);
  assert.equal(postingKind("https://eedu.fa.em3.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1003/jobs?keyword=x"), null);

  const now = Date.parse("2026-12-13T12:00:00Z");
  assert.equal(readPosting("<html><title>Intern</title><p>This position is no longer accepting applications.</p></html>", now).closed, "page_says_closed");
  assert.equal(readPosting("<html><title>Page not found | Careers</title></html>", now).closed, "page_not_found");
  const ld = readPosting(`<script type="application/ld+json">{"@type":"JobPosting","title":"Intern","validThrough":"2027-01-18T23:59:00Z"}</script><a href="/apply">Apply now</a>`, now);
  assert.equal(ld.closed, null); assert.equal(ld.closes, "2027-01-18"); assert.equal(ld.deadlineAt, Date.parse("2027-01-18T23:59:00Z")); assert.equal(ld.live, true);
  assert.equal(readPosting("<p>Application deadline: 4 January</p>", now).closes, "2027-01-04");
  assert.equal(readPosting("<p>Application deadline: 4 November 2026</p>", now).closed, "deadline_passed");
  assert.equal(readPosting("<p>Read about our people.</p>", now).live, false);

  const { db, sql } = local();
  db.prepare("INSERT INTO opportunity VALUES(?,?,?)").run("seed-1", "imc", now - 30 * day);
  db.prepare("INSERT INTO opportunity VALUES(?,?,?)").run("seed-2", "imc", now - 30 * day);
  db.prepare("INSERT INTO opportunity VALUES(?,?,?)").run("seed-3", "imc", now - 30 * day);
  const insert = db.prepare(`INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,evidence_seed,next_link)
    VALUES('evidence:trackr',?,?,1,?,?,?,?,1,?)`);
  insert.run("a", "seed-1", "https://careers.example.com/jobs/quant-trading-intern-2027", JSON.stringify({ prog: "Quant Trading Intern", kind: "Summer" }), "unknown", now - 30 * day, now - 1);
  insert.run("b", "seed-2", "https://careers.example.com/jobs/quant-research-intern-2027", JSON.stringify({ prog: "Quant Research Intern", kind: "Summer" }), "open", now - 30 * day, now - 1);
  insert.run("c", "seed-3", "https://www.example.org/careers", JSON.stringify({ prog: "Programmes", kind: "Summer" }), "open", now - 30 * day, now - 1);
  const deps = (time, response) => ({ clock: () => time, fetcher: mock(response), checkRobots, metered });
  const row = external => db.prepare("SELECT state,payload,link_status,next_link,missing_since FROM observation WHERE external=?").get(external);

  // A live posting with a stated deadline: the date is recorded and the listing opens.
  const live = await recheckPosting(sql, "evidence:trackr", "a", deps(now, () => new Response(
    `<script type="application/ld+json">{"@type":"JobPosting","validThrough":"2027-01-18"}</script><button>Apply now</button>`, { headers: { "content-type": "text/html" } })));
  assert.deepEqual(live.fields, ["closes"]);
  assert.equal(row("a").state, "open");
  assert.equal(JSON.parse(row("a").payload).closes, "2027-01-18");
  assert.ok(row("a").next_link > now + 2 * day);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM opportunity_history WHERE opportunity='seed-1' AND reason='field_change'").get().n, 1);
  // Not due again: a repeated delivery does nothing.
  assert.equal(await recheckPosting(sql, "evidence:trackr", "a", deps(now + hour, () => new Response("x"))), false);

  // A posting that has gone: one 404 is a warning, the second closes it.
  await recheckPosting(sql, "evidence:trackr", "b", deps(now + 5000, () => new Response(null, { status: 404 })));
  assert.equal(row("b").state, "open"); assert.equal(row("b").link_status, "missing_once");
  await recheckPosting(sql, "evidence:trackr", "b", deps(now + 7 * hour, () => new Response(null, { status: 302, headers: { location: "https://careers.example.com/jobs?error=true" } })));
  assert.equal(row("b").state, "closed"); assert.ok(row("b").missing_since);
  assert.match(JSON.parse(row("b").payload).checkNote, /posting removed/);

  // A general careers page that 404s cannot close a programme.
  await recheckPosting(sql, "evidence:trackr", "c", deps(now + 120000, () => new Response(null, { status: 404 })));
  await recheckPosting(sql, "evidence:trackr", "c", deps(now + 7 * hour + 120000, () => new Response(null, { status: 404 })));
  assert.equal(row("c").state, "open"); assert.equal(row("c").link_status, "broken");

  // The scheduler queues due seeds as "posting" checks.
  db.prepare("UPDATE observation SET next_link=? WHERE external='a'").run(now - 1);
  const sent = [];
  await schedule({ TRACKER_DB: sql, TRACKER_CHECKS: { sendBatch: async batch => sent.push(...batch) } }, now + 8 * hour);
  const posting = sent.filter(m => m.body.kind === "posting");
  assert.deepEqual(posting.map(m => m.body), [{ kind: "posting", id: "evidence:trackr", external: "a" }]);
});
