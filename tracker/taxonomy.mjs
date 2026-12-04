// Programme and role taxonomy beyond the original Spring/Summer categories.
//
// Precision comes first. A vacancy is only accepted when its TITLE names a relevant
// function (trading, quantitative research, engineering, data, risk, banking or
// investment work). Descriptions refine the programme type but never make an
// unrelated title relevant. Spring and Summer decisions stay with listings.category()
// so existing behaviour and identities are unchanged.

// Kinds shown to users. Spring and Summer are the legacy kinds that existing
// clients accept; every other kind is only returned with scope=all.
export const LEGACY_KINDS = Object.freeze(["Spring", "Summer"]);
export const KINDS = Object.freeze(["Spring", "Summer", "Internship", "Off-cycle", "Placement", "Graduate", "Experienced"]);

export const CATEGORY_LABELS = Object.freeze({
  spring_insight: "Spring week or insight programme",
  summer_internship: "Summer internship",
  internship: "Internship (season not stated)",
  off_cycle_internship: "Off-cycle internship",
  industrial_placement: "Industrial placement or placement year",
  graduate_programme: "Graduate programme",
  graduate_role: "Graduate role",
  experienced_role: "Experienced role",
});

// Track is derived from the title only. Order matters: the first match wins.
const tracks = [
  ["quant_research", /\b(?:quant(?:itative)?\s+(?:research(?:er)?|analyst|strateg(?:y|ist))|alpha research|research scientist|(?:systematic|statistical) (?:research|arbitrage)|quant(?:itative)? researcher)\b/i],
  ["quant_dev", /\b(?:quant(?:itative)?\s+(?:developer|engineer|dev|technologist)|(?:low[\s-]latency|fpga|hft|trading systems?|execution) (?:developer|engineer|software)|algorithmic (?:developer|engineer))\b/i],
  ["trading", /\b(?:traders?|trading(?! (?:operations|support|assistant|compliance))|market[\s-]mak(?:er|ing)|algorithmic trading|systematic trading|execution (?:trader|research)|portfolio (?:manager|trader))\b/i],
  ["machine_learning", /\b(?:machine[\s-]learning|ml (?:engineer|researcher|scientist)|deep learning|ai (?:engineer|researcher|research scientist)|llm|nlp)\b/i],
  ["data", /\b(?:data (?:scien(?:ce|tist)|engineer(?:ing)?|analyst|analytics)|analytics engineer)\b/i],
  ["software", /\b(?:software|developer|engineer(?:ing)?|sre|site reliability|devops|infrastructure|platform|back[\s-]?end|front[\s-]?end|full[\s-]?stack|programmer|technolog(?:y|ist) (?:analyst|associate|intern))\b/i],
  ["risk", /\b(?:risk (?:analyst|associate|manager|management|quant|modell?(?:er|ing))|market risk|credit risk|model (?:validation|risk))\b/i],
  ["investment_banking", /\b(?:investment banking|m&a|mergers|(?:e|d)cm|leveraged finance|corporate finance|coverage (?:analyst|associate)|financial sponsors|restructuring)\b/i],
  ["markets", /\b(?:sales (?:and|&) trading|global markets|markets (?:analyst|associate|intern)|structur(?:er|ing)|fixed income|equities|derivatives|commodities|fx (?:sales|trading))\b/i],
  ["investment", /\b(?:investment (?:analyst|associate|research|team|management|professional)|portfolio (?:analyst|management)|equity research|credit (?:analyst|research)|research analyst|private (?:equity|credit|markets)|asset management|fund (?:analyst|associate)|venture|capital markets)\b/i],
  ["actuarial", /\b(?:actuar(?:y|ial))\b/i],
  ["audit_advisory", /\b(?:audit(?:or)?|assurance|tax (?:associate|trainee|intern)|deals (?:analyst|associate)|transaction services|valuations?|financial advisory)\b/i],
];

// Clearly unrelated functions. These win over a track match, so "Recruiting
// Coordinator, Trading" is excluded.
const unrelated = /\b(?:recruit(?:er|ing|ment)|talent (?:acquisition|partner|sourcer)|human resources|\bhr\b|people (?:partner|operations)|payroll|benefits|legal counsel|paralegal|lawyer|solicitor|general counsel|compliance (?:officer|analyst|associate)|office (?:manager|coordinator|assistant)|receptionist|executive assistant|personal assistant|administrative|admin assistant|facilities|workplace|catering|chef|cook|barista|housekeep|cleaner|security guard|driver|events? (?:coordinator|manager)|marketing|communications|public relations|brand|graphic design|social media|content (?:writer|creator)|copywriter|procurement|purchasing|real estate (?:manager|coordinator)|travel (?:coordinator|manager)|mailroom|nurse|doctor|physician)\b/i;

const apprenticeship = /\b(?:apprentice(?:ship)?s?|school leaver|t[\s-]?level)\b/i;
const offCycle = /\b(?:off[\s-]?cycle|autumn intern(?:ship)?|fall intern(?:ship)?|winter intern(?:ship)?|spring intern(?:ship)?|co[\s-]?op|stage de césure|semester intern(?:ship)?)\b/i;
const placement = /\b(?:industrial placement|placement year|year[\s-]in[\s-]industry|sandwich (?:year|placement)|12[\s-]month (?:placement|internship)|work placement|year[\s-]long (?:placement|internship))\b/i;
const internTitle = /\b(?:interns?(?:hips?)?|summer analysts?|summer associates?|praktikum|stagiaire|stage)\b/i;
const graduateProgramme = /\b(?:graduate (?:scheme|program(?:me)?|analyst program(?:me)?|trainee|training program(?:me)?|rotational program(?:me)?)|analyst program(?:me)?|(?:early careers?|campus) program(?:me)?|trainee program(?:me)?|rotational (?:analyst|program(?:me)?))\b/i;
const graduateRole = /\b(?:graduate|grad\b|new grad|university graduate|campus hire|entry[\s-]level|junior (?:trader|researcher|quant|analyst|developer|engineer)|class of 20\d{2}|20\d{2} (?:start|graduate)|full[\s-]time analyst|(?:phd|masters?|msc|bachelor'?s?) (?:graduate|new grad))\b/i;

export function track(title) {
  if (typeof title !== "string" || !title) return null;
  if (unrelated.test(title)) return null;
  for (const [name, pattern] of tracks) if (pattern.test(title)) return name;
  return null;
}

// Returns { kind, category, track } for non-Spring/Summer vacancies, or null.
// Callers must try listings.category() first.
// Early-careers programme titles often name only a division ("Technology Industrial
// Placement", "Markets Graduate Programme"). Those divisions are relevant when the
// title also carries an early-careers marker.
const division = /\b(?:technology|markets|global markets|banking|investment|research|engineering|quant(?:itative)?|finance|corporate & investment bank|cib|securities|treasury|risk|wealth|asset management)\b/i;
const earlyMarker = title => placement.test(title) || offCycle.test(title) || internTitle.test(title) || graduateProgramme.test(title) || graduateRole.test(title);
function divisionTrack(title) {
  if (unrelated.test(title) || !division.test(title) || !earlyMarker(title)) return null;
  return /technolog|engineering/i.test(title) ? "software" : /quant/i.test(title) ? "quant_research" : /risk/i.test(title) ? "risk" :
    /markets|securities/i.test(title) ? "markets" : /banking|cib|corporate/i.test(title) ? "investment_banking" : "investment";
}

export function classifyBroad(title, description = "") {
  const t = track(title) || divisionTrack(String(title || ""));
  if (!t || apprenticeship.test(title)) return null;
  const summary = String(description).slice(0, 9000);
  if (placement.test(title) || /\b(?:this|the) (?:role|position|programme|internship) is an? (?:industrial placement|placement year|12[\s-]month placement)\b/i.test(summary))
    return { kind: "Placement", category: "industrial_placement", track: t };
  if (offCycle.test(title) || internTitle.test(title) && /\b(?:this|the) (?:role|position|internship) is (?:an? )?off[\s-]?cycle\b/i.test(summary))
    return { kind: "Off-cycle", category: "off_cycle_internship", track: t };
  if (internTitle.test(title)) return { kind: "Internship", category: "internship", track: t };
  if (graduateProgramme.test(title)) return { kind: "Graduate", category: "graduate_programme", track: t };
  if (graduateRole.test(title)) return { kind: "Graduate", category: "graduate_role", track: t };
  // Experienced roles: seniority words or simply a relevant title with no early-career marker.
  return { kind: "Experienced", category: "experienced_role", track: t };
}

export function legacyCategory(kind) {
  return kind === "Spring" ? "spring_insight" : kind === "Summer" ? "summer_internship" : null;
}
