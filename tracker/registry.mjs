import firms from "./firms.json" with { type: "json" };
import expanded from "./expanded-boards.json" with { type: "json" };
import { portalRoute } from "./platforms.mjs";

const boards = {
  greenhouse: {
    public: "https://job-boards.greenhouse.io/",
    api: "https://boards-api.greenhouse.io/v1/boards/",
    docs: "https://docs.greenhouse.io/job-board.html",
  },
  "greenhouse-eu": {
    public: "https://job-boards.eu.greenhouse.io/",
    api: "https://boards-api.eu.greenhouse.io/v1/boards/",
    docs: "https://docs.greenhouse.io/job-board.html",
  },
  workable: {
    public: "https://apply.workable.com/",
    api: "https://www.workable.com/api/accounts/",
    docs: "https://help.workable.com/hc/en-us/articles/115012771647-Using-the-Workable-API-to-create-a-careers-page",
  },
  "lever-eu": {
    public: "https://jobs.eu.lever.co/",
    api: "https://api.eu.lever.co/v0/postings/",
    docs: "https://github.com/lever/postings-api",
  },
  lever: {
    public: "https://jobs.lever.co/",
    api: "https://api.lever.co/v0/postings/",
    docs: "https://github.com/lever/postings-api",
  },
  ashby: {
    public: "https://jobs.ashbyhq.com/",
    api: "https://api.ashbyhq.com/posting-api/job-board/",
    docs: "https://developers.ashbyhq.com/docs/public-job-posting-api",
  },
};

// The scheduler favours programmes with current or historical recruiting evidence.
const priorityFirms = new Set(["imc", "drw", "maven", "point72", "akuna", "ctc", "qrt",
  "flow", "belvedere", "capula", "jump", "tower", "xtx"]);
const board = (firm, token, adapter = "greenhouse", interval = priorityFirms.has(firm) ? 30 : 120) => {
  const blocked = adapter === "ashby" ? "permission" : adapter === "greenhouse-eu" || ["eqtpartners","straitsx"].includes(token) ? "technical" : null;
  const restriction = adapter === "ashby" ? "Initial live scan returned restricted; rejected phase and permitted reuse remain unconfirmed." :
    token === "mangroup" ? "Man Group confirms the European candidate board. The previous API attempt failed before a robots policy was cached, and an authorised European data endpoint has not been confirmed." :
    (adapter === "greenhouse-eu" || ["eqtpartners","straitsx"].includes(token)) ? "Public employer board exists; the European feed hostname or tenant has not been corroborated." :
    null;
  const vendor = boards[adapter];
  return {
    id: `${adapter}:${token}`, firm, adapter: adapter === "greenhouse-eu" ? "greenhouse" : adapter === "lever-eu" ? "lever" : adapter, interval,
    evidence: vendor.public + token, policy: vendor.docs,
    // Workable's public careers widget endpoint is what apply.workable.com itself uses.
    // The older /api/accounts route redirected and was never polled successfully.
    url: adapter === "workable" ? `https://apply.workable.com/api/v1/widget/accounts/${token}?details=true` :
      vendor.api + token + (adapter.startsWith("greenhouse") ? "/jobs?content=true" : ""),
    priority: 100, exhaustive: true, relevance: priorityFirms.has(firm) ? 3 : 1,
    permission: "vendor-public-read", liveState: "unverified",
    ...(blocked ? { enabled: false, blocked, restriction } : {}),
    ...(blocked === "permission" ? { permission: "publisher-approval-pending" } : {}),
    ...(firm === "qrt" ? { metadataFirst: true } : {}),
  };
};

function janeStreetProgramme(slug, label) {
  const url="https://www.janestreet.com/join-jane-street/programs-and-events/"+slug+"/";
  return { id:"jane-street-programme:"+slug,firm:"janestreet",adapter:"jane-street-programme",
    url,evidence:url,policy:"https://www.janestreet.com/robots.txt",
    interval:360,priority:105,exhaustive:false,relevance:2,programme:{slug,label},
    permission:"publisher-public-facts", liveState:"publisher-page-reviewed" };
}

function employerProgramme(firm, adapter, slug, url, label) {
  const terms = {
    "citadel-discover":"https://www.citadel.com/terms-of-use/",
    "g-research-summer":"https://www.gresearch.com/terms/",
  }[adapter];
  return {
    id:adapter+":"+slug,firm,adapter,url,evidence:url,policy:new URL("/robots.txt",url).href,
    interval:360,priority:104,exhaustive:false,relevance:2,programme:{slug,label},
    ...(terms ? {
      enabled:false,blocked:"permission",permission:"commercial-reuse-permission-required",terms,
      liveState:"permission-review",restriction:"Publisher site terms restrict the proposed automated commercial use. Written permission or an authorised replacement feed is needed.",
    } : { permission:"publisher-public-facts",liveState:"publisher-page-reviewed" }),
  };
}

const discoverBase = "https://www.citadel.com/careers/programs-and-events/discover-citadel/";

// Competition pages checked once a day (added 10 Dec 2026). Firm-run competitions sit
// under the firm; competitions run by universities or student societies sit under an
// organiser whose sector is "Misc. Competitions". Pages whose terms restrict automated
// commercial use are recorded but stay disabled, like the Discover pages.
function competitionSource(firm, slug, url, label, match, locations = [], terms = null) {
  return {
    id:"competition-page:"+slug,firm,adapter:"competition-page",url,evidence:url,policy:new URL("/robots.txt",url).href,
    interval:1440,priority:104,exhaustive:false,relevance:2,programme:{slug,label,match,locations},
    ...(terms ? {
      enabled:false,blocked:"permission",permission:"commercial-reuse-permission-required",terms,
      liveState:"permission-review",restriction:"Publisher site terms restrict the proposed automated commercial use. Written permission or an authorised replacement feed is needed.",
    } : { permission:"publisher-public-facts",liveState:"publisher-page-reviewed" }),
  };
}

export const competitionSources = [
  competitionSource("imc","imc-prosperity","https://prosperity.imc.com/","IMC Prosperity","Prosperity",["Online"]),
  competitionSource("worldquant","worldquant-iqc","https://www.worldquant.com/iqc/","International Quant Championship","International Quant Championship",["Online"]),
  competitionSource("citadel","citadel-central-bank-challenge",
    "https://www.citadel.com/careers/programs-and-events/the-fixed-income-macro-central-bank-challenge/",
    "Fixed Income and Macro Central Bank Challenge","Central Bank Challenge",["London"],"https://www.citadel.com/terms-of-use/"),
  competitionSource("citsec","citsec-quant-invitational",
    "https://www.citadelsecurities.com/careers/programs-and-events/the-citadel-securities-quant-invitational/",
    "Citadel Securities EMEA Quant Invitational","Quant Invitational",["London"],"https://www.citadelsecurities.com/terms-of-use/"),
  competitionSource("luiss","rotman-european-trading","https://retc.luiss.it/","Rotman European Trading Competition",
    "Rotman European Trading Competition|RETC",["Rome"]),
  competitionSource("traders-mit","mit-trading","https://traders.mit.edu/competition","Traders@MIT Trading Competition",
    "Trading Competition",["Cambridge, MA"]),
  competitionSource("uchicago-trading","uchicago-trading","https://tradingcompetition.uchicago.edu/","UChicago Trading Competition",
    "UChicago Trading Competition",["Chicago"]),
  competitionSource("imperial-college-london","icmc","https://icmathscomp.org/","Imperial–Cambridge Mathematics Competition",
    "ICMC|Imperial.{0,3}Cambridge Mathematics Competition",["London","Online"]),
  competitionSource("imc-math","imc-math","https://imc-math.org.uk/","International Mathematics Competition for University Students",
    "International Mathematics Competition",[]),
  competitionSource("imperial-college-london","imperial-algothon","https://algosoc.com/programmes/algothon/","Algothon","Algothon",["London"]),
  competitionSource("rotman","rotman-ritc",
    "https://www.rotman.utoronto.ca/faculty-and-research/education-labs/bmo-financial-group-finance-research-and-trading-lab/rotman-international-trading-competition/",
    "Rotman International Trading Competition","Rotman International Trading Competition|RITC",["Toronto"]),
  competitionSource("yale","yale-trading","https://yutc.org/","Yale Undergraduate Trading Competition","Yale",["New Haven, CT"]),
  competitionSource("stevens","stevens-hftc","https://fsc.stevens.edu/hftc/","Stevens High Frequency Trading Competition",
    "High Frequency Trading Competition|HFTC",["Online"]),
  competitionSource("sig","sig-predictions-cup","https://predictionscup.com/","Susquehanna Predictions Cup","Predictions Cup",["Online"]),
];

// Employer-branded public boards. Private, hidden, invite-only and unadvertised boards are excluded.
export const sources = [
  board("imc", "imc"),
  { ...board("janestreet", "janestreet", "greenhouse", 180), metadataFirst:true },
  { ...board("xantium", "xantium"), publisherEvidence:"https://www.xantium.us/careers" },
  { ...board("rclco", "rclco"), publisherEvidence:"https://www.rclco.com/careers/" },
  employerProgramme("citadel","citadel-discover","us",discoverBase+"apply/","US"),
  employerProgramme("citadel","citadel-discover","emea",discoverBase+"emea-apply/","EMEA"),
  employerProgramme("citadel","citadel-discover","singapore",discoverBase+"singapore/","Singapore"),
  employerProgramme("citadel","citadel-discover","hong-kong",discoverBase+"hong-kong/","Hong Kong"),
  employerProgramme("citadel","citadel-discover","india",discoverBase+"apply-india/","India"),
  { ...employerProgramme("optiver","optiver-futurefocus","emea-quants",
    "https://www.optiver.com/join-us/jobs/trading/amsterdam/futurefocus-quants-2027","FutureFocus: Quants"),priority:105 },
  janeStreetProgramme("bridge","Bridge"),
  janeStreetProgramme("fttp","FTTP"),
  janeStreetProgramme("insight","INSIGHT"),
  janeStreetProgramme("see","SEE"),
  employerProgramme("hrt","hrt-summer","students","https://www.hudsonrivertrading.com/student-opportunities/","Summer Internships"),
  employerProgramme("gresearch","g-research-summer","quant-research",
    "https://www.gresearch.com/vacancies/quant-research-internship/","Quant Research Internship"),
  employerProgramme("gresearch","g-research-summer","software-engineering",
    "https://www.gresearch.com/vacancies/software-engineering-intern/","Software Engineering Internship"),
  employerProgramme("gresearch","g-research-summer","infrastructure",
    "https://www.gresearch.com/vacancies/infrastructure-software-engineering-internship/","Infrastructure Software Engineering Internship"),
  employerProgramme("gresearch","g-research-summer","data-science",
    "https://www.gresearch.com/vacancies/data-science-internship/","Data Science Internship"),
  employerProgramme("gresearch","g-research-summer","natural-language",
    "https://www.gresearch.com/vacancies/natural-language-processing-internship/","Natural Language Processing Internship"),
  employerProgramme("gresearch","g-research-summer","ml-research",
    "https://www.gresearch.com/vacancies/machine-learning-research-internship/","Machine Learning Research Internship"),
  employerProgramme("gresearch","g-research-summer","ml-engineering",
    "https://www.gresearch.com/vacancies/machine-learning-engineer-intern/","Machine Learning Engineer Internship"),
  board("drw", "drweng"),
  board("jump", "jumptrading"),
  board("tower", "towerresearchcapital"),
  board("gelber-group", "gelbergroup"),
  board("maverick", "maverickderivatives"),
  board("maverick", "maverickderivativesrecruitmentevents"),
  board("charles-river-associates", "charlesriverassociates"),
  board("ft-partners", "financialtechnologypartners"),
  board("marshallwace", "marshallwace"),
  board("marshallwace", "mwnaintern"),
  board("marshallwace", "mwamevents", "greenhouse", 90),
  board("weiss-asset-management", "weissassetmanagement"),
  board("graham-capital-management", "grahamcapitalmanagement"),
  board("gsa-capital", "gsacapital"),
  board("capula", "capula-investment-management-ltd", "workable"),
  board("ccaventus", "arena-investors-lp", "workable"),
  board("flow", "flowtraders"),
  board("maven", "mavensecuritiesholdingltd"),
  board("point72", "point72"),
  board("capstone", "capstoneinvestmentadvisors"),
  board("schonfeld", "schonfeld"),
  board("aquatic-capital-management", "aquaticcapitalmanagement"),
  board("qrt", "quberesearchandtechnologies"),
  board("akuna", "akunacapitalllc"),
  board("ctc", "chicagotradingcampus"),
  board("viking-global-investors", "vikingglobalinvestors"),
  board("virtu", "virtu"),
  board("geneva", "genevatrading"),
  board("fiverings", "fiveringsllc"),
  board("fiverings", "fiveringsevents"),
  board("xtx", "xtxmarketstechnologies"),
  board("pdt-partners", "pdtpartners"),
  board("graviton", "globalcampus"),
  board("graviton", "gravitonresearchcapital"),
  board("exoduspoint", "xpcampus"),
  board("exoduspoint", "exoduspoint"),
  board("belvedere", "belvederetrading", "lever"),
  board("wintermute", "wintermute-trading", "lever"),
  board("keyrock", "keyrock", "ashby"),
  board("imc", "imc", "greenhouse-eu", 60),
  {
    id: "smartrecruiters:SocieteGenerale4", firm: "socgen", adapter: "smartrecruiters", interval: 60,
    url: "https://api.smartrecruiters.com/v1/companies/SocieteGenerale4/postings",
    evidence: "https://careers.smartrecruiters.com/SocieteGenerale4/internships",
    policy: "https://developers.smartrecruiters.com/docs/posting-api",
    priority: 100, exhaustive: false, enabled: false, blocked: "permission",
    permission: "publisher-approval-pending", liveState: "robots_disallowed",
    restriction: "Live robots policy disallowed the Posting API route. Employer-authorised replacement required.",
  },
  {
    id: "careers:deshaw-campus", firm: "deshaw", adapter: "deshaw-campus", interval: 60,
    url: "https://campus.deshaw.com/",
    evidence: "https://campus.deshaw.com/",
    policy: "https://www.deshaw.com/assets/important-disclosure/Terms_and_Conditions_of_Use.pdf",
    priority: 110, exhaustive: false, enabled: false, blocked: "permission",
    permission: "commercial-reuse-permission-required", liveState: "unverified",
  },
  ...competitionSources,
  ...expanded.map(({ firm, token, adapter, interval, relevance, origin }) => ({
    ...board(firm, token, adapter, relevance ? interval : Math.max(120, interval)), relevance: relevance || 1,
    ...(origin ? { origin } : {}),
    ...(firm === "optiver" ? { applyOrigin: "https://www.optiver.com", applyPath: "/join-us/jobs/" } : {}),
  })),
];

// Public candidate-facing ATS portals already recorded on employer pages in firms.json.
// They start unverified: listings stay labelled unverified until the route has passed
// two successful, structurally valid checks (source_health.validations >= 2).
// Firms whose own terms restrict automated commercial use are excluded entirely.
const portalAdapters = new Set(["workday","oracle","eightfold","recruitee","breezy","pinpoint","personio"]);
// Platforms already handled by board(). Runtime discovery may register new tenants of these.
const boardAdapters = new Set(["greenhouse","greenhouse-eu","lever","lever-eu","ashby","workable"]);
const termsRestricted = firm => (firm.portals || []).some(portal => /\bterms\b|commercial (?:re)?use|commercial use/i.test(portal.restriction || ""));
const broadBoards = new Set(["Quant & Prop Trading","Hedge Fund"]);
export function portalSource(firm, portal, origin = "registry") {
  const route = portalRoute(portal.url, portal.platform);
  if (!route) return null;
  if (boardAdapters.has(route.platform)) {
    const { enabled, blocked, restriction, ...source } = board(firm.id, route.token, route.platform, 240);
    // Earlier Ashby holds were tenant-specific 403s. A new tenant is tried once;
    // a 401/403 or robots refusal pauses it permanently and is reported.
    return { ...source, relevance: broadBoards.has(firm.sector) ? 2 : 1, permission: "vendor-public-read", origin };
  }
  if (!portalAdapters.has(route.platform)) return null;
  const listDetail = ["workday","oracle","eightfold"].includes(route.platform);
  const broad = broadBoards.has(firm.sector);
  return {
    id: `${route.platform}:${route.token}`, firm: firm.id, adapter: route.platform,
    url: route.url, evidence: route.evidence, policy: new URL("/robots.txt", route.url).href,
    interval: listDetail ? 360 : 240, priority: 100, relevance: broad ? 2 : 1,
    // List-and-detail scans only prove completeness when every query is paged to the end.
    exhaustive: !listDetail,
    ...(listDetail ? { scope: {
      queries: broad ? [""] : ["intern","spring","insight","competition"],
      pageCap: broad ? 5 : 3, detailBudget: 5,
      ...(route.site ? { site: route.site } : {}), ...(route.domain ? { domain: route.domain } : {}),
    } } : {}),
    permission: "candidate-facing-public-endpoint", liveState: "unverified", origin,
  };
}
// Employers' own careers sites, read page by page where robots allow the pages used
// (11 Dec 2026). Their Workday tenants refuse automated reads, so these replace them for
// listing, posted dates and closing dates. They start unverified, like other portals.
const careerSite = (id, firm, adapter, url, evidence, scope = {}) => ({
  id, firm, adapter, url, evidence, policy: new URL("/robots.txt", url).href, interval: 360, priority: 100, relevance: 1,
  exhaustive: false, scope: { detailBudget: 10, ...scope }, permission: "employer-careers-site", liveState: "unverified", origin: "registry",
});
sources.push(
  careerSite("radancy:barclays", "barclays", "radancy", "https://search.jobs.barclays/category/early-careers-jobs/13015/8736272/1",
    "https://search.jobs.barclays/early-careers", { dateOrder: "dmy", pageCap: 6 }),
  careerSite("radancy:citi", "citi", "radancy", "https://jobs.citi.com/category/summer-analyst-jobs/287/9400592/1",
    "https://jobs.citi.com/", { dateOrder: "mdy", pageCap: 6, categories: [
      "https://jobs.citi.com/category/summer-associate-jobs/287/9439760/1", "https://jobs.citi.com/category/internship-jobs/287/9252656/1"] }),
  careerSite("phenom:state-street", "state-street", "phenom", "https://careers.statestreet.com/global/en/c/internships-and-development-programs-jobs",
    "https://careers.statestreet.com/global/en/c/internships-and-development-programs-jobs", { pageCap: 5 }),
  careerSite("phenom:rbc", "rbc", "phenom", "https://jobs.rbc.com/ca/en/c/rotational-programs-internships-jobs",
    "https://jobs.rbc.com/ca/en/c/rotational-programs-internships-jobs", { pageCap: 5 }),
  careerSite("wellsfargo:careers", "wellsfargo", "wellsfargo", "https://www.wellsfargojobs.com/sitemap.xml",
    "https://www.wellsfargojobs.com/en/early-careers/"),
);

const portalSources = [];
for (const firm of firms) {
  if (termsRestricted(firm)) continue;
  for (const portal of firm.portals || []) {
    if (!portalAdapters.has(portal.platform)) continue;
    const source = portalSource(firm, portal);
    if (source && !sources.some(s => s.id === source.id) && !portalSources.some(s => s.id === source.id)) portalSources.push(source);
  }
}
sources.push(...portalSources);

export const firmById = new Map(firms.map(firm => [firm.id, firm]));
export const sourceById = new Map(sources.map(source => [source.id, source]));
// Code-reviewed routes. Runtime routes discovered autonomously are added to
// sourceById by routes.mjs and never shadow these.
export const staticSourceIds = new Set(sources.map(source => source.id));

export function normaliseName(value) {
  return String(value).normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

const aliases = new Map();
for (const firm of firms) {
  for (const name of [firm.name, ...firm.aliases || [], ...firm.previousNames || []]) {
    const label = normaliseName(name);
    if (aliases.has(label) && aliases.get(label) !== firm.id) throw Error(`Duplicate firm alias: ${name}`);
    aliases.set(label, firm.id);
  }
}

export function firmId(name) {
  return aliases.get(normaliseName(name)) || null;
}
