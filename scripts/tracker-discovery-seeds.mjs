// Builds tracker/discovery-seeds.json: first-party careers pages per registered firm.
// Inputs are the reviewed firm registry and the 2 December individual firm research.
// Only HTTPS pages on the employer's own registrable domain are kept, so discovery
// starts from pages the employer controls.
import { readFileSync, writeFileSync } from "node:fs";
import { registrable } from "../tracker/platforms.mjs";

const firms = JSON.parse(readFileSync(new URL("../tracker/firms.json", import.meta.url)));
const research = JSON.parse(readFileSync(new URL("../tracker/firm-coverage-research-2026-12-02.json", import.meta.url)));
const leads = new Map(research.map(entry => [entry.id, entry.officialLeads || []]));
const careerish = /career|job|student|graduate|early|campus|join|vacanc|intern|opportunit|work-with|people/i;
const seeds = {};
for (const firm of firms) {
  let home;
  try { home = new URL(firm.website); } catch { continue; }
  const domain = registrable(home.hostname);
  const pages = [];
  const add = raw => {
    try {
      const url = new URL(raw);
      if (url.protocol !== "https:" || url.port || url.username) return;
      if (registrable(url.hostname) !== domain) return;
      for (const key of [...url.searchParams.keys()]) if (/^(?:utm_|source$|gh_src)/i.test(key)) url.searchParams.delete(key);
      url.hash = "";
      if (!pages.includes(url.href)) pages.push(url.href);
    } catch {}
  };
  for (const lead of leads.get(firm.id) || []) if (careerish.test(lead)) add(lead);
  for (const portal of firm.portals || []) if (portal.platform === "custom" && careerish.test(portal.url)) add(portal.url);
  add(new URL("/careers", home).href);
  seeds[firm.id] = pages.slice(0, 4);
}
writeFileSync(new URL("../tracker/discovery-seeds.json", import.meta.url), JSON.stringify(seeds) + "\n");
const counts = Object.values(seeds).map(v => v.length);
console.log(`${Object.keys(seeds).length} firms, ${counts.reduce((a, b) => a + b, 0)} seed pages, ${counts.filter(n => n === 0).length} without seeds`);
