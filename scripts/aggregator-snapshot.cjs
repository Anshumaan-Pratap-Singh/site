// One-off snapshot of public aggregator listing pages (run by hand from GitHub Actions).
// For each site it renders the start pages in headless Chromium, follows a bounded number of
// same-site listing links, and records page text, links and any JSON the page loads.
// It does not sign in and does not try to get past challenge pages; a blocked site is recorded as blocked.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("../tests/node_modules/playwright");

const SITES = [
  { id: "trackr", host: /(^|\.)the-trackr\.com$/, max: 60,
    start: ["https://app.the-trackr.com/", "https://app.the-trackr.com/uk-finance/spring-weeks",
      "https://app.the-trackr.com/uk-finance/summer-internships", "https://app.the-trackr.com/uk-finance/insight-days",
      "https://the-trackr.com/"] },
  { id: "targetjobs", host: /(^|\.)targetjobs\.co\.uk$/, max: 40,
    start: ["https://targetjobs.co.uk/internships/finance", "https://targetjobs.co.uk/s/jobs/investment-banking-fund-management",
      "https://targetjobs.co.uk/s/jobs/accounting-finance"] },
  { id: "brightnetwork", host: /(^|\.)brightnetwork\.co\.uk$/, max: 40,
    start: ["https://www.brightnetwork.co.uk/internships/", "https://www.brightnetwork.co.uk/graduate-events/",
      "https://www.brightnetwork.co.uk/search/?q=spring%20insight"] },
  { id: "gradcracker", host: /(^|\.)gradcracker\.com$/, max: 30,
    start: ["https://www.gradcracker.com/search/maths-business/fintech-finance-work-placements-internships-in-london",
      "https://www.gradcracker.com/search/maths-business/fintech-finance-jobs"] },
  { id: "jorb", host: /(^|\.)jorb\.ai$/, max: 30,
    start: ["https://www.jorb.ai/spring-weeks/london", "https://www.jorb.ai/summer-internships/quant",
      "https://www.jorb.ai/summer-internships/markets/london", "https://www.jorb.ai/groups/quant-and-trading/london"] },
  { id: "efinancialcareers", host: /(^|\.)efinancialcareers\.co\.uk$/, max: 30,
    start: ["https://www.efinancialcareers.co.uk/jobs/spring-week", "https://www.efinancialcareers.co.uk/jobs/summer-internship/in-united-kingdom",
      "https://www.efinancialcareers.co.uk/jobs/spring-internship/in-united-kingdom"] },
];
const FOLLOW = /spring|insight|intern|summer|placement|programme|program|discovery|week|company|firm|page=/i;
const SKIP = /login|sign-?in|sign-?up|register|account|privacy|terms|cookie|advice|blog|news|article|about|contact|\.(png|jpe?g|svg|pdf|css|js)(\?|$)/i;
const CHALLENGE = /just a moment|verify you are human|captcha|access denied|attention required/i;

(async () => {
  const out = process.argv[2] || "aggregator-snapshot";
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const summary = [];
  for (const site of SITES) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: "en-GB" });
    const page = await context.newPage();
    const json = [];
    page.on("response", async res => {
      const type = res.headers()["content-type"] || "";
      if (!/json/.test(type) || json.length >= 400) return;
      try {
        const body = await res.text();
        if (body.length > 3e6) return;
        json.push({ url: res.url(), status: res.status(), body });
      } catch {}
    });
    const queue = [...site.start], seen = new Set(), pages = [];
    let blocked = 0;
    while (queue.length && pages.length < site.max) {
      const url = queue.shift().replace(/#.*$/, "");
      if (seen.has(url)) continue;
      seen.add(url);
      try {
        const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
        for (let i = 0; i < 8; i++) {
          await page.mouse.wheel(0, 4000);
          await page.waitForTimeout(600);
        }
        const data = await page.evaluate(() => ({
          title: document.title,
          text: document.body ? document.body.innerText.slice(0, 400000) : "",
          links: [...document.querySelectorAll("a[href]")].map(a => ({ href: a.href, text: (a.innerText || a.getAttribute("aria-label") || a.querySelector("img")?.alt || "").trim().slice(0, 300) })),
          images: [...document.querySelectorAll("img[alt]")].map(i => i.alt).filter(Boolean).slice(0, 500),
        }));
        const status = res ? res.status() : 0;
        const challenged = CHALLENGE.test(data.title) || CHALLENGE.test(data.text.slice(0, 2000));
        if (challenged || status === 403 || status === 429) blocked++;
        pages.push({ url, finalUrl: page.url(), status, challenged, ...data });
        if (challenged || status >= 400) continue;
        for (const link of data.links) {
          let u;
          try { u = new URL(link.href); } catch { continue; }
          if (!site.host.test(u.hostname) || SKIP.test(u.pathname + u.search) || !FOLLOW.test(u.pathname + u.search + " " + link.text)) continue;
          const clean = u.origin + u.pathname + u.search;
          if (!seen.has(clean) && !queue.includes(clean)) queue.push(clean);
        }
        if (blocked >= 3) break;
      } catch (error) {
        pages.push({ url, error: String(error).slice(0, 300) });
      }
    }
    fs.writeFileSync(path.join(out, site.id + ".json"), JSON.stringify({ site: site.id, at: new Date().toISOString(), pages, json }));
    summary.push({ site: site.id, pages: pages.length, ok: pages.filter(p => p.status && p.status < 400 && !p.challenged).length, blocked, json: json.length });
    console.log(JSON.stringify(summary.at(-1)));
    await context.close();
  }
  fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 1));
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
