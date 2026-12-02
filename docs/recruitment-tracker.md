# OrbiTrading recruitment tracker coverage and rollout

## Review status

Draft PR #1 adds the private autonomous tracker and expands its coverage. The 2 December 2026 audit documents **206 registered employers, 86 enabled source routes across 79 employers, and 18 employer-verified listing records**. An enabled route means the scheduler is configured to check it. Direct recruitment-feed reads were blocked at the development proxy, so production polling remains unverified. The tracker has no evidence of comprehensive regional and programme coverage at any firm.

| Measure | Original tracker | Draft at 62c1c9e | Updated draft |
| --- | ---: | ---: | ---: |
| Registered firms | 151 | 151 | 206 |
| Enabled routes | 0 | 42 | 86 |
| Firms with an enabled route | 0 | 35 (23.2%) | 79 (38.3%) |
| Original firms with an enabled route | 0 | 35 of 151 | 45 of 151 (29.8%) |
| Newly registered firms with an enabled route | 0 | 0 | 34 of 55 (61.8%) |
| Registered firms awaiting an enabled route | 151 | 116 | 127, including 106 original firms |
| Verified seeded listing records as of audit | No verified timestamps | 5 | 18 |
| Successfully polled production feeds | — | Unverified | Unverified |
| Firms with every regional and campus route verified | — | 0 | 0 |

The original tracker bundled 344 rows. It treated missing availability as open, making the displayed 200 apparent openings at the original audit unsafe as a coverage benchmark. The UI continues to expose the legacy archive while counting open listings from evidenced states. Seed verification is date-level evidence of the advertised programme and application control. Subsequent snapshots, closures, deadlines and errors can change the current total.

The [firm inventory](../tracker/firms.json) lists each canonical identity, original or new provenance, official name, aliases, previous names, website, known markets or explicitly unverified historical locations, portal scope and blocker, configured source IDs, and recruitment versus interview-preparation coverage. The [source inventory](../tracker/sources.json) lists every exact endpoint, scheduler interval, evidence, policy, and operational verification status. The [expanded board declarations](../tracker/expanded-boards.json) are inputs to the runtime registry. Run `node scripts/recruitment-inventory.mjs` to regenerate the source inventory after a registry change. The unit test compares the inventory against runtime configuration.

## Research method and remaining gaps

Each of the 116 original firms without an enabled source received a firm-specific careers search. The audit recorded official employer pages, employer-branded boards and available campus, technology, insight and regional entry points. Original identifiers and display names remain stable. A specific careers page or ATS listing is evidence of the entity or programme. An endpoint requires separate evidence and an applicable permission basis.

The audit used publicly indexed views of The Trackr, Internvest, Ahmad’s Trackr, SimplyTK, Jorb, Fyntraq, Bright Network, Higherin, targetjobs and eFinancialCareers. Waddle Street, university resources and public industry research supplied additional leads. The firm inventory distinguishes a recorded tracker lead from independent confirmation and links the actual evidence. The evidence covers publicly discoverable results. Private catalogues, protected exports and complete competitor datasets were unavailable or would require permission. None of the competitor data is ingested or reproduced as a database.

- Independently investigated exchange and industry sources included Euronext’s [liquidity-provider roster](https://www.euronext.com/en/trading/membership/liquidity-provision), the [All Options Euronext listing](https://www.euronext.com/en/about/media/bell-ceremony-archive/all-options-expands-options-liquidity-provider-euronext), [FIA PTG membership](https://www.fia.org/ptg/articles/membership), [CME liquidity providers](https://www.cmegroup.com/trading/equity-index/btic-block-liquidity-providers.html), [HKEX derivatives market makers](https://www.hkex.com.hk/Products/Listed-Derivatives/Market-Maker-Program/List-of-Market-Makers_Liquidity-Providers?sc_lang=en), [SGX RegCo membership](https://regco.sgx.com/memberships) and the [ASX trading participant directory](https://www.asx.com.au/content/dam/asx/participants/lists-of-participants/asx-trading-participant.pdf). Registration or exchange membership was used for firm discovery, with employer evidence for programmes.
- The audit also checked the [SEC record for CCaventus](https://adviserinfo.sec.gov/firm/summary/269854), [DV Equities’ SEC filing](https://www.sec.gov/Archives/edgar/data/1841659/000184165925000002/DVEQFC2024.pdf) and [Companies House filings for WEBB Traders UK](https://find-and-update.company-information.service.gov.uk/company/10777356). European, North American, Singaporean, Hong Kong, Australian, and other Asian recruitment sites were examined, including authorities and firms with no current eligible programme.
- Redburn Atlantic resolves to the existing Rothschild & Co identity because the programme uses Rothschild’s recruiting portal. Greenhill retains its existing identifier while the inventory notes Mizuho’s shared recruiting route. Centalion uses one stable ID for the employer that formerly traded as Gunvor. The APT industry association was excluded as an employer. Separate employing or recruiting entities such as Citadel and Citadel Securities remain separate. Preparation content was not manufactured for newly registered firms.
- 44 routes were added within the documented Greenhouse, Ashby and Workable interfaces. Optiver’s branded main public board is enabled, while its FutureFocus and separate event routes remain gaps. Other original-source expansions include Da Vinci, Man Group, iSAM, EQT Student Careers, Verition, Tudor, Ardea, Pension Insurance Corporation, and Synthesis. The registry distinguishes EQT Group from EQT Corporation, and Headlands Technologies from Headlands Research.

### Direct endpoint checks and permissions

Direct control requests to GitHub reached the origin. Curl reported `CONNECT tunnel failed, response 403` with the development Envoy proxy for Greenhouse US/EU feeds, Ashby, WEBB’s Recruitee route, D. E. Shaw robots and a known recruiter job page. The development restriction occurred before an employer could answer. The web index retrieved the Greenhouse job page, while JSON feed URLs were unavailable through that index. Belvedere’s earlier public-page fetch returned 403, which did not establish its API behaviour. No direct feed result or robots approval is inferred from these outcomes.

| Portal group | Evidence and integration status |
| --- | --- |
| Greenhouse, Ashby, Lever, Workable, SmartRecruiters | Documented job-board readers with employer-specific tenant and scope evidence. All adapter contracts have deterministic fixture coverage. Each actual feed awaits live access and policy checks. [Greenhouse](https://docs.greenhouse.io/job-board.html) · [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) · [Lever](https://github.com/lever/postings-api) · [Workable](https://help.workable.com/hc/en-us/articles/115012771647-Using-the-Workable-API-to-create-a-careers-page) · [SmartRecruiters](https://developers.smartrecruiters.com/docs/posting-api) |
| Workday | Employer-facing job pages were found for PEAK6, Blackstone, major banks, insurers, and asset managers. Ask the employer’s recruiting administrator for an approved jobs feed or integration. Undocumented CXS browser endpoints were excluded. [Workday recruiting publication](https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/job-postings/san1382037386823.html) |
| Oracle Recruiting and Tal.net/Oleeo | Distinct Goldman Sachs, J.P. Morgan, BDO and Lazard Oracle sites and Morgan Stanley, BlackRock, Evercore, Jefferies, and Moelis campus routes were recorded. Oracle documents partner provisioning, but no tenant-specific authorisation was supplied. Tal.net candidate pages do not establish a supported export or reuse rights. [Oracle partner provisioning](https://docs.oracle.com/en/cloud/saas/talent-management/faimh/set-up-partner-integration-provisioning.html) |
| iCIMS | Susquehanna’s US, global campus, quant and event pages are distinct. Request the recruiting administrator’s enabled distribution feed and permitted reuse terms. [iCIMS Standard XML Feed](https://developer-community.icims.com/platform/services/standard-xml-feed-job-boards) |
| Eightfold | Millennium’s main and campus microsites remain separate evidence. Obtain an approved recruiting integration or publication feed from the employer. [Millennium students](https://www.mlp.com/careers/students/) · [Campus](https://campusjobs.mlp.com/) |
| SAP SuccessFactors | HSBC, Standard Chartered and other candidate pages were documented separately. Obtain a configured employer or partner feed through official recruiting channels. [SAP distribution](https://help.sap.com/docs/SAP_SUCCESSFACTORS_RECRUITING/8477193265ea4172a1dda118505ca631/distribution-to-job-boards?locale=en-US) |
| Recruitee and Breezy | WEBB and AFS careers pages are separate from Recruitee’s token-based integration. Marex’s Breezy board shows an expression of interest, which is excluded. Request an employer-authorised integration for each. [Recruitee](https://support.recruitee.com/en/articles/1066286-show-jobs-on-your-own-website) · [Breezy](https://developer.breezy.hr/reference/listpositions) |
| Custom employer sites | Jane Street, Citadel, Citadel Securities, Hudson River Trading, G-Research, Two Sigma, Squarepoint, Mako, Brevan Howard and others have indexed evidence but remaining API, terms or portal-scope gaps. The exact original candidate paths and limitations are recorded per firm. Jane Street SEE and Optiver Singapore can be included as date-stamped evidence without relying on scraping new records. Brevan Howard’s indexed Singapore trading posting explicitly says it was filled. Geneva’s examined link redirected to the general board. |
| D. E. Shaw campus and regional recruiting | The London Insight 2027 seed retains its original alias, deadline, eligibility and application URL. The terms restrict commercial reuse and the application endpoint has an interactive validation redirect. The campus parser stays permission-blocked. Contact the employer’s published campus recruiting channel for a permitted feed or explicit commercial-use consent before enabling it. [Campus](https://campus.deshaw.com/) · [Careers](https://www.deshaw.com/careers) · [Terms](https://www.deshaw.com/assets/important-disclosure/Terms_and_Conditions_of_Use.pdf) |
| External recruitment trackers | Their public pages served as leads. No reusable production feed was established. Internvest’s report attribution licence is scoped to report data. Ahmad’s Trackr and SimplyTK maintain separate products and terms. Publisher contact or an approved feed is needed for syndication. [The Trackr](https://the-trackr.com/terms-of-use/) · [Internvest](https://internvest.com/report) · [Ahmad’s Trackr](https://ahmadstrackr.me/terms) · [SimplyTK](https://simplytk.com/terms) · [eFinancialCareers recruiter API](https://recruitershub.efinancialcareers.com/documentation/api-documentation) |

## Added employer identities

| Employer | Existing category | Official website | Discovery | Adapter coverage |
| --- | --- | --- | --- | --- |
| AFS Group | Quant & Prop Trading | [Official](https://www.afsgroup.nl/) | [Independent](https://afsgroup.recruitee.com/) | no-enabled-source |
| Aksia | Asset Management | [Official](https://www.aksia.com/) | [Independent](https://job-boards.greenhouse.io/aksia/) | partial |
| All Options | Quant & Prop Trading | [Official](https://www.alloptions-international.com/) | [Tracker](https://fyntraq.io/companies/all-options) · [Independent](https://www.euronext.com/en/about/media/bell-ceremony-archive/all-options-expands-options-liquidity-provider-euronext) | no-enabled-source |
| AXQ Capital | Hedge Fund | [Official](https://www.axqcap.com/) | [Independent](https://quantnet.com/resources/axq-capital.11944/) | partial |
| Barak Market Making | Quant & Prop Trading | [Official](https://barakmarketmaking.com) | [Independent](https://barakmarketmaking.com/careers/) | no-enabled-source |
| Baron Capital | Asset Management | [Official](https://www.baroncapitalgroup.com/) | [Independent](https://job-boards.greenhouse.io/baroncapital) | partial |
| Bessemer Venture Partners | Private Equity | [Official](https://www.bvp.com/) | [Independent](https://job-boards.greenhouse.io/bvpanalyst) | partial |
| BGC Group | Quant & Prop Trading | [Official](https://www.bgcg.com) | [Independent](https://www.bgcg.com/careers/) | no-enabled-source |
| BlockTech | Quant & Prop Trading | [Official](https://blocktech.com/) | [Tracker](https://fyntraq.io/companies/blocktech) · [Independent](https://jobs.ashbyhq.com/blocktech/bf4262c6-4bfc-4359-a983-1c01e95f7a3f) | partial |
| BMO Capital Markets | European & Other Banks | [Official](https://capitalmarkets.bmo.com/) | [Independent](https://capitalmarkets.bmo.com/en/careers/) | no-enabled-source |
| bp | Quant & Prop Trading | [Official](https://www.bp.com) | [Tracker](https://www.brightnetwork.co.uk/internships/bp/) · [Independent](https://careers.bp.com/early-careers/internships) | no-enabled-source |
| Bracebridge Capital | Hedge Fund | [Official](https://www.bracebridgecapital.com/) | [Independent](https://job-boards.greenhouse.io/bracebridgecapital) | partial |
| Centalion | Quant & Prop Trading | [Official](https://centalion.com/) | [Independent](https://gunvor.wd3.myworkdayjobs.com/Gunvor_Careers/job/Geneva/Graduate-Program---Trading---Supply-Chain_JR102788-1) · [Independent](https://centalion.com/news/gunvor-becomes-centalion/) | no-enabled-source |
| CIBC Capital Markets | European & Other Banks | [Official](https://cibccm.com/) | [Independent](https://cibc.wd3.myworkdayjobs.com/campus/job/Toronto-ON/Global-Markets--Summer-2027-Analyst--4-months-_2618795) | no-enabled-source |
| Clear Street | Middle Market | [Official](https://clearstreet.io/) | [Independent](https://job-boards.greenhouse.io/clearstreet) | partial |
| Cygnum Capital | Middle Market | [Official](https://www.cygnumcapital.com) | [Tracker](https://app.the-trackr.com/company/cygnum-capital) · [Independent](https://www.cygnumcapital.com/careers) | no-enabled-source |
| Ducera Partners | Elite Boutique | [Official](https://ducerapartners.com/) | [Independent](https://job-boards.greenhouse.io/ducerapartnerscampus) | partial |
| DV Trading | Quant & Prop Trading | [Official](https://dvtrading.co/) | [Tracker](https://www.jorb.ai/firms/dv-trading) · [Independent](https://www.sec.gov/Archives/edgar/data/1841659/000184165925000002/DVEQFC2024.pdf) | partial |
| Eclipse Trading | Quant & Prop Trading | [Official](https://www.eclipsetrading.com/) | [Independent](https://www.hkex.com.hk/Products/Listed-Derivatives/Market-Maker-Program/List-of-Market-Makers_Liquidity-Providers?sc_lang=en) | partial |
| Engelhart | Quant & Prop Trading | [Official](https://www.ectp.com/) | [Independent](https://job-boards.greenhouse.io/engelhart) | partial |
| Equinor | Quant & Prop Trading | [Official](https://www.equinor.com/) | [Independent](https://www.equinor.com/careers/finance-and-trading) | no-enabled-source |
| FalconX | Quant & Prop Trading | [Official](https://www.falconx.io/) | [Independent](https://www.falconx.io/) | partial |
| Flowdesk | Quant & Prop Trading | [Official](https://www.flowdesk.co/) | [Independent](https://www.flowdesk.co/company) | partial |
| Garda Capital Partners | Hedge Fund | [Official](https://www.gardacp.com/) | [Independent](https://www.gardacp.com/careers/) | partial |
| GCM Grosvenor | Asset Management | [Official](https://www.gcmgrosvenor.com/) | [Independent](https://www.gcmgrosvenor.com/open-positions/) | partial |
| Glencore | Quant & Prop Trading | [Official](https://www.glencore.com/) | [Independent](https://www.glencore.com/en/careers/early-careers) | partial |
| GSR | Quant & Prop Trading | [Official](https://www.gsr.io/) | [Independent](https://job-boards.greenhouse.io/gsrmarkets/jobs/5040312101) | partial |
| Headlands Technologies | Quant & Prop Trading | [Official](https://www.headlandstech.com/) | [Independent](https://www.headlandstech.com/) | partial |
| Kalshi | Quant & Prop Trading | [Official](https://kalshi.com/) | [Independent](https://job-boards.greenhouse.io/kalshi) | partial |
| LLR Partners | Private Equity | [Official](https://www.llrpartners.com/) | [Independent](https://job-boards.greenhouse.io/llrpartnersjobs) | partial |
| Marex | Quant & Prop Trading | [Official](https://www.marex.com) | [Independent](https://www.marex.com/careers/internship-opportunities) | no-enabled-source |
| Mercuria | Quant & Prop Trading | [Official](https://mercuria.com/) | [Independent](https://mercuria.com/careers/uk-graduate-and-placement-roles/) | no-enabled-source |
| MetaBit Technology | Quant & Prop Trading | [Official](https://metabit-trading.com/) | [Independent](https://job-boards.greenhouse.io/metabittechnologyllc) | partial |
| OpenFX | Quant & Prop Trading | [Official](https://www.openfx.com/) | [Independent](https://job-boards.greenhouse.io/openfx) | partial |
| Pantheon | Private Equity | [Official](https://www.pantheon.com/) | [Independent](https://job-boards.greenhouse.io/pantheonpublic) | partial |
| Pareto Securities | Middle Market | [Official](https://paretosec.com) | [Tracker](https://app.the-trackr.com/company/pareto-securities) · [Independent](https://paretosec.com/our-firm/career/) | no-enabled-source |
| Quantlab | Quant & Prop Trading | [Official](https://www.quantlab.com) | [Independent](https://www.quantlab.com/) | no-enabled-source |
| RA Capital Management | Asset Management | [Official](https://www.racap.com/) | [Independent](https://job-boards.greenhouse.io/racapitalmanagementllc) | partial |
| Radix Trading | Quant & Prop Trading | [Official](https://www.radix-trading.com/) | [Tracker](https://app.the-trackr.com/company/radix-trading) | partial |
| RWE Supply & Trading | Quant & Prop Trading | [Official](https://www.rwe.com/) | [Independent](https://www.rwe.com/en/rwe-careers-portal/early-careers/graduate-programmes/commercial-graduate-programme/) | no-enabled-source |
| STJ Advisors | Middle Market | [Official](https://www.stjadvisors.com) | [Tracker](https://app.the-trackr.com/company/stj-advisors) · [Independent](https://www.stjadvisors.com/careers) | no-enabled-source |
| StoneX | Quant & Prop Trading | [Official](https://www.stonex.com) | [Independent](https://www.stonex.com/en/about/careers/) | no-enabled-source |
| Talos | Quant & Prop Trading | [Official](https://www.talos.com/) | [Independent](https://jobs.ashbyhq.com/talos-trading) | partial |
| Tekmerion Capital | Hedge Fund | [Official](https://www.tekmerion.com/) | [Independent](https://job-boards.greenhouse.io/tekmerion) | partial |
| The Brattle Group | Consulting | [Official](https://www.brattle.com/) | [Independent](https://job-boards.greenhouse.io/thebrattlegroup) | partial |
| The Voleon Group | Hedge Fund | [Official](https://www.voleon.com/) | [Independent](https://jobs.ashbyhq.com/voleon/57f1b666-2f4b-4bad-aac0-fa42a1c8fdf6) | partial |
| Tibra | Quant & Prop Trading | [Official](https://www.tibra.com) | [Independent](https://www.tibra.com/careers/) | no-enabled-source |
| TP ICAP | Quant & Prop Trading | [Official](https://tpicap.com) | [Independent](https://tpicap.com/tpicap/careers/opportunities) | no-enabled-source |
| TPG | Private Equity | [Official](https://www.tpg.com/) | [Independent](https://job-boards.greenhouse.io/tpgcareers) | partial |
| Trafigura | Quant & Prop Trading | [Official](https://www.trafigura.com/) | [Independent](https://www.trafigura.com/careers/early-career-opportunities/) | no-enabled-source |
| TransMarket Group | Quant & Prop Trading | [Official](https://www.transmarketgroup.com/) | [Tracker](https://waddlestreet.com/firms/transmarket) · [Tracker](https://simplytk.com/companies/transmarket-group) · [Tracker](https://internvest.com/intel/transmarket-group/guide) · [Independent](https://job-boards.greenhouse.io/transmarketgroup/jobs/5151581007) | partial |
| VivCourt Trading | Quant & Prop Trading | [Official](https://www.vivcourt.com/) | [Independent](https://www.vivcourt.com/careers/) | partial |
| Warburg Pincus | Private Equity | [Official](https://warburgpincus.com/) | [Independent](https://job-boards.greenhouse.io/warburgpincusllc) | partial |
| WEBB Traders | Quant & Prop Trading | [Official](https://www.webbtraders.com/) | [Independent](https://find-and-update.company-information.service.gov.uk/company/10777356/filing-history/MzQ3OTkzODkxMmFkaXF6a2N4/document) · [Independent](https://ch.tudelft.nl/career/companies/webb-traders/) | no-enabled-source |
| Wincent | Quant & Prop Trading | [Official](https://www.wincent.com/) | [Tracker](https://internvest.com/programs/wincent/quantitative-research-internship-quant-research-trading-starting-summer-2027) | partial |

## Enabled and disabled source routes

| Firm | Board evidence | Adapter | Base minutes | State |
| --- | --- | --- | ---: | --- |
| Aksia | [greenhouse:aksia](https://job-boards.greenhouse.io/aksia) | greenhouse | 120 | Enabled, feed unverified |
| Akuna Capital | [greenhouse:akunacapitalllc](https://job-boards.greenhouse.io/akunacapitalllc) | greenhouse | 30 | Enabled, feed unverified |
| Aquatic Capital Management | [greenhouse:aquaticcapitalmanagement](https://job-boards.greenhouse.io/aquaticcapitalmanagement) | greenhouse | 120 | Enabled, feed unverified |
| Ardea Partners | [ashby:ardea-partners](https://jobs.ashbyhq.com/ardea-partners) | ashby | 120 | Enabled, feed unverified |
| AXQ Capital | [greenhouse:axq](https://job-boards.greenhouse.io/axq) | greenhouse | 120 | Enabled, feed unverified |
| Baron Capital | [greenhouse:baroncapital](https://job-boards.greenhouse.io/baroncapital) | greenhouse | 120 | Enabled, feed unverified |
| Belvedere Trading | [lever:belvederetrading](https://jobs.lever.co/belvederetrading) | lever | 30 | Enabled, feed unverified |
| Bessemer Venture Partners | [greenhouse:bvpanalyst](https://job-boards.greenhouse.io/bvpanalyst) | greenhouse | 120 | Enabled, feed unverified |
| BlockTech | [ashby:blocktech](https://jobs.ashbyhq.com/blocktech) | ashby | 120 | Enabled, feed unverified |
| Bracebridge Capital | [greenhouse:bracebridgecapital](https://job-boards.greenhouse.io/bracebridgecapital) | greenhouse | 120 | Enabled, feed unverified |
| Capstone | [greenhouse:capstoneinvestmentadvisors](https://job-boards.greenhouse.io/capstoneinvestmentadvisors) | greenhouse | 120 | Enabled, feed unverified |
| Capula Investment Management | [workable:capula-investment-management-ltd](https://apply.workable.com/capula-investment-management-ltd) | workable | 30 | Enabled, feed unverified |
| CCaventus | [workable:arena-investors-lp](https://apply.workable.com/arena-investors-lp) | workable | 120 | Enabled, feed unverified |
| Charles River Associates | [greenhouse:charlesriverassociates](https://job-boards.greenhouse.io/charlesriverassociates) | greenhouse | 120 | Enabled, feed unverified |
| Chicago Trading Company | [greenhouse:chicagotradingcampus](https://job-boards.greenhouse.io/chicagotradingcampus) | greenhouse | 30 | Enabled, feed unverified |
| Clear Street | [greenhouse:clearstreet](https://job-boards.greenhouse.io/clearstreet) | greenhouse | 120 | Enabled, feed unverified |
| D. E. Shaw | [careers:deshaw-campus](https://campus.deshaw.com/) | deshaw-campus | 60 | Permission-blocked |
| Da Vinci Trading | [greenhouse-eu:davinciderivatives](https://job-boards.eu.greenhouse.io/davinciderivatives) | greenhouse | 45 | Enabled, feed unverified |
| DRW | [greenhouse:drweng](https://job-boards.greenhouse.io/drweng) | greenhouse | 30 | Enabled, feed unverified |
| Ducera Partners | [greenhouse:ducerapartnerscampus](https://job-boards.greenhouse.io/ducerapartnerscampus) | greenhouse | 120 | Enabled, feed unverified |
| DV Trading | [greenhouse:dvtrading](https://job-boards.greenhouse.io/dvtrading) | greenhouse | 60 | Enabled, feed unverified |
| Eclipse Trading | [greenhouse:eclipsetrading](https://job-boards.greenhouse.io/eclipsetrading) | greenhouse | 120 | Enabled, feed unverified |
| Engelhart | [greenhouse:engelhart](https://job-boards.greenhouse.io/engelhart) | greenhouse | 120 | Enabled, feed unverified |
| EQT | [greenhouse-eu:eqtstudentcareers](https://job-boards.eu.greenhouse.io/eqtstudentcareers) | greenhouse | 120 | Enabled, feed unverified |
| ExodusPoint | [greenhouse:xpcampus](https://job-boards.greenhouse.io/xpcampus) | greenhouse | 120 | Enabled, feed unverified |
| ExodusPoint | [greenhouse:exoduspoint](https://job-boards.greenhouse.io/exoduspoint) | greenhouse | 120 | Enabled, feed unverified |
| FalconX | [greenhouse:falconx](https://job-boards.greenhouse.io/falconx) | greenhouse | 120 | Enabled, feed unverified |
| Five Rings | [greenhouse:fiveringsllc](https://job-boards.greenhouse.io/fiveringsllc) | greenhouse | 120 | Enabled, feed unverified |
| Five Rings | [greenhouse:fiveringsevents](https://job-boards.greenhouse.io/fiveringsevents) | greenhouse | 120 | Enabled, feed unverified |
| Flow Traders | [greenhouse:flowtraders](https://job-boards.greenhouse.io/flowtraders) | greenhouse | 30 | Enabled, feed unverified |
| Flowdesk | [greenhouse:flowdesk](https://job-boards.greenhouse.io/flowdesk) | greenhouse | 120 | Enabled, feed unverified |
| FT Partners | [greenhouse:financialtechnologypartners](https://job-boards.greenhouse.io/financialtechnologypartners) | greenhouse | 120 | Enabled, feed unverified |
| Garda Capital Partners | [greenhouse:gardacp](https://job-boards.greenhouse.io/gardacp) | greenhouse | 120 | Enabled, feed unverified |
| GCM Grosvenor | [greenhouse:gcmgrosvenor](https://job-boards.greenhouse.io/gcmgrosvenor) | greenhouse | 120 | Enabled, feed unverified |
| Gelber Group | [greenhouse:gelbergroup](https://job-boards.greenhouse.io/gelbergroup) | greenhouse | 120 | Enabled, feed unverified |
| Geneva Trading | [greenhouse:genevatrading](https://job-boards.greenhouse.io/genevatrading) | greenhouse | 120 | Enabled, feed unverified |
| Glencore | [greenhouse:glencoreuk](https://job-boards.greenhouse.io/glencoreuk) | greenhouse | 120 | Enabled, feed unverified |
| Graham Capital Management | [greenhouse:grahamcapitalmanagement](https://job-boards.greenhouse.io/grahamcapitalmanagement) | greenhouse | 120 | Enabled, feed unverified |
| Graviton Research Capital | [greenhouse:globalcampus](https://job-boards.greenhouse.io/globalcampus) | greenhouse | 120 | Enabled, feed unverified |
| Graviton Research Capital | [greenhouse:gravitonresearchcapital](https://job-boards.greenhouse.io/gravitonresearchcapital) | greenhouse | 120 | Enabled, feed unverified |
| GSA Capital | [greenhouse:gsacapital](https://job-boards.greenhouse.io/gsacapital) | greenhouse | 120 | Enabled, feed unverified |
| GSR | [greenhouse:gsrmarkets](https://job-boards.greenhouse.io/gsrmarkets) | greenhouse | 120 | Enabled, feed unverified |
| Headlands Technologies | [greenhouse:headlandstechnologiesllc](https://job-boards.greenhouse.io/headlandstechnologiesllc) | greenhouse | 120 | Enabled, feed unverified |
| IMC | [greenhouse:imc](https://job-boards.greenhouse.io/imc) | greenhouse | 30 | Enabled, feed unverified |
| IMC | [greenhouse-eu:imc](https://job-boards.eu.greenhouse.io/imc) | greenhouse | 60 | Enabled, feed unverified |
| iSAM | [greenhouse-eu:isam](https://job-boards.eu.greenhouse.io/isam) | greenhouse | 120 | Enabled, feed unverified |
| Jump Trading | [greenhouse:jumptrading](https://job-boards.greenhouse.io/jumptrading) | greenhouse | 30 | Enabled, feed unverified |
| Kalshi | [greenhouse:kalshi](https://job-boards.greenhouse.io/kalshi) | greenhouse | 120 | Enabled, feed unverified |
| Keyrock | [ashby:keyrock](https://jobs.ashbyhq.com/keyrock) | ashby | 120 | Enabled, feed unverified |
| LLR Partners | [greenhouse:llrpartnersjobs](https://job-boards.greenhouse.io/llrpartnersjobs) | greenhouse | 120 | Enabled, feed unverified |
| Man Group | [greenhouse-eu:mangroup](https://job-boards.eu.greenhouse.io/mangroup) | greenhouse | 60 | Enabled, feed unverified |
| Marshall Wace | [greenhouse:marshallwace](https://job-boards.greenhouse.io/marshallwace) | greenhouse | 120 | Enabled, feed unverified |
| Marshall Wace | [greenhouse:mwnaintern](https://job-boards.greenhouse.io/mwnaintern) | greenhouse | 120 | Enabled, feed unverified |
| Marshall Wace | [greenhouse:mwamevents](https://job-boards.greenhouse.io/mwamevents) | greenhouse | 90 | Enabled, feed unverified |
| Maven Securities | [greenhouse:mavensecuritiesholdingltd](https://job-boards.greenhouse.io/mavensecuritiesholdingltd) | greenhouse | 30 | Enabled, feed unverified |
| Maverick Derivatives | [greenhouse:maverickderivatives](https://job-boards.greenhouse.io/maverickderivatives) | greenhouse | 120 | Enabled, feed unverified |
| Maverick Derivatives | [greenhouse:maverickderivativesrecruitmentevents](https://job-boards.greenhouse.io/maverickderivativesrecruitmentevents) | greenhouse | 120 | Enabled, feed unverified |
| MetaBit Technology | [greenhouse:metabittechnologyllc](https://job-boards.greenhouse.io/metabittechnologyllc) | greenhouse | 120 | Enabled, feed unverified |
| OpenFX | [greenhouse:openfx](https://job-boards.greenhouse.io/openfx) | greenhouse | 120 | Enabled, feed unverified |
| Optiver | [greenhouse:optiver](https://job-boards.greenhouse.io/optiver) | greenhouse | 45 | Enabled, feed unverified |
| Pantheon | [greenhouse:pantheonpublic](https://job-boards.greenhouse.io/pantheonpublic) | greenhouse | 120 | Enabled, feed unverified |
| PDT Partners | [greenhouse:pdtpartners](https://job-boards.greenhouse.io/pdtpartners) | greenhouse | 120 | Enabled, feed unverified |
| Pension Insurance Corporation | [workable:pension-services-corporation-limited](https://apply.workable.com/pension-services-corporation-limited) | workable | 120 | Enabled, feed unverified |
| Point72 / Cubist | [greenhouse:point72](https://job-boards.greenhouse.io/point72) | greenhouse | 30 | Enabled, feed unverified |
| QRT | [greenhouse:quberesearchandtechnologies](https://job-boards.greenhouse.io/quberesearchandtechnologies) | greenhouse | 30 | Enabled, feed unverified |
| RA Capital Management | [greenhouse:racapitalmanagementllc](https://job-boards.greenhouse.io/racapitalmanagementllc) | greenhouse | 120 | Enabled, feed unverified |
| Radix Trading | [greenhouse:radixuniversity](https://job-boards.greenhouse.io/radixuniversity) | greenhouse | 120 | Enabled, feed unverified |
| Schonfeld | [greenhouse:schonfeld](https://job-boards.greenhouse.io/schonfeld) | greenhouse | 120 | Enabled, feed unverified |
| Société Générale | [smartrecruiters:SocieteGenerale4](https://careers.smartrecruiters.com/SocieteGenerale4/internships) | smartrecruiters | 60 | Enabled, feed unverified |
| Synthesis | [workable:synthesisim](https://apply.workable.com/synthesisim) | workable | 120 | Enabled, feed unverified |
| Talos | [ashby:talos-trading](https://jobs.ashbyhq.com/talos-trading) | ashby | 120 | Enabled, feed unverified |
| Tekmerion Capital | [greenhouse:tekmerion](https://job-boards.greenhouse.io/tekmerion) | greenhouse | 120 | Enabled, feed unverified |
| The Brattle Group | [greenhouse:thebrattlegroup](https://job-boards.greenhouse.io/thebrattlegroup) | greenhouse | 120 | Enabled, feed unverified |
| The Voleon Group | [ashby:voleon](https://jobs.ashbyhq.com/voleon) | ashby | 120 | Enabled, feed unverified |
| Tower Research Capital | [greenhouse:towerresearchcapital](https://job-boards.greenhouse.io/towerresearchcapital) | greenhouse | 30 | Enabled, feed unverified |
| TPG | [greenhouse:tpgcareers](https://job-boards.greenhouse.io/tpgcareers) | greenhouse | 120 | Enabled, feed unverified |
| TransMarket Group | [greenhouse:transmarketgroup](https://job-boards.greenhouse.io/transmarketgroup) | greenhouse | 120 | Enabled, feed unverified |
| Tudor Group | [greenhouse:tudorgroup](https://job-boards.greenhouse.io/tudorgroup) | greenhouse | 120 | Enabled, feed unverified |
| Verition Fund Management | [greenhouse:veritiongroupllcinternships](https://job-boards.greenhouse.io/veritiongroupllcinternships) | greenhouse | 60 | Enabled, feed unverified |
| Viking Global Investors | [greenhouse:vikingglobalinvestors](https://job-boards.greenhouse.io/vikingglobalinvestors) | greenhouse | 120 | Enabled, feed unverified |
| Virtu Financial | [greenhouse:virtu](https://job-boards.greenhouse.io/virtu) | greenhouse | 120 | Enabled, feed unverified |
| VivCourt Trading | [greenhouse:vivcourtevents](https://job-boards.greenhouse.io/vivcourtevents) | greenhouse | 120 | Enabled, feed unverified |
| Warburg Pincus | [greenhouse:warburgpincusllc](https://job-boards.greenhouse.io/warburgpincusllc) | greenhouse | 120 | Enabled, feed unverified |
| Weiss Asset Management | [greenhouse:weissassetmanagement](https://job-boards.greenhouse.io/weissassetmanagement) | greenhouse | 120 | Enabled, feed unverified |
| Wincent | [ashby:wincent](https://jobs.ashbyhq.com/wincent) | ashby | 120 | Enabled, feed unverified |
| Wintermute | [lever:wintermute-trading](https://jobs.lever.co/wintermute-trading) | lever | 120 | Enabled, feed unverified |
| XTX Markets | [greenhouse:xtxmarketstechnologies](https://job-boards.greenhouse.io/xtxmarketstechnologies) | greenhouse | 30 | Enabled, feed unverified |

## Firms awaiting an enabled route

AFS Group, AIG, All Options, AlphaSights, Aluna Partners, American Century Investments, Arch Insurance, Aviva, Baillie Gifford, Bain & Company, Bain Capital, Balyasny, Bank of America, Barak Market Making, Barclays, BBVA, BCG, BDO, BGC Group, BlackRock, Blackstone, BMO Capital Markets, BNP Paribas, BNY, bp, Brevan Howard, Cambridge Associates, Capital Group, CD&R, Centalion, Centerview Partners, CIBC Capital Markets, Citadel, Citadel Securities, Citi, Corient, Crédit Agricole, Cygnum Capital, D. E. Shaw, Deloitte, Deutsche Bank, Eastdil Secured, Equinor, Evercore, EY, EY-Parthenon, Fidelity International, Franklin Templeton, Frontier Economics, FTI Consulting, G-Research, GIC, Goldman Sachs, Greenhill, Guggenheim Partners, Harris Williams, Houlihan Lokey, Howden, HSBC, Hudson River Trading, InfraRed Capital Partners, ING, Investec, J.P. Morgan, Jain Global, Jane Street, Jefferies, KKR, KPMG, L.E.K. Consulting, Lazard, LGT Wealth Management, Lincoln International, Lloyds Banking Group, M&G, Macquarie, Mako, Marex, Marsh McLennan, McKinsey & Company, Mercuria, Millennium, Mizuho, Moelis & Co, Morgan Stanley, MUFG, NatWest Group, NERA Economic Consulting, Nomura, Oliver Wyman, Orchard Global, Pareto Securities, PEAK6, Peel Hunt, Perella Weinberg Partners, PIMCO, Piper Sandler, PJT Partners, PwC, Qatalyst Partners, Quantbot Technologies, Quantlab, RBC Capital Markets, Roland Berger, Rothschild & Co, RWE Supply & Trading, Schroders, Scotiabank, SIG (Susquehanna), Simon-Kucher, SMBC, Squarepoint Capital, Standard Chartered, StepStone Group, STJ Advisors, StoneX, TD Securities, Temasek, The Raine Group, Tibra, TP ICAP, Trafigura, Two Sigma, UBS, WEBB Traders, Wells Fargo, Zurich Insurance.

See the firm inventory’s portal records for the individual restrictions and gaps. The active routes also have partial coverage. Regional, sector and programme completeness requires additional approved feeds and observed reliability.

## Newly verified opportunities

The original five verified records remain in migrations 0002 to 0004. They include D. E. Shaw London Insight 2027, three IMC internships and Graham Capital’s specific New York and Connecticut posting. Migration 0006 adds the records below. Their opening dates remain unknown, and the audit does not infer a deadline when the employer has published none. The [listing evidence inventory](../tracker/verified-2026-12-02.json) records the exact facts used.

| Firm | Employer posting | Delivery location |
| --- | --- | --- |
| DV Trading | [Quantitative Trading Intern - Summer 2027 (DV Equities)](https://job-boards.greenhouse.io/dvtrading/jobs/4702083005) | New York |
| DV Trading | [Quantitative Research Intern - Summer 2027 (DV Equities)](https://job-boards.greenhouse.io/dvtrading/jobs/4733133005) | New York |
| DV Trading | [Trading Intern - Summer 2027 (DV Commodities)](https://job-boards.greenhouse.io/dvtrading/jobs/4719135005) | London |
| DV Trading | [Software Developer Intern - Summer 2027 (DV Equities)](https://job-boards.greenhouse.io/dvtrading/jobs/4733138005) | New York |
| AXQ Capital | [Quantitative Research Intern (PhD, Summer 2027)](https://job-boards.greenhouse.io/axq/jobs/6181069004) | New York |
| Verition Fund Management | [2027 Investment Internship (US)](https://job-boards.greenhouse.io/veritiongroupllcinternships/jobs/5260165007) | Chicago, Greenwich, Houston, Miami, New York, Norwalk, Boston |
| Verition Fund Management | [2027 Technology Internship (London)](https://job-boards.greenhouse.io/veritiongroupllcinternships/jobs/5260623007) | London |
| Point72 / Cubist | [Summer 2027 Quantitative Research Internship](https://job-boards.greenhouse.io/point72/jobs/7297642002) | New York |
| Capstone | [Summer 2027 - Quant Internship](https://job-boards.greenhouse.io/capstoneinvestmentadvisors/jobs/8859054002) | London |
| PDT Partners | [Summer 2027 Quantitative Research Intern - PhD/Postdoctoral](https://job-boards.greenhouse.io/pdtpartners/jobs/8263031) | New York |
| Gelber Group | [Discretionary Trading Internship - Summer 2027](https://job-boards.greenhouse.io/gelbergroup/jobs/4716779006) | Chicago |
| Optiver | [Quantitative Trading Internship (Singapore) - 2027](https://www.optiver.com/join-us/jobs/trading/singapore/quantitative-trading-internship-singapore-2027/apply) | Sydney, Amsterdam |
| Jane Street | [SEE, London 2027](https://www.janestreet.com/apply-see-ldn/) | London |

Optiver lists the role under Singapore recruitment and places interns in Sydney or Amsterdam. Jane Street’s standalone application confirms the availability window of 29 March to 3 April 2027. Those are event dates. The original legacy London Insight listing is a different programme. Verition’s generic Jorb entry has a broader scope than the two verified roles. The old saved key is retained, and the dated role records link directly to the employer. Indexed leads for Ashby JS-only listings, Brevan Howard’s filled role, Engelhart’s general-board redirect and Geneva’s redirect were excluded from verified openings.

## Defects corrected

- Registry policy now lives in a separate D1 field. A configuration disable, permission hold, technical hold, administrator pause, auto-pause and source removal remain distinguishable. Scheduling and Queue consumption both guard source state. Historical data is retained. Endpoint and policy changes clear stale leases and validators as needed.
- Status resets write timestamped tombstones under the existing key and its known aliases. Cloud progress merges applications even if the sync cursor already saw the remote document. Tied resets beat edits, newer legitimate edits win, and transaction results reach the mounted tracker. The same handling covers the Firms preparation view. Existing backups and status keys are accepted. Firm favourites use per-item timestamped operations, fixing the legacy union that re-added removed stars. Other progress and lesson-completion sync remains outside the tracker change.
- Feed adapters mark a record accepting applications on publication evidence. A record with neither explicit availability nor an authoritative published board remains unknown. Explicit numeric offsets and stated GMT or UTC deadlines resolve to instants. Ambiguous local labels, including D. E. Shaw’s January BST wording, remain date-only with a conservative expiry window. Discovery dates never become opening dates.
- Temporary failures, incomplete boards, redirects, count drops and broken links preserve observations. Complete-board absence needs repeated evidence across twelve hours. Near deadlines get more frequent validation. Recognised employer-specific links preserve original portal identity. Cross-source deduplication requires a same-firm exact link or a unique cycle, title and location match. Ambiguous archive aliases remain intact.
- Recent listings are delivered newest first through indexed keyset pagination. The existing search and closed filters retrieve archive records. Application filters retrieve known saved IDs without replaying all historical pages. A partially delivered list keeps its first successful page. Old dynamic records remain in D1, while the default feed favours records from the last 400 days and healthy current boards. Searches with more than 600 matches and default datasets with more than 1,200 returned records need narrower filters or follow-up pagination work.
- The existing desktop, tablet and mobile UI layout and tracker controls were preserved. The two programme categories remain Spring Weeks & Insights and Summer Internships. No new navigation or administration UI was added. Admin diagnostics remain in the private database and logs.

## Scheduling and resource envelope

The 15-minute Cron continues to use the same private Worker, D1 and Queue. The dispatcher honours a 20-message ceiling per tick, with up to 17 source checks, a three-link reserve and up to ten links when source slots are spare. At most one source per firm is selected in each tick. The queue processes one check per invocation and runs up to two concurrently. Conditional HTTP and shared cached robots policies reduce external requests. Pauses after repeated failures allow a probe after 48 hours. Configured base intervals range from 30 to 120 minutes and total 1,604 nominal board checks/day. Overdue sources accrue priority, and recent changes, prior observed recruiting-season months, approaching deadlines and important active sources retain the faster interval. Quiet or empty boards slow to at most six hours. Larger backlogs can delay even high-priority checks.

| Metric | Daily planning estimate | 30-day planning estimate |
| --- | ---: | ---: |
| Cron invocations | 96 | 2,880 |
| Source checks | 650–1,600, with ceiling of approximately 1,632 | 19,500–48,000 |
| Links checked | 288 minimum dispatch slots if due, up to 960 when source slots are spare | 8,640–28,800 |
| Queue messages, all categories | Up to 1,920 | Up to 57,600 |
| Queue operations at three per delivered event | Up to 5,760 | Up to 172,800 |
| Queue operations including two retry reads for every event | Up to 9,600 | Up to 288,000 |
| Recruitment HTTP calls including conditional fetches, robots and detail requests | Roughly 1,200–2,700 | 36,000–81,000 |
| D1 ingestion reads with approximately 150 measured rows per check assumed | Approximately 98,000–240,000 plus admin, link and audit reads | 2.9–7.2 million |
| D1 ingestion writes with approximately 24 rows per check assumed, including indexes | Approximately 16,000–38,400 plus link and audit writes | 480,000–1.15 million |
| Delivery traffic at 500 opened tracker sessions, up to four listing requests per session | About 2,000 gateway calls and up to 2,000 private service calls, plus conditional refreshes and archive queries | About 60,000 of each, plus refreshes and queries |
| Selected D1 listing rows at that traffic, before joins and index scans | Up to 120,000 | Up to 3.6 million |

Assuming 3–20 CPU ms across each Queue event and 3–8 ms per HTTP listing page, the high-volume scenario would use approximately 6–39 seconds/day for Queue processing and 6–16 seconds/day for listing delivery, plus site gateway and Cron CPU. These are sizing assumptions. Cron is limited to 10 ms per invocation, or at most 0.96 seconds/day across 96 ticks. Measure actual CPU by invocation and parse-heavy board before promotion. On storage, assuming 10,000 observation and history rows/year at an effective 2–5 KB each including secondary index overhead, allow 20–50 MB/year. User reports expire after 90 days. Historical listings and status tombstones preserve the history needed for offline devices. Retention and archive-query capacity should be reviewed annually.

The published free thresholds include 100,000 Worker requests/day, 50 subrequests/invocation, 50 D1 queries/invocation, 5 million D1 rows read/day, 100,000 D1 rows written/day, up to 500 MB per D1 database and 10,000 Queue operations/day with 24-hour retention. OrbiTrading’s existing Worker, subscriptions, data delivery and any other current account usage share the applicable account allowances. Account analytics were unavailable during review, so actual combined headroom is unverified. Expected incremental cost is $0 while combined usage fits the Free limits. Near quota, prioritise current routes and deadline-sensitive links. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [Queue pricing](https://developers.cloudflare.com/queues/platform/pricing/)

## Rollout and administrative verification

Use the connected Cloudflare integration after approval. Keep the existing architecture and resources. Target private Worker `orbitrading-tracker`, D1 `orbitrading-tracker-db` in Western Europe with ID `a97378e0-dde6-4a5a-ae40-4771e4e16f8b` and binding `TRACKER_DB`, and Queue `orbitrading-tracker-checks` with producer binding `TRACKER_CHECKS`. Use the private site binding `TRACKER` and the existing `*/15 * * * *` Cron. Keep public routes and previews disabled. Production and sandbox keep their separate billing databases. Sandbox can read listings with its own entitlement and cannot submit reports.

1. Check the existing database, Queue and Worker deployment status through the integration. Provision missing previously approved resources once.
2. Snapshot D1 and apply the tracker migrations in order. The original schema and seeds are 0001 through 0004. Migration 0005 adds registry state, auto-pause expiry, last change, revision and scheduling/delivery indexes. Existing `enabled=0` remains an administrator pause. Migration 0006 adds the 13 verified records.
3. Deploy the tracker independently, then confirm database visibility, authenticated dry probes and Queue health on an approved non-production validation path. Review individual source policy and live responses before enabling flagged portals or claiming verified coverage.
4. Promote the website only through its existing review and release workflow. Verify signed-out and unsubscribed 403, a subscribed tracker response, sandbox report protection, and production reporting after authorised rollout. Check the existing remote Android APK on actual hardware against its configured HTTPS host.
5. Observe an employer update flow through D1 to web and the installed APK with unchanged release versions. Check source health, retry consumption, quota, and approvals for any additional portals.

```sh
# Approved future operations. Reuse existing resources.
npx wrangler d1 migrations apply TRACKER_DB --config wrangler.tracker.jsonc --remote
npx wrangler deploy --config wrangler.tracker.jsonc

# Local package checks for the two website configurations.
node scripts/build-pages.cjs _site
npx wrangler deploy --dry-run --config wrangler.json --env ""
npx wrangler deploy --dry-run --config wrangler.json --env sandbox
```

Use Cloudflare IAM for administration. Store no keys in tracker source and expose no admin endpoint.

```sql
SELECT id, enabled AS admin_allows, registry_state, paused_until, attempted, succeeded,
       next_at, failures, error, detected, accepted, new_count, duration_ms, requests,
       rows_read, rows_written, cursor
FROM source_health ORDER BY failures DESC, next_at;
SELECT code, subject, detail, detected_at FROM coverage ORDER BY code, subject;
SELECT state, reason, count(*) FROM opportunity_history GROUP BY state, reason;
```

The daily coverage snapshot records registered and newly discovered employers, tracker-discovered and independently discovered employers, partial and missing coverage, enabled and polled firms, permission and technical portal gaps, stale sources, registry and operational pauses, classification leads, potential duplicates and broken application links. A zero comprehensive-coverage count is deliberate wherever every relevant regional and campus portal has yet to be verified.

For rollback, pause Cron/Queue and verify all active leases have expired. Roll back the site and/or tracker Worker version as appropriate. Keep additive D1 migrations and tombstones. A rollback to the first tracker version should keep the scheduler paused because it predates the newer registry state, and the earlier client code predates tombstone-aware firm filtering. Use D1 Time Travel only on the tracker database, after exporting and obtaining approval. [Worker rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)

## Local validation

| Check | Result |
| --- | --- |
| Node verification | 107 passed. Includes all original suites, source policy transitions, paused and removed sources, automatic recovery, conflict and offline sync, aliases, exact deadlines, unknown availability, queue bounds and historical pagination. Greenhouse US/EU, Lever, Ashby, Workable, SmartRecruiters and the campus parser are exercised against deterministic fixtures. |
| Browser verification | Chromium tracker passed at six viewport sizes in light and dark modes. Lazy sections, route and responsive matrices, paywall, account menu, native sign-in dispatch simulation and the 58-artwork firm animation suite passed. |
| Local D1 and runtime | Wrangler 4.170.0 applied all six migrations to local D1. Workerd served 18 seed records, accepted a test Cron invocation and persisted the coverage audit. |
| Packaging | Website build and Wrangler dry runs passed for the tracker Worker and both site environments. The build measured roughly 1.50 MB startup JS and 155.6 KB deferred tracker JS, compared with 1.49 MB and 153.2 KB at the original draft. Tracker Worker upload measured approximately 243 KiB uncompressed and 35 KiB gzip in the local dry run. |
| Live and installed app | Official application pages supplied listing evidence. Raw ATS endpoints were blocked at the development proxy. Live Worker ingestion, combined cloud limits and an installed Android APK remain unverified. |

All Cloudflare writes were local. Production Worker, billing and identity resources were outside the rollout, and no GitHub Actions release, remote migration, production deploy or APK build was launched.
