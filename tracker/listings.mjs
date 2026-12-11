import { isCompetition, springOrInsight } from "./taxonomy.mjs";

const months = "january february march april may june july august september october november december".split(" ");

export function plain(value, max = 14_000) {
  if (typeof value !== "string") return "";
  const entities = Object.assign(Object.create(null), { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—" });
  return value.slice(0, max * 3).replace(/&amp;/gi, "&")
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, key) => {
      key = key.toLowerCase();
      if (key[0] !== "#") return entities[key] || match;
      const code = key[1] === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]{0,3000}>/g, " ").replace(/[\s\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]+/g, " ").trim().slice(0, max);
}

export function dateOnly(value) {
  if (!/^20\d{2}-\d\d-\d\d$/.test(value || "")) return null;
  const ms = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? value : null;
}

const exclude = /\b(off[\s-]?cycle|industrial placement|placement year|year in industry|work placement|apprenticeships?|graduate (?:scheme|program(?:me)?)|permanent|winter (?:quarter|intern(?:ship)?)|fall intern(?:ship)?|co[\s-]?op|stage de césure|pflichtpraktikum)\b/i;
const insight = /\b(spring (?:weeks?|insights?)|insights? (?:weeks?|days?|program(?:me)?s?|experiences?|events?)|discovery (?:days?|weeks?|program(?:me)?s?)|discover (?:citadel|trading|markets)|in focus|exploration (?:day|program(?:me)?)|futurefocus|launchpad|insight|explore (?:trading|finance|quant)|day in the life)\b/i;
const internship = /\b(interns?(?:hips?)?|summer (?:analysts?|associates?|students?|program(?:me)?s?)|stage|stagiaire|praktikum)\b|暑期实习|夏季实习|インターン/i;

export const reviewCandidate = (title, description) => !exclude.test(title) &&
  (insight.test(title) || (internship.test(title) && /\b(students?|universit(?:y|ies)|degree)\b/i.test(description.slice(0, 2200))));

export function category(title, description) {
  const summary = description.slice(0, 9000);
  if (exclude.test(title) || /\b(?:this|the) (?:role|position|program(?:me)?|internship) is (?:an? )?(?:off[\s-]?cycle|(?:industrial|12.month) placement|permanent|(?:degree )?apprenticeship)\b/i.test(summary)) return null;
  if (/\b(?:expression of interest|internship interest form|talent (?:pool|network|community)|job alert|register your interest)\b/i.test(title)) return null;
  const insightEvidence = /\b(?:first[\s-]year|second[\s-]year|students?|undergraduates?|[1-5][\s-]day|one[\s-]day|workshops?|shadowing|interactive learning)\b/i;
  const separateEvent = /\b(?:summer|internship)\b/i.test(title) &&
    /\b(?:day in the life|analyst panel|networking with)\b/i.test(summary) &&
    /\b(?:event|virtual via zoom|selected to attend)\b/i.test(summary) &&
    /\b(?:chance|opportunity|fast.track(?:ed)?) (?:for one|to attend|to interview|to apply|for the|place on)\b/i.test(summary);
  if (separateEvent && !/\b(?:case competition|contest|hackathon)\b/i.test(title)) return "Spring";
  const competitor = /\b(?:contest|competition|hackathon|challenge)\b/i.test(title);
  if (competitor && !/\b(?:students? (?:will|can) (?:attend|take part in)|all participants (?:will|receive))\b/i.test(summary)) return null;
  const namedInsight = insight.test(title) && !/\b(?:launchpad|futurefocus|in focus)\b/i.test(title);
  if (namedInsight && insightEvidence.test(summary) && !internship.test(title)) return "Spring";
  if (/\b(?:launchpad|futurefocus|in focus|academy)\b/i.test(title) && insightEvidence.test(summary) &&
    /\b(?:workshops?|shadowing|introduction to|insight (?:day|program|event)|hands-on sessions?)\b/i.test(summary) &&
    /\b(?:first.year|second.year|(?:one|two|three|four|five|[1-5]).day)\b/i.test(summary) && !internship.test(title)) return "Spring";
  if (!internship.test(title) && insight.test(summary) && insightEvidence.test(summary) &&
    /\b(?:this|our|the) (?:one[\s-]day |[1-5][\s-]day )?(?:spring week|insight (?:program(?:me)?|day|experience)|discovery (?:day|program(?:me)?))\b/i.test(summary)) return "Spring";
  if (/\b(?:join (?:our|the) (?:\w+ ){0,4}(?:apprenticeship|industrial placement)|looking for [^.!?]{0,90} to join [^.!?]{0,70} apprenticeship)\b/i.test(summary)) return null;
  const attendance = /\b(?:internship duration|program(?:me)? dates|internship dates|dates:)\b[^.!?]{0,125}\b(?:june|july) (?:\d{1,2}(?:st|nd|rd|th)?[,]? )?(?:20\d{2} )?[-–—] (?:july|august)\b/i.test(summary);
  const mixedMonths = /\b(?:3\s*[-–]\s*6|six to twelve|[4-9]|1[0-2])\s*[- ]?months?\b/i.test(summary) &&
    /\b(?:over the course of|this internship lasts|duration of (?:the internship|[0-9]))\b/i.test(summary);
  if (mixedMonths && !attendance) return null;
  const summer = attendance || /\b(?:summer|stage d[’']été|sommerpraktikum)\b|暑期实习|夏季实习|サマー/i.test(title) ||
    /\b(?:summer (?:of )?20\d{2}|20\d{2} summer (?:internship|program(?:me)?)|throughout the summer|during the summer internship|(?:this|the|our) summer (?:internship|program(?:me)?|analyst program(?:me)?)|summer internship program(?:me)?|summer.long projects|intern(?:ship)? (?:runs|starts|takes place|program(?:me)? begins) (?:in |from )?(?:June|July|August)|(?:June|July)\s+(?:to|through|[–-])\s+(?:July|August|September))\b/i.test(summary) ||
    /\b(?:8|9|10|11|12|eight|nine|ten|eleven|twelve)[\s-]weeks?[\s-](?:long )?(?:intern(?:ship)? )?(?:program(?:me)?|internship)\b/i.test(summary);
  const describedInternship = /\b(?:this|our|the) (?:\d{1,2}.week )?(?:summer internship|summer analyst program(?:me)?)\b/i.test(summary);
  return !competitor && (internship.test(title) || describedInternship) && summer ? "Summer" : null;
}

export function writtenDate(value, fallbackYear) {
  if (!value) return null;
  const iso = dateOnly(value.slice(0, 10));
  if (iso && (value === iso || /^T\d\d:\d\d/.test(value.slice(10)))) return iso;
  const date = value.match(/^(?:(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)|([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?)(?:,?\s+(20\d{2}))?$/i);
  if (!date || !(date[5] || fallbackYear)) return null;
  const name = (date[2] || date[3]).toLowerCase();
  const month = months.findIndex(m => m === name || m.slice(0, 3) === name || (m === "september" && name === "sept"));
  if (month < 0) return null;
  return dateOnly(`${date[5] || fallbackYear}-${String(month + 1).padStart(2, "0")}-${(date[1] || date[4]).padStart(2, "0")}`);
}

const datePattern = "(20\\d{2}-\\d{2}-\\d{2}|\\d{1,2}(?:st|nd|rd|th)?\\s+[A-Za-z]+(?:,?\\s+20\\d{2})?|[A-Za-z]+\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+20\\d{2})?)";
const deadlineZones = {
  BST: ["Europe/London",[60]], ET: ["America/New_York",[-240,-300]],
  EST: ["America/New_York",[-300]], EDT: ["America/New_York",[-240]],
  CET: ["Europe/Paris",[60]], CEST: ["Europe/Paris",[120]],
};
const timeFormats = new Map();
function localDeadline(day, hour, minute, zone) {
  const clock = day+"T"+String(hour).padStart(2,"0")+":"+String(minute).padStart(2,"0");
  const utc = Date.parse(clock+":00Z");
  if (zone==="UTC" || zone==="GMT") return utc;
  const [timeZone, offsets] = deadlineZones[zone] || [];
  if (!timeZone) return null;
  if (!timeFormats.has(timeZone)) timeFormats.set(timeZone,new Intl.DateTimeFormat("en-GB",{
    timeZone,hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",
  }));
  const candidates = offsets.map(offset=>utc-offset*60000).filter(candidate=>{
    const parts=Object.fromEntries(timeFormats.get(timeZone).formatToParts(candidate).map(part=>[part.type,part.value]));
    return parts.year+"-"+parts.month+"-"+parts.day+"T"+parts.hour+":"+parts.minute===clock;
  });
  return candidates.length===1 ? candidates[0] : null;
}

export function deadlines(description, explicit, { deadlineYear } = {}) {
  const match = description.match(new RegExp(`\\b(?:application deadline(?: is)?|deadline to apply(?: is)?|applications (?:close(?: on)?|are open until)|apply (?:by|before))\\s*[:–-]?\\s*(?:(?:at\\s+)?[\u200e\u200f]*\\d{1,2}:\\d{2}\\s*(?:am|pm)?\\s*(?:BST|GMT|UTC|CEST|CET|EDT|EST|ET)?\\s*on\\s+)?${datePattern}`, "i"));
  const closes = writtenDate(typeof explicit === "string" ? explicit : null) || writtenDate(match?.[1], deadlineYear);
  const estimatedMatch = description.match(/\bapplications? expected to close[:\s]*(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/i);
  const [a, b, year] = estimatedMatch?.slice(1) || [];
  const estimated = !closes && a && b && (Number(a)>12)!==(Number(b)>12)
    ? dateOnly(year+"-"+(Number(a)>12?b:a).padStart(2,"0")+"-"+(Number(a)>12?a:b).padStart(2,"0")) : null;
  const openMatch = description.match(new RegExp(`\\bapplications (?:open|opened)(?: on)?\\s*[:–-]?\\s*${datePattern}`, "i"));
  const opens = writtenDate(openMatch?.[1]);
  const instant = typeof explicit === "string" && /T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(explicit) ? Date.parse(explicit) : NaN;
  let deadlineAt = Number.isFinite(instant) ? instant : null;
  let deadlineZone = deadlineAt === null ? null : explicit.match(/Z$|[+-]\d{2}:\d{2}$/)?.[0];
  // Resolve named zones on the published date. Contradictory labels and DST folds remain date-only.
  const time = match?.[0].match(/(\d{1,2}):(\d{2})\s*(am|pm)?\s*(UTC|GMT|BST|CEST|CET|EDT|EST|ET)\s+on/i);
  if (deadlineAt === null && closes && time) {
    const [, hours, minutes, period, zone] = time;
    const h = Number(hours), m = Number(minutes);
    if (m < 60 && (period ? h >= 1 && h <= 12 : h < 24)) {
      const localHour = period ? h % 12 + (period.toLowerCase() === "pm" ? 12 : 0) : h;
      deadlineAt = localDeadline(closes,localHour,m,zone.toUpperCase());
      if (deadlineAt !== null) deadlineZone = zone.toUpperCase();
    }
  }
  return {
    opens, closes: closes || estimated, deadlineEstimated: !!estimated, deadlineAt: closes ? deadlineAt : null,
    deadlineZone, deadlinePrecision: closes || estimated ? deadlineAt === null ? "date" : "instant" : null,
    deadlineKind: closes || estimated ? "fixed" : /\b(?:on a rolling basis|rolling (?:basis|deadline|applications))\b/i.test(description) ? "rolling" : "unknown",
  };
}

export function httpsUrl(raw, origin, allowedOrigins) {
  if (typeof raw !== "string" || raw.length > 1500) return null;
  try {
    const url = new URL(raw.replace(/&amp;/g, "&"), origin);
    if (url.protocol !== "https:" || url.port || url.username || url.password || !allowedOrigins.includes(url.origin)) return null;
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) if (/^(?:utm_.*|gh_src|source|trk)$/i.test(key)) url.searchParams.delete(key);
    return url.href;
  } catch { return null; }
}

export function identityTitle(title) {
  return title.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function locations(value) {
  const raw = (Array.isArray(value) ? value : [value]).map(item => plain(item, 1500)).filter(Boolean).join("; ").slice(0, 2500);
  const region = /^(?:[A-Z]{2}|United States(?: of America)?|United Kingdom|Canada|Australia|Japan|Singapore|Hong Kong|China|France|Germany|Netherlands|Switzerland|India|Spain|Italy|Connecticut|California|Illinois|Massachusetts|Ontario|New South Wales)$/;
  const cities = /^(?:Chicago|London|New York(?: City)?|NYC|Singapore|Hong Kong|Tokyo|Amsterdam|Paris|Sydney|Melbourne|Boston|Seattle|San Francisco|Toronto|Washington)$/i;
  const parts = raw.split(/\s*(?:[;|•]|\s\/\s)\s*/).filter(Boolean);
  const loc = [...new Set(parts.flatMap(part => {
    const names = part.split(/,\s*/).filter(Boolean);
    return names.reduce((out, name, i) => {
      if (i && region.test(name) && (!cities.test(name) || !cities.test(names[i - 1]))) out[out.length - 1] += ", " + name;
      else if (i && !cities.test(name) && !region.test(names[i - 1])) out[out.length - 1] += ", " + name;
      else out.push(name.replace(/^NYC(?=,|$)/i, "New York City"));
      return out;
    }, []);
  }))].slice(0, 30);
  const locationDetails = loc.map(label => {
    const parts = label.split(/,\s*/);
    const last = parts.at(-1);
    const country = parts.length>1 && /^(?:United (?:States(?: of America)?|Kingdom)|Canada|Australia|Japan|China|France|Germany|Netherlands|Switzerland|India|Spain|Italy|Singapore)$/i.test(last) ? last : null;
    const mode = /\bhybrid\b/i.test(label) ? "hybrid" : /\bremote\b/i.test(label) ? "remote" : null;
    const area = parts.slice(1,country?-1:undefined).filter(item=>region.test(item)).join(", ") || null;
    return { label, city: parts.length>1 && (area || country) && !mode ? parts[0] : cities.test(label) ? label : null, region: area, country, mode };
  });
  return { loc, locationRaw: raw, locationDetails };
}

export function normalise(raw, now) {
  const prog = plain(raw.title, 220), description = plain(raw.description);
  // Spring/Summer acceptance is unchanged. The old Spring bucket is split into spring
  // weeks and insights by title; competitions are recognised only when the original
  // rules decline. Everything else (graduate, placement, off-cycle, experienced) is not stored.
  // Competition pages (raw.competition) are always competitions, whatever their title says.
  const legacy = raw.competition ? null : raw.programmeScoped ? "Spring" : category(prog, description);
  const kind = raw.competition ? "Competition" : legacy === "Spring" ? springOrInsight(prog, description, raw.programmeDate, raw.programmeEnd) :
    legacy || (isCompetition(prog) ? "Competition" : null);
  if (!kind || !prog || !raw.url) return null;
  const dates = deadlines(description, raw.deadline, raw);
  const { loc, locationRaw, locationDetails } = locations(raw.locations);
  const eligibility = raw.eligibility || description.match(/\b(?:eligible|eligibility|who should apply|graduat(?:e|ing) (?:in|between)|penultimate year|first.year students)\b[^.!?]{0,180}[.!?]?/i)?.[0];
  const graduation = /\bgraduat(?:e|es|ing|ion date)(?:\s+(?:in|is|of|between|from|by|after|before|expected|no earlier than)){0,3}[^.!?]{0,52}/i.exec(description)?.[0];
  const graduationYears = [...new Set([...(graduation?.match(/\b20\d{2}\b/g) || []),...(raw.graduationYears || [])])].slice(0,5);
  const explicitDegree = description.match(/(?:\b(?:pursuing|enrolled in|students? pursuing|candidates? in|working towards?)\b)[^.!?]{0,110}\b(?:PhD|doctorate|masters?|bachelors?|undergraduate|postgraduate)\b[^.!?]{0,65}/i)?.[0];
  // Number words count too ("a five-day programme"), so the app can show it as a spring week.
  const duration = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)[ -](?:weeks?|days?)\b(?=.{0,27}\b(?:internship|program(?:me)?|experience)\b)/i.exec(description)?.[0] || null;
  const closed = raw.state === "closed" || /\bapplications (?:are (?:now |currently )?closed|have closed|are no longer open)\b/i.test(description.slice(0, 5000));
  const future = dates.opens && Date.parse(dates.opens) > now;
  const expired = dates.deadlineAt && now >= dates.deadlineAt;
  const announcedOpen = /\b(?:applications (?:are (?:now )?open|open now)|now accepting applications)\b/i.test(description.slice(0, 5000));
  // A posting still listed on the employer's live applicant-tracking board is taken as open
  // unless its own text or dates say closed or not yet open (owner decision, 5 Dec 2026).
  const state = closed || expired ? "closed" : future ? "soon" : announcedOpen || raw.liveBoard ? "open" : "unknown";
  const titleCycle = prog.replace(/\b(?:graduat(?:e|ing|ion)|class of|degree expected)[^,;]{0,24}\b20\d{2}\b/gi, "");
  const cycle = titleCycle.match(/\b20\d{2}\b/)?.[0] || description.match(/\b(?:summer|spring) (20\d{2})\b/i)?.[1] || null;
  const fingerprint = cycle && loc.length ? [kind, cycle, identityTitle(prog), ...loc.map(identityTitle).sort()].join("|") : null;
  return { external: raw.id, prog, kind, url: raw.url, loc, locationRaw, locationDetails, cycle, fingerprint,
    graduationYears, degreeRequirement: plain(explicitDegree, 180) || null, duration,
    eligibility: plain(eligibility, 320), programmeDate: writtenDate(raw.programmeDate),
    ...(raw.programmeEnd ? {programmeEnd:writtenDate(raw.programmeEnd)} : {}),
    ...(raw.attendanceText ? {attendanceText:plain(raw.attendanceText,70)} : {}),
    ...(raw.applicationWindows ? {applicationWindows:raw.applicationWindows} : {}),
    state, ...dates, legacyKeys: raw.legacyKeys || [],
    ...(raw.postedAt && dateOnly(String(raw.postedAt).slice(0, 10)) ? { postedOn: String(raw.postedAt).slice(0, 10) } : {}) };
}
