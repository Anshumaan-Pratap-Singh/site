import { body, request, requireOK, SourceError, safeTarget } from "./http.mjs";
import { hrtSummer, gResearchSummer, citadelDiscover, optiverFutureFocus, competitionPage, publisherCandidates } from "./publisher-programmes.mjs";
import { janeStreetProgram } from "./jane-street.mjs";
import { httpsUrl, plain } from "./listings.mjs";
import { listDetailAdapters, singleAdapters, singleResponse } from "./platforms.mjs";

const pending = (response, jobs, count = jobs.length) => ({
  jobs, count, etag: response.headers.get("etag"), modified: response.headers.get("last-modified"),
});

export async function read(url, conditional, fetcher, verify, phase = "board", redirectAllowed, options = {}) {
  let target = safeTarget(url);
  const visited = new Set();
  for (let hops = 0; ; hops++) {
    if (visited.has(target.href)) throw new SourceError("redirect_loop", 0, { phase });
    visited.add(target.href);
    await verify(target);
    const response = await request(target, { headers: { ...(hops ? {} : conditional), ...options.headers },
      phase, method: options.method, body: options.body }, fetcher);
    if (response.status === 304) return { response, unchanged: true, target:target.href };
    if (![301, 302, 303, 307, 308].includes(response.status)) {
      requireOK(response, phase);
      return { response,target:target.href };
    }
    await response.body?.cancel();
    let next;
    try { next = safeTarget(new URL(response.headers.get("location") || "", target)); } catch {}
    if (hops >= 2 || !next || !redirectAllowed?.(next)) throw new SourceError("redirect_rejected", 0,
      { phase, status: response.status, redirectCategory: hops>=2 ? "hop_limit" :
        !next ? "invalid_destination" : next.origin===target.origin ? "path_not_allowed" : "origin_not_allowed" });
    target = next;
  }
}

export function workableRedirect(source, target) {
  return ["www.workable.com", "apply.workable.com", "workable.com"].includes(target.hostname) &&
    target.pathname === new URL(source.url).pathname && target.search === "?details=true" && !target.hash;
}

export async function jsonData(response, limit = 2_000_000) {
  const type = response.headers.get("content-type") || "";
  if (!/\bjson\b/i.test(type)) throw new SourceError("format");
  try {
    return JSON.parse(await body(response, limit));
  } catch (e) {
    if (e instanceof SourceError) throw e;
    throw new SourceError("format");
  }
}

export function unique(jobs) {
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
    return { id: String(row.id), title: row.title, description: row.content, locations: row.location?.name,
      deadline: row.application_deadline, publisherUrl: row.absolute_url, url,
      postedAt: typeof row.first_published === "string" ? row.first_published : undefined };
  }));
}

function lever(data, source) {
  if (!Array.isArray(data)) throw new SourceError("format");
  return data.map(row => {
    if (!/^[\da-f-]{36}$/i.test(row.id || "") || typeof row.text !== "string" || typeof row.descriptionPlain !== "string") throw new SourceError("format");
    const origin = new URL(source.evidence).origin;
    const token = source.id.split(":")[1];
    return { id: row.id, title: row.text, description: [row.descriptionPlain,
      ...(Array.isArray(row.lists) ? row.lists.map(list => list?.content) : []), row.additionalPlain].filter(Boolean).join(" "),
      locations: row.categories?.allLocations || row.categories?.location, publisherUrl:row.hostedUrl,
      url: `${origin}/${token}/${row.id}/apply`,
      postedAt: Number.isSafeInteger(row.createdAt) ? new Date(row.createdAt).toISOString() : undefined };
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
    return { id, title: row.title, description: row.descriptionPlain,
      locations: [row.location, ...(row.secondaryLocations || []).map(loc => loc.location)], url,
      postedAt: typeof row.publishedAt === "string" ? row.publishedAt : undefined };
  }));
}

function workable(data, source) {
  if (!Array.isArray(data?.jobs)) throw new SourceError("format");
  return unique(data.jobs.map(row => {
    if (!/^[a-z0-9]{8,16}$/i.test(row.shortcode || "") || typeof row.title !== "string" ||
      typeof row.description !== "string") throw new SourceError("format");
    const url = `${source.evidence}/j/${row.shortcode}`;
    const location = row.location;
    return { id: row.shortcode, title: row.title,
      description: [row.description, row.requirements].filter(Boolean).join(" "),
      locations: [location?.city, location?.country].filter(Boolean).join(", "), url,
      postedAt: typeof row.published_on === "string" ? row.published_on : typeof row.created_at === "string" ? row.created_at : undefined };
  }));
}

const candidateTitle = /intern|summer|spring|insight|discover|explor|futurefocus|launchpad|in focus|student|campus|programme|academy|event|open day|stagiaire|stage|praktik|学生|实习|インターン/i;

async function greenhouseMetadata(source, validators, fetcher, verify) {
  const url = new URL(source.url);
  url.searchParams.delete("content");
  const previous = validators.metadata ? JSON.parse(validators.metadata) : {};
  const conditional = previous.etag ? { "if-none-match": previous.etag } : {};
  const { response, unchanged } = await read(url, conditional, fetcher, verify, "metadata");
  let rows = previous.rows || [], count = previous.count;
  if (!unchanged) {
    const data = await jsonData(response);
    if (!Array.isArray(data?.jobs) || data.jobs.length !== data.meta?.total || data.jobs.length > 2000 ||
        data.jobs.some(row => !Number.isSafeInteger(row.id) || typeof row.title !== "string"))
      throw new SourceError("incomplete_snapshot", 0, { phase: "metadata" });
    count = data.meta.total;
    const old = new Map(rows.map(row => [row.id, row]));
    rows = data.jobs.filter(row => row.internal_job_id !== null && candidateTitle.test(row.title))
      .map(row => ({ id: row.id, revision: typeof row.updated_at === "string" ? row.updated_at.slice(0, 40) : null,
        checked: row.updated_at && old.get(row.id)?.revision === row.updated_at ? old.get(row.id).checked : 0 }));
    if (new Set(rows.map(row => row.id)).size !== rows.length || rows.length > 500)
      throw new SourceError("candidate_limit", 0, { phase: "metadata" });
  } else if (!previous.etag) throw new SourceError("format", 0, { phase: "metadata" });
  const jobs = [], checkedAt = validators.checkedAt || Date.now();
  const due = rows.filter(row => !row.checked || row.checked < checkedAt - 7 * 86400000)
    .sort((a, b) => a.checked - b.checked || a.id - b.id);
  for (const row of due.slice(0, 4)) {
    const detail = await read(new URL(url.pathname + "/" + row.id, url), {}, fetcher, verify, "detail");
    const job = await jsonData(detail.response);
    if (job.id !== row.id) throw new SourceError("format", 0, { phase: "detail" });
    jobs.push(...greenhouse({ jobs: [job], meta: { total: 1 } }, source));
    row.checked = checkedAt;
  }
  return { jobs, count, partial: true, more: due.length > 4,
    metadata: JSON.stringify({ etag: (unchanged ? previous.etag : response.headers.get("etag"))?.slice(0, 250), rows, count }) };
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
    const detail = await read(target, {}, fetcher, verify, "detail");
    const ad = await jsonData(detail.response);
    const apply = httpsUrl(ad.postingUrl || ad.applyUrl, source.evidence, ["https://jobs.smartrecruiters.com", "https://www.smartrecruiters.com"]);
    const tenant = source.id.split(":")[1].toLowerCase();
    if (typeof ad.name !== "string" || !ad.jobAd?.sections || !apply ||
        !new URL(apply).pathname.toLowerCase().startsWith("/" + tenant + "/")) throw new SourceError("format");
    jobs.push({ id: row.id, title: ad.name,
      description: Object.values(ad.jobAd.sections).map(section => section?.text).filter(Boolean).join(" "),
      locations: [ad.location?.city, ad.location?.region, ad.location?.country].filter(Boolean).join(", "), url: apply });
  }
  return { jobs: unique(jobs), count: data.totalFound, partial: true, cursor: offset + limit < data.totalFound ? offset + limit : 0 };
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
  if (Object.hasOwn(listDetailAdapters, source.adapter)) return listDetailAdapters[source.adapter](source, validators, fetcher, verify);
  const conditional = Object.fromEntries([
    ["if-none-match", validators.etag], ["if-modified-since", validators.modified],
  ].filter(([, value]) => value));
  if (singleAdapters.has(source.adapter)) return singleResponse(source, conditional, fetcher, verify);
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
  if (source.metadataFirst || validators.metadata) return greenhouseMetadata(source, validators, fetcher, verify);
  const { response, unchanged } = await read(url, conditional, fetcher, verify, "board",
    source.adapter === "workable" ? target => workableRedirect(source, target) : undefined);
  if (unchanged) {
    if (!Object.keys(conditional).length) throw new SourceError("format");
    return { unchanged };
  }
  const programmeReaders = {
    "jane-street-programme":janeStreetProgram,
    "hrt-summer":hrtSummer,
    "g-research-summer":gResearchSummer,
    "citadel-discover":citadelDiscover,
    "optiver-futurefocus":optiverFutureFocus,
    "competition-page":competitionPage,
  };
  const programmeRead = Object.hasOwn(programmeReaders,source.adapter) && programmeReaders[source.adapter];
  if (programmeRead) {
    if (!response.headers.get("content-type")?.includes("text/html")) throw new SourceError("format");
    const html=await body(response,500_000);
    const jobs=programmeRead(html,source);
    return { ...pending(response,unique(jobs)), partial:true, publisherCandidates:publisherCandidates(html,source) };
  }
  if (source.adapter === "deshaw-campus") {
    if (!response.headers.get("content-type")?.includes("text/html")) throw new SourceError("format");
    return pending(response, deshawCampus(await body(response, 500_000)));
  }
  let data;
  try { data = await jsonData(response); } catch (error) {
    if (source.adapter !== "greenhouse" || error.code !== "response_too_large") throw error;
    return greenhouseMetadata(source, {}, fetcher, verify);
  }
  if (source.adapter === "greenhouse") return pending(response, greenhouse(data, source), data.meta.total);
  if (source.adapter === "ashby") return pending(response, ashby(data, source));
  if (source.adapter === "workable") return pending(response, workable(data, source));
  throw new SourceError("unknown_adapter");
}
