import firms from "./firms.json" with { type: "json" };
import expanded from "./expanded-boards.json" with { type: "json" };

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
  const blocked = adapter === "ashby" ? "permission" : ["greenhouse-eu","workable"].includes(adapter) || ["eqtpartners","straitsx"].includes(token) ? "technical" : null;
  const restriction = adapter === "ashby" ? "Initial live scan returned restricted; rejected phase and permitted reuse remain unconfirmed." :
    token === "mangroup" ? "Man Group confirms the European candidate board. The previous API attempt failed before a robots policy was cached, and an authorised European data endpoint has not been confirmed." :
    (adapter === "greenhouse-eu" || ["eqtpartners","straitsx"].includes(token)) ? "Public employer board exists; the European feed hostname or tenant has not been corroborated." :
    adapter === "workable" ? "Initial live scan redirected; the exact canonical API destination remains unconfirmed." : null;
  const vendor = boards[adapter];
  return {
    id: `${adapter}:${token}`, firm, adapter: adapter === "greenhouse-eu" ? "greenhouse" : adapter, interval,
    evidence: vendor.public + token, policy: vendor.docs,
    url: vendor.api + token + (adapter.startsWith("greenhouse") ? "/jobs?content=true" : adapter === "workable" ? "?details=true" : ""),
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
  ...expanded.map(({ firm, token, adapter, interval, relevance }) => ({
    ...board(firm, token, adapter, relevance ? interval : Math.max(120, interval)), relevance: relevance || 1,
    ...(firm === "optiver" ? { applyOrigin: "https://www.optiver.com", applyPath: "/join-us/jobs/" } : {}),
  })),
];

export const firmById = new Map(firms.map(firm => [firm.id, firm]));
export const sourceById = new Map(sources.map(source => [source.id, source]));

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
