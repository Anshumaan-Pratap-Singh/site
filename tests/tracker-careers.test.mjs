import test from "node:test";
import assert from "node:assert/strict";
import { radancy, phenom, wellsfargo, numericDeadline, phenomData } from "../tracker/platforms.mjs";
import { normalise } from "../tracker/listings.mjs";
import { sourceById } from "../tracker/registry.mjs";

const html = body => new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });
const allow = async () => {};
const routes = map => async url => {
  const key = String(url);
  if (!(key in map)) return new Response("missing " + key, { status: 404 });
  return typeof map[key] === "function" ? map[key]() : html(map[key]);
};
const ld = posting => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "JobPosting", ...posting })}</script>`;

test("numeric closing dates follow the site's date order and refuse ambiguous ones", () => {
  assert.equal(numericDeadline("Application Deadline:01/03/2027 Address", true), "2027-01-03");
  assert.equal(numericDeadline("Application Deadline: 01/03/2027", false), "2027-03-01");
  assert.equal(numericDeadline("Closing date: 25/01/2027"), "2027-01-25");
  assert.equal(numericDeadline("Application deadline: 01/03/2027"), undefined);
  assert.equal(numericDeadline("Starts 01/03/2027"), undefined);
});

test("Radancy category pages list postings, page through, and details give posted and closing dates", async () => {
  const source = sourceById.get("radancy:barclays");
  const base = "https://search.jobs.barclays";
  const card = (id, title, city) => `<div class="list-item"><a href="/job/${city.toLowerCase()}/x-${id}/13015/${id}" data-job-id="${id}" class="job-title--link"><strong>${title}</strong></a><p class="job-location">${city} (United Kingdom)</p></div>`;
  const fetcher = routes({
    [base + "/category/early-careers-jobs/13015/8736272/1"]: `<section data-total-pages="2" data-total-results="3"><a href="/careers">Careers</a>${card(101, "2027 Markets Summer Internship Programme London", "London")}${card(102, "Graduate Analyst", "Glasgow")}</section>`,
    [base + "/category/early-careers-jobs/13015/8736272/2"]: `<section>${card(103, "2027 Technology Summer Internship Programme Knutsford", "Knutsford")}</section>`,
    [base + "/job/london/x-101/13015/101"]: ld({ title: "2027 Markets Summer Internship Programme London", datePosted: "2026-11-30", description: "<p>Our summer internship runs for ten weeks. Closing date: 15/01/2027</p>", jobLocation: { address: { addressLocality: "London", addressCountry: "United Kingdom" } }, identifier: { value: "R-1" } }),
    [base + "/job/knutsford/x-103/13015/103"]: ld({ title: "2027 Technology Summer Internship Programme Knutsford", datePosted: "2026-12-01", validThrough: "2027-02-01T00:00:00Z", description: "A summer internship for students." }),
  });
  const result = await radancy(source, {}, fetcher, allow);
  assert.equal(result.count, 3);
  assert.equal(result.complete, true);
  assert.deepEqual(result.presentIds, ["101", "102", "103"]);
  const byId = Object.fromEntries(result.jobs.map(job => [job.id, job]));
  assert.equal(byId[101].url, base + "/job/london/x-101/13015/101");
  assert.equal(byId[101].postedAt, "2026-11-30");
  assert.equal(byId[101].deadline, "2027-01-15");
  assert.deepEqual(byId[101].locations, ["London, United Kingdom"]);
  assert.equal(byId[103].deadline, "2027-02-01");
  assert.equal(byId[103].deadlineSource, "posting_end");
  const listing = normalise({ ...byId[101], liveBoard: true }, Date.parse("2026-12-11"));
  assert.equal(listing.kind, "Summer");
  assert.equal(listing.closes, "2027-01-15");
  assert.equal(listing.postedOn, "2026-11-30");
});

test("an empty Radancy category is not a format error, but a page with no postings is", async () => {
  const source = { ...sourceById.get("radancy:citi"), scope: { categories: [] } };
  const first = "https://jobs.citi.com/category/summer-analyst-jobs/287/9400592/1";
  assert.equal((await radancy(source, {}, routes({ [first]: `<main data-total-results="0"></main>` }), allow)).count, 0);
  await assert.rejects(radancy(source, {}, routes({ [first]: `<main data-total-results="4"></main>` }), allow), { code: "format" });
});

test("Phenom pages give the closing date the employer publishes and stop paging where robots disallow it", async () => {
  const source = sourceById.get("phenom:rbc");
  const page = (jobs, total) => `<script>phApp.ddo = ${JSON.stringify({ siteConfig: { a: "{}" }, eagerLoadRefineSearch: { totalHits: total, data: { jobs } } })}; phApp.other = {};</script>`;
  const job = (n, title) => ({ title, jobSeqNo: "RBCAA0088R00001" + n + "EXTERNALENCA", postedDate: "2026-10-07T00:00:00.000+0000", cityStateCountry: "Toronto, Ontario, Canada" });
  const first = Array.from({ length: 10 }, (_, i) => job(10 + i, i ? `Role ${i}` : "2027 Global Markets Summer Analyst - Toronto"));
  const detail = `<script>phApp.ddo = ${JSON.stringify({ jobDetail: { data: { job: { ...first[0], description: "<p>Summer analyst programme in Toronto. Text with \\\"quotes\\\" and {braces}.</p>", postingEndDate: "2027-01-26", locale: "en_CA", reqId: "R-0000188801" } } } })};</script>`;
  const calls = [];
  const fetcher = async url => { calls.push(String(url)); return routes({ [source.url]: page(first, 20), [`https://jobs.rbc.com/ca/en/job/${first[0].jobSeqNo}`]: detail })(url); };
  const verify = async target => { if (target.searchParams.has("from")) throw Object.assign(new Error("robots"), { code: "robots_disallowed" }); };
  const result = await phenom(source, {}, fetcher, verify);
  assert.equal(result.count, 20);
  assert.equal(result.complete, false);
  assert.ok(!calls.some(url => url.includes("from=")));
  const summer = result.jobs.find(j => /Summer/.test(j.title));
  assert.equal(summer.deadline, "2027-01-26");
  assert.equal(summer.postedAt, "2026-10-07");
  assert.equal(summer.url, `https://jobs.rbc.com/ca/en/job/${first[0].jobSeqNo}`);
  assert.equal(normalise({ ...summer, liveBoard: true }, Date.parse("2026-12-11")).closes, "2027-01-26");
  assert.equal(phenomData("<script>var x = 1;</script>"), null);
});

test("BMO-style Phenom text deadline in US order wins over the posting end date", async () => {
  const source = { ...sourceById.get("phenom:state-street"), url: "https://jobs.bmo.com/global/en/c/students-jobs" };
  const job = { title: "Global Markets Summer Analyst 2028 Internship - New York", jobSeqNo: "BOMOGLOBALR260032926EXTERNALENUS", postedDate: "2026-11-30T00:00:00.000+0000" };
  const fetcher = routes({
    [source.url]: `phApp.ddo = ${JSON.stringify({ eagerLoadRefineSearch: { totalHits: 1, data: { jobs: [job] } } })};`,
    [`https://jobs.bmo.com/global/en/job/${job.jobSeqNo}`]: `phApp.ddo = ${JSON.stringify({ jobDetail: { data: { job: { ...job, locale: "en_US", endDate: "2027-01-04", description: "<p>Application Deadline:01/03/2027</p><p>Summer internship.</p>" } } } })};`,
  });
  const [only] = (await phenom(source, {}, fetcher, allow)).jobs;
  assert.equal(only.deadline, "2027-01-03");
  assert.equal(only.deadlineSource, "stated");
});

test("Wells Fargo reads early-careers postings from the sitemap and dates from each job page", async () => {
  const source = sourceById.get("wellsfargo:careers");
  const o = "https://www.wellsfargojobs.com";
  const xml = `<urlset><url><loc>${o}/en/jobs/r-588577/2028-investment-banking-summer-internship-early-careers/</loc></url><url><loc>${o}/en/jobs/r-1/lead-program-manager/</loc></url><url><loc>${o}/fr/jobs/r-588577/stage/</loc></url></urlset>`;
  const fetcher = routes({
    [source.url]: () => new Response(xml, { headers: { "content-type": "application/xml" } }),
    [`${o}/en/jobs/r-588577/2028-investment-banking-summer-internship-early-careers/`]: ld({ title: "2028 Investment Banking Summer Internship - Early Careers", datePosted: "2026-12-02", description: "Ten-week summer internship. Apply by January 9, 2027.", jobLocation: [{ address: { addressLocality: "New York", addressRegion: "NY", addressCountry: "US" } }] }),
  });
  const result = await wellsfargo(source, {}, fetcher, allow);
  assert.equal(result.count, 2);
  assert.equal(result.jobs.length, 1);
  const [job] = result.jobs;
  assert.equal(job.id, "R-588577");
  assert.equal(job.postedAt, "2026-12-02");
  const listing = normalise({ ...job, liveBoard: true }, Date.parse("2026-12-11"));
  assert.equal(listing.kind, "Summer");
  assert.equal(listing.closes, "2027-01-09");
});
