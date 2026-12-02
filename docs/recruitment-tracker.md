# OrbiTrading recruitment tracker implementation and rollout

The tracker now has a private Cloudflare Worker with its own D1 migrations, scheduled ingestion and a protected website API. The existing Firms tracker reads that API, so ordinary recruitment changes flow through the same website and remote Android application without a repository change, website deployment or APK release.

The review branch covers 151 existing firm identities. It schedules 42 employer board routes across 35 firms and includes a disabled campus route for D. E. Shaw. **116 firms still lack an enabled route, and none has verified coverage of every recruiting portal.** Five postings have independent official evidence and are included in the initial migrations. Direct feed requests from the development environment were restricted. Production ingestion and installed Android verification remain rollout gates.

## Original implementation audit

Inspection used repository baseline `18ef606d0c65350bb17cc0782b69905943d572db` and the active v21 asset build, Firms library, lazy section loader, gateway, service worker, Android WebView and release workflows. The old v20 asset is outside the active build. The game-only public demo excludes the tracker.

| Finding | Cause and impact | Change |
| --- | --- | --- |
| Listings went stale between releases | Four arrays embedded 344 rows across 151 firms in the active application bundle. The router extracted them into a lazy JS asset, so a content correction still needed a source change and release. | D1 becomes the live store. The existing section renders a protected feed, preserves the 344-row archive and refreshes while open. |
| Open counts overstated certainty | The legacy default was open. There were 200 apparent open rows, 131 closed, 11 unknown and 2 upcoming at the 2 December 2026 UTC audit date. Some 136 rows had no closing date and no explicit state. Those figures measure the old logic. | Archived open claims appear as unverified. Live availability has separate source-verification metadata. |
| Dates had mixed provenance | Tracker dates, aggregator dates, careers descriptions, unknown values and rolling wording were all combined manually. The client applied a viewer-local end-of-day assumption. | Live data records only application-date evidence. Date-only cutoffs use a conservative elapsed-date rule. Discovery and verification are separate timestamps. Rolling requires affirmative wording. An unverified archive date is labelled. |
| Potentially missing D. E. Shaw opportunity | The audited version already includes the 2027 listing under “Insight Programme (London)”. It links to the campus landing page, omits eligibility and uses a less discoverable name. The campus event is separate from the jobs board. | The official application link, deadline, event date and eligibility are seeded. The legacy status key survives. A dedicated parser is fixture-tested and disabled pending reuse approval. |
| Relevant jobs missing in firms with existing rows | IMC had five curated rows, but the snapshot omitted each of three live US research and engineering roles. The IMC Launchpad archive row points to a talent community form. | Three specific IMC roles are seeded and the US and EU boards are configured independently. Talent communities and expressions of interest are excluded from live classification. |
| Generic and overbroad records | Graham’s static row includes London and New York and links to a general careers page. The employer’s specific live posting covers New York and Connecticut. | The specific posting is tracked independently. The older broad row and its saved status remain available because the scope differs. |
| Deduplication and saved status depended on display text | The old application key is firm plus title. Exact old keys were unique, but the data model could neither establish cross-source identity nor retain a renamed dynamic posting. | Stable D1 IDs and exact source identifiers are primary. Cross-board matches require the same official URL or a unique firm/cycle/title/location match. Explicit legacy aliases and unambiguous official ATS link matches preserve old status updates. |
| Missing and stale sources went unreported | There was no source registry, documented coverage, schedule, link verification or persistent source health. | Registry, checks, source health, closure history, daily coverage exceptions and operator queries are in the tracker implementation. |
| Release cadence coupled data to distribution | The production release branch drives the website Worker and Android distribution. Current Android loads a trusted remote site origin. | Tracker code can deploy separately. Listing changes write only to D1. Android uses the same protected page and API through its existing WebView and host. |
| Tracker unavailable during dependency errors | The static tracker had no dependency or failure signals and no authoritative feed. | Source failures retain last-known records. The app retains its last successful dataset in memory and falls back to the archive on a cold load. Billing and unrelated pages continue through their existing code paths. |

## Verified coverage as of 2 December 2026

| Official posting | Finding | Known dates and location |
| --- | --- | --- |
| [London Insight Programme 2027](https://campus.deshaw.com/) | Existing D. E. Shaw row upgraded. The archived key is `trk:D. E. Shaw\|Insight Programme (London)`. The posting says applications are open and links to the [official application](https://apply.deshaw.com/programs/Adv/IP27/InsightProgram2027). | London, 8 April 2027. Applications close 4 January 2027. The employer writes BST for a January cutoff, so the tracker records the calendar deadline. Opening date unknown. Eligibility includes UK or European full-time undergraduates and master’s students graduating in 2029. |
| [Deep Learning Research Intern – Summer 2027](https://job-boards.greenhouse.io/imc/jobs/4907430101) | New compared with the audited snapshot. The official page displayed an application form. | New York, starts 7 June 2027. Opening date and deadline unknown. |
| [Machine Learning Engineer Intern – Summer 2027](https://job-boards.greenhouse.io/imc/jobs/4962456101) | New compared with the audited snapshot. The official page displayed an application form. | New York, starts 7 June 2027. Opening date and deadline unknown. |
| [Quant Performance Engineer Intern – Summer 2027](https://job-boards.greenhouse.io/imc/jobs/4842595101) | New compared with the audited snapshot. The official page displayed an application form. | Chicago, starts 7 June 2027. Opening date and deadline unknown. |
| [2027 Graham Capital Summer Internship – CT / NYC](https://job-boards.greenhouse.io/grahamcapitalmanagement/jobs/4721074005) | New specific posting. The previous general entry had a partially overlapping location list. The official page displayed an application form. | New York and Norwalk, Connecticut. Opening date and deadline unknown. |

The initial presentation includes 348 distinct displayed rows, of which 343 are archived and five are sourced from the new D1 seed. The previous 344 rows were a static inventory without verification timestamps. The previous count of live, verified opportunities and the future count produced by the live feeds cannot be inferred from those inventories. The source hosts for Capula’s Tokyo and Technology roles and CCaventus’s 2028 role gave indexed titles without usable listing bodies in the audit. The Belvedere application page returned 403. Those leads remain unverified.

## Source policy and coverage

[The firm inventory](../tracker/firms.json) records all 151 identities, known aliases and candidate origins from the existing tracker. Candidate origins are historical leads and can include ATS or referral domains. The [source registry](../tracker/registry.mjs) defines the exact configured URLs, adapter, recurrence, employer board evidence and policy reference for every scheduled route. Every source must pass a fresh or cached robots check before retrieving a board or testing a link. Standalone robots redirects or unexpected robots content block that check until reviewed.

Public job-board documentation was used to select read interfaces. The tracker stores classification, essential factual fields and a link, with no full advertisement HTML. Each board’s terms and actual production accessibility need confirmation when reviewing live operations. Vendor search or applicant endpoints, authenticated surfaces, hidden boards and anti-bot bypasses are out of scope. [Greenhouse](https://docs.greenhouse.io/job-board.html) · [Lever](https://github.com/lever/postings-api) · [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) · [Workable](https://help.workable.com/hc/en-us/articles/115012771647-Using-the-Workable-API-to-create-a-careers-page) · [SmartRecruiters](https://developers.smartrecruiters.com/docs/posting-api)

| Source investigated | Integration decision |
| --- | --- |
| The Trackr, formerly Bristol Tracker | UK finance tracker verified. Its web app mixes public listings and account features. No authorised redistribution feed was established. [Tracker](https://app.the-trackr.com/) · [Terms](https://the-trackr.com/terms-of-use/) |
| Invetr and Internvest | The exact name “Invetr” was unresolved. Internvest is a verified finance recruitment tracker and may have been intended. Its report attribution permits reuse of certain report figures. That statement does not establish permission to syndicate postings. [Internvest](https://internvest.com/) · [Report](https://internvest.com/report) |
| Ahmad’s Trackr | Independent aggregator, distinct from the Trackr. The public site mixes tracker and employer sources. Integration awaits permission and a defined feed. [Website](https://ahmadstrackr.me/) · [Terms](https://ahmadstrackr.me/terms) |
| SimplyTK | Verified recruitment product with company listings and user submissions. Its D. E. Shaw entry helped locate the official posting. Its availability summary conflicts with the official fixed deadline. No licensed feed was identified. [Listing](https://simplytk.com/openings/d-e-shaw-london-insight-programme-2027-91cd597b-bd0d-4f1c-a91d-f0b8869ea3fe) · [Terms](https://simplytk.com/terms) |
| Bright Network | UK job and campus opportunity publisher. Listings commonly refer applicants to the employer. No redistribution interface was established. [Listings](https://www.brightnetwork.co.uk/browse/) · [Publisher guidance](https://support.brightnetwork.co.uk/hc/en-gb/articles/8427962406161-Can-I-have-more-information-about-a-job) |
| Higherin | Verified successor to RateMyPlacement and RateMyApprenticeship. Public jobs and reviews are visible. No permitted redistribution feed was established. [Higherin rebrand](https://higherin.com/ratemyplacement-and-ratemyapprenticeship-have-rebranded-to-higherin) |
| targetjobs | Group GTI’s recruitment publication. No licensed feed for this use was established. [About](https://targetjobs.co.uk/about-us) |
| eFinancialCareers | Verified financial recruiter job board. The recruiter API documentation concerns posting and recruiter access. No applicable ingestion entitlement was established. [Recruiter API](https://recruitershub.efinancialcareers.com/documentation/api-documentation?locale=middle-east) |
| Fyntraq, Jorb and other aggregator leads | Useful discovery references. No authorised syndication agreement was established. Individual applications require official employer evidence. [Fyntraq](https://fyntraq.io/) · [Jorb](https://www.jorb.ai/) |
| D. E. Shaw campus and main recruitment portal | Public campus listing confirmed the 2027 programme. Main-site terms restrict commercial exploitation and third-party provision. The campus adapter is disabled pending permission and confirmed rules. The actual application portal redirects to a validation page and is excluded from link polling. [Campus](https://campus.deshaw.com/) · [Terms](https://www.deshaw.com/assets/important-disclosure/Terms_and_Conditions_of_Use.pdf) |
| Workday, iCIMS, Eightfold, Oracle Recruiting, Tal.net and other proprietary portals | No approved feed for the audited tenants was established. Employer permission, one or more confirmed public routes and source-specific tests are needed before scheduling. Existing examples include J.P. Morgan’s Oracle portal and Morgan Stanley’s Tal.net portal. [J.P. Morgan portal](https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001) · [Morgan Stanley portal](https://morganstanley.tal.net/candidate/jobboard/vacancy/1/adv) |
| Other official custom sites | Optiver, Jane Street, Hudson River Trading and Citadel Securities publish relevant career or event pages. Their separate jobs, events and regional paths still need approved read interfaces and tested mappings. [Optiver](https://www.optiver.com/join-us/jobs/) · [Jane Street](https://www.janestreet.com/join-jane-street/programs-and-events/) · [Hudson River Trading](https://www.hudsonrivertrading.com/student-opportunities/) · [Citadel Securities](https://www.citadelsecurities.com/careers/open-opportunities/) |

### Configured source schedule

| Firm | Board evidence | Adapter | Target |
| --- | --- | --- | --- |
| Akuna Capital | [greenhouse:akunacapitalllc](https://job-boards.greenhouse.io/akunacapitalllc) | greenhouse | 30 min |
| Aquatic Capital Management | [greenhouse:aquaticcapitalmanagement](https://job-boards.greenhouse.io/aquaticcapitalmanagement) | greenhouse | 60 min |
| Belvedere Trading | [lever:belvederetrading](https://jobs.lever.co/belvederetrading) | lever | 30 min |
| Capstone | [greenhouse:capstoneinvestmentadvisors](https://job-boards.greenhouse.io/capstoneinvestmentadvisors) | greenhouse | 60 min |
| Capula Investment Management | [workable:capula-investment-management-ltd](https://apply.workable.com/capula-investment-management-ltd) | workable | 30 min |
| CCaventus | [workable:arena-investors-lp](https://apply.workable.com/arena-investors-lp) | workable | 60 min |
| Charles River Associates | [greenhouse:charlesriverassociates](https://job-boards.greenhouse.io/charlesriverassociates) | greenhouse | 60 min |
| Chicago Trading Company | [greenhouse:chicagotradingcampus](https://job-boards.greenhouse.io/chicagotradingcampus) | greenhouse | 30 min |
| D. E. Shaw | [careers:deshaw-campus](https://campus.deshaw.com/) | deshaw-campus | Disabled pending permission |
| DRW | [greenhouse:drweng](https://job-boards.greenhouse.io/drweng) | greenhouse | 30 min |
| ExodusPoint | [greenhouse:xpcampus](https://job-boards.greenhouse.io/xpcampus) | greenhouse | 60 min |
| ExodusPoint | [greenhouse:exoduspoint](https://job-boards.greenhouse.io/exoduspoint) | greenhouse | 60 min |
| Five Rings | [greenhouse:fiveringsllc](https://job-boards.greenhouse.io/fiveringsllc) | greenhouse | 60 min |
| Five Rings | [greenhouse:fiveringsevents](https://job-boards.greenhouse.io/fiveringsevents) | greenhouse | 60 min |
| Flow Traders | [greenhouse:flowtraders](https://job-boards.greenhouse.io/flowtraders) | greenhouse | 30 min |
| FT Partners | [greenhouse:financialtechnologypartners](https://job-boards.greenhouse.io/financialtechnologypartners) | greenhouse | 60 min |
| Gelber Group | [greenhouse:gelbergroup](https://job-boards.greenhouse.io/gelbergroup) | greenhouse | 60 min |
| Geneva Trading | [greenhouse:genevatrading](https://job-boards.greenhouse.io/genevatrading) | greenhouse | 60 min |
| Graham Capital Management | [greenhouse:grahamcapitalmanagement](https://job-boards.greenhouse.io/grahamcapitalmanagement) | greenhouse | 60 min |
| Graviton Research Capital | [greenhouse:globalcampus](https://job-boards.greenhouse.io/globalcampus) | greenhouse | 60 min |
| Graviton Research Capital | [greenhouse:gravitonresearchcapital](https://job-boards.greenhouse.io/gravitonresearchcapital) | greenhouse | 60 min |
| GSA Capital | [greenhouse:gsacapital](https://job-boards.greenhouse.io/gsacapital) | greenhouse | 60 min |
| IMC | [greenhouse:imc](https://job-boards.greenhouse.io/imc) | greenhouse | 30 min |
| IMC | [greenhouse-eu:imc](https://job-boards.eu.greenhouse.io/imc) | greenhouse | 60 min |
| Jump Trading | [greenhouse:jumptrading](https://job-boards.greenhouse.io/jumptrading) | greenhouse | 30 min |
| Keyrock | [ashby:keyrock](https://jobs.ashbyhq.com/keyrock) | ashby | 60 min |
| Marshall Wace | [greenhouse:marshallwace](https://job-boards.greenhouse.io/marshallwace) | greenhouse | 60 min |
| Marshall Wace | [greenhouse:mwnaintern](https://job-boards.greenhouse.io/mwnaintern) | greenhouse | 60 min |
| Marshall Wace | [greenhouse:mwamevents](https://job-boards.greenhouse.io/mwamevents) | greenhouse | 90 min |
| Maven Securities | [greenhouse:mavensecuritiesholdingltd](https://job-boards.greenhouse.io/mavensecuritiesholdingltd) | greenhouse | 30 min |
| Maverick Derivatives | [greenhouse:maverickderivatives](https://job-boards.greenhouse.io/maverickderivatives) | greenhouse | 60 min |
| Maverick Derivatives | [greenhouse:maverickderivativesrecruitmentevents](https://job-boards.greenhouse.io/maverickderivativesrecruitmentevents) | greenhouse | 60 min |
| PDT Partners | [greenhouse:pdtpartners](https://job-boards.greenhouse.io/pdtpartners) | greenhouse | 60 min |
| Point72 / Cubist | [greenhouse:point72](https://job-boards.greenhouse.io/point72) | greenhouse | 30 min |
| QRT | [greenhouse:quberesearchandtechnologies](https://job-boards.greenhouse.io/quberesearchandtechnologies) | greenhouse | 30 min |
| Schonfeld | [greenhouse:schonfeld](https://job-boards.greenhouse.io/schonfeld) | greenhouse | 60 min |
| Société Générale | [smartrecruiters:SocieteGenerale4](https://careers.smartrecruiters.com/SocieteGenerale4/internships) | smartrecruiters | 60 min |
| Tower Research Capital | [greenhouse:towerresearchcapital](https://job-boards.greenhouse.io/towerresearchcapital) | greenhouse | 30 min |
| Viking Global Investors | [greenhouse:vikingglobalinvestors](https://job-boards.greenhouse.io/vikingglobalinvestors) | greenhouse | 60 min |
| Virtu Financial | [greenhouse:virtu](https://job-boards.greenhouse.io/virtu) | greenhouse | 60 min |
| Weiss Asset Management | [greenhouse:weissassetmanagement](https://job-boards.greenhouse.io/weissassetmanagement) | greenhouse | 60 min |
| Wintermute | [lever:wintermute-trading](https://jobs.lever.co/wintermute-trading) | lever | 60 min |
| XTX Markets | [greenhouse:xtxmarketstechnologies](https://job-boards.greenhouse.io/xtxmarketstechnologies) | greenhouse | 30 min |

### Firms without an enabled source

AIG, AlphaSights, Aluna Partners, American Century Investments, Arch Insurance, Ardea Partners, Aviva, Baillie Gifford, Bain & Company, Bain Capital, Balyasny, Bank of America, Barclays, BBVA, BCG, BDO, BlackRock, Blackstone, BNP Paribas, BNY, Brevan Howard, Cambridge Associates, Capital Group, CD&R, Centerview Partners, Citadel, Citadel Securities, Citi, Corient, Crédit Agricole, D. E. Shaw, Da Vinci Trading, Deloitte, Deutsche Bank, Eastdil Secured, EQT, Evercore, EY, EY-Parthenon, Fidelity International, Franklin Templeton, Frontier Economics, FTI Consulting, G-Research, GIC, Goldman Sachs, Greenhill, Guggenheim Partners, Harris Williams, Houlihan Lokey, Howden, HSBC, Hudson River Trading, InfraRed Capital Partners, ING, Investec, iSAM, J.P. Morgan, Jain Global, Jane Street, Jefferies, KKR, KPMG, L.E.K. Consulting, Lazard, LGT Wealth Management, Lincoln International, Lloyds Banking Group, M&G, Macquarie, Mako, Man Group, Marsh McLennan, McKinsey & Company, Millennium, Mizuho, Moelis & Co, Morgan Stanley, MUFG, NatWest Group, NERA Economic Consulting, Nomura, Oliver Wyman, Optiver, Orchard Global, PEAK6, Peel Hunt, Pension Insurance Corporation, Perella Weinberg Partners, PIMCO, Piper Sandler, PJT Partners, PwC, Qatalyst Partners, Quantbot Technologies, RBC Capital Markets, Roland Berger, Rothschild & Co, Schroders, Scotiabank, SIG (Susquehanna), Simon-Kucher, SMBC, Squarepoint Capital, Standard Chartered, StepStone Group, Synthesis, TD Securities, Temasek, The Raine Group, Tudor Group, Two Sigma, UBS, Verition Fund Management, Wells Fargo, Zurich Insurance.

## Scheduling, accuracy and incident behaviour

- The scheduler runs every 15 minutes, rotates due firms and enqueues at most 16 source checks and four application-link checks per tick. First checks are staggered. The Queue processes one check per invocation, up to two concurrently. Source and firm leases prevent overlapping writes. Timed-out or interrupted work becomes due again after the lease expires. Conditional requests, cached robots rules, bounded responses, timeouts, exponential backoff and `Retry-After` reduce repeated requests. Lever reads up to three pages in a single snapshot and rejects larger snapshots. SmartRecruiters retrieves a bounded UK internship page and associated details and resumes from a D1 cursor. Its filtered result is partial evidence.
- Listings represent either Spring Weeks & Insights or Summer Internships. The classifier looks for contextual student, timing, duration and programme evidence. Off-cycle, placements, apprenticeships, full-time graduate opportunities and talent pools are excluded. Unexpected wording can still require an adapter improvement. The daily audit records up to 30 plausible unmatched titles per source for review. The registry has no third-party licensed feeds, so automated employer-versus-aggregator comparison is currently unavailable.
- On a validated exhaustive board, the first absence marks a listing unverified. A later complete result must still omit the record at least twelve hours later before that source marks it closed. Large count drops are held for at least twelve additional hours before acceptance. The D1 batch commits observations, transitions and validators together. Explicit source closures and elapsed published deadlines provide independent closure evidence. A bad response, 403, 429, timeout, body truncation, parse failure, link break or source outage cannot create absence evidence.
- Cross-source deduplication is conservative. Similar titles with different dates, unclear locations or multiple same-firm matches remain separately reviewable. Link monitoring covers recognised approved posting URL structures. Redirects aren’t followed, and two missing responses are required to flag a broken link. Link validation never changes application availability.
- The route is authenticated on both Workers through their respective existing site session and D1 entitlement checks. Only the website service calls the private tracker. Production accepts reports after same-origin validation. Sandbox can read factual postings through the binding and its own entitlement, with reports disabled. Report text is limited to 1,000 characters, stored with no raw user identifier and deleted after 90 days by the daily audit. A hashed per-user quota allows five reports per day. Reports are for review and cannot fetch URLs or mutate published listings.
- Browsers refresh the feed every five minutes while visible and recheck when returning to the page. The API uses keyset pagination of 60 rows and conditional first-page reads. The latest result is cached in the mounted view. User statuses still use the existing progress/sync store. The frontend limits each refresh to 100 pages and 15 seconds. Before historical volume approaches that bound, move older dynamic listings to a separate archive query that can still resolve saved IDs. No historic records are deleted by ingestion.

### Capacity and expected costs

42 enabled sources request 1,312 board checks on an ideal steady-state day. Census counts are 13 sources at 30 minutes, 28 at 60 minutes and one at 90 minutes. The nominal calculation is `13 × 48 + 28 × 24 + 16`. Per-firm scheduling and burst limits can delay checks. The link budget is 384 checks/day, supporting up to 96 links at six-hour intervals. A larger link set is still rotated but takes longer. The reconciliation target is once per UTC day.

| Infrastructure | Daily estimate | 30-day estimate |
| --- | ---: | ---: |
| Cron dispatches | 96 | 2,880 |
| Queue events including the audit, with a fully used link budget | 1,697 | 50,910 |
| Queue operations at three per delivered message, excluding retries | 5,091 | 152,730 |
| Outbound recruitment requests, including expected detail pages, robots and occasional HEAD fallback | Approximately 1,750–2,500 | 52,500–75,000 |
| Ingestion D1 rows read, planning envelope assuming up to 150 measured rows per source check | Up to approximately 200,000 plus link and audit reads | Approximately 6 million |
| Ingestion D1 rows written, planning envelope averaging 24 rows per source check including secondary indexes | Approximately 32,000 plus link and audit writes | Approximately 960,000 |
| Delivery for 500 fresh views of a 240-row dynamic set, four pages per view | Approximately 2,000 authenticated tracker calls and 120,000 selected listing rows, plus joins and conditionals | Approximately 60,000 calls and 3.6 million selected rows |

Cloudflare Free allowances currently include up to 100,000 Worker requests/day, 10 ms CPU per HTTP or Cron invocation, 50 subrequests per invocation, 50 D1 queries per Worker invocation, 5 million D1 rows read/day, 100,000 rows written/day, 5 GB total D1 storage with 500 MB per database, and 10,000 queue operations/day with 24-hour retention. Treat these as account-level limits. Queue consumers are isolated from the Cron path. Test consumption with account traffic before expanding the registry. These estimates are planning assumptions, and $0 in incremental infrastructure cost depends on staying within allowances. Excess access on the free plan can fail or delay checks. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/)

## Cloudflare rollout

Use the Cloudflare integration after review. The following equivalents document the exact targets. Local development and deployment packaging were exercised without remote writes.

1. Verify that `orbitrading-tracker-db` is the existing Western Europe database with ID `a97378e0-dde6-4a5a-ae40-4771e4e16f8b`. Confirm the free-plan Queue allowance available to this account.
2. After approval, create the one Queue `orbitrading-tracker-checks`. The Worker uses producer binding `TRACKER_CHECKS`, one message per consumer batch, maximum concurrency two, two retries, and a 60-second retry delay.
3. Apply the four migrations only to the existing tracker database. `0001_tracker.sql` creates health, opportunities, observations, history, scheduler, robots, report quota, reports, coverage, indexes and transition triggers. `0002_verified_london_insight.sql` seeds the Shaw opportunity. `0003_verified_imc.sql` seeds the three IMC applications. `0004_verified_graham.sql` seeds Graham’s specific US posting.
4. Deploy `wrangler.tracker.jsonc` independently. Its entry point is `tracker/worker.mjs`, its D1 binding is `TRACKER_DB` and the Cron expression is `*/15 * * * *`. Leave public Workers and preview URLs disabled and routes empty. Keep both observers enabled and preserve structured source error logging.
5. Check tracker health and live publication permissions before allowing website promotion. Add the same-account private `TRACKER` binding from `orbitrading` and from the read-only tracker gateway path on `orbitrading-paywall-test` to `orbitrading-tracker`. The production and sandbox billing databases stay separate. Review the first site release through the existing validated flow from `main` to `production-release`. Production’s release script remains `scripts/checked-deploy.cjs`. Neither a later listing change nor a tracker-only deployment needs this site release flow.

```sh
# Approved operations only. Use the existing account and database.
npx wrangler queues create orbitrading-tracker-checks --config wrangler.tracker.jsonc
npx wrangler d1 migrations apply TRACKER_DB --config wrangler.tracker.jsonc --remote
npx wrangler deploy --config wrangler.tracker.jsonc

# Packaging checks only. The release pipeline handles changes to site traffic.
node scripts/build-pages.cjs _site
npx wrangler deploy --dry-run --config wrangler.json --env sandbox
npx wrangler deploy --dry-run --config wrangler.json --env ""
```

### Administration and post-deployment checks

Use D1 read-only account permissions for the tracker database where available. The Worker exposes no administrative HTTP route. D1 queries below can run through the owner’s Cloudflare integration. Never expose report text or reporter hashes publicly.

```sql
SELECT id, interval_minutes, enabled, attempted, succeeded, next_at, failures, error,
       detected, accepted, new_count, duration_ms, requests, rows_read, rows_written, cursor
FROM source_health ORDER BY failures DESC, next_at;
SELECT code, subject, detail, detected_at FROM coverage ORDER BY code, subject;
SELECT id, submitted, details FROM report ORDER BY submitted DESC LIMIT 50;
SELECT state, reason, count(*) FROM opportunity_history GROUP BY state, reason;
```

- Before site promotion, check for four successful migrations, a daily audit, expected Queue configuration, all source health rows and the five seeded records. Within two schedule windows, inspect attempted checks and their actual HTTP and error outcomes. Resolve endpoint, policy and format gaps for each enabled board. Compare API and employer postings for selected same-firm multiple programmes and distinct regions. Inspect real D1 analytics, Queue backlog, invocation CPU and Cloudflare free-quota headroom.
- After site promotion, a signed-out or unsubscribed session must receive 403 from the listing route, and a verified subscriber must receive the data. Verify production reports and sandbox 404 on reports. Exercise the live Firms route on desktop and a current production Android installation. Check both production hostnames, including the Worker hostname used by Android. Verify an existing saved application through a live alias. After an actual source publishes a listing, observe new D1 evidence and confirm that the same browser and installed APK see the record with their versions unchanged.
- Use a tracker health check and independent log/availability review before reopening a broken source. D1 observation data survives a source disable. To halt a problematic source after approval, set `source_health.enabled=0` for its specific ID. Use the recorded error and prior successful snapshot to investigate.

### Rollback

Disable the tracker’s Cron Trigger or pause the Queue consumer if ingestion is problematic. Restore the prior tracker Worker version if available. To roll back the client or gateway, restore the last healthy site Worker version through the existing release controls. The tracker is isolated from billing state. The site falls back to its archive when the binding is unavailable, and the old application status keys remain valid.

Worker rollbacks preserve D1 schema and writes. Keep the additive tracker migrations in place and re-enable scheduling after restoring a compatible Worker. If tracker data itself was changed incorrectly, export the tracker database and obtain approval for a point-in-time recovery. Use D1 Time Travel only on `orbitrading-tracker-db` with the before-incident bookmark or timestamp, after stopping tracker writers. [Workers rollback limits](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)

## Verification results

| Check | Result |
| --- | --- |
| Existing and tracker Node tests | 100 passed, including 17 tracker tests. Covered full and partial adapters, classification, aliases, exact dates, redirects, timeout and rate-limit handling paths, preserved snapshots, missing-record confirmation, reopening, concurrency leases, D1 transactions, report quota and entitlement routing. |
| Local Cloudflare runtime | All four migrations applied to local D1 with Wrangler 4.170.0. Local workerd served all five seed records and accepted the test Cron invocation. Posting six fixture reports returned five successes and one quota response. |
| Local build and packaging | Website build passed. Wrangler dry runs passed for the tracker, sandbox site and production site. Packaging confirms declared bindings and does not verify production resources. |
| Tracker Chromium browser test | Passed desktop 1366×850, tablet portrait 820×1180, tablet landscape 1180×820, phone portrait 360×800 and 390×844, and phone landscape 844×390. Light and dark modes were included. Tests covered search, accordion interaction, current and archived rows, local application-status retention through rename and reload, a new listing appearing while mounted, an interrupted feed retaining prior rows, rolling deadlines, reports, console errors and overflow. The HTTP feed was simulated. |
| Existing browser regression checks | Chromium lazy loading, route and viewport matrix, paywall controls, account menu and native auth dispatch, and firm animation checks passed. |
| Live source checks | The five employer listing pages were checked for application evidence. Direct Greenhouse API and D. E. Shaw robots requests from this environment returned 403. Production board acceptance, current terms, endpoint behavior, Queue throughput and actual account resource usage remain unverified. |
| Android distribution | Inspected the remote HTTPS WebView integration, application host routing, asset packaging and distribution workflows. Native auth dispatch passed in Chromium. The installed APK and mobile WebView were not exercised. No APK was built or released. |

The generated workspace’s startup JS size stayed at 1,493,949 bytes. The deferred tracker section grew from 144,370 to 153,217 bytes, or from 23,747 to 26,728 bytes with gzip. The section remains lazy-loaded. The tracker Worker package measured 68.39 KiB and 18.79 KiB gzip at the dry run. There is no before-versus-after production latency or CPU measurement because the new backend has not been deployed.
