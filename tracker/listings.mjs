const day = 86_400_000;
const months = "january february march april may june july august september october november december".split(" ");

export function plain(value, max = 14_000) {
  if (typeof value !== "string") return "";
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—" };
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

const exclude = /\b(off[\s-]?cycle|industrial placement|placement year|year in industry|work placement|apprenticeships?|graduate (?:scheme|program(?:me)?)|permanent|winter (?:quarter|intern(?:ship)?)|fall intern(?:ship)?|co[\s-]?op)\b/i;
const insight = /\b(spring (?:weeks?|insights?)|insights? (?:weeks?|days?|program(?:me)?s?|experiences?|events?)|discovery (?:days?|weeks?|program(?:me)?s?)|discover (?:citadel|trading|markets)|in focus|exploration (?:day|program(?:me)?)|futurefocus|launchpad|insight|explore (?:trading|finance|quant)|day in the life)\b/i;
const internship = /\b(interns?(?:hips?)?|summer (?:analysts?|associates?|students?|program(?:me)?s?))\b/i;

export const reviewCandidate = (title, description) => !exclude.test(title) &&
  (insight.test(title) || (internship.test(title) && /\b(students?|universit(?:y|ies)|degree)\b/i.test(description.slice(0, 2200))));

export function category(title, description) {
  const summary = description.slice(0, 5500);
  if (exclude.test(title) || /\b(?:this|the) (?:role|position|program(?:me)?|internship) is (?:an? )?(?:off[\s-]?cycle|(?:industrial|12.month) placement|permanent|(?:degree )?apprenticeship)\b/i.test(summary)) return null;
  if (/\b(?:expression of interest|internship interest form|talent (?:pool|network|community)|job alert|register your interest)\b/i.test(title)) return null;
  const insightEvidence = /\b(?:first[\s-]year|second[\s-]year|students?|undergraduates?|[1-5][\s-]day|one[\s-]day|workshops?|shadowing|interactive learning)\b/i;
  if (insight.test(title) && insightEvidence.test(summary) && !internship.test(title)) return "Spring";
  if (!internship.test(title) && insight.test(summary) && insightEvidence.test(summary) &&
    /\b(?:this|our|the) (?:one[\s-]day |[1-5][\s-]day )?(?:spring week|insight (?:program(?:me)?|day|experience)|discovery (?:day|program(?:me)?))\b/i.test(summary)) return "Spring";
  const summer = /\bsummer\b/i.test(title) ||
    /\b(?:summer \d{4}|(?:this|the|our) summer (?:internship|program(?:me)?)|intern(?:ship)? (?:runs|starts|takes place|program(?:me)? begins) (?:in |from )?(?:June|July|August)|(?:June|July)\s+(?:to|through|[–-])\s+(?:July|August|September))\b/i.test(summary);
  return internship.test(title) && summer ? "Summer" : null;
}

function writtenDate(value, fallbackYear) {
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
export function deadlines(description, explicit, { deadlineYear } = {}) {
  const match = description.match(new RegExp(`\\b(?:application deadline(?: is)?|deadline to apply(?: is)?|applications (?:close(?: on)?|are open until)|apply (?:by|before))\\s*[:–-]?\\s*(?:(?:at\\s+)?[\u200e\u200f]*\\d{1,2}:\\d{2}\\s*(?:am|pm)?\\s*(?:BST|GMT|UTC|CET|ET)?\\s*on\\s+)?${datePattern}`, "i"));
  const closes = writtenDate(typeof explicit === "string" ? explicit : null) || writtenDate(match?.[1], deadlineYear);
  const openMatch = description.match(new RegExp(`\\bapplications (?:open|opened)(?: on)?\\s*[:–-]?\\s*${datePattern}`, "i"));
  const opens = writtenDate(openMatch?.[1]);
  const instant = typeof explicit === "string" && /T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(explicit) ? Date.parse(explicit) : NaN;
  let deadlineAt = Number.isFinite(instant) ? instant : null;
  let deadlineZone = deadlineAt === null ? null : explicit.match(/Z$|[+-]\d{2}:\d{2}$/)?.[0];
  // An explicit UTC/GMT time is unambiguous. Ambiguous local and contradictory zone labels remain date-only.
  const time = match?.[0].match(/(\d{1,2}):(\d{2})\s*(am|pm)?\s*(UTC|GMT)\s+on/i);
  if (deadlineAt === null && closes && time) {
    const [, hours, minutes, period, zone] = time;
    const h = Number(hours), m = Number(minutes);
    if (m < 60 && (period ? h >= 1 && h <= 12 : h < 24)) {
      const utcHour = period ? h % 12 + (period.toLowerCase() === "pm" ? 12 : 0) : h;
      deadlineAt = Date.parse(closes) + (utcHour * 60 + m) * 60_000;
      deadlineZone = zone.toUpperCase();
    }
  }
  return {
    opens, closes, deadlineAt: closes ? deadlineAt ?? Date.parse(closes) + day + 12 * 3_600_000 : null,
    deadlineZone, deadlinePrecision: closes ? deadlineAt === null ? "date" : "instant" : null,
    deadlineKind: closes ? "fixed" : /\b(?:on a rolling basis|rolling (?:basis|deadline|applications))\b/i.test(description) ? "rolling" : "unknown",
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

export function normalise(raw, now) {
  const prog = plain(raw.title, 220), description = plain(raw.description);
  const kind = category(prog, description);
  if (!kind || !prog || !raw.url) return null;
  const dates = deadlines(description, raw.deadline, raw);
  const loc = [...new Set((Array.isArray(raw.locations) ? raw.locations : [raw.locations])
    .map(value => plain(value, 100)).filter(Boolean))].slice(0, 10);
  const eligibility = raw.eligibility || description.match(/\b(?:eligible|eligibility|who should apply|graduat(?:e|ing) (?:in|between)|penultimate year|first.year students)\b[^.!?]{0,180}[.!?]?/i)?.[0];
  const closed = raw.state === "closed" || /\bapplications (?:are (?:now |currently )?closed|have closed|are no longer open)\b/i.test(description.slice(0, 5000));
  const future = dates.opens && Date.parse(dates.opens) > now;
  const expired = dates.deadlineAt && now >= dates.deadlineAt;
  const announcedOpen = /\b(?:applications (?:are (?:now )?open|open now)|now accepting applications)\b/i.test(description.slice(0, 5000));
  const state = closed || expired ? "closed" : future ? "soon" : raw.state || (announcedOpen ? "open" : "unknown");
  const cycle = prog.match(/\b20\d{2}\b/)?.[0] || description.match(/\b(?:summer|spring) (20\d{2})\b/i)?.[1] || null;
  const fingerprint = cycle && loc.length ? [kind, cycle, identityTitle(prog), ...loc.map(identityTitle).sort()].join("|") : null;
  return { external: raw.id, prog, kind, url: raw.url, loc, cycle, fingerprint,
    eligibility: plain(eligibility, 320), programmeDate: writtenDate(raw.programmeDate), state, ...dates, legacyKeys: raw.legacyKeys || [] };
}
