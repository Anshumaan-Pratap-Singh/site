import { body, request, requireOK, SourceError } from "./http.mjs";
import { httpsUrl, plain } from "./listings.mjs";

const pending = (response, jobs, count = jobs.length) => ({
  jobs, count, etag: response.headers.get("etag"), modified: response.headers.get("last-modified"),
});

async function read(url, conditional, fetcher, verify) {
  await verify(url);
  const response = await request(url, { headers: conditional }, fetcher);
  if (response.status === 304) return { response, unchanged: true };
  requireOK(response);
  return { response };
}

async function jsonData(response) {
  const type = response.headers.get("content-type") || "";
  if (!/\bjson\b/i.test(type)) throw new SourceError("format");
  try {
    return JSON.parse(await body(response, 2_000_000));
  } catch (e) {
    if (e instanceof SourceError) throw e;
    throw new SourceError("format");
  }
}

function unique(jobs) {
  if (new Set(jobs.map(j => j.id)).size !== jobs.length) throw new SourceError("duplicate_source_ids");
  return jobs;
}

function greenhouse(data, source) {
  if (!Array.isArray(data?.jobs) || data.jobs.length !== data.meta?.total) throw new SourceError("incomplete_snapshot");
  const token = source.id.split(":")[1];
  return unique(data.jobs.filter(row => row.internal_job_id !== null).map(row => {
    if (!Number.isSafeInteger(row.id) || typeof row.title !== "string" || typeof row.content !== "string") throw new SourceError("format");
    const hosted = `${new URL(source.evidence).origin}/${token}/jobs/${row.id}`;
    const custom = source.applyOrigin && httpsUrl(row.absolute_url, source.applyOrigin, [source.applyOrigin]);
    const url = custom && new URL(custom).pathname.startsWith(source.applyPath) && new URL(custom).pathname.split("/").filter(Boolean).length >= 5 ? custom : hosted;
    return { id: String(row.id), title: row.title, state: "open", description: row.content, locations: row.location?.name,
      deadline: row.application_deadline, url };
  }));
}

function lever(data, source) {
  if (!Array.isArray(data)) throw new SourceError("format");
  return data.map(row => {
    if (!/^[\da-f-]{36}$/i.test(row.id || "") || typeof row.text !== "string" || typeof row.descriptionPlain !== "string") throw new SourceError("format");
    const origin = new URL(source.evidence).origin;
    const token = source.id.split(":")[1];
    return { id: row.id, title: row.text, state: "open", description: [row.descriptionPlain,
      ...(Array.isArray(row.lists) ? row.lists.map(list => list?.content) : []), row.additionalPlain].filter(Boolean).join(" "),
      locations: row.categories?.allLocations || row.categories?.location,
      url: `${origin}/${token}/${row.id}/apply` };
  });
}

function ashby(data, source) {
  if (!Array.isArray(data?.jobs)) throw new SourceError("format");
  return unique(data.jobs.filter(row => row.isListed !== false).map(row => {
    const url = httpsUrl(row.applyUrl, source.evidence, ["https://jobs.ashbyhq.com"]);
    const expected = "/" + source.id.split(":")[1].toLowerCase() + "/";
    const path = url && new URL(url).pathname;
    const id = path?.split("/")[2];
    if (!path?.toLowerCase().startsWith(expected) || !/^[\da-f-]{36}$/i.test(id || "") ||
        !path.endsWith("/application") || typeof row.title !== "string" || typeof row.descriptionPlain !== "string") throw new SourceError("format");
    return { id, title: row.title, state: "open", description: row.descriptionPlain,
      locations: [row.location, ...(row.secondaryLocations || []).map(loc => loc.location)], url };
  }));
}

function workable(data, source) {
  if (!Array.isArray(data?.jobs)) throw new SourceError("format");
  return unique(data.jobs.map(row => {
    if (!/^[a-z0-9]{8,16}$/i.test(row.shortcode || "") || typeof row.title !== "string" ||
      typeof row.description !== "string") throw new SourceError("format");
    const url = `${source.evidence}/j/${row.shortcode}`;
    const location = row.location;
    return { id: row.shortcode, title: row.title, state: "open",
      description: [row.description, row.requirements].filter(Boolean).join(" "),
      locations: [location?.city, location?.country].filter(Boolean).join(", "), url };
  }));
}

async function smartRecruiters(source, cursor, fetcher, verify) {
  const url = new URL(source.url), offset = Number.isSafeInteger(cursor) ? cursor : 0, limit = 8;
  url.searchParams.set("q", "internship");
  url.searchParams.set("country", "gb");
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("offset", String(offset));
  const { response } = await read(url, {}, fetcher, verify);
  const data = await jsonData(response);
  if (!Array.isArray(data?.content) || data.content.length > limit || !Number.isSafeInteger(data.totalFound)) throw new SourceError("format");
  const jobs = [];
  for (const row of data.content) {
    if (!/^[a-z0-9-]{1,75}$/i.test(row.id || "")) throw new SourceError("format");
    const target = new URL(source.url + "/" + row.id);
    const detail = await read(target, {}, fetcher, verify);
    const ad = await jsonData(detail.response);
    const apply = httpsUrl(ad.postingUrl || ad.applyUrl, source.evidence, ["https://jobs.smartrecruiters.com", "https://www.smartrecruiters.com"]);
    const tenant = source.id.split(":")[1].toLowerCase();
    if (typeof ad.name !== "string" || !ad.jobAd?.sections || !apply ||
        !new URL(apply).pathname.toLowerCase().startsWith("/" + tenant + "/")) throw new SourceError("format");
    jobs.push({ id: row.id, title: ad.name, state: "open",
      description: Object.values(ad.jobAd.sections).map(section => section?.text).filter(Boolean).join(" "),
      locations: [ad.location?.city, ad.location?.region, ad.location?.country].filter(Boolean).join(", "), url: apply });
  }
  return { jobs: unique(jobs), count: data.totalFound, cursor: offset + limit < data.totalFound ? offset + limit : 0 };
}

export function deshawCampus(html) {
  const heading = /<h[2-6]\b[^>]*>\s*(?:<[^>]{1,150}>\s*){0,3}(?:London\s+)?Insight Programme\s*(?:<\/[^>]{1,150}>\s*){1,4}/i;
  const match = heading.exec(html);
  if (!match) throw new SourceError("format");
  const rest = html.slice(match.index + match[0].length, match.index + 6500);
  const section = rest.split(/<h[1-6]\b/i)[0];
  const text = plain(section, 3500);
  const programmeDate = text.match(/\bInsight Programme on (\d{1,2} [A-Za-z]+ (20\d{2}))\b/i);
  const programYear = programmeDate?.[2];
  const urls = [...section.matchAll(/<a\b[^>]*\bhref\s*=\s*(["'])([^"']+)\1/gi)]
    .map(([, , href]) => httpsUrl(href, "https://campus.deshaw.com/", ["https://apply.deshaw.com"]))
    .filter(url => url && /^\/programs\/[a-z0-9/-]+$/i.test(new URL(url).pathname) && !new URL(url).search);
  if (!programYear || !urls.length) {
    // An evergreen closed message without a named cycle is insufficient closure evidence.
    throw new SourceError(/applications (?:are |have )?(?:currently )?closed/i.test(text) ? "campus_cycle_unconfirmed" : "format");
  }
  const eligibility = /(?:undergraduate|master.s).*UK or European.*graduat\w* in (20\d{2})/i.exec(text)?.[1];
  return [{
    id: "london-insight-" + programYear,
    title: "London Insight Programme " + programYear,
    description: text, url: urls[0], locations: ["London"], programmeDate: programmeDate[1],
    deadlineYear: /\b4 January\b/.test(text) && programYear === "2027" ? programYear : undefined,
    eligibility: eligibility ? `Full-time undergraduates or master’s students at a UK or European institution graduating in ${eligibility}.` : undefined,
    legacyKeys: programYear === "2027" ? ["trk:D. E. Shaw|Insight Programme (London)"] : [],
  }];
}

export async function snapshot(source, validators, fetcher, verify) {
  const url = new URL(source.url);
  if (source.adapter === "smartrecruiters") return smartRecruiters(source, validators.cursor, fetcher, verify);
  const conditional = Object.fromEntries([
    ["if-none-match", validators.etag], ["if-modified-since", validators.modified],
  ].filter(([, value]) => value));
  if (source.adapter === "lever") {
    const jobs = [];
    for (let skip = 0; skip <= 200; skip += 100) {
      url.searchParams.set("mode", "json");
      url.searchParams.set("limit", "100");
      url.searchParams.set("skip", String(skip));
      // A first-page 304 cannot validate subsequent pages.
      const { response } = await read(url, {}, fetcher, verify);
      const page = lever(await jsonData(response), source);
      jobs.push(...page);
      if (page.length < 100) return { jobs: unique(jobs), count: jobs.length };
    }
    throw new SourceError("page_limit");
  }
  const { response, unchanged } = await read(url, conditional, fetcher, verify);
  if (unchanged) {
    if (!Object.keys(conditional).length) throw new SourceError("format");
    return { unchanged };
  }
  if (source.adapter === "deshaw-campus") {
    if (!response.headers.get("content-type")?.includes("text/html")) throw new SourceError("format");
    return pending(response, deshawCampus(await body(response, 500_000)));
  }
  const data = await jsonData(response);
  if (source.adapter === "greenhouse") return pending(response, greenhouse(data, source), data.meta.total);
  if (source.adapter === "ashby") return pending(response, ashby(data, source));
  if (source.adapter === "workable") return pending(response, workable(data, source));
  throw new SourceError("unknown_adapter");
}
