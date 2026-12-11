import { SourceError } from "./http.mjs";
import { deadlines, httpsUrl, plain, writtenDate } from "./listings.mjs";

const hrtOrigin = "https://www.hudsonrivertrading.com";
const gResearchApply = "https://gresearch.wd103.myworkdayjobs.com";
const takeLinks = html => [...html.matchAll(/<a\b([^>]{0,1600})>([\s\S]{0,1400}?)<\/a\s*>/gi)];
const href = attributes => /(?:^|\s)href\s*=\s*(["'])([^"']+)\1/i.exec(attributes)?.[2];

function visible(html) {
  return html.replace(/<!--[^]*?-->|<(script|style)\b[^>]*>[^]*?<\/\1\s*>/gi," ");
}

export function publisherCandidates(html, source) {
  const scopes = {
    "jane-street-programme": [/^\/join-jane-street\/programs-and-events\/[a-z0-9-]{2,65}\/$/, /\b(?:insight|programme|program|first.year|preview|discovery|wise|focus)\b/i],
    "g-research-summer": [/^\/vacancies\/[a-z0-9-]{2,100}\/$/, /\b(?:internship|summer|insight)\b/i],
  };
  const scope = scopes[source.adapter];
  if (!scope) return [];
  const origin = new URL(source.evidence).origin, leads = new Set();
  for(const link of takeLinks(visible(html))) {
    if (!scope[1].test(plain(link[2],160))) continue;
    const url = httpsUrl(href(link[1]),source.evidence,[origin]);
    if (!url || url===source.evidence || url.length>400) continue;
    const target = new URL(url);
    if (!target.search && scope[0].test(target.pathname)) leads.add(url);
    if (leads.size>=20) break;
  }
  return [...leads];
}

export function hrtSummer(html) {
  const page = visible(html);
  const summer=/<h2\b[^>]*>\s*Summer Internships\s*<\/h2\s*>/i.exec(page);
  if(!summer || !/Student Opportunities/i.test(plain(page.match(/<title>([^<]+)<\/title>/i)?.[1],120)))
    throw new SourceError("campus_format");
  const section = page.slice(summer.index+summer[0].length).split(/<h2\b/i)[0];
  const headings=[...section.matchAll(/<h4\b[^>]*>([\s\S]{0,600}?)<\/h4\s*>/gi)];
  if(!headings.length || headings.length>20)throw new SourceError("campus_format");
  const jobs=[];
  for (let i=0;i<headings.length;i++){
    const heading=headings[i];
    const role=plain(heading[1],180);
    const before=plain(section.slice(Math.max(0,heading.index-580),heading.index),580);
    const graduationYear=/\bFor (20\d{2}) Grads$/i.exec(before)?.[1];
    const phd=/\bFor PhD Students$/i.test(before);
    const card=section.slice(heading.index+heading[0].length,headings[i+1]?.index);
    const text=plain(card,9000);
    const cohort=/\bSummer (20\d{2})\b/i.exec(text);
    if (!cohort || !/\binternship\b/i.test(role)) continue;
    const links = takeLinks(card).filter(link=>/\bapply (?:here|now)\b/i.test(plain(link[2],70)));
    const official=[...new Set(links.map(link=>httpsUrl(href(link[1]),hrtOrigin,[hrtOrigin])).filter(Boolean))];
    if(official.length!==1)throw new SourceError("campus_window_unverified");
    const apply=new URL(official[0]), slug=/^\/hrt-job\/([a-z0-9-]{1,130})\/?$/.exec(apply.pathname)?.[1];
    if (!slug || !slug.endsWith("-summer-"+cohort[1]) || apply.search)throw new SourceError("campus_window_unverified");
    const afterCohort=text.slice((cohort.index||0)+cohort[0].length).trim();
    const city=/^(?:(?:NYC|New York(?: City)?|Austin|Chicago|London|Singapore|Hong Kong|Boulder|Sydney)(?:,\s*(?:&\s*)?|\s*&\s*|\s+and\s+)?)+/i.exec(afterCohort)?.[0];
    const location=city?.replace(/[, &]+$/,"").split(/\s*(?:,|&|\band\b)\s*/i).filter(Boolean);
    jobs.push({id:slug,title:role+" – Summer "+cohort[1],
      description:text.replace(/\s+For (?:20\d{2} Grads|PhD Students)\s*$/i,""),
      locations:location||[],url:apply.href,
      ...(graduationYear ? {eligibility:"For "+graduationYear+" graduates",graduationYears:[graduationYear]} :
        phd ? {eligibility:"For PhD students"} : {}) });
  }
  if(!jobs.length || new Set(jobs.map(job=>job.id)).size!==jobs.length)throw new SourceError("campus_window_unverified");
  return jobs;
}

const dateRange = /\b(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+(?:\s+20\d{2})?)\s*(?:[-–—]|to)\s*(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+20\d{2})\b/gi;

export function gResearchSummer(html, source) {
  const page=visible(html);
  const title=plain(page.match(/<h1\b[^>]*>([\s\S]{1,500}?)<\/h1\s*>/i)?.[1],180);
  if(title.toLowerCase()!==source.programme.label.toLowerCase())throw new SourceError("campus_format");
  const text=plain(page,23_000);
  if (!/\b\d{1,2}[ -]+week(?:s)? summer (?:internship|program(?:me)?)\b/i.test(text))
    throw new SourceError("campus_window_unverified");
  const cohorts=[];
  for(const match of text.matchAll(dateRange)) {
    const end=writtenDate(match[2]), start=writtenDate(match[1],end?.slice(0,4));
    // The employer can advertise a 24-week spring intake on the same application.
    if(!start||!end||!/^\d{4}-(?:05|06|07|08)-/.test(start))continue;
    const length=(Date.parse(end)-Date.parse(start))/86400000;
    if(length>=45&&length<=100)cohorts.push({start,end});
  }
  if(cohorts.length!==1)throw new SourceError("campus_window_unverified");
  const links=new Map();
  for(const link of takeLinks(page)) {
    if(!/^apply now$/i.test(plain(link[2],70)))continue;
    const target=httpsUrl(href(link[1]),source.evidence,[gResearchApply]);
    const id=target&&/^\/G-Research\/job\/London-UK\/[A-Za-z0-9_-]+_(R\d+)\/apply\/?$/.exec(new URL(target).pathname)?.[1];
    if(id)links.set(id,target);
  }
  if(links.size!==1)throw new SourceError("campus_window_unverified");
  const [[req,url]]=links;
  const [cohort]=cohorts;
  const year=cohort.start.slice(0,4);
  const qualification = /\b(?:a current (?:undergraduate|master|PhD)|a post.graduate degree|in (?:the )?(?:final or )?penultimate year|studying towards a 2:1)[^.·]{0,178}/i.exec(text)?.[0];
  return [{id:req+"-"+cohort.start,title:title+" – Summer "+year,description:text.slice(0,9000),
    locations:["London"],url,programmeDate:cohort.start,programmeEnd:cohort.end,eligibility:qualification}];
}

export function citadelDiscover(html, source) {
  const page = visible(html), title = plain(page.match(/<h1\b[^>]*>([\s\S]{1,500}?)<\/h1\s*>/i)?.[1],180);
  if (!/^Apply For Discover Citadel(?: and Citadel Securities|\s+[-–—]\s+.+)?$/i.test(title))
    throw new SourceError("campus_format");
  const text = plain(page,23_000);
  const deadlines = [...new Set([...text.matchAll(/\bApplication Deadline:\s*([A-Za-z]+\s+\d{1,2},?\s+20\d{2})/gi)]
    .map(m=>writtenDate(m[1])).filter(Boolean))];
  const events = [...new Set([...text.matchAll(/\b(?:Event Date|Program Dates?|Date):\s*((?:Early|End of|Mid[- ]|Late)\s*[A-Za-z]+\s+(20\d{2}))\b/gi)].map(m=>m[1]))];
  const locations = [...new Set([...text.matchAll(/\bLocation:\s*In.person in (New York|London|Singapore|Hong Kong|Sydney)\b/gi)].map(m=>m[1]))];
  const eligible = /\bEligibility:\s*([^.!?]{10,550}?expected graduation date (?:between [A-Za-z]+ 20\d{2} and [A-Za-z]+ 20\d{2}|from [A-Za-z]+ 20\d{2} onwards))\b/i.exec(text)?.[1];
  if (deadlines.length!==1 || events.length!==1 || locations.length!==1 || !eligible)
    throw new SourceError("campus_window_unverified");
  const year=events[0].slice(-4);
  return [{id:year,title:"Discover Citadel and Citadel Securities – "+source.programme.label+" "+year,
    description:"A student insight programme.",locations,eligibility:eligible,attendanceText:events[0],
    graduationYears:[...new Set(eligible.match(/\b20\d{2}\b/g))],url:source.evidence,
    deadline:deadlines[0],programmeScoped:true}];
}

export function optiverFutureFocus(html, source) {
  const page = visible(html), title=plain(page.match(/<h1\b[^>]*>([\s\S]{1,500}?)<\/h1\s*>/i)?.[1],180);
  const year=/^FutureFocus:\s*Quants (20\d{2})$/i.exec(title)?.[1], text=plain(page,20_000);
  if (!year || !/\bOptiver Amsterdam Headquarters\b/i.test(text) ||
      !/\b(?:five|5) days\b/i.test(text) || !/\bstudents\b/i.test(text))
    throw new SourceError("campus_format");
  const targets = new Set(takeLinks(page).filter(link=>/^(?:apply\s*){1,2}$/i.test(plain(link[2],70)))
    .map(link=>httpsUrl(href(link[1]),source.evidence,[new URL(source.evidence).origin]))
    .filter(url=>url===source.evidence+"/apply" || url===source.evidence+"/apply/").map(url=>url.replace(/\/$/,"")));
  if (targets.size!==1)throw new SourceError("campus_window_unverified");
  const applicationWindows=[];
  for (const [label,region] of [["UK/Republic of Ireland","UK / Ireland"],["EU","EU"]]) {
    const match=new RegExp(label+" participants\\s+([A-Za-z]+ \\d{1,2},? 20\\d{2})\\s*\\|\\s*(\\d{2}:\\d{2})\\s+(CET|CEST)\\b","i").exec(text);
    const programmeDates=[...new Set([...text.matchAll(new RegExp("([A-Za-z]+ \\d{1,2},? "+year+")\\s+"+label+" Only\\b","gi"))]
      .map(m=>writtenDate(m[1])).filter(Boolean))];
    if(!match||!programmeDates.length||programmeDates.length>4)throw new SourceError("campus_window_unverified");
    const window=deadlines("Application deadline at "+match[2]+" "+match[3]+" on "+match[1]);
    if(!window.closes||!window.deadlineAt)throw new SourceError("campus_window_unverified");
    applicationWindows.push({region,closes:window.closes,deadlineAt:window.deadlineAt,deadlineTime:match[2]+" "+window.deadlineZone,programmeDates});
  }
  const graduation=/\bGraduating in (20\d{2})\b/i.exec(text)?.[1];
  return [{id:year,title,description:"A five-day programme for students exploring quantitative trading.",locations:["Amsterdam"],
    eligibility:graduation ? "For students graduating in "+graduation+" at a UK, Irish or European university. See the regional dates." : null,
    graduationYears:graduation?[graduation]:[],applicationWindows,programmeScoped:true,url:[...targets][0]}];
}

// Generic reader for a competition's own page (added 10 Dec 2026). It reports one
// competition per edition: the page must name the competition (source.programme.match),
// and the edition year comes from the page title or main heading. Dates are only taken
// when the page states them next to "deadline", "register" or "apply" (deadlines()).
// A page that no longer names the competition fails with campus_format, so a moved or
// rewritten page is reported in the Admin Panel instead of publishing guesses.
export function competitionPage(html, source, now = Date.now()) {
  const page = visible(html), spec = source.programme || {};
  const heading = plain(page.match(/<h1\b[^>]*>([\s\S]{1,600}?)<\/h1\s*>/i)?.[1], 200);
  const title = plain(html.match(/<title\b[^>]*>([\s\S]{1,400}?)<\/title\s*>/i)?.[1], 200);
  const text = plain(page, 30_000);
  const match = new RegExp(spec.match || spec.label || "", "i");
  if (!spec.label || !match.test(`${title} ${heading} ${text.slice(0, 4000)}`)) throw new SourceError("campus_format");
  // Edition: the year of the event dates on the page; otherwise the nearest upcoming year it
  // mentions (later years are usually graduation years).
  // A current-year edition counts only in the first half of the year, so a page still showing
  // last spring's finished edition reports nothing (no stale entry) until it is updated.
  const thisYear = new Date(now).getUTCFullYear(), lateInYear = new Date(now).getUTCMonth() >= 6;
  const head = `${title} ${heading} ${text.slice(0, 6000)}`;
  const mentioned = [...head.matchAll(/\b(20\d{2})\b/g)].map(m => Number(m[1]))
    .filter(year => year > thisYear || (year === thisYear && !lateInYear)).filter(year => year <= thisYear + 2);
  let dates = {};
  for (const year of [...new Set(mentioned)].sort((a, b) => b - a)) {
    dates = eventDates(text.slice(0, 12_000), year);
    if (dates.programmeDate) break;
  }
  // Without event dates, an edition counts only when the page's own title or main heading names its
  // year (e.g. "Prosperity 2027"). A year found elsewhere on the page (a graduation year, a footer, last
  // year's results) is not an announcement, so no edition is invented from it (Zoom, 11 Dec 2026).
  const named = [...`${title} ${heading}`.matchAll(/\b(20\d{2})\b/g)].map(m => Number(m[1]))
    .filter(year => mentioned.includes(year));
  const edition = dates.programmeDate ? dates.programmeDate.slice(0, 4) : named.length ? String(Math.min(...named)) : null;
  if (!edition) return [];
  return [{ id: edition, title: `${spec.label} ${edition}`, description: text.slice(0, 9000),
    locations: spec.locations || [], url: source.url, competition: true, ...dates }];
}

const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY = "(\\d{1,2})(?:st|nd|rd|th)?";
const DASH = "\\s*(?:[–—-]|to|and|&)\\s*(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\\s+)?";
// Event dates as written on competition pages (10 Dec 2026), in the edition year:
// "9–10 April 2027", "April 9-10, 2027", "February 27–28, 2027", "5 to 7 March 2027",
// "Friday, April 9, and Saturday, April 10, 2027", "30 March – 1 April 2027".
const RANGES = [
  [new RegExp(`\\b${DAY}${DASH}${DAY}\\s+${MONTH}\\b,?\\s+(20\\d{2})`, "gi"), m => [[m[1], m[3]], [m[2], m[3]], m[4]]],
  [new RegExp(`\\b${MONTH}\\s+${DAY}${DASH}${DAY},?\\s+(20\\d{2})`, "gi"), m => [[m[2], m[1]], [m[3], m[1]], m[4]]],
  [new RegExp(`\\b${DAY}\\s+${MONTH}${DASH}${DAY}\\s+${MONTH},?\\s+(20\\d{2})`, "gi"), m => [[m[1], m[2]], [m[3], m[4]], m[5]]],
  [new RegExp(`\\b${MONTH}\\s+${DAY},?${DASH}${MONTH}\\s+${DAY},?\\s+(20\\d{2})`, "gi"), m => [[m[2], m[1]], [m[4], m[3]], m[5]]],
  [new RegExp(`\\b${MONTH}\\s+${DAY},?\\s+(20\\d{2})${DASH}${MONTH}\\s+${DAY},?\\s+\\3\\b`, "gi"), m => [[m[2], m[1]], [m[5], m[4]], m[3]]],
];
export function eventDates(text, edition) {
  for (const [pattern, parts] of RANGES) {
    for (const m of String(text || "").matchAll(pattern)) {
      const [[d1, m1], [d2, m2], year] = parts(m);
      if (year !== String(edition)) continue;
      const start = writtenDate(`${d1} ${m1} ${year}`), end = writtenDate(`${d2} ${m2} ${year}`);
      if (start && end && end >= start && Date.parse(end) - Date.parse(start) <= 62 * 86_400_000) return { programmeDate: start, programmeEnd: end };
    }
  }
  return {};
}
