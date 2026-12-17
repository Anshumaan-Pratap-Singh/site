// Competitions, Misc. Competitions organisers and spring-week length (10 Dec 2026).
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { competitionPage, eventDates } from "../tracker/publisher-programmes.mjs";
import { normalise } from "../tracker/listings.mjs";
import { springOrInsight } from "../tracker/taxonomy.mjs";
import { competitionSources, firmById, sourceById } from "../tracker/registry.mjs";

const now = Date.parse("2026-12-10T12:00:00Z");
const prosperity = sourceById.get("competition-page:imc-prosperity");

test("competition page gives one competition per edition, named and dated from the page", () => {
  const html = `<html><head><title>Prosperity 2027 | IMC</title></head><body><h1>IMC Prosperity 2027</h1>
    <p>The annual IMC trading challenge for university students. Registration deadline: 6 April 2027.</p></body></html>`;
  const [job] = competitionPage(html, prosperity, now);
  assert.equal(job.id, "2027");
  assert.equal(job.title, "IMC Prosperity 2027");
  assert.equal(job.competition, true);
  const listing = normalise({ ...job }, now);
  assert.equal(listing.kind, "Competition");
  assert.deepEqual(listing.loc, ["Online"]);
});

test("competition page fails closed when the page no longer names the competition, and reports nothing before an edition is announced", () => {
  assert.throws(() => competitionPage("<h1>Careers</h1><p>Join us in 2027.</p>", prosperity, now), /campus_format/);
  assert.deepEqual(competitionPage("<h1>Prosperity</h1><p>Coming soon.</p>", prosperity, now), []);
  // A page still showing last spring's finished edition does not create a stale entry late in the year.
  assert.deepEqual(competitionPage("<h1>Prosperity 4</h1><p>Prosperity 2026 ran from 14 to 30 April 2026. Finished.</p>", prosperity, now), []);
  // A next-year mention in the body (a graduation year, a "see you in 2027") is not an announced edition.
  assert.deepEqual(competitionPage("<title>IMC Prosperity</title><h1>Prosperity</h1><p>Open to students graduating in 2027. Thanks for joining Prosperity 4!</p>", prosperity, now), []);
});

test("competition page reads event dates and uses their year as the edition, not graduation years", () => {
  const uchicago = sourceById.get("competition-page:uchicago-trading");
  const [job] = competitionPage(`<title>UChicago Trading Competition</title><h1>UChicago Trading Competition</h1>
    <p>The 15th Annual UChicago Trading Competition is on Friday, April 9, and Saturday, April 10, 2027. Open to students graduating in 2029 or 2030.</p>`, uchicago, now);
  assert.equal(job.id, "2027");
  assert.equal(job.programmeDate, "2027-04-09");
  assert.equal(job.programmeEnd, "2027-04-10");
  for (const [text, start, end] of [["March 6–7, 2027", "2027-03-06", "2027-03-07"], ["5 to 7 March 2027", "2027-03-05", "2027-03-07"],
    ["30 March – 1 April 2027", "2027-03-30", "2027-04-01"], ["April 15, 2027 – April 17, 2027", "2027-04-15", "2027-04-17"]])
    assert.deepEqual(eventDates(text, "2027"), { programmeDate: start, programmeEnd: end }, text);
  assert.deepEqual(eventDates("apply by 6 December 2026", "2027"), {});
});

test("competition titles that mention an internship are still competitions on competition pages", () => {
  const listing = normalise({ id: "2027", title: "Case Competition – Summer Internship pathway 2027", description: "Teams compete.",
    url: "https://example.org/", competition: true }, now);
  assert.equal(listing.kind, "Competition");
});

test("programme length written in words is kept, so a five-day insight shows as a spring week", () => {
  const listing = normalise({ id: "x", title: "FutureFocus: Quants 2027", description: "A five-day programme for students exploring quantitative trading.",
    url: "https://example.org/", programmeScoped: true }, now);
  assert.equal(listing.kind, "Spring");
  assert.match(listing.duration, /five-day/i);
  assert.equal(springOrInsight("Discover Nomura Insight Programme", "2 days"), "Insight");
  assert.equal(springOrInsight("Deutsche Bank Rise Insight Programme", "4 days"), "Spring");
});

test("competition sources point at registered firms; restricted publishers stay disabled", () => {
  for (const source of competitionSources) {
    assert.ok(firmById.has(source.firm), source.firm);
    assert.equal(source.adapter, "competition-page");
    if (/citadel/.test(source.url)) assert.equal(source.enabled, false);
  }
});

test("Misc. Competitions organisers are registered and shown as their own category in the app", () => {
  const misc = [...firmById.values()].filter(firm => firm.sector === "Misc. Competitions").map(firm => firm.id).sort();
  assert.deepEqual(misc, ["ai4finance", "algogene", "alphanova", "athenai", "atiner", "bocconi", "comap", "crunchdao", "duke-university", "eestec-zagreb", "fullhouse", "good-judgment", "growic", "imc-math", "imperial-college-london", "luiss", "memlabs", "metaculus", "muniquant", "numerai", "predictions-terminal", "quantpedia", "revat", "rotman", "set-trade", "stevens", "traders-mit", "uchicago-trading", "yale"]);
  // Host groups use full names (owner, 10 Dec 2026).
  assert.equal(firmById.get("imc-math").name, "University College London");
  assert.equal(firmById.get("traders-mit").name, "Massachusetts Institute of Technology");
  assert.ok(!sourceById.has("competition-page:berkeley-trading"), "Berkeley is US-only");
  const app = readFileSync(new URL("../app-orbital-v21.js", import.meta.url), "utf8");
  assert.match(app, /"Accounting & Advisory", "Misc\. Competitions"\]/);
  assert.doesNotMatch(app, /Discover Citadel Securities – EMEA \(London\)/);
});

test("the clean-up migration merges only confirmed duplicates", () => {
  const sql = readFileSync(new URL("../tracker/migrations/0025_dedupe_labels_competitions.sql", import.meta.url), "utf8");
  assert.equal((sql.match(/^DELETE FROM opportunity /gm) || []).length, 29);
  for (const uncertain of ["greenhouse:ctccampusboard:4708230005", "greenhouse:thebrattlegroup:4735792005", "evidence:trackr:zo14nc37p9"])
    assert.ok(!sql.includes(`id='${uncertain}'`), uncertain);
});

test("the follow-up migration removes the US-only Berkeley entry and keeps seeds on the daily-check ids", () => {
  const sql = readFileSync(new URL("../tracker/migrations/0026_competition_hosts_and_details.sql", import.meta.url), "utf8");
  assert.match(sql, /DELETE FROM opportunity WHERE id='competition-page:berkeley-trading:2027'/);
  for (const id of ["competition-page:imperial-algothon:2027", "competition-page:rotman-ritc:2027", "competition-page:stevens-hftc:2027", "competition-page:yale-trading:2027", "competition-page:sig-predictions-cup:2027"]) {
    assert.ok(sql.includes(id), id);
    const [, slug, edition] = id.split(":");
    assert.ok(sourceById.has("competition-page:" + slug), slug);
    assert.equal(edition, "2027");
  }
});
