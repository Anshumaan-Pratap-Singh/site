const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const origin = "http://127.0.0.1:8765";
const annual = {
  id: "deshaw-london-insight-2027", firm: "D. E. Shaw", cat: "Hedge Fund",
  prog: "London Insight Programme 2027", kind: "Spring", loc: ["London"],
  url: "https://apply.deshaw.com/programs/Adv/IP27/InsightProgram2027",
  source: "https://campus.deshaw.com/", state: "open", opens: null, closes: "2027-01-04",
  programmeDate: "2027-04-08", verifiedAt: 1796169600000, discoveredAt: 1796169600000,
  verification: "verified", legacyKeys: ["trk:D. E. Shaw|Insight Programme (London)"],
};
const fresh = {
  id: "fixture:2", firm: "D. E. Shaw", cat: "Hedge Fund", prog: "Tracker test fixture internship",
  kind: "Summer", loc: ["London"], url: "https://campus.deshaw.com/", state: "open",
  deadlineKind: "rolling", verification: "verified", verifiedAt: Date.now(),
};

const commodities = {
  ...fresh, id:"fixture:commodities", firm:"EQT Corporation", cat:"Commodities",
  prog:"Commodities Trading Intern", url:"https://job-boards.greenhouse.io/eqtcorporation/jobs/5422432008",
  state:"unknown", loc:["Chicago","London"],
};
const regional = {
  ...fresh, id:"fixture:regional", firm:"Optiver", cat:"Quant & Prop Trading", prog:"FutureFocus: Quants 2027",
  kind:"Spring", loc:["Amsterdam"], state:"unknown", deadlineKind:"unknown",
  legacyKeys:["trk:Optiver|FutureFocus: Quants 2027"],
  applicationWindows: [
    {region:"UK / Ireland",closes:"2026-12-06",deadlineTime:"23:59 CET",programmeDates:["2027-04-05","2027-04-12"]},
    {region:"EU",closes:"2027-02-01",deadlineTime:"23:59 CET",programmeDates:["2027-05-10"]},
  ],
};
const insight = {
  ...fresh, id:"fixture:insight", firm:"Lloyds Banking Group", cat:"European & Other Banks", prog:"Markets Insight Day 2027",
  kind:"Insight", category:"insight", url:"https://lbg.wd3.myworkdayjobs.com/Undergraduate_careers/job/London/x_R1", state:"open",
};
const competition = {
  ...fresh, id:"fixture:competition", firm:"Lloyds Banking Group", cat:"European & Other Banks", prog:"Trading Challenge 2027",
  kind:"Competition", category:"competition", url:"https://lbg.wd3.myworkdayjobs.com/Undergraduate_careers/job/London/x_R2", state:"open",
};
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.ORBI_CHROMIUM_PATH });
  try {
    for (const [width, height, colorScheme] of [
      [1366, 850, "dark"], [820, 1180, "light"], [1180, 820, "dark"], [360, 800, "light"], [390, 844, "dark"], [844, 390, "light"],
    ]) {
      const context = await browser.newContext({ viewport: { width, height }, colorScheme, hasTouch: width < 1000, serviceWorkers: "block" });
      for (const file of ["auth.js", "cloud.js"]) await context.route("**/" + file, route => route.fulfill({ body: "", contentType: "application/javascript" }));
      let mode = "unavailable", submitted = false, feedRequests = 0;
      await context.route("**/api/tracker/listings*", route => {
        const params = new URL(route.request().url()).searchParams;
        if (params.get("view") === "recent") feedRequests++;
        assert.equal(params.get("scope"), "all");
        return mode === "unavailable" ?
        route.fulfill({ status: 503 }) : route.fulfill({
          json: { rows: mode === "fresh" ? [annual, fresh, commodities, regional, insight, competition] : [annual], after: null },
          headers: { "x-tracker-reporting": "enabled" },
        });
      });
      await context.route("**/api/tracker/report", route => {
        submitted = route.request().postDataJSON().details === "Calendar listing needs verification.";
        return route.fulfill({ status: 201, json: { ok: true } });
      });
      // The feed is rebuilt every 15 minutes, so returning to the tab only re-checks once a
      // rebuild may have happened. The test moves the page clock past the next rebuild.
      await context.addInitScript(() => { const now = Date.now; window.__trackerClock = 0; Date.now = () => now() + window.__trackerClock; });
      const returnAfterRebuild = () => page.evaluate(() => { window.__trackerClock += 15 * 60000; document.dispatchEvent(new Event("visibilitychange")); });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(origin + "/firms/?view=tracker");
      const tracker = page.locator(".firm-tracker-library");
      const search = tracker.getByPlaceholder("Search firms or programmes…");
      await search.fill("D. E. Shaw");
      const firm = tracker.getByRole("button", { name: /D\. E\. Shaw ·/ });
      const panel = tracker.locator(".trk-accp");
      // No built-in rows: with the feed down and nothing cached, the tracker is empty.
      await page.getByText("Live feed unavailable. Showing last available listings.").waitFor();
      assert.equal(await firm.count(), 0);

      mode = "live";
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await firm.click();
      const listing = panel.locator(".trk2-row").filter({ has: page.getByRole("link", { name: annual.prog, exact: true }) });
      await listing.waitFor();
      await listing.getByRole("combobox", { name: "Application status" }).selectOption("phone");
      // The last good listing is kept on the device and shown while the feed is down.
      mode = "unavailable";
      await page.reload();
      await search.fill("D. E. Shaw");
      await firm.click();
      await listing.waitFor();
      await page.getByText("Live feed unavailable. Showing last available listings.").waitFor();
      assert.equal(await listing.getByRole("combobox").inputValue(), "phone");
      assert.equal(await listing.getByRole("link", { name: annual.prog }).getAttribute("href"), annual.url);

      mode = "fresh";
      await returnAfterRebuild();
      await panel.getByRole("link", { name: fresh.prog }).waitFor();
      await panel.getByText("Rolling", { exact: true }).waitFor();
      const checks = feedRequests;
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await page.waitForTimeout(400);
      assert.equal(feedRequests, checks, "Returning to the tab before the next rebuild should not re-fetch the feed");
      mode = "unavailable";
      await returnAfterRebuild();
      await page.getByText("Live feed unavailable. Showing last available listings.").waitFor();
      assert.equal(await panel.getByRole("link", { name: fresh.prog }).count(), 1);
      mode = "fresh";
      await returnAfterRebuild();
      await tracker.getByText("Report a missing or incorrect opportunity", { exact: true }).click();
      await tracker.getByLabel("Firm, programme and official link", { exact: false }).fill("Calendar listing needs verification.");
      await tracker.getByRole("button", { name: "Send report" }).click();
      await tracker.getByText("Report received.", { exact: true }).waitFor();
      assert.ok(submitted);
      await search.fill("EQT Corporation");
      await tracker.getByRole("button",{name:/EQT Corporation ·/}).click();
      await tracker.getByRole("link",{name:commodities.prog}).waitFor();
      await tracker.getByText("Chicago · London",{exact:true}).waitFor();
      await search.fill("FutureFocus: Quants");
      await tracker.getByRole("button",{name:/Optiver ·/}).click();
      assert.equal(await tracker.getByRole("link",{name:regional.prog,exact:true}).count(),1);
      await tracker.getByText(/UK \/ Ireland · 6 Dec 2026 23:59 CET/).waitFor();
      await tracker.getByText(/EU · 1 Feb 2027 23:59 CET/).waitFor();
      // Insights and competitions arrive from the live feed with their own labels.
      await search.fill("Lloyds");
      await tracker.getByRole("button",{name:/Lloyds Banking Group ·/}).click();
      await tracker.getByRole("link",{name:insight.prog,exact:true}).waitFor();
      await tracker.getByRole("link",{name:competition.prog,exact:true}).waitFor();
      await tracker.locator(".trk-kind.k-Competition").first().waitFor();
      assert.deepEqual(errors, []);
      const layout = await tracker.evaluate(element => {
        const boxes = [...element.querySelectorAll(".trk2-row, .trk-report form, .trk-head, .trk-prog")];
        return { overflow: element.scrollWidth - element.clientWidth,
          internalOverflow: Math.max(0, ...boxes.map(box => box.scrollWidth - box.clientWidth)) };
      });
      assert.ok(layout.overflow <= 2 && layout.internalOverflow <= 2, JSON.stringify({ width, height, layout }));
      const inset = await tracker.locator(".trk-head").evaluate(head => {
        const title = head.querySelector("h2");
        return title.getBoundingClientRect().left - head.getBoundingClientRect().left;
      });
      assert.ok(inset >= 26 && inset <= 32, `Tracker banner left inset at ${width}×${height}: ${inset}px`);
      console.log(`Tracker interaction passed at ${width}×${height} in ${colorScheme} mode`);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
