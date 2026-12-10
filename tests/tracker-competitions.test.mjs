// Competitions, Misc. Competitions organisers and spring-week length (10 Dec 2026).
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { competitionPage } from "../tracker/publisher-programmes.mjs";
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

test("competition page fails closed when the page no longer names the competition or has no edition year", () => {
  assert.throws(() => competitionPage("<h1>Careers</h1><p>Join us in 2027.</p>", prosperity, now), /campus_format/);
  assert.throws(() => competitionPage("<h1>Prosperity</h1><p>Coming soon.</p>", prosperity, now), /campus_window_unverified/);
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
  assert.deepEqual(misc, ["icmc", "imc-math", "imperial-algosoc", "luiss", "rotman", "traders-berkeley", "traders-mit", "uchicago-trading"]);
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
