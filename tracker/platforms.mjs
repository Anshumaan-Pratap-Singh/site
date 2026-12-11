// Additional applicant tracking system adapters.
//
// Every adapter reads only public, unauthenticated candidate-facing endpoints that the
// employer's own careers site uses. Each request still passes through verify(), which
// enforces the origin lease, robots.txt and crawl delay. Any 401/403, robots refusal or
// unexpected redirect fails closed and pauses the route; nothing here retries around
// an access control.
//
// Snapshot result contract (consumed by ingestion.checkSource):
//   jobs        rows to normalise and store (title, description, url, locations ...)
//   count       number of postings the source reported for the scanned scope
//   presentIds  every posting ID seen in this scan (used for absence detection)
//   complete    true only when every query in the scope was paged to the end
//   partial     true when absence must not be inferred from this scan
//   more        true when detail retrieval was deferred to a later run
//   metadata    JSON string persisted between runs (detail cache)
import { body, SourceError } from "./http.mjs";
import { jsonData, read, unique } from "./adapters.mjs";
import { httpsUrl, plain } from "./listings.mjs";
import { isCompetition } from "./taxonomy.mjs";

const day = 86_400_000;
export const promisingTitle = /intern|summer|spring|insight|discover|explor|open day|taster|campus|student|programme|program|academy|early career/i;
const relevantTitle = title => promisingTitle.test(title) || isCompetition(title);

// ---------------------------------------------------------------------------
// Route parsing: public careers URL -> adapter configuration. Used by the static
// registry (firms.json portals) and by autonomous discovery.
// ---------------------------------------------------------------------------
const slug = /^[a-z0-9][a-z0-9_.-]{0,80}$/i;
const locale = /^[a-z]{2}(?:-[A-Z]{2})?$/;

export function portalRoute(raw, hint = null) {
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);
  // Workday: tenant.wdN.myworkdayjobs.com/[locale/]site[/...]
  let m = host.match(/^([a-z0-9-]+)\.(wd\d{1,3})\.myworkdayjobs\.com$/);
  if (m) {
    const rest = locale.test(parts[0] || "") ? parts.slice(1) : parts;
    const site = rest[0];
    if (!site || !slug.test(site) || ["wday", "job", "details"].includes(site.toLowerCase())) return null;
    return { platform: "workday", token: `${m[1]}.${site}`, evidence: `https://${host}/${site}`,
      url: `https://${host}/wday/cxs/${m[1]}/${site}/jobs` };
  }
  // Workday (alternate host): wdN.myworkdaysite.com/[locale/]recruiting/tenant/site
  m = host.match(/^(wd\d{1,3})\.myworkdaysite\.com$/);
  if (m) {
    const rest = locale.test(parts[0] || "") ? parts.slice(1) : parts;
    if (rest[0] !== "recruiting" || !slug.test(rest[1] || "") || !slug.test(rest[2] || "")) return null;
    return { platform: "workday", token: `${rest[1]}.${rest[2]}`, evidence: `https://${host}/recruiting/${rest[1]}/${rest[2]}`,
      url: `https://${host}/wday/cxs/${rest[1]}/${rest[2]}/jobs` };
  }
  // Oracle Recruiting Cloud candidate experience
  if (/^[a-z0-9-]+\.fa(?:\.[a-z0-9-]+)?\.oraclecloud\.com$/.test(host)) {
    const i = parts.indexOf("sites");
    const site = i >= 0 ? parts[i + 1] : null;
    if (parts[0] !== "hcmUI" || !site || !slug.test(site)) return null;
    return { platform: "oracle", token: `${host.split(".")[0]}.${site}`,
      evidence: `https://${host}/hcmUI/CandidateExperience/en/sites/${site}/jobs`,
      url: `https://${host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions`, site };
  }
  // Eightfold: careers hosted on an employer subdomain or *.eightfold.ai
  if (host.endsWith(".eightfold.ai") || hint === "eightfold") {
    const domain = url.searchParams.get("domain") || (host.endsWith(".eightfold.ai") ? null : registrable(host));
    if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return null;
    return { platform: "eightfold", token: `${host.split(".")[0]}.${domain}`, evidence: `https://${host}/careers`,
      url: `https://${host}/api/apply/v2/jobs`, domain };
  }
  m = host.match(/^([a-z0-9-]+)\.recruitee\.com$/);
  if (m && m[1] !== "www" && m[1] !== "api") return { platform: "recruitee", token: m[1], evidence: `https://${host}/`, url: `https://${host}/api/offers/` };
  m = host.match(/^([a-z0-9-]+)\.breezy\.hr$/);
  if (m && m[1] !== "www" && m[1] !== "app") return { platform: "breezy", token: m[1], evidence: `https://${host}/`, url: `https://${host}/json` };
  m = host.match(/^([a-z0-9-]+)\.pinpointhq\.com$/);
  if (m && m[1] !== "www") return { platform: "pinpoint", token: m[1], evidence: `https://${host}/`, url: `https://${host}/postings.json` };
  m = host.match(/^([a-z0-9-]+)\.jobs\.personio\.(de|com)$/);
  if (m) return { platform: "personio", token: m[1], evidence: `https://${host}/`, url: `https://${host}/xml` };
  if (host === "apply.workable.com" && slug.test(parts[0] || "") && parts[0] !== "j" && parts[0] !== "api")
    return { platform: "workable", token: parts[0].toLowerCase(), evidence: `https://apply.workable.com/${parts[0].toLowerCase()}`,
      url: `https://apply.workable.com/api/v1/widget/accounts/${parts[0].toLowerCase()}?details=true` };
  if (["boards.greenhouse.io", "job-boards.greenhouse.io", "job-boards.eu.greenhouse.io"].includes(host)) {
    const token = parts[0] === "embed" ? url.searchParams.get("for") : parts[0];
    if (!token || !slug.test(token)) return null;
    const eu = host.includes(".eu.");
    return { platform: eu ? "greenhouse-eu" : "greenhouse", token: token.toLowerCase(),
      evidence: `https://job-boards.${eu ? "eu." : ""}greenhouse.io/${token.toLowerCase()}`,
      url: `https://boards-api.${eu ? "eu." : ""}greenhouse.io/v1/boards/${token.toLowerCase()}/jobs?content=true` };
  }
  if (["jobs.lever.co", "jobs.eu.lever.co"].includes(host) && slug.test(parts[0] || "")) {
    const eu = host.includes(".eu.");
    return { platform: eu ? "lever-eu" : "lever", token: parts[0].toLowerCase(), evidence: `https://${host}/${parts[0].toLowerCase()}`,
      url: `https://api.${eu ? "eu." : ""}lever.co/v0/postings/${parts[0].toLowerCase()}` };
  }
  if (host === "jobs.ashbyhq.com" && slug.test(parts[0] || ""))
    return { platform: "ashby", token: parts[0].toLowerCase(), evidence: `https://jobs.ashbyhq.com/${parts[0].toLowerCase()}`,
      url: `https://api.ashbyhq.com/posting-api/job-board/${parts[0].toLowerCase()}` };
  if (/^(?:careers|jobs)\.smartrecruiters\.com$/.test(host) && slug.test(parts[0] || ""))
    return { platform: "smartrecruiters", token: parts[0], evidence: `https://careers.smartrecruiters.com/${parts[0]}`,
      url: `https://api.smartrecruiters.com/v1/companies/${parts[0]}/postings` };
  return null;
}

// Platforms seen on careers pages for which no compliant adapter exists. Discovery
// records them so the coverage gap is explicit rather than silent.
export function unsupportedPlatform(raw) {
  let host;
  try { host = new URL(raw).hostname.toLowerCase(); } catch { return null; }
  if (/(?:^|\.)tal\.net$/.test(host) || /oleeo/.test(host)) return "oleeo";
  if (/(?:^|\.)icims\.com$/.test(host)) return "icims";
  if (/(?:^|\.)avature\.net$/.test(host)) return "avature";
  if (/successfactors\.(?:com|eu)$|(?:^|\.)sapsf\.(?:com|eu)$|jobs\.sap\.com$/.test(host)) return "successfactors";
  if (/(?:^|\.)taleo\.net$/.test(host)) return "taleo";
  if (/(?:^|\.)teamtailor\.com$/.test(host)) return "teamtailor";
  if (/(?:^|\.)jobvite\.com$/.test(host)) return "jobvite";
  if (/(?:^|\.)phenompeople\.com$/.test(host)) return "phenom";
  if (/(?:^|\.)pageuppeople\.com$/.test(host)) return "pageup";
  if (/(?:^|\.)dayforcehcm\.com$/.test(host)) return "dayforce";
  if (/(?:^|\.)(?:ultipro|ukg)\.com$/.test(host)) return "ukg";
  if (/(?:^|\.)tribepad\.com$/.test(host)) return "tribepad";
  if (/(?:^|\.)jobylon\.com$/.test(host)) return "jobylon";
  if (/(?:^|\.)comeet\.(?:co|com)$/.test(host)) return "comeet";
  if (/(?:^|\.)bamboohr\.com$/.test(host)) return "bamboohr";
  if (/(?:^|\.)applytojob\.com$/.test(host)) return "jazzhr";
  if (/(?:^|\.)hirebridge\.com$/.test(host)) return "hirebridge";
  if (/(?:^|\.)peoplefluent\.com$/.test(host)) return "peoplefluent";
  return null;
}

// Approximate registrable domain. Two-label public suffixes used by employers in
// the registry are listed explicitly; this is identity evidence, not a security check.
const twoLabelSuffixes = new Set(["co.uk", "org.uk", "ac.uk", "com.au", "com.sg", "com.hk", "co.jp", "co.in", "com.br", "co.za"]);
export function registrable(host) {
  const labels = String(host).toLowerCase().replace(/\.$/, "").split(".");
  if (labels.length < 2) return null;
  const tail = labels.slice(-2).join(".");
  return twoLabelSuffixes.has(tail) && labels.length >= 3 ? labels.slice(-3).join(".") : tail;
}

// ---------------------------------------------------------------------------
// Shared list-then-detail engine with a persisted detail cache.
// ---------------------------------------------------------------------------
async function listThenDetail(source, validators, ctx, { list, detail, detailBudget = 5, refreshDays = 7 }) {
  const previous = validators.metadata ? safeJson(validators.metadata) : {};
  const cache = new Map((previous.rows || []).map(row => [row.id, row]));
  const { postings, complete, count, rateLimited: listLimited } = await list();
  let rateLimited = listLimited || null;
  const present = [];
  const seen = new Set();
  for (const posting of postings) {
    if (seen.has(posting.id)) continue; // the same posting can match several queries
    seen.add(posting.id);
    present.push(posting);
  }
  const checkedAt = validators.checkedAt || Date.now();
  const relevant = present.filter(posting => relevantTitle(posting.title));
  const due = relevant.filter(posting => {
    const cached = cache.get(posting.id);
    return !cached?.detail || cached.title !== posting.title || cached.checked < checkedAt - refreshDays * day;
  }).sort((a, b) => (cache.get(a.id)?.checked || 0) - (cache.get(b.id)?.checked || 0) || String(a.id).localeCompare(String(b.id)));
  for (const posting of rateLimited ? [] : due.slice(0, detailBudget)) {
    let info;
    // A rate-limited platform (Workday answers bot challenges as 429) can refuse part-way through.
    // Keep the listing and the details already cached instead of discarding the whole check.
    try { info = await detail(posting); }
    catch (e) { if (e?.code !== "rate_limit") throw e; rateLimited = e; break; }
    cache.set(posting.id, { id: posting.id, title: posting.title, checked: checkedAt, detail: info });
  }
  const rows = relevant.map(posting => cache.get(posting.id)).filter(row => row?.detail);
  if (rows.length > 400) throw new SourceError("candidate_limit");
  const jobs = unique(rows.map(row => ({ id: row.id, ...row.detail })));
  if (rateLimited && !jobs.length) throw rateLimited; // nothing usable: fail as rate limited, as before
  // A partial listing keeps earlier details for postings it did not reach, so they are not fetched again.
  const kept = listLimited ? (previous.rows || []).filter(row => row?.detail && !seen.has(row.id)) : [];
  const metadata = JSON.stringify({ rows: [...rows, ...kept].map(({ id, title, checked, detail: d }) => ({ id, title, checked, detail: d })) });
  if (metadata.length > 900_000) throw new SourceError("candidate_limit");
  return { jobs, count, presentIds: present.map(posting => String(posting.id)), complete: complete && !rateLimited, partial: !complete || !!rateLimited,
    more: due.length > detailBudget || !!rateLimited, metadata, ...(rateLimited ? { rateLimited } : {}) };
}

function safeJson(text) { try { return JSON.parse(text); } catch { return {}; } }
const clip = (value, max = 6000) => plain(typeof value === "string" ? value : "", max);

// ---------------------------------------------------------------------------
// Workday candidate experience (CXS) JSON endpoints.
// ---------------------------------------------------------------------------
const workdayHeaders = { "content-type": "application/json", accept: "application/json" };
export async function workday(source, validators, fetcher, verify) {
  const api = new URL(source.url);
  const base = api.href.replace(/\/jobs$/, "");
  const queries = source.scope?.queries?.length ? source.scope.queries : ["intern", "spring", "insight", "competition"];
  const pageCap = source.scope?.pageCap || 3, size = 20;
  return listThenDetail(source, validators, { fetcher, verify }, {
    detailBudget: source.scope?.detailBudget || 5,
    async list() {
      const postings = [];
      let complete = true, union = 0, rateLimited = null;
      queries: for (const searchText of queries) {
        let total = null;
        for (let page = 0; ; page++) {
          let response;
          try {
            ({ response } = await read(api, {}, fetcher, verify, "board", undefined, {
              method: "POST", headers: workdayHeaders,
              body: JSON.stringify({ appliedFacets: {}, limit: size, offset: page * size, searchText }),
            }));
          } catch (e) {
            // Nothing read yet: let the check fail as rate limited. Otherwise keep what was read.
            if (e?.code !== "rate_limit" || (!postings.length && page === 0 && searchText === queries[0])) throw e;
            rateLimited = e; complete = false; break queries;
          }
          const data = await jsonData(response, 1_000_000);
          if (!Array.isArray(data?.jobPostings) || (page === 0 && !Number.isSafeInteger(data.total))) throw new SourceError("format");
          if (page === 0) total = data.total; // Workday only reports the total on the first page
          for (const row of data.jobPostings) {
            if (typeof row?.title !== "string" || typeof row.externalPath !== "string" || !/^\/job\/[^?#]{1,400}$/.test(row.externalPath))
              throw new SourceError("format");
            postings.push({ id: row.externalPath.split("/").pop().slice(0, 140), title: row.title, path: row.externalPath,
              locations: row.locationsText, posted: row.postedOn });
          }
          const fetched = page * size + data.jobPostings.length;
          if (fetched >= total || data.jobPostings.length < size) break;
          if (page + 1 >= pageCap) { complete = false; break; }
        }
        union += total || 0;
      }
      return { postings: postings.map(p => ({ ...p, id: p.id.replace(/[^\w.:-]/g, "_") })), complete, count: union, ...(rateLimited ? { rateLimited } : {}) };
    },
    async detail(posting) {
      const target = new URL(base + posting.path);
      const { response } = await read(target, {}, fetcher, verify, "detail", undefined, { headers: { accept: "application/json" } });
      const data = await jsonData(response, 600_000);
      const info = data?.jobPostingInfo;
      if (!info || typeof info.title !== "string" || typeof info.jobDescription !== "string") throw new SourceError("format", 0, { phase: "detail" });
      const origin = new URL(source.evidence).origin;
      const url = httpsUrl(info.externalUrl, origin, [origin]) || origin + new URL(source.evidence).pathname + posting.path;
      return { title: info.title, description: clip(info.jobDescription), url,
        locations: [info.location, ...(Array.isArray(info.additionalLocations) ? info.additionalLocations : [])].filter(x => typeof x === "string"),
        postedAt: typeof info.startDate === "string" ? info.startDate : undefined,
        requisition: typeof info.jobReqId === "string" ? info.jobReqId.slice(0, 60) : undefined };
    },
  });
}

// ---------------------------------------------------------------------------
// Oracle Recruiting Cloud candidate experience REST resources.
// ---------------------------------------------------------------------------
export async function oracle(source, validators, fetcher, verify) {
  const api = new URL(source.url), site = source.scope?.site;
  if (!site || !/^[\w.-]{1,80}$/.test(site)) throw new SourceError("format");
  const queries = source.scope?.queries?.length ? source.scope.queries : ["intern", "spring", "insight", "competition"];
  const pageCap = source.scope?.pageCap || 3, size = 25;
  const host = api.origin;
  return listThenDetail(source, validators, { fetcher, verify }, {
    detailBudget: source.scope?.detailBudget || 5,
    async list() {
      const postings = [];
      let complete = true, union = 0;
      for (const keyword of queries) {
        for (let page = 0; ; page++) {
          const target = new URL(api);
          target.search = "";
          target.searchParams.set("onlyData", "true");
          target.searchParams.set("expand", "requisitionList.secondaryLocations");
          target.searchParams.set("finder", `findReqs;siteNumber=${site},limit=${size},offset=${page * size},keyword="${keyword.replace(/["\\,;]/g, "")}",sortBy=POSTING_DATES_DESC`);
          const { response } = await read(target, {}, fetcher, verify);
          const data = await jsonData(response, 1_500_000);
          const block = data?.items?.[0];
          if (!block || !Array.isArray(block.requisitionList) || !Number.isSafeInteger(block.TotalJobsCount)) throw new SourceError("format");
          for (const row of block.requisitionList) {
            if (!/^[\w-]{1,40}$/.test(String(row?.Id || "")) || typeof row.Title !== "string") throw new SourceError("format");
            postings.push({ id: String(row.Id), title: row.Title,
              locations: [row.PrimaryLocation, ...(row.secondaryLocations || []).map(loc => loc?.Name)].filter(Boolean),
              posted: row.PostedDate });
          }
          const fetched = page * size + block.requisitionList.length;
          if (page === 0) union += block.TotalJobsCount;
          if (fetched >= block.TotalJobsCount || block.requisitionList.length < size) break;
          if (page + 1 >= pageCap) { complete = false; break; }
        }
      }
      return { postings, complete, count: union };
    },
    async detail(posting) {
      const target = new URL(host + "/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails");
      target.searchParams.set("expand", "all");
      target.searchParams.set("onlyData", "true");
      target.searchParams.set("finder", `ById;Id="${posting.id}",siteNumber=${site}`);
      const { response } = await read(target, {}, fetcher, verify, "detail");
      const data = await jsonData(response, 800_000);
      const info = data?.items?.[0];
      if (!info || String(info.Id) !== posting.id || typeof info.Title !== "string") throw new SourceError("format", 0, { phase: "detail" });
      const end = typeof info.ExternalPostedEndDate === "string" && /^20\d{2}-\d\d-\d\d/.test(info.ExternalPostedEndDate) ? info.ExternalPostedEndDate : undefined;
      return { title: info.Title,
        description: clip([info.ExternalDescriptionStr, info.ExternalResponsibilitiesStr, info.ExternalQualificationsStr, info.CorporateDescriptionStr].filter(Boolean).join(" ")),
        url: `${host}/hcmUI/CandidateExperience/en/sites/${site}/job/${posting.id}`,
        locations: [info.PrimaryLocation, ...(Array.isArray(info.secondaryLocations) ? info.secondaryLocations.map(loc => loc?.Name) : [])].filter(x => typeof x === "string"),
        // The posting end date is when the employer stops accepting applications on this site.
        ...(end ? { deadline: end, deadlineSource: "posting_end" } : {}),
        postedAt: typeof info.ExternalPostedStartDate === "string" ? info.ExternalPostedStartDate : posting.posted };
    },
  });
}

// ---------------------------------------------------------------------------
// Eightfold career sites.
// ---------------------------------------------------------------------------
export async function eightfold(source, validators, fetcher, verify) {
  const api = new URL(source.url), domain = source.scope?.domain;
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) throw new SourceError("format");
  const queries = source.scope?.queries?.length ? source.scope.queries : [""];
  const pageCap = source.scope?.pageCap || 5, size = 10;
  return listThenDetail(source, validators, { fetcher, verify }, {
    detailBudget: source.scope?.detailBudget || 5,
    async list() {
      const postings = [];
      let complete = true, union = 0;
      for (const query of queries) {
        for (let page = 0; ; page++) {
          const target = new URL(api);
          target.search = "";
          target.searchParams.set("domain", domain);
          target.searchParams.set("start", String(page * size));
          target.searchParams.set("num", String(size));
          if (query) target.searchParams.set("query", query);
          const { response } = await read(target, {}, fetcher, verify);
          const data = await jsonData(response, 1_000_000);
          if (!Array.isArray(data?.positions) || !Number.isSafeInteger(data.count)) throw new SourceError("format");
          for (const row of data.positions) {
            if (!Number.isSafeInteger(row?.id) && !/^\d{1,20}$/.test(String(row?.id))) throw new SourceError("format");
            if (typeof row.name !== "string") throw new SourceError("format");
            postings.push({ id: String(row.id), title: row.name, locations: row.locations || row.location, posted: row.t_create });
          }
          if (page === 0) union += data.count;
          if ((page + 1) * size >= data.count || data.positions.length < size) break;
          if (page + 1 >= pageCap) { complete = false; break; }
        }
      }
      return { postings, complete, count: union };
    },
    async detail(posting) {
      const target = new URL(api.origin + "/api/apply/v2/jobs/" + posting.id);
      target.searchParams.set("domain", domain);
      const { response } = await read(target, {}, fetcher, verify, "detail");
      const data = await jsonData(response, 800_000);
      if (String(data?.id) !== posting.id || typeof data.name !== "string") throw new SourceError("format", 0, { phase: "detail" });
      const origin = api.origin;
      const url = httpsUrl(data.canonicalPositionUrl, origin, [origin]) || `${origin}/careers/job/${posting.id}`;
      return { title: data.name, description: clip(data.job_description), url,
        locations: Array.isArray(data.locations) ? data.locations : data.location,
        postedAt: Number.isSafeInteger(data.t_create) ? new Date(data.t_create * 1000).toISOString() : undefined };
    },
  });
}

// ---------------------------------------------------------------------------
// Employer careers sites (HTML). Used where the employer's own site is reachable
// and robots allow the category and job pages; every request still passes verify().
// ---------------------------------------------------------------------------
async function htmlPage(target, fetcher, verify, phase = "board", limit = 3_000_000, accept = "text/html") {
  const { response } = await read(target, {}, fetcher, verify, phase, undefined, { headers: { accept } });
  return body(response, limit);
}
const decode = text => String(text).replace(/&#x([0-9a-f]{1,6});/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d{1,7});/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const attr = (tag, name) => decode((tag.match(new RegExp(`\\s${name}="([^"]{0,600})"`, "i")) || [])[1] || "") || null;

// JSON-LD JobPosting blocks (Radancy, Wells Fargo and most career-site builders).
export function jobPostingLd(html) {
  const found = [];
  for (const m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]{0,400000}?)<\/script>/gi)) {
    let data; try { data = JSON.parse(m[1].trim()); } catch { continue; }
    for (const item of [data, ...(Array.isArray(data) ? data : []), ...(Array.isArray(data?.["@graph"]) ? data["@graph"] : [])])
      if (item && !Array.isArray(item) && [].concat(item["@type"]).includes("JobPosting")) found.push(item);
  }
  return found[0] || null;
}
function ldLocations(ld) {
  return [].concat(ld?.jobLocation || []).map(place => {
    const a = place?.address || {};
    const parts = [a.addressLocality, a.addressRegion, typeof a.addressCountry === "string" ? a.addressCountry : a.addressCountry?.name]
      .filter(x => typeof x === "string" && x.trim());
    return parts.join(", ");
  }).filter(Boolean).slice(0, 20);
}
const ldDate = value => typeof value === "string" && /^20\d{2}-\d\d-\d\d/.test(value) ? value.slice(0, 10) : undefined;

// A deadline written as a numeric date ("Application Deadline: 01/03/2027"). The site's
// locale decides the order; an ambiguous date with no locale evidence is not used.
export function numericDeadline(text, monthFirst) {
  const m = String(text).match(/\b(?:application deadline|deadline to apply|closing date|applications? close(?:s)?(?: on)?|apply by)\s*(?:is|:)?\s*(\d{1,2})[/.](\d{1,2})[/.](20\d{2})\b/i);
  if (!m) return undefined;
  const [a, b, year] = [Number(m[1]), Number(m[2]), m[3]];
  let month, dayOf;
  if (a > 12 && b <= 12) [dayOf, month] = [a, b];
  else if (b > 12 && a <= 12) [month, dayOf] = [a, b];
  else if (a === b) [month, dayOf] = [a, b];
  else if (monthFirst === true) [month, dayOf] = [a, b];
  else if (monthFirst === false) [dayOf, month] = [a, b];
  else return undefined;
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(dayOf).padStart(2, "0")}`;
  const ms = Date.parse(iso + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === iso ? iso : undefined;
}

// Radancy (TalentBrew) category pages: /category/{slug}/{org}/{category}/{page}.
export async function radancy(source, validators, fetcher, verify) {
  const categories = [source.url, ...(source.scope?.categories || [])];
  const origin = new URL(source.url).origin;
  const pageCap = source.scope?.pageCap || 6;
  const monthFirst = source.scope?.dateOrder === "mdy" ? true : source.scope?.dateOrder === "dmy" ? false : undefined;
  return listThenDetail(source, validators, { fetcher, verify }, {
    detailBudget: source.scope?.detailBudget || 10,
    async list() {
      const postings = [];
      let complete = true, union = 0;
      for (const first of categories) {
        const start = new URL(first);
        if (start.origin !== origin || !/^\/category\/[^/]+\/\d+\/\d+\/1$/.test(start.pathname)) throw new SourceError("format");
        let pages = 1, results = null;
        for (let page = 1; page <= pages; page++) {
          const target = new URL(start.pathname.replace(/\/1$/, "/" + page), origin);
          const html = await htmlPage(target, fetcher, verify);
          if (page === 1) {
            const total = Number((html.match(/data-total-pages="(\d{1,4})"/) || [])[1] || 1);
            results = Number((html.match(/data-total-results="(\d{1,6})"/) || [])[1] ?? NaN);
            union += results || 0;
            pages = Math.min(total, pageCap);
            if (total > pageCap) complete = false;
          }
          let found = 0;
          for (const m of html.matchAll(/<a\b([^>]{0,800})>/gi)) {
            const href = attr(m[1], "href"), id = attr(m[1], "data-job-id");
            if (!href || !id || !/^\d{1,20}$/.test(id) || !/^\/job\/[^?#"]{1,400}\/\d{1,20}$/.test(href)) continue;
            const start = m.index + m[0].length, close = html.indexOf("</a>", start);
            if (close < 0 || close - start > 1500) continue;
            const title = plain(decode(html.slice(start, close)), 300);
            if (!title) continue;
            const after = html.slice(close + 4, close + 1504);
            const location = plain(decode((after.match(/class="[^"]*job-location[^"]*"[^>]*>([\s\S]{0,300}?)</i) || [])[1] || ""), 200);
            postings.push({ id, title, path: href, locations: location || undefined });
            found++;
          }
          // An empty category says so (data-total-results="0"); anything else without postings is a format change.
          if (!found && results !== 0) throw new SourceError("format", 0, { page: target.pathname });
        }
      }
      return { postings, complete, count: union };
    },
    async detail(posting) {
      const url = origin + posting.path;
      const html = await htmlPage(new URL(url), fetcher, verify, "detail");
      const ld = jobPostingLd(html);
      if (!ld || typeof ld.title !== "string") throw new SourceError("format", 0, { phase: "detail" });
      const description = clip(decode(ld.description || ""));
      const stated = numericDeadline(description, monthFirst);
      const deadline = stated || ldDate(ld.validThrough);
      const locations = ldLocations(ld);
      return { title: decode(ld.title), description, url, locations: locations.length ? locations : posting.locations,
        postedAt: ldDate(ld.datePosted), ...(deadline ? { deadline, deadlineSource: stated ? "stated" : "posting_end" } : {}),
        requisition: typeof ld.identifier === "string" ? ld.identifier.slice(0, 60) : typeof ld.identifier?.value === "string" ? ld.identifier.value.slice(0, 60) : undefined };
    },
  });
}

// Phenom career sites embed their data as `phApp.ddo = {...}` in each page.
export function phenomData(html) {
  const at = html.indexOf("phApp.ddo = ");
  if (at < 0) return null;
  const text = html.slice(at + 12, at + 12 + 3_000_000);
  let depth = 0, quoted = false, escaped = false, end = -1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (escaped) escaped = false; else if (c === "\\") escaped = true; else if (c === '"') quoted = false; continue; }
    if (c === '"') quoted = true;
    else if (c === "{") depth++;
    else if (c === "}") { depth--; if (!depth) { end = i; break; } }
    if (i === 0 && c !== "{") return null;
  }
  if (end < 0) return null;
  try { return JSON.parse(text.slice(0, end + 1)); } catch { return null; }
}
const phenomPlace = job => [job?.cityStateCountry, ...(Array.isArray(job?.multi_location) ? job.multi_location : [])]
  .map(place => typeof place === "string" ? place : place?.cityStateCountry || place?.location)
  .filter(place => typeof place === "string" && place.trim()).slice(0, 10);

export async function phenom(source, validators, fetcher, verify) {
  const start = new URL(source.url);
  const site = start.pathname.match(/^(\/[a-z]{2,8}\/[a-z]{2})\/c\/[\w-]{1,120}$/i);
  if (!site) throw new SourceError("format");
  const base = start.origin + site[1];
  const pageCap = source.scope?.pageCap || 6, size = 10;
  return listThenDetail(source, validators, { fetcher, verify }, {
    detailBudget: source.scope?.detailBudget || 10,
    async list() {
      const postings = [];
      let complete = true, total = 0;
      for (let page = 0; ; page++) {
        const target = new URL(start);
        if (page) { target.searchParams.set("from", String(page * size)); target.searchParams.set("s", "1"); }
        let html;
        // Some Phenom sites disallow the paging parameter in robots.txt; keep the first page then.
        try { html = await htmlPage(target, fetcher, verify); }
        catch (e) { if (page && e?.code === "robots_disallowed") { complete = false; break; } throw e; }
        const search = phenomData(html)?.eagerLoadRefineSearch;
        const jobs = search?.data?.jobs;
        if (!Array.isArray(jobs) || !Number.isSafeInteger(search.totalHits)) throw new SourceError("format");
        if (!page) total = search.totalHits;
        for (const job of jobs) {
          if (typeof job?.title !== "string" || !/^[\w-]{4,120}$/.test(job.jobSeqNo || "")) throw new SourceError("format");
          postings.push({ id: job.jobSeqNo, title: job.title, posted: job.postedDate, locations: phenomPlace(job) });
        }
        if ((page + 1) * size >= total || jobs.length < size) break;
        if (page + 1 >= pageCap) { complete = false; break; }
      }
      return { postings, complete, count: total };
    },
    async detail(posting) {
      const url = `${base}/job/${posting.id}`;
      const html = await htmlPage(new URL(url), fetcher, verify, "detail");
      const job = phenomData(html)?.jobDetail?.data?.job;
      if (!job || typeof job.title !== "string" || job.jobSeqNo !== posting.id) throw new SourceError("format", 0, { phase: "detail" });
      const description = clip(decode(job.description || ""));
      // Explicit closing dates: BMO `endDate`, RBC `postingEndDate`; a deadline stated in the text wins.
      const stated = numericDeadline(description, /_US$/.test(job.locale || "") ? true : /_(?:GB|IE|IN|AU|SG|HK|GLOBAL)$/.test(job.locale || "") ? false : undefined);
      const end = [job.endDate, job.postingEndDate, job.applyByDate].map(ldDate).find(Boolean);
      const deadline = stated || end;
      const locations = phenomPlace(job);
      return { title: job.title, description, url, locations: locations.length ? locations : posting.locations,
        postedAt: ldDate(job.postedDate) || ldDate(posting.posted),
        ...(deadline ? { deadline, deadlineSource: stated ? "stated" : "posting_end" } : {}),
        requisition: typeof job.reqId === "string" ? job.reqId.slice(0, 60) : undefined };
    },
  });
}

// Wells Fargo careers: the sitemap lists every posting; each job page carries JSON-LD.
export async function wellsfargo(source, validators, fetcher, verify) {
  const sitemap = new URL(source.url), origin = sitemap.origin;
  return listThenDetail(source, validators, { fetcher, verify }, {
    detailBudget: source.scope?.detailBudget || 10,
    async list() {
      const xml = await htmlPage(sitemap, fetcher, verify, "board", 6_000_000, "application/xml,text/xml;q=0.9,*/*;q=0.5");
      const postings = [];
      let count = 0;
      for (const m of xml.matchAll(/<loc>\s*([^<\s]{1,500})\s*<\/loc>/g)) {
        const loc = decode(m[1]);
        const path = loc.startsWith(origin + "/") ? loc.slice(origin.length) : null;
        const job = path?.match(/^\/en\/jobs\/(r-\d{1,12})\/([a-z0-9-]{1,200})\/?$/i);
        if (!job) continue;
        count++;
        // Thousands of postings: only early-careers slugs are read further.
        if (!/(?:^|-)(?:intern|internship|summer|early-careers|insight|spring|student|campus|analyst-program)(?:-|$)/i.test(job[2])) continue;
        postings.push({ id: job[1].toUpperCase(), title: job[2].replace(/-/g, " "), path });
      }
      if (!count) throw new SourceError("format");
      return { postings, complete: true, count };
    },
    async detail(posting) {
      const url = origin + posting.path;
      const html = await htmlPage(new URL(url), fetcher, verify, "detail");
      const ld = jobPostingLd(html);
      if (!ld || typeof ld.title !== "string") throw new SourceError("format", 0, { phase: "detail" });
      const description = clip(decode(ld.description || ""));
      const stated = numericDeadline(description, true);
      const deadline = stated || ldDate(ld.validThrough);
      const locations = ldLocations(ld);
      return { title: decode(ld.title), description, url, locations,
        postedAt: ldDate(ld.datePosted), ...(deadline ? { deadline, deadlineSource: stated ? "stated" : "posting_end" } : {}),
        requisition: posting.id };
    },
  });
}

// ---------------------------------------------------------------------------
// Single-response public boards.
// ---------------------------------------------------------------------------

// Some boards list one posting several times, once per location (seen live on
// Workable, 4 Dec 2026). Merge repeats of the same ID into one row with every
// location instead of rejecting the board.
export function mergeRepeats(rows) {
  const byId = new Map();
  for (const row of rows) {
    const seen = byId.get(row.id);
    if (!seen) { byId.set(row.id, { ...row, locations: [...(row.locations || [])] }); continue; }
    for (const loc of row.locations || []) if (loc && !seen.locations.includes(loc)) seen.locations.push(loc);
    if (!seen.description && row.description) seen.description = row.description;
  }
  return [...byId.values()];
}
export function recruitee(data, source) {
  if (!Array.isArray(data?.offers)) throw new SourceError("format");
  const origin = new URL(source.evidence).origin;
  return unique(mergeRepeats(data.offers.filter(row => !row.status || row.status === "published").map(row => {
    if (!Number.isSafeInteger(row?.id) || typeof row.title !== "string") throw new SourceError("format");
    const url = httpsUrl(row.careers_url, origin, [origin]) || `${origin}/o/${String(row.slug || row.id).replace(/[^\w-]/g, "")}`;
    return { id: String(row.id), title: row.title, description: clip([row.description, row.requirements].filter(Boolean).join(" ")),
      locations: [row.location || [row.city, row.country].filter(Boolean).join(", ")], url,
      postedAt: row.published_at, ...(typeof row.close_at === "string" ? { deadline: row.close_at } : {}) };
  })));
}

export function breezy(data, source) {
  if (!Array.isArray(data)) throw new SourceError("format");
  const origin = new URL(source.evidence).origin;
  return unique(mergeRepeats(data.map(row => {
    if (typeof row?.id !== "string" || !/^[\w-]{4,60}$/.test(row.id) || typeof row.name !== "string") throw new SourceError("format");
    const url = httpsUrl(row.url, origin, [origin]) || `${origin}/p/${row.id}`;
    return { id: row.id, title: row.name, description: clip(row.description || ""),
      locations: [row.location?.name || [row.location?.city, row.location?.country?.name].filter(Boolean).join(", ")], url,
      postedAt: row.published_date };
  })));
}

export function pinpoint(data, source) {
  if (!Array.isArray(data?.data)) throw new SourceError("format");
  const origin = new URL(source.evidence).origin;
  return unique(mergeRepeats(data.data.map(row => {
    if (!/^\d{1,20}$/.test(String(row?.id)) || typeof row.title !== "string") throw new SourceError("format");
    const url = httpsUrl(row.url, origin, [origin]) || `${origin}/postings/${row.id}`;
    return { id: String(row.id), title: row.title, description: clip([row.description, row.key_responsibilities, row.skills_knowledge_expertise].filter(Boolean).join(" ")),
      locations: [row.location?.name || row.location?.city], url,
      ...(typeof row.deadline_at === "string" ? { deadline: row.deadline_at } : {}) };
  })));
}

const xmlText = (block, tag) => {
  const m = block.match(new RegExp(`<${tag}>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))\\s*</${tag}>`));
  return m ? (m[1] ?? m[2] ?? "").trim() : "";
};
export function personio(xml, source) {
  if (typeof xml !== "string" || !/<workzag-jobs[\s>]/.test(xml)) throw new SourceError("format");
  const origin = new URL(source.evidence).origin;
  const rows = [...xml.matchAll(/<position>([\s\S]*?)<\/position>/g)].slice(0, 2000).map(([, block]) => {
    const id = xmlText(block, "id"), title = plain(xmlText(block, "name"), 220);
    if (!/^\d{1,15}$/.test(id) || !title) throw new SourceError("format");
    const description = [...block.matchAll(/<jobDescription>([\s\S]*?)<\/jobDescription>/g)].map(([, d]) => xmlText(d, "value")).join(" ");
    return { id, title, description: clip(description), locations: [xmlText(block, "office")], url: `${origin}/job/${id}`,
      postedAt: xmlText(block, "createdAt") || undefined };
  });
  return unique(mergeRepeats(rows));
}

export function workableWidget(data, source) {
  if (!Array.isArray(data?.jobs)) throw new SourceError("format");
  return unique(mergeRepeats(data.jobs.map(row => {
    if (!/^[a-z0-9]{6,16}$/i.test(row?.shortcode || "") || typeof row.title !== "string") throw new SourceError("format");
    const locs = Array.isArray(row.locations) && row.locations.length ? row.locations.filter(l => !l?.hidden).map(l => [l.city, l.country].filter(Boolean).join(", "))
      : [[row.city, row.country].filter(Boolean).join(", ")];
    return { id: row.shortcode, title: row.title, description: clip([row.description, row.requirements].filter(Boolean).join(" ")),
      locations: locs, url: `${source.evidence}/j/${row.shortcode}`, postedAt: row.published_on || row.created_at };
  })));
}

export async function singleResponse(source, conditional, fetcher, verify) {
  const { response, unchanged } = await read(new URL(source.url), conditional, fetcher, verify);
  if (unchanged) return { unchanged: true };
  const meta = { etag: response.headers.get("etag"), modified: response.headers.get("last-modified") };
  let jobs;
  if (source.adapter === "personio") {
    if (!/\bxml\b/i.test(response.headers.get("content-type") || "")) throw new SourceError("format");
    jobs = personio(await body(response, 3_000_000), source);
  } else {
    const data = await jsonData(response, 3_000_000);
    jobs = source.adapter === "recruitee" ? recruitee(data, source) : source.adapter === "breezy" ? breezy(data, source) :
      source.adapter === "pinpoint" ? pinpoint(data, source) : workableWidget(data, source);
  }
  return { jobs, count: jobs.length, ...meta };
}

export const listDetailAdapters = { workday, oracle, eightfold, radancy, phenom, wellsfargo };
export const singleAdapters = new Set(["recruitee", "breezy", "pinpoint", "personio", "workable"]);
