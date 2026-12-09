// Tests for the 4 December 2026 autonomy work: broad taxonomy, new ATS adapters,
// list-then-detail completeness, runtime routes, discovery, quarantine, field
// history, application status, listings scope and administrator actions.
// All network access is mocked. Nothing here is evidence of live-source coverage.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import worker, { applicationStatus } from "../tracker/worker.mjs";
import { admin } from "../tracker/admin.mjs";
import { snapshot } from "../tracker/adapters.mjs";
import { normalise } from "../tracker/listings.mjs";
import { isCompetition, lastsThreeDays, legacyKind } from "../tracker/taxonomy.mjs";
import { portalRoute, unsupportedPlatform, registrable, personio } from "../tracker/platforms.mjs";
import { configure, checkSource, schedule, processCheck, nextInterval, metered } from "../tracker/ingestion.mjs";
import { firmById, portalSource, sourceById, sources } from "../tracker/registry.mjs";
import { ensureRoutes, resetRoutes, buildRuntimeSource, allSources } from "../tracker/routes.mjs";
import { discoverFirm, extractLinks, dueFirm } from "../tracker/firm-discovery.mjs";

const hour = 3600000, day = 24 * hour;
const at = Date.parse("2026-12-04T12:00:00Z");
const migrations = ["0001_tracker.sql","0005_source_policy.sql","0007_operations.sql","0009_discovery_evidence.sql","0011_autonomous_routes.sql","0017_d1_efficiency.sql","0021_tracker_materialised_history.sql","0022_tracker_discovery_cache.sql","0023_tracker_listing_projection.sql","0024_tracker_incremental_admin.sql"];

function local() {
  const db = new DatabaseSync(":memory:");
  for (const name of migrations) db.exec(readFileSync(new URL("../tracker/migrations/" + name, import.meta.url), "utf8"));
  let queries = 0;
  const sql = { prepare(query) { return { bind(...args) {
    const stmt = db.prepare(query);
    const read = () => ({ results: stmt.all(...args), meta: { rows_read: 0 } });
    return {
      all: async () => { queries++; return read(); },
      first: async () => { queries++; return stmt.get(...args) || null; },
      run: async () => { queries++; return { meta: stmt.run(...args) }; },
      execute: () => /^(SELECT|WITH)\b/i.test(query) || /\bRETURNING\b/i.test(query) ? read() : ({ meta: stmt.run(...args) }),
    };
  } }; }, async batch(statements) {
    queries++;
    db.exec("BEGIN");
    try { const results = statements.map(s => s.execute()); db.exec("COMMIT"); return results; }
    catch (e) { db.exec("ROLLBACK"); throw e; }
  }, get queries() { return queries; }, reset() { queries = 0; } };
  return { db, sql };
}
const addSource = (db, source) => db.prepare("INSERT INTO source_health(id,firm,interval_minutes,next_at) VALUES(?,?,?,0)").run(source.id, source.firm, source.interval);
const allow = async () => {};

// ---------------------------------------------------------------------------
test("only spring weeks, insights, summer internships and competitions are stored", () => {
  const n = (title, description = "") => normalise({ id: "1", title, description, url: "https://example.com/a" }, at);
  assert.equal(n("Spring Week 2027", "A spring week for first-year students.").kind, "Spring");
  assert.equal(n("Spring Insight Programme 2027", "Insight programme for first-year students.").kind, "Spring");
  assert.equal(n("Markets Insight Day", "An insight day for first-year students.").kind, "Insight");
  assert.equal(n("Discovery Day 2027", "A discovery day for first and second year students.").kind, "Insight");
  const summer = n("Quantitative Research Intern – Summer 2027", "This summer internship is for students.");
  assert.equal(summer.kind, "Summer");
  assert.equal("category" in summer, false);
  for (const title of ["IMC Prosperity Trading Challenge", "Citadel Datathon 2027", "Global Case Competition", "Quant Hackathon London"])
    assert.equal(n(title, "Open to students.").kind, "Competition", title);
  for (const title of ["Quantitative Developer", "Graduate Trader 2027", "Technology Industrial Placement 2027", "Off-Cycle Quant Intern",
    "Software Engineer, Challenge Platform", "Recruiting Coordinator, Trading Competition", "HR Business Partner"])
    assert.equal(n(title, "Join our team."), null, title);
  assert.equal(isCompetition("Challenger Bank Analyst"), false);
  for (const title of ["Competition Economist (European Competition practice)", "Intern (European Competition practice) - m/f/d",
    "[2028 graduates] Intern (Antitrust & Competition Economics Practice) - Summer 2027", "2027 Research Analyst - Competition - London",
    "Principal (European Competition practice)", "Trainee Solicitor - Competition Law"])
    assert.equal(isCompetition(title), false, title);
  for (const title of ["Jane Street Estimathon", "Optiver Trading Challenge 2027", "Warwick x IMC Hackathon", "Student Trading Competition 2027"])
    assert.equal(isCompetition(title), true, title);
  // Owner rule: an insight lasting three days or more is a spring week.
  assert.equal(n("Insight Programme", "A four-day insight programme for first-year students.").kind, "Spring");
  assert.equal(n("Insight Programme", "Runs 5–8 April 2027 for first-year students.").kind, "Spring");
  assert.equal(n("Discovery Programme", "A two-day discovery programme for first-year students.").kind, "Insight");
  assert.equal(n("Insight Programme", "Apply within 5 days. One day in London for first-year students.").kind, "Insight");
  assert.equal(lastsThreeDays("", "2027-04-07", "2027-04-09"), true);
  assert.equal(lastsThreeDays("", "2027-04-07", "2027-04-08"), false);
  assert.equal(lastsThreeDays("Two weeks in April"), true);
  assert.equal(lastsThreeDays("Insight Week"), true);
  assert.deepEqual([legacyKind("Insight"), legacyKind("Competition"), legacyKind("Summer")], ["Spring", null, "Summer"]);
});

test("portal parsing is restricted to fixed ATS host patterns and safe tokens", () => {
  assert.deepEqual(portalRoute("https://lbg.wd3.myworkdayjobs.com/Undergraduate_careers"),
    { platform: "workday", token: "lbg.Undergraduate_careers", evidence: "https://lbg.wd3.myworkdayjobs.com/Undergraduate_careers",
      url: "https://lbg.wd3.myworkdayjobs.com/wday/cxs/lbg/Undergraduate_careers/jobs" });
  assert.equal(portalRoute("https://baincapital.wd1.myworkdayjobs.com/en-US/External_Public").token, "baincapital.External_Public");
  assert.equal(portalRoute("https://wd3.myworkdaysite.com/en-US/recruiting/acme/External").token, "acme.External");
  const oracle = portalRoute("https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/jobs");
  assert.equal(oracle.site, "CX_1001");
  assert.equal(portalRoute("https://boards.greenhouse.io/embed/job_board?for=acme").token, "acme");
  assert.equal(portalRoute("https://jobs.eu.lever.co/acme").platform, "lever-eu");
  for (const bad of ["http://lbg.wd3.myworkdayjobs.com/x", "https://user@lbg.wd3.myworkdayjobs.com/x", "https://lbg.wd3.myworkdayjobs.com.evil.com/x",
    "https://evil.com/hcmUI/CandidateExperience/en/sites/X", "https://lbg.wd3.myworkdayjobs.com:8443/x", "https://www.recruitee.com/", "javascript:alert(1)"])
    assert.equal(portalRoute(bad), null, bad);
  assert.equal(unsupportedPlatform("https://hsbc.tal.net/vx/candidate"), "oleeo");
  assert.equal(unsupportedPlatform("https://careers.icims.com/jobs"), "icims");
  assert.equal(registrable("careers.goldmansachs.co.uk"), "goldmansachs.co.uk");
});

test("registry adds firms.json portals as unverified routes and excludes publisher-terms firms", () => {
  const added = sources.filter(source => source.origin === "registry");
  assert.ok(added.length >= 30);
  assert.ok(added.every(source => source.liveState === "unverified" && source.enabled !== false));
  assert.ok(!added.some(source => source.firm === "gresearch"), "G-Research terms restrict automated use");
  assert.ok(!added.some(source => ["citadel","deshaw"].includes(source.firm)));
  const lloyds = sourceById.get("workday:lbg.Undergraduate_careers");
  assert.equal(lloyds.exhaustive, false);
  assert.deepEqual(lloyds.scope.queries, ["intern","spring","insight","competition"]);
  assert.deepEqual(sourceById.get("workday:tp.TP-ICAP").scope.queries, [""]);
  assert.equal(new Set(sources.map(s => s.id)).size, sources.length);
  for (const source of sources) assert.match(source.id, /^[\w.:-]{1,150}$/);
});

// ---------------------------------------------------------------------------
const workdaySource = sourceById.get("workday:lbg.Undergraduate_careers");
function workdayFetcher({ total = 2, missingDetail = false, pages } = {}) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push([url.pathname, init.method || "GET", init.body ? JSON.parse(init.body) : null]);
    if (url.pathname.endsWith("/jobs")) {
      const body = JSON.parse(init.body);
      const rows = (pages ? pages(body) : body.searchText === "intern" ? [
        { title: "Technology Summer Internship 2027", externalPath: "/job/London/Technology-Summer-Internship-2027_R1", locationsText: "London" },
        { title: "Markets Spring Insight 2027", externalPath: "/job/London/Markets-Spring-Insight_R2", locationsText: "London" },
      ] : []).slice(body.offset, body.offset + body.limit);
      return Response.json({ total: body.offset === 0 ? (body.searchText === "intern" ? total : rows.length) : 0, jobPostings: rows });
    }
    if (missingDetail) return new Response(null, { status: 404 });
    const id = url.pathname.split("_").pop();
    return Response.json({ jobPostingInfo: { title: id === "R1" ? "Technology Summer Internship 2027" : "Markets Spring Insight 2027",
      jobDescription: id === "R1" ? "<p>Our 10-week summer internship for students runs June to August 2027. Applications are now open.</p>"
        : "<p>A one-day spring insight programme for first-year students. Application deadline: 31 January 2027.</p>",
      location: "London", externalUrl: `https://lbg.wd3.myworkdayjobs.com/Undergraduate_careers/job/London/x_${id}`, jobReqId: id, startDate: "2026-11-20" } });
  };
  return { fetcher, calls };
}

test("Workday reads every query to completion, fetches bounded details and reports complete scope", async () => {
  const { fetcher, calls } = workdayFetcher();
  const result = await snapshot(workdaySource, { checkedAt: at }, fetcher, allow);
  assert.equal(result.complete, true);
  assert.equal(result.partial, false);
  assert.deepEqual(result.presentIds.sort(), ["Markets-Spring-Insight_R2", "Technology-Summer-Internship-2027_R1"]);
  assert.equal(result.jobs.length, 2);
  assert.ok(calls.filter(c => c[1] === "POST").every(c => c[2].limit === 20 && typeof c[2].searchText === "string"));
  const spring = normalise(result.jobs.find(j => j.id.endsWith("R2")), at);
  assert.equal(spring.kind, "Spring");
  assert.equal(spring.closes, "2027-01-31");
  // Second run reuses the detail cache: list requests only.
  const again = workdayFetcher();
  const second = await snapshot(workdaySource, { checkedAt: at + hour, metadata: result.metadata }, again.fetcher, allow);
  assert.equal(again.calls.filter(c => c[1] === "GET").length, 0);
  assert.equal(second.jobs.length, 2);
});

test("Workday marks capped paging as partial and never fetches more than the detail budget", async () => {
  const many = Array.from({ length: 90 }, (_, i) => ({ title: `Summer Analyst Internship ${i}`, externalPath: `/job/L/Intern_${i}`, locationsText: "London" }));
  const { fetcher, calls } = workdayFetcher({ pages: body => body.searchText === "intern" ? many : [] });
  const wrapped = async (url, init) => url.pathname.endsWith("/jobs") && JSON.parse(init.body).searchText === "intern" && JSON.parse(init.body).offset === 0
    ? Response.json({ total: 90, jobPostings: many.slice(0, 20) }) : fetcher(url, init);
  const result = await snapshot(workdaySource, { checkedAt: at }, wrapped, allow);
  assert.equal(result.complete, false);
  assert.equal(result.partial, true);
  assert.equal(result.more, true);
  assert.ok(calls.filter(c => c[1] === "GET").length <= 5);
  // Workday reports the total only on the first page; a missing first-page total is a format error.
  await assert.rejects(snapshot(workdaySource, {}, async () => Response.json({ jobPostings: [] }), allow), /format/);
  await assert.rejects(snapshot(workdaySource, {}, async () => Response.json({ total: 1, jobPostings: [{ title: "x", externalPath: "https://evil.com/job" }] }), allow), /format/);
});

test("Oracle, Eightfold and single-response boards validate structure and keep official URLs", async () => {
  const oracle = sourceById.get("oracle:jpmc.CX_1001");
  const result = await snapshot(oracle, { checkedAt: at }, async url => {
    if (url.pathname.endsWith("recruitingCEJobRequisitions")) {
      assert.match(url.searchParams.get("finder"), /^findReqs;siteNumber=CX_1001,limit=25,offset=0,keyword="[a-z]+",sortBy=POSTING_DATES_DESC$/);
      return Response.json({ items: [{ TotalJobsCount: 1, requisitionList: [{ Id: "210123", Title: "2027 Markets Summer Analyst – London", PrimaryLocation: "London, United Kingdom" }] }] });
    }
    return Response.json({ items: [{ Id: "210123", Title: "2027 Markets Summer Analyst – London",
      ExternalDescriptionStr: "Our summer analyst program runs over the summer of 2027 for students.", PrimaryLocation: "London, United Kingdom",
      ExternalPostedEndDate: "2027-01-15T23:59:00+00:00" }] });
  }, allow);
  assert.equal(result.jobs[0].url, "https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/job/210123");
  const listing = normalise(result.jobs[0], at);
  assert.equal(listing.kind, "Summer");
  assert.equal(listing.deadlineAt, Date.parse("2027-01-15T23:59:00Z"));
  await assert.rejects(snapshot(oracle, {}, async () => Response.json({ items: [{}] }), allow), /format/);

  const eight = sourceById.get("eightfold:campusjobs.mlp.com");
  const e = await snapshot(eight, { checkedAt: at }, async url => url.pathname.endsWith("/jobs")
    ? Response.json({ count: 1, positions: [{ id: 77, name: "Quantitative Research Intern – Summer 2027" }] })
    : Response.json({ id: 77, name: "Quantitative Research Intern – Summer 2027", job_description: "Summer 2027 internship for students.", locations: ["London"], canonicalPositionUrl: "https://campusjobs.mlp.com/careers/job/77" }), allow);
  assert.equal(e.complete, true);
  assert.equal(e.jobs[0].url, "https://campusjobs.mlp.com/careers/job/77");

  const recruitee = sourceById.get("recruitee:webbtraders");
  const r = await snapshot(recruitee, {}, async () => Response.json({ offers: [{ id: 5, title: "Junior Trader", description: "", status: "published",
    careers_url: "https://evil.com/phish", slug: "junior-trader", location: "Amsterdam" }] }), allow);
  assert.equal(r.jobs[0].url, "https://webbtraders.recruitee.com/o/junior-trader", "off-origin URLs are replaced by the tenant URL");
  // A posting listed once per location is merged, not rejected.
  const workable = sourceById.get("workable:capula-investment-management-ltd");
  const w = await snapshot(workable, {}, async () => Response.json({ jobs: [
    { shortcode: "ABC12345", title: "Summer Internship 2027", city: "London", country: "United Kingdom" },
    { shortcode: "ABC12345", title: "Summer Internship 2027", city: "New York", country: "United States" }] }), allow);
  assert.equal(w.count, 1);
  assert.deepEqual(w.jobs[0].locations, ["London, United Kingdom", "New York, United States"]);
  const breezy = sourceById.get("breezy:marex");
  assert.equal((await snapshot(breezy, {}, async () => Response.json([{ id: "abc123", name: "Graduate Trader", url: "https://marex.breezy.hr/p/abc123" }]), allow)).count, 1);
  const xml = `<?xml version="1.0"?><workzag-jobs><position><id>42</id><office>Berlin</office><name>Quant Developer</name>
    <jobDescriptions><jobDescription><name>About</name><value><![CDATA[<p>C++ low latency</p>]]></value></jobDescription></jobDescriptions></position></workzag-jobs>`;
  const parsed = personio(xml, { evidence: "https://acme.jobs.personio.de/" });
  assert.deepEqual([parsed[0].id, parsed[0].url], ["42", "https://acme.jobs.personio.de/job/42"]);
  assert.throws(() => personio("<html></html>", { evidence: "https://acme.jobs.personio.de/" }), /format/);
});

// ---------------------------------------------------------------------------
test("list-then-detail scans never close unseen postings and stay under the Free plan D1 query limit", async () => {
  const { db, sql } = local();
  addSource(db, workdaySource);
  const robots = async (url, init) => new URL(url).pathname === "/robots.txt" ? new Response("User-agent: *\nAllow: /\n", { headers: { "content-type": "text/plain" } }) : null;
  const run = async (later, options) => {
    const { fetcher } = workdayFetcher(options);
    sql.reset();
    db.prepare("UPDATE source_health SET next_at=0,pending_until=0").run();
    const ok = await checkSource(sql, workdaySource, () => later, async (url, init) => (await robots(url, init)) || fetcher(url, init));
    return { ok, queries: sql.queries };
  };
  const first = await run(at);
  assert.equal(first.ok, true);
  assert.ok(first.queries < 40, "D1 queries in one scan: " + first.queries);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM observation").get().n, 2);
  assert.equal(db.prepare("SELECT validations FROM source_health").get().validations, 1);
  // A failed detail fetch fails the whole scan; nothing is closed.
  const broken = await run(at + 7 * day + hour, { missingDetail: true });
  assert.equal(broken.ok, false);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM observation WHERE state='closed' OR missing_since IS NOT NULL").get().n, 0);
  // A complete scan without R2 starts the absence window but does not close it immediately.
  db.prepare("UPDATE source_health SET failures=0,error=NULL").run();
  await run(at + 8 * day, { total: 1, pages: body => body.searchText === "intern" ? [{ title: "Technology Summer Internship 2027", externalPath: "/job/London/Technology-Summer-Internship-2027_R1" }] : [] });
  const r2 = db.prepare("SELECT state,missing_since FROM observation WHERE external LIKE '%R2'").get();
  assert.notEqual(r2.state, "closed");
  assert.ok(r2.missing_since);
  assert.equal(db.prepare("SELECT validations FROM source_health").get().validations, 2);
  assert.ok(db.prepare("SELECT verified_at FROM source_health").get().verified_at);
});

test("deadline and eligibility changes are recorded as field history separately from status", async () => {
  const { db, sql } = local();
  const greenhouse = sourceById.get("greenhouse:imc");
  addSource(db, greenhouse);
  const job = deadline => ({ id: 1, internal_job_id: 1, title: "Quantitative Trader Intern – Summer 2027",
    content: `This summer internship is for students. Application deadline: ${deadline}. Applications are now open.`, location: { name: "London" } });
  const respond = deadline => async url => new URL(url).pathname === "/robots.txt" ? new Response(null, { status: 404 })
    : Response.json({ jobs: [job(deadline)], meta: { total: 1 } });
  assert.equal(await checkSource(sql, greenhouse, () => at, respond("1 January 2027")), true);
  db.prepare("UPDATE source_health SET next_at=0").run();
  assert.equal(await checkSource(sql, greenhouse, () => at + day, respond("15 January 2027")), true);
  const change = db.prepare("SELECT reason,detail FROM opportunity_history WHERE reason='field_change'").get();
  assert.deepEqual(JSON.parse(change.detail).fields.closes, ["2027-01-01", "2027-01-15"]);
});

test("unverified routes are quarantined after repeated failures and their firm is queued for rediscovery", async () => {
  const { db, sql } = local();
  addSource(db, workdaySource);
  const fail = async url => new URL(url).pathname === "/robots.txt" ? new Response(null, { status: 404 }) : new Response(null, { status: 503 });
  for (let i = 0; i < 3; i++) {
    db.prepare("UPDATE source_health SET next_at=0,paused_until=0").run();
    await checkSource(sql, workdaySource, () => at + i * day, fail);
  }
  const health = db.prepare("SELECT quarantined_at,quarantine_reason FROM source_health").get();
  assert.ok(health.quarantined_at);
  assert.equal(health.quarantine_reason, "upstream");
  assert.equal(db.prepare("SELECT next_discovery FROM tracker_firm_state WHERE firm='lloyds'").get().next_discovery <= at + 2 * day, true);
  assert.equal(db.prepare("SELECT kind FROM tracker_event WHERE subject=?").get(workdaySource.id).kind, "route_quarantined");
  // A 403 on an unverified route quarantines it immediately and is never retried automatically.
  const { db: db2, sql: sql2 } = local();
  // A posting listed once per location is merged, not rejected.
  const workable = sourceById.get("workable:capula-investment-management-ltd");
  const w = await snapshot(workable, {}, async () => Response.json({ jobs: [
    { shortcode: "ABC12345", title: "Summer Internship 2027", city: "London", country: "United Kingdom" },
    { shortcode: "ABC12345", title: "Summer Internship 2027", city: "New York", country: "United States" }] }), allow);
  assert.equal(w.count, 1);
  assert.deepEqual(w.jobs[0].locations, ["London, United Kingdom", "New York, United States"]);
  const breezy = sourceById.get("breezy:marex");
  addSource(db2, breezy);
  await checkSource(sql2, breezy, () => at, async url => new URL(url).pathname === "/robots.txt" ? new Response(null, { status: 404 }) : new Response(null, { status: 403 }));
  const blocked = db2.prepare("SELECT quarantined_at,paused_until FROM source_health").get();
  assert.ok(blocked.quarantined_at);
  assert.equal(blocked.paused_until, Number.MAX_SAFE_INTEGER);
});

test("adaptive intervals: imminent openings are checked within 30 minutes and quiet sources at most daily", () => {
  const source = { relevance: 1 };
  assert.equal(nextInterval(source, { interval_minutes: 240, accepted: 3 }, at, false, 3, 2), 30);
  assert.equal(nextInterval(source, { interval_minutes: 240, accepted: 0 }, Date.parse("2026-06-15T00:00:00Z"), false, 0, 0), 720);
  assert.equal(nextInterval(source, { interval_minutes: 240, accepted: 0 }, Date.parse("2026-10-15T00:00:00Z"), false, 0, 0), 360);
  assert.ok(nextInterval(source, { interval_minutes: 1440, accepted: 0 }, at, false, 0, 0) <= 1440);
});

test("metered requests reserve budget in blocks and still stop at the daily limit", async () => {
  const { db, sql } = local();
  const metrics = { requests: 0 };
  const call = metered(sql, () => at, async () => new Response("ok"), metrics);
  sql.reset();
  for (let i = 0; i < 12; i++) await call(new URL("https://example.com/"), {}, "board");
  assert.ok(sql.queries <= 3, "reservation queries: " + sql.queries);
  db.prepare("UPDATE tracker_usage SET used=5500 WHERE kind='external'").run();
  const capped = metered(sql, () => at, async () => new Response("ok"), { requests: 0 });
  await assert.rejects(capped(new URL("https://example.com/"), {}, "board"), /external_budget/);
});

// ---------------------------------------------------------------------------
test("runtime routes load from D1, ignore tampered targets and never shadow code routes", async () => {
  const { db, sql } = local();
  resetRoutes();
  const insert = db.prepare(`INSERT INTO tracker_route(id,firm,adapter,config,lifecycle,origin,evidence_url,discovered_at,updated_at)
    VALUES(?,?,?,?,?, 'discovery','https://www.example.com/careers',0,0)`);
  insert.run("greenhouse:acmequant", "jump", "greenhouse", JSON.stringify({ evidence: "https://job-boards.greenhouse.io/acmequant", platform: "greenhouse" }), "active");
  insert.run("greenhouse:evil", "jump", "greenhouse", JSON.stringify({ evidence: "https://evil.com/steal", platform: "greenhouse" }), "active");
  insert.run("greenhouse:imc", "imc", "greenhouse", JSON.stringify({ evidence: "https://job-boards.greenhouse.io/imc", platform: "greenhouse" }), "active");
  insert.run("greenhouse:waiting", "jump", "greenhouse", JSON.stringify({ evidence: "https://job-boards.greenhouse.io/waiting", platform: "greenhouse" }), "candidate");
  const runtime = await ensureRoutes(sql, at, true);
  assert.deepEqual(runtime.map(s => s.id), ["greenhouse:acmequant"]);
  assert.equal(sourceById.get("greenhouse:acmequant").url, "https://boards-api.greenhouse.io/v1/boards/acmequant/jobs?content=true");
  assert.equal(sourceById.get("greenhouse:imc").runtime, undefined);
  assert.equal(buildRuntimeSource({ id: "x", firm: "nobody", config: "{}" }), null);
  await configure(sql, at);
  assert.equal(db.prepare("SELECT registry_state FROM source_health WHERE id='greenhouse:acmequant'").get().registry_state, "enabled");
  resetRoutes();
  assert.equal(sourceById.has("greenhouse:acmequant"), false);
});

test("discovery reads first-party careers pages, registers supported ATS links and records unsupported ones", async () => {
  const { db, sql } = local();
  resetRoutes();
  const firm = firmById.get("hsbc");
  const pages = [];
  const fetcher = async url => {
    url = new URL(url);
    pages.push(url.href);
    if (url.pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /private\n", { headers: { "content-type": "text/plain" } });
    return new Response(`<html><a href="https://hsbcglobal.wd3.myworkdayjobs.com/en-US/Early_Careers">Apply</a>
      <a href="https://hsbc.tal.net/vx/candidate/apply">Graduate</a><a href="/careers/students">Students</a>
      <script>var x="https:\\/\\/jobs.lever.co\\/notreal"</script><a href="https://evil.example/careers">x</a></html>`,
      { headers: { "content-type": "text/html; charset=utf-8" } });
  };
  const result = await discoverFirm(sql, firm.id, () => at, fetcher);
  assert.equal(result.outcome, "routes_found");
  assert.ok(result.added.includes("workday:hsbcglobal.Early_Careers"));
  assert.ok(result.unsupported.includes("oleeo"));
  assert.ok(pages.every(page => new URL(page).hostname.endsWith("hsbc.com") || new URL(page).hostname.endsWith("hsbc.co.uk")), pages.join(" "));
  const route = db.prepare("SELECT lifecycle,first_party,origin FROM tracker_route WHERE id='workday:hsbcglobal.Early_Careers'").get();
  assert.deepEqual({ ...route }, { lifecycle: "active", first_party: 1, origin: "discovery" });
  assert.ok(allSources().some(s => s.id === "workday:hsbcglobal.Early_Careers"));
  // Not due again for 30 days; a second delivery does nothing.
  assert.equal((await discoverFirm(sql, firm.id, () => at + hour, fetcher)).outcome, "not_due");
  assert.ok(db.prepare("SELECT next_discovery FROM tracker_firm_state WHERE firm='hsbc'").get().next_discovery >= at + 29 * day);
  resetRoutes();
  assert.ok(extractLinks('<a href="/jobs">x</a>', "https://www.example.com/careers").includes("https://www.example.com/jobs"));
});

test("cron dispatches one discovery per slot and consumers run it", async () => {
  const { db, sql } = local();
  resetRoutes();
  const sent = [];
  await schedule({ TRACKER_DB: sql, TRACKER_CHECKS: { async sendBatch(batch) { sent.push(...batch); } } }, at);
  const discover = sent.filter(m => m.body.kind === "discover");
  assert.equal(discover.length, 1);
  assert.ok(firmById.has(discover[0].body.firm));
  await processCheck(sql, discover[0].body, 1);
  assert.ok(db.prepare("SELECT last_discovery FROM tracker_firm_state WHERE firm=?").get(discover[0].body.firm));
  resetRoutes();
});

// ---------------------------------------------------------------------------
test("listings keep the legacy Spring/Summer contract unless scope=all and expose differentiated status", async () => {
  const { db, sql } = local();
  resetRoutes();
  await configure(sql, at);
  const insert = (id, kind, state, extra = {}) => {
    db.prepare("INSERT INTO opportunity(id,firm,created_at) VALUES(?,?,?)").run(id, "imc", Date.now());
    db.prepare(`INSERT INTO observation(source,external,opportunity,priority,url,payload,state,seen_at,confirmed_at)
      VALUES('greenhouse:imc',?,?,100,'https://job-boards.greenhouse.io/imc/jobs/1',?,?,?,?)`)
      .run(id, id, JSON.stringify({ prog: id, kind, loc: ["London"], ...extra }), state, Date.now(), Date.now());
  };
  insert("spring", "Spring", "open");
  insert("insight", "Insight", "open");
  insert("competition", "Competition", "open");
  db.prepare("UPDATE source_health SET succeeded=?,snapshot_at=?,validations=2 WHERE id='greenhouse:imc'").run(Date.now(), Date.now());
  const get = async query => (await worker.fetch(new Request("https://tracker.internal/listings?" + query), { TRACKER_DB: sql })).json();
  // Legacy clients: insights reported as Spring, competitions omitted.
  const legacy = await get("view=recent");
  assert.deepEqual(legacy.rows.map(r => r.id).sort(), ["insight", "spring"]);
  assert.ok(legacy.rows.every(r => r.kind === "Spring" && !("status" in r)));
  const all = await get("view=recent&scope=all");
  assert.deepEqual(all.rows.map(r => r.id).sort(), ["competition", "insight", "spring"]);
  assert.equal(all.rows.find(r => r.id === "spring").status, "confirmed_open");
  assert.equal(all.rows.find(r => r.id === "insight").kind, "Insight");
  assert.equal(all.rows.find(r => r.id === "competition").category, "competition");
  assert.deepEqual((await get("view=recent&scope=all&kind=Competition")).rows.map(r => r.id), ["competition"]);
  assert.deepEqual((await get("view=recent&kind=Spring")).rows.map(r => r.id).sort(), ["insight", "spring"]);
  assert.equal((await worker.fetch(new Request("https://tracker.internal/listings?scope=bogus"), { TRACKER_DB: sql })).status, 400);
  assert.equal((await worker.fetch(new Request("https://tracker.internal/listings?scope=all&kind=Experienced"), { TRACKER_DB: sql })).status, 400);
  // An unverified route can never make a listing verified.
  db.prepare("UPDATE source_health SET validations=1").run();
  assert.equal((await get("view=recent&scope=all")).rows.find(r => r.id === "spring").status, "pending_verification");
});

test("application status separates source health from closure", () => {
  const now = at;
  const s = (row, p, state, verification) => applicationStatus({ row, p, state, verification, now });
  assert.equal(s({}, {}, "open", "unavailable"), "temporarily_unavailable");
  assert.equal(s({ missing_since: now - hour }, {}, "open", "unverified"), "potentially_closed");
  assert.equal(s({}, {}, "closed", "verified"), "confirmed_closed");
  assert.equal(s({ reopened_at: now - day }, {}, "open", "verified"), "confirmed_reopened");
  assert.equal(s({}, { deadlineKind: "rolling" }, "open", "verified"), "rolling");
  assert.equal(s({}, {}, "soon", "verified"), "confirmed_upcoming");
  assert.equal(s({ review_required: 1 }, {}, "open", "verified"), "pending_verification");
  assert.equal(s({ state: "open", confirmed_at: now - 5 * day }, {}, "unknown", "unverified"), "stale");
});

test("administrator actions are narrow, validated and audited, and policy refusals cannot be resumed", async () => {
  const { db, sql } = local();
  resetRoutes();
  await configure(sql, at);
  const post = (body, actor = "a".repeat(64)) => admin(new Request("https://tracker.internal/admin/action", { method: "POST",
    headers: { "content-type": "application/json", ...(actor ? { "x-tracker-actor": actor } : {}) }, body: JSON.stringify(body) }), { TRACKER_DB: sql });
  assert.equal((await post({ action: "scan_source", id: "greenhouse:imc" }, null)).status, 401);
  assert.equal((await post({ action: "drop_table" })).status, 400);
  assert.equal((await post({ action: "scan_source", id: "https://evil.com" })).status, 400);
  assert.equal((await post({ action: "scan_source", id: "greenhouse:nope" })).status, 404);
  assert.equal((await (await post({ action: "scan_source", id: "greenhouse:imc" })).json()).ok, true);
  assert.equal(db.prepare("SELECT selector,value FROM tracker_manual").get().value, "greenhouse:imc");
  db.prepare("UPDATE source_health SET error='robots_disallowed',paused_until=?,quarantined_at=1,quarantine_reason='robots_disallowed' WHERE id='greenhouse:imc'").run(Number.MAX_SAFE_INTEGER);
  await post({ action: "resume_route", id: "greenhouse:imc" });
  const row = db.prepare("SELECT paused_until,quarantined_at FROM source_health WHERE id='greenhouse:imc'").get();
  assert.equal(row.paused_until, Number.MAX_SAFE_INTEGER);
  assert.equal(row.quarantined_at, 1);
  await post({ action: "rediscover_firm", firm: "imc" });
  assert.ok(db.prepare("SELECT 1 FROM tracker_firm_state WHERE firm='imc'").get());
  const events = db.prepare("SELECT kind,detail FROM tracker_event WHERE kind LIKE 'admin_%'").all();
  assert.equal(events.length, 3);
  assert.ok(events.every(e => !JSON.parse(e.detail).actor.includes("a".repeat(20))), "actor is truncated hash only");
  for (const view of ["routes", "events", "firms", "candidates"])
    assert.equal((await admin(new Request("https://tracker.internal/admin/" + view), { TRACKER_DB: sql })).status, 200, view);
  assert.equal((await admin(new Request("https://tracker.internal/admin/action"), { TRACKER_DB: sql })).status, 405);
});

test("429s never quarantine a route and make every tenant of the platform back off", async () => {
  const { db, sql } = local();
  addSource(db, workdaySource);
  const busy = async url => new URL(url).pathname === "/robots.txt" ? new Response(null, { status: 404 }) : new Response(null, { status: 429 });
  for (let i = 0; i < 4; i++) {
    db.prepare("UPDATE source_health SET next_at=0,paused_until=0").run();
    db.prepare("DELETE FROM tracker_origin").run();
    assert.equal(await checkSource(sql, workdaySource, () => at + i * day, busy), false);
  }
  const health = db.prepare("SELECT failures,error,quarantined_at,paused_until,next_at FROM source_health").get();
  assert.equal(health.failures, 0);
  assert.equal(health.error, "rate_limit");
  assert.equal(health.quarantined_at, null);
  assert.equal(health.paused_until, 0);
  assert.equal(health.next_at, at + 3 * day + 2 * 3600_000);
  const platform = db.prepare("SELECT owner,expires FROM tracker_origin WHERE origin='platform:myworkdayjobs.com'").get();
  assert.equal(platform.owner, "");
  assert.ok(platform.expires >= at + 3 * day + 10 * 60_000);
});

test("tenants of a shared platform are leased one at a time", async () => {
  const { originLease, originRelease, platformKey } = await import("../tracker/operations.mjs");
  const { sql } = local();
  assert.equal(platformKey("https://equinor.wd3.myworkdayjobs.com"), "platform:myworkdayjobs.com");
  assert.equal(platformKey("https://hdid.fa.ocs.oraclecloud.com"), "platform:oraclecloud.com");
  assert.equal(platformKey("https://boards.greenhouse.io"), null);
  assert.equal(await originLease(sql, "https://a.wd3.myworkdayjobs.com", "one", at), true);
  assert.equal(await originLease(sql, "https://b.wd5.myworkdayjobs.com", "two", at), false);
  await originRelease(sql, "one", at + 1000);
  assert.equal(await originLease(sql, "https://b.wd5.myworkdayjobs.com", "two", at + 2000), false);
  assert.equal(await originLease(sql, "https://b.wd5.myworkdayjobs.com", "two", at + 22_000), true);
  assert.equal(await originLease(sql, "https://boards.greenhouse.io", "three", at), true);
});

// D1 bills rows scanned, so guard against reverting to the repeated scans.
test("firm discovery computes verified firms once and preserves priority", async () => {
  const { db, sql } = local();
  const [a,b,c] = [...firmById.keys()].sort();
  const state = db.prepare("INSERT INTO tracker_firm_state(firm,next_discovery) VALUES(?,?)");
  for (const firm of firmById.keys()) state.run(firm, firm === a || firm === b || firm === c ? at - 1 : at + day);
  const source = db.prepare("INSERT INTO source_health(id,firm,interval_minutes,next_at,validations,quarantined_at) VALUES(?,?,60,0,2,?)");
  source.run("verified-a", a, null);
  source.run("quarantined-b", b, at - 1);
  let captured;
  const capture = { prepare(query) { captured = query; return sql.prepare(query); } };
  assert.equal((await dueFirm(capture, at)).firm, b);
  const plan = db.prepare("EXPLAIN QUERY PLAN " + captured).all(JSON.stringify([...firmById.keys()]), at, at);
  assert.ok(plan.some(row => /LIST SUBQUERY/i.test(row.detail)));
  assert.ok(!plan.some(row => /CORRELATED/i.test(row.detail)));
  db.prepare("UPDATE tracker_firm_state SET next_discovery=? WHERE firm=?").run(at + day, b);
  assert.equal((await dueFirm(sql, at)).firm, c);
  db.prepare("UPDATE tracker_firm_state SET next_discovery=? WHERE firm=?").run(at + day, c);
  assert.equal((await dueFirm(sql, at)).firm, a);
});

test("source scheduling drives registry join by indexed source ID with unchanged selection", async () => {
  const { db, sql } = local();
  resetRoutes();
  let checked = false;
  const capture = {
    prepare(query) {
      if (!query.includes("WITH due AS")) return sql.prepare(query);
      return { bind(...args) {
        const old = query.replace(/FROM json_each\(\?\) configured CROSS JOIN source_health h INDEXED BY sqlite_autoindex_source_health_1\s+ON h.id=configured.value->>'id'/, "FROM source_health h JOIN json_each(?) configured ON h.id=configured.value->>'id'");
        assert.notEqual(old, query);
        const plan = db.prepare("EXPLAIN QUERY PLAN " + query).all(...args);
        assert.ok(plan.some(row => /SEARCH h USING INDEX sqlite_autoindex_source_health_1 \(id=\?\)/.test(row.detail)));
        assert.deepEqual(db.prepare(query).all(...args), db.prepare(old).all(...args));
        checked = true;
        return sql.prepare(query).bind(...args);
      } };
    },
    batch: statements => sql.batch(statements),
  };
  try {
    await configure(sql, at);
    db.prepare("UPDATE source_health SET next_at=0 WHERE registry_state='enabled'").run();
    db.prepare("INSERT INTO tracker_manual(id,selector,value,created,expires,max_sources) VALUES('test-manual','all','',?,?,3)").run(at - 1, at + hour);
    await schedule({ TRACKER_DB: capture, TRACKER_CHECKS: { async sendBatch() {} } }, at);
    assert.ok(checked);
  } finally { resetRoutes(); }
});

test("registry reconciliation skips unchanged configuration, detects changes and periodically repairs",async()=>{
  const {db,sql}=local();
  const source=sourceById.get("greenhouse:imc");
  assert.equal(await configure(sql,at,[source],true),true);
  assert.equal(await configure(sql,at+900000,[source],true),false);
  assert.equal(await configure(sql,at+1800000,[{...source,interval:45}],true),true);
  assert.equal(db.prepare("SELECT interval_minutes FROM source_health WHERE id=?").get(source.id).interval_minutes,45);
  assert.equal(await configure(sql,at+7*hour,[{...source,interval:45}],true),true);
});
test("strict registry refresh fails safely without clearing loaded routes",async()=>{
  const {db,sql}=local();
  resetRoutes();
  try{
    db.prepare(`INSERT INTO tracker_route(id,firm,adapter,config,lifecycle,origin,evidence_url,discovered_at,updated_at)
      VALUES('greenhouse:acmequant','jump','greenhouse',?,'active','discovery','https://example.com/careers',0,0)`).run(JSON.stringify({evidence:"https://job-boards.greenhouse.io/acmequant",platform:"greenhouse"}));
    await ensureRoutes(sql,at,true,true);
    const broken={prepare(){throw new Error("unavailable");}};
    assert.equal((await ensureRoutes(broken,at+hour,true)).length,1);
    await assert.rejects(ensureRoutes(broken,at+hour,true,true),/unavailable/);
    assert.ok(sourceById.has("greenhouse:acmequant"));
  }finally{resetRoutes();}
});

test("Workday keeps what it read when the platform rate-limits part-way, and fails only when nothing was read", async () => {
  const challenge = () => new Response("<!DOCTYPE html>", { status: 429, headers: { "cf-mitigated": "challenge" } });
  // Second query refused: the first query's postings and details are kept as a partial snapshot.
  const { fetcher } = workdayFetcher();
  const listLimited = async (url, init) => url.pathname.endsWith("/jobs") && JSON.parse(init.body).searchText !== "intern" ? challenge() : fetcher(url, init);
  await assert.rejects(snapshot(workdaySource, { checkedAt: at }, listLimited, allow), /rate_limit/, "no details yet: nothing usable");
  const full = await snapshot(workdaySource, { checkedAt: at }, fetcher, allow);
  const first = await snapshot(workdaySource, { checkedAt: at + hour, metadata: full.metadata }, listLimited, allow);
  assert.equal(first.partial, true);assert.equal(first.complete, false);
  assert.equal(first.rateLimited.code, "rate_limit");assert.equal(first.rateLimited.mitigated, "challenge");
  assert.equal(first.jobs.length, 2);
  // Details refused: listing kept, cached details kept, no detail lost from the cache.
  const detailLimited = async (url, init) => url.pathname.endsWith("/jobs") ? fetcher(url, init) : challenge();
  const second = await snapshot(workdaySource, { checkedAt: at + 8 * 24 * hour, metadata: first.metadata }, detailLimited, allow);
  assert.equal(second.partial, true);assert.ok(second.rateLimited);
  assert.equal(second.jobs.length, 2, "previous details stay published");
  // A partial listing keeps cached details for postings it did not reach.
  const spring = (await snapshot(workdaySource, { checkedAt: at + 2 * hour, metadata: full.metadata },
    async (url, init) => url.pathname.endsWith("/jobs") && JSON.parse(init.body).searchText === "spring" ? challenge()
      : url.pathname.endsWith("/jobs") && JSON.parse(init.body).searchText === "intern" ? Response.json({ total: 1, jobPostings: [{ title: "Technology Summer Internship 2027", externalPath: "/job/London/Technology-Summer-Internship-2027_R1" }] })
      : fetcher(url, init), allow));
  assert.equal(spring.jobs.length, 1);
  assert.equal(JSON.parse(spring.metadata).rows.length, 2, "the unseen posting's cached detail is kept for next time");
  // Nothing read at all: the check fails as rate limited, so the platform cooldown applies.
  await assert.rejects(snapshot(workdaySource, { checkedAt: at }, async () => challenge(), allow), e => e.code === "rate_limit" && e.mitigated === "challenge");
});
