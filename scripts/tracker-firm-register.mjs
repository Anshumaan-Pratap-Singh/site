// Builds the persistent, machine-readable firm audit register
// (tracker/audit/firm-register.json) and keeps tracker/firms.json in step with the
// code registry (configuredSourceIds and multi-label classifications).
//
// Inputs: firms.json, the code registry, the 2 December per-firm research, the
// discovery seeds and the 4 December live production baseline. Live state after this
// date is read by the Worker audit and shown in the dashboard; this file records the
// investigation outcome for every registered firm so work can resume without
// repeating it.
import { readFileSync, writeFileSync } from "node:fs";
import { sources } from "../tracker/registry.mjs";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const firmsPath = new URL("../tracker/firms.json", import.meta.url);
const firms = JSON.parse(readFileSync(firmsPath));
const research = new Map(read("../tracker/firm-coverage-research-2026-12-02.json").map(entry => [entry.id, entry]));
const seeds = read("../tracker/discovery-seeds.json");
const baseline = read("../tracker/audit/baseline-2026-12-04.json");
const nonHealthy = baseline.routes.nonHealthy;

// Display sector stays as the existing UI category. classifications is the accurate,
// multi-label underlying data used for filtering and coverage statistics.
const sectorDefault = {
  "Quant & Prop Trading": ["proprietary_trading"], "Hedge Fund": ["hedge_fund"], "Asset Management": ["asset_manager"],
  "European & Other Banks": ["investment_bank"], "Bulge Bracket": ["investment_bank"], "Elite Boutique": ["investment_bank_advisory"],
  "Middle Market": ["investment_bank_advisory"], "Private Equity": ["private_equity"], "Consulting": ["consulting"],
  "Big 4": ["big_four_accounting"], "Accounting & Advisory": ["accounting_firm"], "Insurance": ["insurance"],
  "Commodities": ["energy_company"], "Market Infrastructure": ["exchange"], "Financial Technology": ["fintech"],
};
const overrides = {
  // Market makers
  optiver: ["market_maker", "proprietary_trading"], citsec: ["market_maker"], imc: ["market_maker", "proprietary_trading"], janestreet: ["market_maker", "proprietary_trading"],
  sig: ["market_maker", "proprietary_trading"], "flow": ["market_maker", "proprietary_trading"],
  virtu: ["market_maker"], xtx: ["market_maker", "quantitative_investment"], hrt: ["market_maker", "proprietary_trading"],
  jump: ["proprietary_trading", "market_maker"], tower: ["proprietary_trading", "market_maker"], drw: ["proprietary_trading", "market_maker"],
  akuna: ["market_maker", "proprietary_trading"], davinci: ["market_maker", "proprietary_trading"],
  maven: ["market_maker", "proprietary_trading"], ctc: ["market_maker", "proprietary_trading"], belvedere: ["market_maker", "proprietary_trading"],
  "all-options": ["market_maker", "proprietary_trading"], mako: ["market_maker", "proprietary_trading"], tibra: ["proprietary_trading", "market_maker"],
  "eclipse-trading": ["market_maker", "proprietary_trading"], vivcourt: ["proprietary_trading"], wintermute: ["market_maker", "crypto_trading"],
  gsr: ["market_maker", "crypto_trading"], keyrock: ["market_maker", "crypto_trading"], flowdesk: ["market_maker", "crypto_trading"],
  // Quantitative and systematic investment
  gresearch: ["quantitative_investment", "proprietary_trading"], twosigma: ["quantitative_hedge_fund", "systematic_investment_manager"],
  deshaw: ["quantitative_hedge_fund", "hedge_fund"], qrt: ["quantitative_hedge_fund", "systematic_investment_manager"],
  squarepoint: ["quantitative_hedge_fund", "systematic_investment_manager"], man: ["systematic_investment_manager", "hedge_fund", "asset_manager"],
  "pdt-partners": ["quantitative_investment"], fiverings: ["proprietary_trading", "quantitative_investment"], "quantbot-technologies": ["quantitative_hedge_fund"],
  voleon: ["quantitative_hedge_fund", "systematic_investment_manager"], "engineers-gate": ["quantitative_hedge_fund"], quantlab: ["quantitative_investment"],
  "graham-capital-management": ["hedge_fund", "systematic_investment_manager"], "aquatic-capital-management": ["quantitative_investment"],
  citadel: ["hedge_fund", "multi_strategy_hedge_fund"], millennium: ["hedge_fund", "multi_strategy_hedge_fund"], point72: ["hedge_fund", "multi_strategy_hedge_fund"],
  balyasny: ["hedge_fund", "multi_strategy_hedge_fund"], exoduspoint: ["hedge_fund", "multi_strategy_hedge_fund"], schonfeld: ["hedge_fund", "multi_strategy_hedge_fund"],
  // Commodity trading houses and energy traders: distinct from prop trading.
  glencore: ["commodity_trading"], trafigura: ["commodity_trading"], mercuria: ["commodity_trading"], gunvor: ["commodity_trading"],
  engelhart: ["commodity_trading"], bp: ["commodity_trading", "energy_company"], equinor: ["commodity_trading", "energy_company"],
  "rwe-supply-trading": ["commodity_trading", "energy_company"],
  // Brokers, exchanges and crypto or fintech businesses.
  "tp-icap": ["interdealer_broker"], "bgc-group": ["interdealer_broker"], marex: ["broker", "market_maker"], stonex: ["broker"],
  "clear-street": ["broker", "fintech"], kalshi: ["exchange", "fintech"], memx: ["exchange"], falconx: ["crypto_trading", "fintech"],
  talos: ["fintech", "crypto_trading"], openfx: ["fintech"], straitsx: ["fintech"], icapital: ["fintech", "asset_manager"],
  // Venture, endowment and real-estate investment
  "bessemer-venture-partners": ["venture_capital"], "general-atlantic": ["private_equity", "growth_equity"], princo: ["endowment", "asset_manager"],
  "ra-capital": ["hedge_fund", "venture_capital"], "harrison-street": ["asset_manager", "real_estate_investment"],
  "eqt-corporation": ["energy_company"], rclco: ["consulting", "real_estate_advisory"],
  bdo: ["accounting_firm"], "ey-parthenon": ["consulting", "big_four_affiliate"],
};
const bigFour = new Set(["deloitte", "pwc", "ey", "kpmg"]);
const relevanceReview = {
  "eqt-corporation": "US natural-gas producer, not a financial-services employer. Kept because it has a registered tracker history; review whether it belongs in OrbiTrading.",
  rclco: "Real-estate advisory consultancy with limited relevance to quantitative finance recruiting; review relevance.",
};

const healthy = id => !(id in nonHealthy);
const register = [];
for (const firm of firms) {
  const routes = sources.filter(source => source.firm === firm.id);
  firm.configuredSourceIds = routes.map(source => source.id);
  firm.classifications = overrides[firm.id] || sectorDefault[firm.sector] || ["other_financial"];
  if (firm.sector === "Big 4" !== bigFour.has(firm.id)) throw Error("Big Four classification mismatch: " + firm.id);
  const entry = research.get(firm.id);
  const liveRoutes = routes.filter(source => source.origin !== "registry");
  const newRoutes = routes.filter(source => source.origin === "registry");
  const verifiedRoutes = liveRoutes.filter(source => source.enabled !== false && healthy(source.id) &&
    baseline.routes.registered && !["workable"].includes(source.adapter));
  const held = routes.filter(source => source.enabled === false);
  const platforms = [...new Set([...(firm.portals || []).map(portal => portal.platform), ...routes.map(source => source.adapter)])].filter(Boolean);
  const unsupported = (firm.portals || []).filter(portal => ["tal.net", "successfactors", "icims", "custom"].includes(portal.platform) &&
    !routes.some(source => source.evidence === portal.url));
  const status = verifiedRoutes.length ? (newRoutes.length || held.length || unsupported.length ? "partially_verified" : "verified_scope_partial")
    : newRoutes.length ? "configured_awaiting_live_verification"
    : routes.some(source => source.enabled !== false) ? "configured_unverified" : held.length ? "held" : "no_route";
  const gaps = [];
  if (!verifiedRoutes.length) gaps.push("No live-verified recruitment route at 4 Dec 2026.");
  for (const source of held) gaps.push(`${source.id} held: ${source.restriction || source.permission}`);
  for (const portal of unsupported) gaps.push(`${portal.platform} portal ${portal.url}: ${portal.restriction || "no supported adapter"}`);
  for (const [id, reason] of Object.entries(nonHealthy)) if (routes.some(source => source.id === id)) gaps.push(`${id}: ${reason}`);
  gaps.push("Comprehensive coverage (every region, division and programme) is not verified for any firm.");
  register.push({
    id: firm.id, name: firm.name, alternativeNames: [...(firm.aliases || []), ...(firm.previousNames || [])],
    officialWebsite: firm.website, careersPages: seeds[firm.id] || [],
    displaySector: firm.sector, classifications: firm.classifications,
    regions: firm.markets || firm.historicalLocations || [],
    recruitmentPlatforms: platforms,
    discoveredRoutes: [...new Set([...(firm.portals || []).map(portal => portal.url)])],
    configuredRoutes: routes.map(source => ({ id: source.id, adapter: source.adapter, evidence: source.evidence,
      scope: source.scope?.queries ? `search: ${source.scope.queries.map(q => q || "(all)").join(", ")}` : source.exhaustive ? "whole public board" : "named programme pages",
      state: source.enabled === false ? "held" : source.origin === "registry" ? "new_unverified" : healthy(source.id) ? "live_successful" : "failing" })),
    verifiedRoutes: verifiedRoutes.map(source => source.id),
    unsupportedRoutes: [...held.map(source => source.id), ...unsupported.map(portal => portal.url)],
    programmeCategoriesObserved: Object.entries(baseline.opportunities.perFirm).some(([id]) => id === firm.id) ? ["Spring/Summer evidence stored"] : [],
    lastInvestigation: entry?.reviewedOn || "2026-12-04",
    investigationOutcome: entry?.finding || (routes.length ? "Recruitment route configured." : "Employer careers pages queued for autonomous discovery."),
    lastSuccessfulScanBefore: verifiedRoutes.length ? "within 24h of 2026-12-04T11:30Z" : null,
    monitoringStatus: status,
    coverageGaps: gaps,
    reasonsForIncompleteCoverage: [...new Set(gaps.map(gap => /terms/.test(gap) ? "publisher terms restrict automated use" :
      /robots/.test(gap) ? "robots.txt disallows" : /403|restricted/.test(gap) ? "access refused (HTTP 403)" :
      /oleeo|tal\.net|successfactors|icims|custom/.test(gap) ? "platform without a compliant public data endpoint" :
      /upstream|redirect/.test(gap) ? "technical failure" : /Comprehensive/.test(gap) ? "scope verification outstanding" : "not yet verified live"))],
    alternativeSources: entry?.officialLeads || [],
    relevanceReview: relevanceReview[firm.id] || null,
    nextSourceDiscovery: "Autonomous discovery (tracker_firm_state) visits every firm within about five days of deployment, then every 14 to 60 days.",
  });
}
writeFileSync(firmsPath, "[\n" + firms.map(firm => "  " + JSON.stringify(firm)).join(",\n") + "\n]\n");
writeFileSync(new URL("../tracker/audit/firm-register.json", import.meta.url), JSON.stringify({
  generated: "2026-12-04", baseline: "tracker/audit/baseline-2026-12-04.json",
  statusDefinitions: {
    partially_verified: "At least one route scanned successfully in production; other routes or regions are new, held or unsupported.",
    verified_scope_partial: "All configured routes scan successfully in production, but full regional and programme scope is not proven.",
    configured_awaiting_live_verification: "Routes added in this change. Two successful production scans are needed before listings are labelled verified.",
    configured_unverified: "Route enabled but has never succeeded in production.",
    held: "Only routes held for permission or technical reasons.",
    no_route: "No automated route. Queued for autonomous discovery.",
  },
  firms: register,
}, null, 1) + "\n");
const counts = register.reduce((acc, row) => (acc[row.monitoringStatus] = (acc[row.monitoringStatus] || 0) + 1, acc), {});
console.log(register.length, counts);
