import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import gateway from "../worker/billing.mjs";
import worker from "../tracker/worker.mjs";
import { deshawCampus, snapshot } from "../tracker/adapters.mjs";
import { category, deadlines, httpsUrl, normalise, plain } from "../tracker/listings.mjs";
import { backoff, configure, dispatchBudget, nextInterval, schedule, checkSource, checkLink, audit, canCheckLink } from "../tracker/ingestion.mjs";
import { firmId, firmById, sources, sourceById } from "../tracker/registry.mjs";
import { robotsAllows, retryAfter, request } from "../tracker/http.mjs";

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
  id, internal_job_id: id, title, content: text, location: { name: "London" }, absolute_url: "https://untrusted.invalid/",
});
const board = (...jobs) => Response.json({ jobs, meta: { total: jobs.length } }, { headers: { etag: '"board"' } });

function local(seed = false) {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../tracker/migrations/0001_tracker.sql", import.meta.url), "utf8"));
  db.exec(readFileSync(new URL("../tracker/migrations/0005_source_policy.sql", import.meta.url), "utf8"));
  if (seed) for (const migration of ["0002_verified_london_insight.sql", "0003_verified_imc.sql", "0004_verified_graham.sql"]) {
    db.exec(readFileSync(new URL("../tracker/migrations/" + migration, import.meta.url), "utf8"));
  }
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
  const start = app.indexOf("var TIP_TRACKER ="), end = app.indexOf("var TIP_FIRMINFO =");
  const legacy = [...app.slice(start, end).matchAll(/"firm": "([^"]+)"/g)].map(m => m[1]);
  const profiles = [...app.slice(app.indexOf("  const FIRMS = [")).matchAll(/\bF\("[^"]+", "([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(legacy).size, 151);
  for (const name of new Set([...legacy, ...profiles])) assert.ok(firmById.has(firmId(name)), name);
  assert.equal(firmId("  The D. E. Shaw Group "), "deshaw");
  assert.equal(firmId("Societe Generale"), "socgen");
  assert.equal(new Set(sources.map(s => s.id)).size, sources.length);
  const inventory = JSON.parse(readFileSync(new URL("../tracker/sources.json", import.meta.url), "utf8"));
  assert.deepEqual(inventory, sources);
  assert.equal(firmById.size, 206);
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
  assert.equal(listing.kind, "Spring");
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
  assert.equal(close.state, "closed");
  assert.equal(db.prepare("SELECT at FROM opportunity_history WHERE reason='published_deadline'").get().at, date);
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
  await assert.rejects(request("https://fixture.invalid", {}, async () => {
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
  assert.ok(await schedule(env, at) > 15);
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
});

test("recent delivery is stable under archived growth, and saved IDs and search retrieve older rows", async () => {
  const { db,sql } = local(true);
  const prior = Date.now() - 600 * day;
  const seed = db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?,?,?)");
  const observation = db.prepare("INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at) VALUES('fixture',?,?,100,'https://example.com',?,'closed',?)");
  for (let n=0;n<75;n++) {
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
  assert.equal(page.rows.length,60);
  assert.equal(new Set([...page.rows,...following.rows].map(row=>row.id)).size,80);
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
  assert.equal(db.prepare("SELECT error FROM source_health").get().error, "count_drop");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM observation WHERE missing_since IS NOT NULL").get().n, 0);
});

test("per-firm lease prevents concurrent updates and cross-source matches preserve stable identity", async () => {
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
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n, 1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM observation").get().n, 2);
  assert.equal(await checkSource(sql, greenhouse, () => at + 2 * hour, mock(() => board(raw(3, "Research Intern – Summer 2027")))), true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM opportunity").get().n, 1);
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
    method: "POST", headers: { "content-type": "application/json", "x-tracker-reporter": key },
    body: JSON.stringify({ details: "Example missing programme" }),
  }), env);
  assert.equal((await report("forged")).status, 401);
  const output = await Promise.all(Array.from({ length: 6 }, () => report()));
  assert.deepEqual(output.map(r => r.status).sort(), [201, 201, 201, 201, 201, 429]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM report").get().n, 5);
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
      if (req.method === "POST") assert.match(req.headers.get("x-tracker-reporter"), /^[a-f0-9]{64}$/);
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
  delete env.TRACKER;
  assert.equal((await get("listings", { cookie })).status, 503);
});
