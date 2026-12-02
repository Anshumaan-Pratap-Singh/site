# OrbiTrading recruitment tracker

## Coverage update for draft PR #1

This section records the candidate built on reviewed commit `f4bc132791d2fc8e153d46b3ad8de6a3a6b18dcb`. Subsequent sections are historical runbooks and baselines. Use the rollout sequence in this section for the existing deployed tracker. The current sandbox administration dashboard was tested on a physical iPad by the owner, including all five tabs and denial of unauthorised accounts. Candidate dashboard tests use local Chromium and fixture data.

### Before and after

| Metric | Deployed baseline, 2 December 2026 08:49 GMT | Draft candidate |
| --- | ---: | ---: |
| Registered firms | 220 | 222 |
| Registered recruitment routes | 105 | 126 |
| Enabled recruitment routes | 85 | 94 |
| Firms with an enabled route | 76 (34.5%) | 80 (36.0%) |
| Firms without an enabled route | 144 (65.5%) | 142 (64.0%) |
| Currently healthy enabled routes | 69 | Candidate live count unavailable |
| Successfully polled firms | 63 (28.6%) | Candidate live count unavailable |
| Enabled routes awaiting their first check | 15 | 9 additional enabled routes require initial checks after approval |
| Disabled routes | 20 | 32 |
| Permission-held routes | 8 | 20 |
| Technical holds | 12 | 12 |
| Firms with verified comprehensive coverage | 0 | 0 |
| Stored opportunities | 151 | 20 additive evidence records prepared. Up to 171 stored if applied to the exact baseline with no concurrent changes |
| Confirmed live openings | Unmeasured | Unmeasured. All 20 additions initially use unknown availability |

Read-only inspection found eight applied migrations and 24 recorded successful source checks since the preceding upgrade. Wintermute and Belvedere recovered. QRT's old full-board size failure is still awaiting an ordinary production metadata-first check. The audit displayed 206 registered firms, 79 firms with enabled sources and 56 successfully polled firms from its 04:00:58 GMT snapshot. The live 08:49 source counters came from a different query and dataset. The tracker version inspected was `dea10546-6180-4038-b4a7-0002e72ad388`, deployment `ef6a785e-aa6c-4842-b8d4-f785733aea96`. The sandbox gateway version was `c382e5bf-d5bc-4dc6-9844-cc83ad9c1036`, deployment `ddb96cd8-2b08-4119-bcdb-1df565ba91ba`.

The individual gap review records a separate employer search and disposition for all 144 baseline gaps. It provides publisher or employer contact evidence for 128 of those employers and links the existing portal, platform and required follow-up wherever available. A result marked as a lead indicates publication or a credible portal reference. Feed completeness, contractual permission and successful polling require separate evidence. The full machine inventories list every firm, all routes, every held route, the two new firms and all evidence records. [Individual firm investigations](../tracker/firm-coverage-research-2026-12-02.json) · [Firm registry](../tracker/firms.json) · [Runtime source inventory](../tracker/sources.json) · [Held routes and recoveries](../tracker/source-blocker-review-2026-12-02.json) · [Opportunity evidence](../tracker/verified-publisher-2026-12-02.json)

### Recruitment routes added

All 21 routes below have public publisher evidence and local fixture coverage. Nine are enabled in the draft and twelve are permission-held. The proposed Worker build has yet to poll any of the new enabled routes on Cloudflare. Site pages are checked with the existing explicit origin, HTTPS and robots controls, fail closed on restrictions and publish facts from their specific programme surfaces.

| Employer and scope | Added source IDs | Evidence and limitations |
| --- | --- | --- |
| Jane Street | `greenhouse:janestreet`, `jane-street-programme:bridge`, `:fttp`, `:insight`, `:see` | The same official vacancy ID links the public board and employer vacancy. Metadata-first reduces large board retrieval. Each detailed programme must publish a scoped application CTA and explicit attendance evidence. The event index's generic accepting badge conflicts with notification-only detail pages. Those cards are ineligible to publish as open. The separate SEE London evidence record and saved progress survive. Other events, including Focus, Preview, Portal, WiSE and application forms, need their own evidence. [Publisher events](https://www.janestreet.com/join-jane-street/programs-and-events/) · [Bridge](https://www.janestreet.com/join-jane-street/programs-and-events/bridge/) · [FTTP](https://www.janestreet.com/join-jane-street/programs-and-events/fttp/) · [INSIGHT](https://www.janestreet.com/join-jane-street/programs-and-events/insight/) · [SEE](https://www.janestreet.com/join-jane-street/programs-and-events/see/) · [Employer-linked Greenhouse vacancy](https://job-boards.greenhouse.io/janestreet/jobs/7642886002) |
| Hudson River Trading | `hrt-summer:students` | Four Summer 2027 tracks in New York, London, Singapore and Chicago, each with its own official application. The summer section, matching CTA and explicit cohort establish scope. Its winter section and unadvertised ATS routes are excluded. [Employer student opportunities](https://www.hudsonrivertrading.com/student-opportunities/) |
| G-Research | `g-research-summer:quant-research`, `:software-engineering`, `:infrastructure`, `:data-science`, `:natural-language`, `:ml-research`, `:ml-engineering` | Seven published London roles with employer-linked Workday applications. The employer restricts site use to private, non-commercial purposes, so all seven are held pending explicit written permission or a scoped authorised export. The parser tests distinguish the short summer attendance window from an excluded longer March-start window on the same application. The separately hosted spring page offers interest registration. Dallas, APAC and Workday completeness need distinct evidence. [Research intake](https://www.gresearch.com/students-graduates/summer-research-programme/) · [Vacancies](https://www.gresearch.com/vacancies/) · [Spring programme](https://www.gresearch.com/spring-into-quant-finance/) · [Publisher terms](https://www.gresearch.com/terms/) |
| Citadel and Citadel Securities | `citadel-discover:us`, `:emea`, `:singapore`, `:hong-kong`, `:india` | The joint programme has five confirmed first-party regional applications. India and Hong Kong use distinct applications for the same host city. Publisher terms expressly prohibit scraping and limit access to private, non-commercial use. The parser and official links are recorded for review, and all five scopes are disabled. No new Citadel observation is seeded. The legacy keys retain their existing identities. Separate Citadel Securities programmes require an independently authorised scope. [Official regional programme](https://www.citadel.com/careers/programs-and-events/discover-citadel/) · [Co-host programme](https://www.citadelsecurities.com/careers/programs-and-events/discover-citadel-securities/) · [Publisher terms](https://www.citadel.com/terms-of-use/) |
| Optiver | `optiver-futurefocus:emea-quants` | The Amsterdam FutureFocus programme uses one application for distinct UK/Ireland and EU cohorts. Both deadlines and all three attendance options remain separately represented, with CET validated against the published dates. The early cutoff cannot stand in for the whole programme. Global Greenhouse and separate events have their own coverage. [FutureFocus publisher posting](https://www.optiver.com/join-us/jobs/trading/amsterdam/futurefocus-quants-2027) |
| Xantium (new, Quant & Prop Trading) | `greenhouse:xantium` | Independently discovered, with publisher-linked research and developer Summer 2027 roles in London and New York. Other regions need verification. No firm-specific preparation material or artwork has been added. [Employer careers](https://www.xantium.us/careers) · [Board](https://job-boards.greenhouse.io/xantium) |
| RCLCO (new, Consulting) | `greenhouse:rclco` | Independently discovered US real-estate advisory and investment scope. Employer careers links to the exact Greenhouse tenant. RCLCO Fund Advisors' portfolio internship and separate advisory internship have distinct job IDs. No firm-specific preparation material or artwork has been added. [Employer careers](https://www.rclco.com/careers/) · [Board](https://job-boards.greenhouse.io/rclco) |

Employer snapshots are intentionally partial. Unexpected schema, multiple conflicting dates, unsafe or unrecognised CTAs, incomplete data, an unexpectedly empty board and network failures preserve the last valid rows. No third-party HTML is rendered. These adapters do not submit a form or check the application portal. Official applicant-facing pages can be linked as evidence even when an autonomous feed is unavailable.

### Listing corrections and remaining coverage

Migration 0010 prepares 14 Summer Internships and 6 Spring Weeks & Insights records. It records 4 HRT summer roles, 2 Xantium roles, 2 RCLCO roles, 8 Susquehanna roles or insight programmes, 2 HSBC insights, 1 Optiver FutureFocus, and 1 BlackRock EMEA insight. Further Citadel and G-Research opportunities require permission before an import. The publisher evidence inventory specifies each exact opportunity, URL, date and eligibility field. Some records replace previously indirect static links through an alias. Distinct application IDs, attendance cohorts and years cannot be merged merely because a job title is similar. Every date-only deadline retains date precision. HSBC explicitly describes rolling review and potential early closure. Calendar and interest-page evidence alone do not establish application acceptance.

Susquehanna's iCIMS candidate pages substantiate the dated Dublin and London scope in the evidence file. The vendor's employer-enabled Job Board Feed is the next step for automated regional and campus coverage. HSBC's SuccessFactors Early Talent portal and BlackRock's Oleeo EMEA insight evidence establish the named programmes while authorised recruiting feeds, Americas/APAC scope and event namespaces remain open. Citadel's general internship catalogue and Citadel Securities' separate employer programmes need their own approval and parser scope. Quantbox's first-party careers page links campus interest forms, which are excluded as programmes. A public pipeline or email alert has no confirmed attendance or acceptance. [iCIMS integration guidance](https://developer-community.icims.com/faq/how-do-i-capture-all-posted-job-details-specific-icims-client) · [Quantbox careers](https://quantboxresearch.com/careers)

Goldman Sachs publishes Higher GS role pages separately from campus application routing. JPMorgan has separately scoped Oracle Candidate Experience and programme pages. Morgan Stanley separates Oleeo vacancies from events. Bank of America separates U.S. Campus Experience from EMEA Student Search. Barclays' Discovery, engineering and broader early careers routes differ. UBS Tomorrow's Talent and regional careers are distinct from Avature search. Deutsche Bank lists UK/Ireland and German early careers separately. Two Sigma's U.S. and China hiring, Squarepoint's quantitative and campus scope and Millennium's institutional and student routes remain partial or unavailable. Each employer's evidence and precise dependency are in the gap inventory. The remaining 142 no-source firms are individually identified there.

The blocker inventory covers all eight pre-existing permission holds, twelve new publisher permission holds and all twelve technical holds, plus QRT, Wintermute and Belvedere. The five historically failed EU Greenhouse checks were recorded as upstream errors. Man Group's own careers page confirms its European tenant, but no successful European data transport or vendor-confirmed alternate API follows from that. The European IMC catalogue and working standard route have no demonstrated regional parity. DeepFin, EQT's professional alias and StraitsX have unverified transport and no recorded poll. The four Workable failures were redirects after a cached robots policy, without a retained redirect destination. Workable's publicly listed export is all-customer and unscoped for this workload. Preserve the CCaventus identity. Ashby's six restrictions lack enough historical detail to identify the exact failing stage. The employer pages provide leads and no authorised replacements. Société Générale's robots restriction and D. E. Shaw's applicable permission hold are preserved, with the original D. E. Shaw London opportunity intact. [Greenhouse Public Job Board API](https://docs.greenhouse.io/job-board.html) · [Man Group employer portal](https://www.man.com/careers) · [Workable job feed scope](https://help.workable.com/hc/en-us/articles/4420464031767-Utilizing-the-XML-job-feed) · [Ashby Public Job Posting API](https://developers.ashbyhq.com/docs/public-job-posting-api) · [D. E. Shaw campus terms](https://www.deshaw.com/assets/important-disclosure/Terms_and_Conditions_of_Use.pdf)

AFS Group and WEBB Traders use employer-advertised Recruitee routes. Its current Careers Site instructions establish an employer-enabled integration and specify a scoped token deadline of 10 February 2027. No token or employer-provided export was supplied. Aluna Partners links a 2027 Charlie Recruit summer posting, but the preview could not verify cohort details and the vendor documents an employer-managed key. CD&R and The Raine Group provide confirmed official contacts for recruiting scope follow-up. Workday tenant search requests used by browsers are outside the permitted interface. Follow only company-linked public tenant identifiers, even when search results index other boards. Northmarq's published internship reporting and Lexington's public firm information are discovery leads. Direct publisher-to-feed relationships for their surfaced ATS routes were not corroborated. [Recruitee authentication](https://docs.recruitee.com/reference/authentication-1) · [Employer configuration](https://support.recruitee.com/en/articles/1066286-show-your-jobs-on-your-own-website) · [Northmarq internship reporting](https://www.northmarq.com/news/general-news/northmarq-interns-share-their-biggest-lessons-summer-2026) · [Lexington official firm information](https://www.lexingtonpartners.com/about/)

### Discovery, audit and administration

Discovery accepts bounded, validated candidate links from existing healthy publishers for Greenhouse, Lever, Ashby, Workable and Recruitee, alongside exact first-party programme links on approved Jane Street pages. The G-Research parser implements the same rule for use only after permission. It stores the source, timestamp, platform and referring page, strips unrelated parameters, and never fetches or activates a candidate. Re-observing a candidate within seven days avoids another discovery write. Sources are enabled only after identity, scope, policy and response contract review. No models, unrestricted crawling, guessed ATS tenants or new infrastructure are involved.

The prior audit's missing category statement bound two arguments to three placeholders. On D1 that can interrupt the whole coverage refresh and retain an older audit. The corrected query applies the 400-day evidence threshold and excludes review-required rows from that measure. It separately counts enabled, previously successful and currently successful routes from the current code registry. The new audit revision allows a stale same-UTC-day snapshot to refresh through the existing deduplicated daily path and six-hour audit-dispatch cooldown. The private dashboard keeps measured live counters separate from historical audit timestamps and labels a stale snapshot. The tracker stays private. Preserve the dedicated `TRACKER_ADMIN` binding to `TrackerAdminEntrypoint`, with `ADMIN_UIDS` as the sole admin secret on the protected gateway. The existing subscription route and billing/Firebase settings need no changes.

Open `/tracker-admin/` in Safari on the already-approved sandbox hostname, then sign in with the allowlisted Firebase account. Use Overview for live counts, Source health for per-route errors and stages, Opportunities for evidence and history, Coverage for the timestamped audit and Usage for budget counters. Publisher lead records remain visible only through the protected gateway. If the dashboard is unavailable, use the existing Cloudflare connector or console to inspect tracker Cron logs, Queue age and settings, and read-only D1 metrics. D1 snapshot read/write metadata cover source transactions. Worker CPU and RSS, account-wide shared allowance, exact platform Queue operations and backlog remain unavailable from this interface.

### Free-tier sizing

The deployed 15-minute Cron, concurrency two, batch size one, retry cap two, 60-second retry delay, 24-hour retention, 12 source slots per tick, link reserve, origin leases, cooldowns, conditional requests and UTC budgets stay as-is. The additional first-party sites use 360-minute intervals, Jane Street Greenhouse 180 minutes, and Xantium and RCLCO 120 minutes. Quiet sources never shorten an explicitly slow interval. Base due work is 1,490 source checks/day versus 1,434. Quiet-board simulations are 536 versus 500, and active-board simulations are 1,120 versus 1,078, before contention and budgets. The source-attempt cap stays 1,150/day. Peak demand is queued over later slots rather than serviced at every nominal interval. Expect up to one Cron slot of normal dispatch jitter, plus the requested source interval and any time waiting for an eligible firm and origin slot. No delivery latency SLA is implied.

| Workload | Daily sizing | 30-day sizing |
| --- | ---: | ---: |
| Cron | 96 executions | 2,880 |
| Source attempts | About 536–1,150 | 16,080–34,500 |
| Link checks | About 150–350, same hard limit | 4,500–10,500 |
| Dispatches, including audit | About 687–1,344 | 20,610–40,320 |
| Queue platform operations | About 2,061–4,032 without retries. Up to 6,720 with two retry reads per dispatched message | 61,830–120,960 normally, theoretical 201,600 assuming sustained maximum retry load |
| Tracker Worker invocations before website delivery | About 783–1,440 normally, plus retries. Consumer access to workload is capped at 2,200 invocations/day | 23,490–43,200 normally, plus retries |
| Employer HTTP requests | About 900–2,500 including links, validators, robots and detail requests. Hard cap stays 3,500 | 27,000–75,000, maximum budget 105,000 |
| D1 reads | Approx. 150–400 per source attempt including joins, or 80,000–460,000. Admin, audit and listing reads are additional | Approx. 2.4–13.8 million ingestion rows |
| D1 writes | Approx. 20–60 per source attempt including leases, diagnostics, counters and indexes, or 11,000–69,000. Additional audit, admin, links and maintenance apply | Approx. 0.33–2.07 million ingestion rows |
| Listing delivery | 2,000 requests/day as a sizing example, with at most 60 results per page and conditional responses | 60,000 requests, up to 3.6 million selected rows before join/index work |
| Protected dashboard | A visible two-hour session at one poll/minute uses about 120 overview requests. UTC allowance remains 480 across admin endpoints | 3,600 example overview requests, maximum total budget 14,400 |

Sizing is an estimate. Three Queue operations cover write, read and delete, with one additional read per retry. External actions stop at atomic per-purpose budgets, and may be further constrained by Cloudflare's account-wide D1 usage. The write estimate is not a global hard row-write limit. Local migration verifies the additive schema and the exact initial seed payload. Sustained storage depends on actual board churn and diagnostics retention. At 2–5 KB effective per observation/history entry, 5,000–10,000 retained entries/year would add roughly 10–50 MB/year. No tracker production CPU/RSS measurement was taken. Measure heavy Greenhouse continuations and the first-party HTML parsers on the isolated Worker before broader rollout.

Cloudflare's published Free limits include 100,000 Worker requests/day, 10 ms HTTP and short Cron CPU, 128 MB memory, 50 subrequests and D1 queries per invocation, 10,000 Queue operations/day, 5 million D1 reads/day, 100,000 D1 writes/day, 500 MB per Free database and 5 GB total Free D1 storage. Combined account headroom depends on the existing website, billing, sandbox and other workloads. Shared analytics were unavailable. The candidate expects no incremental plan charge while combined activity stays within Free limits. [Worker limits](https://developers.cloudflare.com/workers/platform/limits/) · [Queue pricing](https://developers.cloudflare.com/queues/platform/pricing/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

### Controlled rollout and rollback

1. After approval, verify the existing private `orbitrading-tracker` Worker, `orbitrading-tracker-db` in Western Europe under ID `a97378e0-dde6-4a5a-ae40-4771e4e16f8b`, `TRACKER_DB`, the existing `orbitrading-tracker-checks` Queue, `TRACKER_CHECKS`, and `*/15 * * * *`. Keep `workers_dev`, preview URLs and public routes disabled. Verify pending Queue work, retention, retry settings and active source and origin leases.
2. Record tracker and sandbox Worker versions, the eight applied migrations and a D1 Time Travel bookmark or approved export. Confirm the availability of version rollback. Use an agreed maintenance window if pending messages or leases require it.
3. Apply only [0009](../tracker/migrations/0009_discovery_evidence.sql) and [0010](../tracker/migrations/0010_publisher_opportunities.sql), in order, to the existing tracker D1 after approval. `0009` adds nullable discovery provenance columns and a cursor index. `0010` inserts verified evidence idempotently without replacing existing identities or observations. Review the migration list before any apply. Never reset databases or reapply existing migrations.
4. Update the private Worker with the draft code and preserve both entrypoints and all existing bindings. Exact Wrangler validation uses `npx wrangler deploy --dry-run --config wrangler.tracker.jsonc`. Equivalent authorised deployment uses `npx wrangler deploy --config wrangler.tracker.jsonc` after the two migrations. Keep the ordinary Cron and Queue intake. No initial remote scan is part of this PR.
5. Verify registry sync, data integrity, historical identifiers and both categories. On the next normal checks, inspect selected source diagnostics, QRT byte counts and continuation, global origin cooldowns, unique observations and audit revision 2. Any new restriction remains held. Monitor cumulative account quotas and compare live counters with the snapshot timestamp.
6. Promote the protected sandbox gateway separately with existing Firebase identity and `ADMIN_UIDS` before owner review. Keep the dedicated `TRACKER_ADMIN` binding to `TrackerAdminEntrypoint`. Validate 401, 403 and allowlisted access, five tabs and API caches in Safari. Continue using the existing website and installed APK if checking the ordinary subscriber route. Public website promotion and any Android release are separate decisions.
7. If rollback is necessary, record active leases, quiesce approved Queue/Cron processing if required, and restore the previously recorded Worker version. The new schema and evidence are additive and can remain. The earlier registry retires new route IDs without dropping history. If rapid operational rollback would require a D1 restore, inspect the tracker Time Travel bookmark and account for ingestion writes since that bookmark before seeking explicit approval. Leave both billing databases out of the recovery. [Version rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)

### Verification and changed files

| Check | Executed result |
| --- | --- |
| `node --test --test-isolation=none tests/*.test.*` | 129 passed, zero failed or skipped. Includes 43 tracker tests for all changed parsers, provenance, cross-cycle identity, malformed responses, redirects, rate limits, robots, timeouts, retention, audit recovery, conditionals, and administrator and subscriber boundaries. |
| `node scripts/build-pages.cjs` | Built all seven site entry points, offline assets and generated sections. Existing CSS and orbital artwork are unchanged. |
| Chromium Playwright smoke | All 12 scripts passed. Tracker checks passed at six desktop, tablet and phone viewports. Admin checks passed at five light and dark viewports, with stale audit indication, search, pagination, tabs, sign-out, failed refresh and hidden-page checks. Account menu, coding, firm animation, game/trainers, lazy sections, orbital, paywall, public site, quick smoke and routes also passed. |
| Wrangler 4.170.0 dry-run | Private tracker using `wrangler.tracker.jsonc`, production target using `wrangler.json`, and sandbox target using `wrangler.json --env sandbox` each exited successfully. Dry runs and the browser tests created no releases. |
| Local migration and in-place fixture | Wrangler applied all ten migrations to a disposable D1. Tests upgraded a prepared 151-opportunity dataset without changing existing IDs, source pauses or D. E. Shaw, replayed 0010 without duplicate history and passed the foreign-key check. |
| Local D1 runtime | Workerd/Miniflare applied the current SQL and ran the real audit with D1 parameter binding. The snapshot returned 222 firms, 126 registered routes, 94 enabled routes across 80 firms, zero previously successful local sources and audit revision 2. The fresh local database contained 60 evidence opportunities, including 20 additions from 0010. |

The development environment could use public indexed employer evidence and the existing deployment's read-only telemetry. The new routes' actual upstream Worker responses, QRT's metadata-first response, account-wide Cloudflare usage and release-device Android behaviour remain unmeasured for this candidate. The continuously deployed sandbox version and physical iPad test are a separate baseline. No additional Cloudflare scans, remote migrations, deployments, Firebase or billing changes, APK release or paid services were made.

| Paths | Change |
| --- | --- |
| `tracker/jane-street.mjs`, `tracker/publisher-programmes.mjs`, `tracker/adapters.mjs` | Scoped publisher readers and partial-result safety. |
| `tracker/registry.mjs`, `tracker/sources.json`, `tracker/firms.json` | Exact routes, permission gates, publisher evidence, two added employer identities and regional limitations. |
| `tracker/discovery.mjs`, `tracker/ingestion.mjs`, `tracker/listings.mjs`, `tracker/operations.mjs` | Review-only source discovery, audit repair, duration and regional application windows, identity compatibility and retention safeguards. |
| `tracker/admin.mjs`, `worker/tracker-admin-page.mjs`, `app-orbital-v21.js` | Accurate live versus snapshot counts, discovery provenance and attendance/deadline labels in the existing layouts. |
| `tracker/migrations/0009_discovery_evidence.sql`, `tracker/migrations/0010_publisher_opportunities.sql` | Additive schema and reviewed publisher observations. |
| `tracker/firm-coverage-research-2026-12-02.json`, `tracker/source-blocker-review-2026-12-02.json`, `tracker/verified-publisher-2026-12-02.json` | Per-employer, per-hold and per-opportunity evidence inventories. |
| `tests/tracker.test.mjs`, `tests/tracker-smoke.cjs`, `tests/tracker-admin-smoke.cjs`, `docs/recruitment-tracker.md` | Automated regressions, execution results and rollout. |

There are no removed files. The review is ready for an approved isolated tracker upgrade. Permission-held firms still have no authorised ingestion, and successful deployment of the new routes and public-site or Android integration have yet to be demonstrated.

## December correction for draft PR #1

This candidate upgrades the already populated private tracker in place. Production website, Android APK, billing databases, Firebase configuration, Worker settings and remote data were left at their existing versions. Read-only Cloudflare checks confirmed the tracker resource and the first scan. No remote scan was triggered during this review.

| Measure | Reviewed live deployment | Proposed configuration or local result |
| --- | ---: | ---: |
| Registry | 206 firms | 220 firms |
| Recruitment routes | 87 | 105 |
| Enabled routes | 86 | 85 |
| Disabled routes | 1 | 20, including 8 permission holds and 12 technical holds |
| Firms with an enabled route | 79 (38.3%) | 76 (34.5%) |
| Firms without an enabled route | 127 | 144 |
| Sources ever successfully polled | 68 of 86 (79.1%) | 68 historical successes retained. New code and new routes await live validation |
| Firms ever successfully polled | 62 | No post-change live measurement |
| Comprehensive coverage | 0 | 0 |
| Initial evidence records | 18 | 18 retained |
| Automatically discovered records | 111, including 5 insight and 106 summer | All retained. Classification corrections preserve IDs |
| Stored opportunities | 129 | 151 if no seed collisions and the database has not otherwise changed |
| Application availability | Old adapter marked all 129 open | An ATS posting is publication evidence. Availability needs a separate signal |

The latest daily audit observed 56 successfully polled firms. The later database query counted 62. The dashboard presents both with their respective timestamps. The live deployment is `136d094f-01e1-4845-9a1d-d1672e4de22d`, with Worker version `a0afd67d-94df-42cb-9be6-9785b572e0f5`. Read-only inspection found six applied migrations, a 417,792-byte Western Europe D1 database, the configured 15-minute Cron, the existing Queue settings and zero active source leases at the later query. The public Worker hostname and previews were disabled when inspected.

- [Firm inventory](../tracker/firms.json) lists stable identities, aliases, categories, evidence, regions, known portals and policy. [Source inventory](../tracker/sources.json) is the exact proposed runtime registry.
- [Individual coverage research](../tracker/firm-coverage-research-2026-12-02.json) records searches for each of the 144 employers still lacking an enabled source. The employer-domain search matched publisher pages for 103 of these identities. Search results and a published programme do not establish an approved feed.
- [Deployed baseline](../tracker/deployed-baseline-2026-12-02.json) records all 129 previously stored postings, all 44 review entries from 11 boards, and safe evidence for all 18 failures. The former audit had nine review boards before Virtu and Warburg Pincus appeared in source health.
- [Reviewed posting evidence](../tracker/verified-corrections-2026-12-02.json) records new opportunities and official application links. Migration 0008 independently preserves the historical EQT Real Estate record and upgrades its legacy link.

### The 18 failed sources

The old adapter had no request-stage or status diagnostics. The live robots cache resolves part of that ambiguity. Both Ashby and European Greenhouse had one request per failed attempt, absent robots cache rows for those origins, and no confirmed successful board fetch. The ingestion code always checked robots before dispatching the board request and cached each successfully parsed policy. This points to robots retrieval for the observed failures. The precise HTTP or TLS/DNS result beyond each previous category was not retained. This workspace’s direct API probes hit an Envoy CONNECT 403 before contacting the employer. Indexed publisher pages establish board identity, not current API delivery.

| Route | Original result | Evidence and disposition in the candidate |
| --- | --- | --- |
| [greenhouse-eu:davinciderivatives](https://job-boards.eu.greenhouse.io/davinciderivatives) | upstream, one request | European public tenant. Dedicated feed host/tenant unresolved. Technical hold |
| [greenhouse-eu:eqtstudentcareers](https://job-boards.eu.greenhouse.io/eqtstudentcareers) | upstream, one request | Separate student board. EQT Group's other public board links back to European hosted jobs. Both held pending an authorised endpoint |
| [greenhouse-eu:imc](https://job-boards.eu.greenhouse.io/imc) | upstream, one request | Standard IMC board succeeded. Regional working-student and assistant postings do not establish that the two complete streams are equivalent. EU held, standard retained |
| [greenhouse-eu:isam](https://job-boards.eu.greenhouse.io/isam) | upstream, one request | Employer board indexed on regional and public aliases. Canonical API login and tenant unresolved. Technical hold |
| [greenhouse-eu:mangroup](https://job-boards.eu.greenhouse.io/mangroup) | upstream, one request | Public standard alias exposes European hosted roles. Technical hold until an authoritative feed is confirmed |
| [ashby:ardea-partners](https://jobs.ashbyhq.com/ardea-partners) | restricted, one request | Employer board visible. API-robots restriction and commercial reuse remain unresolved. Permission hold |
| [ashby:blocktech](https://jobs.ashbyhq.com/blocktech) | restricted, one request | Same shared robots symptom. Publisher summer postings do not grant permission to poll. Permission hold |
| [ashby:keyrock](https://jobs.ashbyhq.com/keyrock) | restricted, one request | Same shared robots symptom. Other employer internship pages do not establish an approved feed. Permission hold |
| [ashby:talos-trading](https://jobs.ashbyhq.com/talos-trading) | restricted, one request | Documented public endpoint shape. Robots policy could not be established. Permission hold |
| [ashby:voleon](https://jobs.ashbyhq.com/voleon) | restricted, one request | Documented public endpoint shape. Robots policy could not be established. Permission hold |
| [ashby:wincent](https://jobs.ashbyhq.com/wincent) | restricted, one request | Employer internship page and board are distinct publications. Permission hold. [Employer internships](https://www.wincent.com/careers/internships) |
| [workable:arena-investors-lp](https://apply.workable.com/arena-investors-lp/) | redirect, one request | Cached robots existed. The tenant uses CCaventus branding despite its slug. Keep `ccaventus` and avoid treating Arena Investors as an alias for the whole employer. Technical hold. [Employer firm news](https://www.ccaventus.com/firm-news) |
| [workable:capula-investment-management-ltd](https://apply.workable.com/capula-investment-management-ltd/) | redirect, two requests | Its attempt populated the Workable robots cache, then reached a board redirect. Location header was never recorded. Technical hold pending confirmation |
| [workable:pension-services-corporation-limited](https://apply.workable.com/pension-services-corporation-limited/) | redirect, one request | Cached robots existed. Board redirect destination was never recorded. Technical hold |
| [workable:synthesisim](https://apply.workable.com/synthesisim/) | redirect, one request | Cached robots existed. Board redirect destination was never recorded. Technical hold |
| [greenhouse:quberesearchandtechnologies](https://job-boards.greenhouse.io/quberesearchandtechnologies) | response_too_large | Metadata without `content=true` first, then four validated detail IDs per check. Conditional metadata, bounded continuations and protection against closure from partial snapshots. Enabled for post-approval validation |
| [lever:wintermute-trading](https://jobs.lever.co/wintermute-trading) | timeout at 9.6 seconds, one request | The shared robots cache was written at 03:54:20, before this 04:05 attempt. Evidence points to the board request. Retain the bounded timeout, classify its stage and back off. [Employer careers](https://www.wintermute.com/company/careers) |
| [smartrecruiters:SocieteGenerale4](https://careers.smartrecruiters.com/SocieteGenerale4/internships) | robots_disallowed | Robots denial was independently evidencable in the deployed cache. No authorised replacement established. Permission hold. [Employer careers](https://careers.societegenerale.com/) |

Source tests use mocked HTTP outcomes, including phase-specific 401/403/404/503, regional Greenhouse and oversized metadata, Workable same-tenant redirects and rejected destinations, Lever timeouts, and SmartRecruiters robots denial. None of the corrected adapter routes were live-polled in this change. Workable’s fixture verifies a hop within explicit vendor hosts, only an exact same-tenant API path and public query, at most two hops, no validator reuse across hops, and fresh destination robots policy. Unexpected redirect destinations remain blocked. Request telemetry records the redirect category, without raw destination or response content. [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html) · [Ashby posting API](https://developers.ashbyhq.com/docs/public-job-posting-api) · [Workable integration examples](https://help.workable.com/hc/en-us/articles/4903195036183-Troubleshooting-API-issues) · [Lever API](https://github.com/lever/postings-api) · [SmartRecruiters posting API](https://developers.smartrecruiters.com/docs/posting-api)

D. E. Shaw stays permission-held. Its London Insight 2027 ID, official application link, eligibility, application calendar deadline, and saved alias are unchanged. The application cutoff remains calendar-only because the source's January BST notation is inconsistent. The careers and independent campus portals require separate authorisation. [Campus](https://campus.deshaw.com/) · [Careers](https://www.deshaw.com/careers) · [Use terms](https://www.deshaw.com/assets/important-disclosure/Terms_and_Conditions_of_Use.pdf)

### Expansion and remaining gaps

| Employer and official site | Sector | Publisher routes |
| --- | --- | --- |
| [Alpha Financial Markets Consulting](https://alphafmc.com/) | Consulting | [greenhouse:alphafmcrolesearlycareers](https://job-boards.greenhouse.io/alphafmcrolesearlycareers) · [greenhouse:alphafmcroles](https://job-boards.greenhouse.io/alphafmcroles) |
| [DeepFin Research](https://deepfinresearch.com/) | Quant & Prop Trading | [greenhouse-eu:deepfinresearch](https://job-boards.eu.greenhouse.io/deepfinresearch) (held) |
| [Engineers Gate](https://www.eglp.com/) | Hedge Fund | [greenhouse:engineersgate](https://job-boards.greenhouse.io/engineersgate) |
| [EQT Corporation](https://www.eqt.com/) | Commodities | [greenhouse:eqtcorporation](https://job-boards.greenhouse.io/eqtcorporation) |
| [General Atlantic](https://www.generalatlantic.com/) | Private Equity | [greenhouse:generalatlantic](https://job-boards.greenhouse.io/generalatlantic) · [greenhouse:gacampus](https://job-boards.greenhouse.io/gacampus) |
| [Harrison Street Asset Management](https://harrisonst.com/) | Asset Management | [lever:harrisonst](https://jobs.lever.co/harrisonst) |
| [iCapital](https://icapital.com/) | Asset Management | [greenhouse:icapitalnetwork](https://job-boards.greenhouse.io/icapitalnetwork) |
| [Life Trading](https://www.lifetrading.com.au/) | Quant & Prop Trading | [greenhouse:lifetrading](https://job-boards.greenhouse.io/lifetrading) |
| [MEMX](https://memx.com/) | Market Infrastructure | [greenhouse:memx](https://job-boards.greenhouse.io/memx) |
| [Princeton University Investment Company](https://princo.princeton.edu/) | Asset Management | [greenhouse:princo-investment-analyst](https://job-boards.greenhouse.io/princo-investment-analyst) |
| [Rock Bund Capital](https://www.rockbundcapital.com/) | Quant & Prop Trading | [greenhouse:rockbund](https://job-boards.greenhouse.io/rockbund) |
| [Rothesay](https://www.rothesay.com/) | Insurance | [greenhouse:rothesaygraduates](https://job-boards.greenhouse.io/rothesaygraduates) · [greenhouse:rothesaylife](https://job-boards.greenhouse.io/rothesaylife) |
| [StraitsX](https://www.straitsx.com/) | Financial Technology | [greenhouse:straitsx](https://job-boards.greenhouse.io/straitsx) (held) |
| [Tanius Technology](https://www.tanius.com/) | Quant & Prop Trading | [greenhouse:tanius](https://job-boards.greenhouse.io/tanius) |

The exact list of routing changes is in the source inventory. EQT Group's main `eqtpartners` board is an additional technical lead for an existing employer. It differs from the student board and from EQT Corporation, a U.S. energy business. The candidate includes mainstream, regional and specialist employers. Region tags are known employer markets or historic locations, not verified job-board geography. The new routes especially improve U.S. private markets, market infrastructure and energy, plus Australia and Singapore. Several firms have separate early-career, graduate, regional or main boards. An indexed role can show that a programme exists while its feeder route remains unavailable.

Remaining gaps include Jane Street's independent campus application, Optiver’s separate events, Citadel and Citadel Securities campus, HRT, Susquehanna's iCIMS portals, Two Sigma’s U.S. and China recruitment, G-Research, Squarepoint and Millennium’s independent campus portal. Goldman Sachs, JPMorgan, Morgan Stanley, Bank of America, Barclays, UBS, Deutsche Bank, HSBC, BlackRock and other major employers still need stable authorised feeds for the relevant regional and campus portals. Official pages and individual blockers are linked per firm. No competitor feed is enabled. The preceding research used The Trackr, Internvest, Ahmad's Trackr, SimplyTK, Jorb, Fyntraq, Bright Network, Higherin, targetjobs and eFinancialCareers as leads and recorded licensing and access limitations. All 14 new firms have independent publisher evidence. Subsequent comparator review also found iCapital and General Atlantic on Jorb. Appearance on other trackers was not established for the rest. [iCapital](https://www.jorb.ai/firms/icapital) · [General Atlantic](https://www.jorb.ai/us/summer-internships/private-equity)

Indexed employer opportunities that need a usable primary description or a permitted connection include Capula’s global and Tokyo Trading and Research summer internships, BlockTech’s software and quantitative research summer postings, Synthesis’s Quantitative Research summer internship, AIG Data Office, Arch Actuarial, Baillie Gifford Cloud, Infrastructure & Security, and TP ICAP Global Broking London. Official publisher titles were found, but JS-only, unavailable or restricted descriptions prevented full validation. They are research leads. [Capula global](https://apply.workable.com/capula-investment-management-ltd/j/A15A62A8BE/) · [Capula Tokyo](https://apply.workable.com/capula-investment-management-ltd/j/41570BAEFB/) · [BlockTech software](https://jobs.ashbyhq.com/blocktech/0b610536-94c4-4a42-b937-c163ea2cc8a1) · [BlockTech research](https://jobs.ashbyhq.com/blocktech/bf4262c6-4bfc-4359-a983-1c01e95f7a3f) · [Synthesis](https://apply.workable.com/synthesisim/j/C2932F1DE5) · [Arch](https://archgroup.wd1.myworkdayjobs.com/Careers/job/Actuarial-Summer-Internship---2027_R26_1214) · [Baillie Gifford](https://bailliegifford.wd3.myworkdayjobs.com/en-US/BaillieGiffordEarlyCareers/job/Cloud--Infrastructure---Security-Summer-Internship-2027_R0004565) · [TP ICAP](https://tp.wd107.myworkdayjobs.com/tp-icap/job/London/Global-Broking-Summer-Internship-2027--London_R5893).

Discovery is deliberately limited to exact public Greenhouse application identifiers embedded in a permitted board payload. An unregistered canonical board becomes a review candidate, with bounded daily writes. The crawler does not visit it or turn it on. Website-source migrations advertised only on custom employer pages still require research or an authorised change feed. The automated audit reports markets lacking verified coverage, categories lacking recent evidence, stale and failed routes, review items, broken links and possible duplicates. Keeping distinct publication, polling and completeness evidence avoids overstating coverage.

### Programme accuracy and identity

- The two public categories remain **Spring Weeks & Insights** and **Summer Internships**. An outright apprenticeship, graduate role, placement, ordinary off-cycle intake, talent community, and a contest offering only a chance to interview stay out. Corrected patterns consider explicit programme descriptions, date windows, event structure, educational context, and some multilingual terms. They do not infer summer from “intern” or insight from “academy.” Some international variants still require fixtures and employer evidence.
- The LLR Diversity Collaborate application was for a virtual January 2027 insight session with panels, networking and practical learning. It was moved from Summer to Spring in place. The separate Case Competition posting offered possible early interviews and is held out of the recent feed while its saved ID and archived record remain. [Insight event](https://job-boards.greenhouse.io/llrpartnersjobs/jobs/4479187009) · [Competition](https://job-boards.greenhouse.io/llrpartnersjobs/jobs/4512321009)
- Employer pages resolve DV Trading DV QES, Flow Traders Hong Kong's June–July cohort, five Schonfeld roles, three Verition roles and two Virtu Dublin roles. Geneva Systems Support describes an apprenticeship. GSA, the unseasoned Point72 examples, TransMarket and the indexed Jump postings without a dependable attendance window remain in review. Schonfeld's Hong Kong index-rebalancing role advertises a three-to-six-month commitment, so it is held for duration confirmation. Use the machine-readable audit for individual details and source links.
- Point72's IAC Quantitative Researcher includes an expressly advertised summer option alongside off-cycle cohorts. Flow's shared application similarly covers summer and winter dates. The summer posting is represented by the official shared application, with any confirmed separate cohort documented. A later eligibility year never overrides a programme's explicit year. Actual 2028 Ducera, FT Partners and Point72 postings describe future summer cohorts and do not prove current acceptance.
- Brattle Washington IDs `4735792005` and `4735518005` use separate application records with substantially overlapping public descriptions. Publisher evidence did not identify separate hiring teams or prove a shared application. Both are kept. Stable exact same-employer application URLs can still reconcile across sources. Title/location/cycle alone triggers review instead of merging. [Brattle first posting](https://job-boards.greenhouse.io/thebrattlegroup/jobs/4735792005) · [Brattle second posting](https://job-boards.greenhouse.io/thebrattlegroup/jobs/4735518005)
- First discovery, last presence, last confirmation and last change are separate. Fresh public listings without acceptance evidence appear as unknown. Confirmed openings require explicit language or independent verification, confirmed closures require unambiguous cutoff, explicit closure, or repeated absence from complete healthy snapshots. An unexpectedly empty board cannot trigger closures. Count drops require repeated verification, while partial retrieval, parser exclusions and broken links cannot count as absence. Days without a known time and zone stay calendar dates. The two Geneva development roles' stated expected dates are labelled estimates. Explicit offsets and supported named zones use their actual date and daylight-saving alignment. A contradictory zone or ambiguous clock change stays date-only.
- Longer location text is retained and legitimate separators preserve multi-location listings, city, region, country and remote or hybrid details where explicit. “NYC” is normalised for filtering. An ambiguous “Hong Kong Japan” is retained verbatim. Eligibility, degree, graduation year, duration and attendance are extracted when stated. Existing aliases, favourites, notes and tombstones remain in their original client stores. No user application or billing data was queried for this audit.
- The reviewed baseline accounts for every stored record. Public index checks returned substantive employer text for 91, limited text for 15, and an unavailable page for six. Seventeen have separately reviewed historical evidence or a limited publisher view. Archived postings could not all be independently re-verified. A stored title or historical publisher description cannot establish live acceptance. The full 129 application-flow checks remain open.

### Scheduling, costs and measured baseline

Keep `*/15 * * * *`, concurrency 2, consumer batch 1, five-second batch timeout, two retries at 60 seconds and 24-hour retention. A five-minute Cron would add 192 executions per day and require allowance and host pacing changes. The existing slots have enough capacity for the forecast under adaptive cadence. Four consumers would mainly compete over the same Greenhouse origin. Source time priority combines age, registry relevance and recent changes. Near deadlines, historically observed opening months and currently active priority boards use faster intervals where capacity remains. Quiet boards lengthen to a maximum configured cadence of six hours before dispatch contention or failures. Eight-hour or longer freshness is possible during partner or host outages.

A tick selects at most 14 total messages, with up to 12 due sources and two slots for links. Links can use up to six spare slots. Dispatches for a common host are staggered by 12 seconds, and a private D1 origin lease serialises active requests. Robots caching, publisher crawl delays, HTTP expiry, conditional requests, bounded detail pages and a duplicate Cron gate reduce upstream traffic. A failed queue publication may leave a 30-minute pending reservation. No data is closed. An expired reservation can be dispatched by a later tick. Source leases bound incomplete work to 12 minutes. Older queued messages remain subject to the current registry and administrator pause.

UTC persistent budgets are 1,350 dispatch reservations, 1,150 source attempts, 350 link HTTP checks, 2,200 consumer attempts, 3,500 external requests inclusive of cached-policy misses, 550 detail requests, four audits, 20 reviewed source candidates and 480 authenticated dashboard reads per day. Retry reservations are a subset of consumer invocations. Source and link HTTP operations are reserved before sending, on a shared atomic database counter. A partial attempt interrupted by budget exhaustion preserves the prior snapshot and resumes after UTC reset. The usual one audit per day owns scheduler data. Histories of diagnostic attempts are kept for 14 days, workload counters for 35 days, manual requests for 30 days beyond expiry, and user reports for 90 days. Listings, aliases and opportunity history are retained.

| Metric | Prior envelope or measurement | Candidate estimate/day | Candidate estimate per 30 days |
| --- | --- | ---: | ---: |
| Cron invocations | 96/day | 96 | 2,880 |
| Sources checked | Prior dispatch max 1,632/day | 500–1,150. 1,434 nominal base-interval checks, 728 at double cadence, 500 at triple cadence before pauses and prioritisation | 15,000–34,500 |
| Application links | Prior upper dispatch bound 960/day | 130–350 due link attempts. Near deadlines use six hours, stable links 24 hours | 3,900–10,500 |
| Queue messages | 1,920/day prior theoretical | About 630–1,344 including links and audit | 18,900–40,320 |
| Queue billed operations | Prior theoretical 5,760 with no retries, 9,600 with two retries | Approx. 1,890–4,032 without retries. Up to 6,720 if every 1,344 scheduled message were read three times, before prior-day carryover | 56,700–120,960 normally |
| Background Worker invocations | Prior up to 2,016 without retries | About 726–1,440 without retries. Consumer delivery retries can add up to 2,688 dispatch-day reads, even when the application budget acknowledges further work without doing it | 21,780–43,200 normally |
| Employer HTTP requests | 68 board HTTP calls in the 68 successful baseline source observations. Robots cache was shared | About 700–2,300, 3,500 reserved ceiling. Links, redirects and details included | 21,000–69,000 normally |
| D1 operations | Baseline snapshot statements reported 1,856 reads and 1,745 writes over 68 successful sources. These omit scheduling, links and other work | Planning envelope 45k–180k reads and 7k–37k writes for background work, including indexes and bounded audit/retention. Listing and dashboard traffic added separately | 1.35–5.4 million reads and 210k–1.11 million writes |
| Site and tracker deliveries | No account-wide measurement | Example 500 visits with three pages each adds 1,500 gateway and up to 1,500 private service requests plus search and refresh. Page size is 60 | 45,000 of each plus refresh |
| Administration | Inactive before this change | A 30-minute visible session adds around 16 overview calls and any explicit list/page actions. Synopsis results may reuse an isolate-local aggregate for 30 seconds | Usage dependent |
| CPU, memory and payload | Baseline successful source wall time median 528 ms, p95 622 ms and max 1,443 ms. Wall time excludes inference about CPU | 2 MB JSON and 64 KB robots bounds remain. A local fixture is not a Workers CPU or RSS benchmark | Measure Worker CPU percentiles and error counts after isolated rollout |
| Storage | 417,792 bytes observed | 14-day telemetry adds roughly 5–15 MB at 1k attempts/day with 0.35–1 KB/attempt. Historical growth depends on real listing and change counts | Forecast 20–50 MB/year for 10k history/observation records at 2–5 KB effective storage |

Cloudflare publishes 100,000 requests/day and 10 ms CPU for free HTTP and Cron invocations, 50 subrequests per invocation, 128 MB memory, D1 daily allowances of 5 million rows read and 100,000 rows written, 500 MB per database, and Queue 10,000 operations/day. Each Queue message under 64 KB normally incurs write, read and delete operations. Actual CPU for both adapters and Cron, account-wide usage across the existing website, billing and other resources, and any paid-plan status are unavailable to the tracker. Shared free headroom cannot be guaranteed. The pricing estimate is zero incremental cost only if normal combined account activity remains inside its plan, and no paid changes are proposed. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [Queue pricing](https://developers.cloudflare.com/queues/platform/pricing/)

### Dashboard access and operation

The private administrative data route is `/api/tracker-admin/{overview,sources,opportunities,history,audit,discovery}`. The shell is `/tracker-admin/` on an approved OrbiTrading hostname in the browser. Without an allowlist the shell is absent. With an allowlist, the shell can show the sign-in form, and all data entry points independently verify a Firebase signature and the administrator UID. Subscriber entitlement alone does not qualify. The gateway forwards only verified allowlisted requests via a dedicated `TRACKER_ADMIN` Cloudflare service binding to the named `TrackerAdminEntrypoint`. The default `TRACKER` entrypoint does not expose administrative routes. The named entrypoint accepts only bounded read-only requests; Cloudflare binding access, rather than a shared token, is the internal trust boundary. Only trusted gateway Workers may be bound to that named entrypoint. Keep all public routes and preview URLs disabled on the tracker. Neither account cookies nor the Firebase JWT are forwarded.

1. In Firebase Authentication, find the owner’s existing verified account and copy its UID into a **Worker secret**, `ADMIN_UIDS`, as a JSON array of allowed UID strings. Set this first in the approved protected gateway environment. Keep UIDs and secrets out of code and screenshots.
2. Keep the existing `TRACKER` binding for ordinary recruitment delivery. Deploy the updated private tracker with the named `TrackerAdminEntrypoint` before binding the approved gateway to it using `TRACKER_ADMIN`. Both bindings are defined in Wrangler. No shared service token or additional secret is required. Production billing and Firebase settings require no edits.
3. Once the protected gateway is approved and running this branch, open Safari on the iPad, enter that hostname followed by `/tracker-admin/`, and sign in with the allowlisted verified account. Bookmark that page through Safari if desired. The eventual production route would be `https://orbitrading.org/tracker-admin/` after explicit promotion.
4. Use Overview for live counters and historical audit timestamp, Sources for platform and employer health or restrictions, Opportunities for paginated fields and state history, and Coverage audit and Source discovery for gaps and review candidates. To revoke access, remove the UID from the gateway secret and activate the new gateway configuration. Existing Firebase subscription sessions confer no access.

Page and API responses are private and no-store, with same-origin request checks, CSP, bounded parameters, read-only JSON through the private service binding, and safe DOM text construction. The service worker’s precache sets exclude these routes and its default network path does not write admin responses to cache. No subscriber navigation entry was added. The page refreshes Overview while visible every two minutes, cancels obsolete requests, retains the last view on temporary errors, and clears data when the account changes, is signed out, or loses authority. Reads never enqueue recruitment work. Exact queue backlog, billed operations, account usage and true CPU are labelled unavailable, with a link to Cloudflare. Recorded duration and logical operations are clearly scoped. If the dashboard fails, check Workers deployments, Cron events, Queues metrics, and read-only D1 queries against `source_health`, `tracker_attempt`, `tracker_usage`, `scheduler` and `coverage`.

### Additive rollout, controlled revalidation and rollback

Keep the existing private Worker `orbitrading-tracker`, D1 `orbitrading-tracker-db` (`a97378e0-dde6-4a5a-ae40-4771e4e16f8b`, `TRACKER_DB`), Queue `orbitrading-tracker-checks` (`c65886f53907428abf13b94373ac75b6`, `TRACKER_CHECKS`) and site binding `TRACKER`. The configuration lives in [tracker Wrangler config](../wrangler.tracker.jsonc) and [site Wrangler config](../wrangler.json). No resource recreation or billing migrations are required.

1. After explicit approval, confirm remote settings against this report using the connected Cloudflare integration. Record the current real Worker version, Cron settings, Queue retention/consumer settings, D1 migration state, and Time Travel bookmark. Inspect Queue backlog and wait for active leases to drain as feasible.
2. Review the two pending files, [0007 operations](../tracker/migrations/0007_operations.sql) and [0008 evidence corrections](../tracker/migrations/0008_verified_corrections.sql). The first adds diagnostic, reservation, identity review and provenance columns, plus workload, attempts, origin, validation and discovery tables. The second adds independently evidenced candidates and preserves IDs while correcting the two LLR and Geneva cases. The six previously applied files are unchanged. The prior Worker can operate against the added fields and tables. It does not implement the new availability and policy semantics.
3. Verify that the migration ledger lists only 0007 and 0008 as pending against the exact tracker connection. Use the integration or an authorised shell to execute the commands below. The `--remote` and deploy commands are **post-approval only**.

```sh
wrangler deployments list --config wrangler.tracker.jsonc
wrangler d1 migrations list orbitrading-tracker-db --remote --config wrangler.tracker.jsonc
wrangler d1 time-travel info orbitrading-tracker-db --config wrangler.tracker.jsonc
wrangler d1 migrations apply orbitrading-tracker-db --remote --config wrangler.tracker.jsonc
wrangler deploy --config wrangler.tracker.jsonc
```

4. Confirm both public access flags remain false. Verify the same Queue, D1, and Cron bindings and inspect health, recent attempts, age, request budget and audit success. Compare original counts, seed alias, observations and cross-source associations with pre-deployment data. The scheduler configures new entries on its next normal tick without a manual init.
5. If explicitly approved, stage a bounded validation request. The local script generates a SQL row only. Operators can review the SQL and apply it to the isolated tracker database through the integration. Choose `source <id>`, `firm <id>`, `adapter <platform>`, `failed ''`, or `all ''`, with a maximum between 1 and 100. Start with QRT and Wintermute. Policy, administrative/automatic pauses, due time, host lease and UTC caps still apply. Multiple large requests should be scheduled after reviewing the initial workload. Each request expires after 24 hours. The dashboard exposes no write or manual-scan endpoint.

```sh
node scripts/tracker-validation.mjs source greenhouse:quberesearchandtechnologies 1 > /tmp/qrt-validation.sql
wrangler d1 execute orbitrading-tracker-db --remote --config wrangler.tracker.jsonc --file=/tmp/qrt-validation.sql
```

6. Confirm QRT picks up its bounded checkpoint and that missing jobs from a partial board remain unchanged. Verify Wintermute's phase if it times out, the source's next retry, and that technical and permission-held sources stay disabled. Compare a complete succeeding source with a deliberate **local** fixture error to confirm no involuntary closures.
7. Validate administration through an approved protected gateway with `ADMIN_UIDS` and the dedicated `TRACKER_ADMIN` service binding. Check signed-out 401, ordinary signed-in 403, allowed administrator 200, revoked UID 403, and direct Worker public access disabled. Check subscriber tracker and separate billing after explicit site approval. The public website and Android rollout have their own approval and existing workflow. For an installed Android build, verify changes appear on its existing remote HTTPS route, without a new APK for listing updates.
8. Roll back tracker code with `wrangler rollback <recorded-worker-version> --config wrangler.tracker.jsonc` or apply the exact saved version from Cloudflare. Leave additive schema and new/history records in place. The previous Worker would resume its older source policies and opening projection. If a rollback is needed for those reasons, pause scheduling or the consumer through the integration while choosing a forward fix. Avoid D1 Time Travel restore during ordinary rollback. It discards writes after the chosen bookmark and requires a separate owner decision. Website deployment, if later approved, can roll back independently without touching the tracker database.

### Local verification and changed files

| Command | Outcome |
| --- | --- |
| `node --test --test-isolation=none tests/*.test.*` | 117 passed and zero failed, skipped or cancelled. Includes the previous delivery, tier protection, identity, application-status, offline merge and favourites suites plus populated upgrade, stage errors, aliases, host scheduling, budgets and dashboard authorisation |
| `node scripts/build-pages.cjs` | Seven static pages and deferred assets built locally. The built deferred tracker was about 152 KiB raw and 27 KiB gzip |
| `node tests/tracker-admin-smoke.cjs`, using local Chromium/Playwright | Five viewports passed, with light and dark palettes, tablet portrait and landscape, phone, refresh failure, no hidden-page requests, lookup, pagination, history and sign-out clearing |
| `node tests/tracker-smoke.cjs` against the local build | Six Chromium viewport cases passed, preserving layout, dropdown status, D. E. Shaw alias, live/archived rendering, new firm-sector grouping and report submission |
| `routes-smoke.cjs`, `paywall-smoke.cjs`, `account-menu-smoke.cjs`, `firm-animation-smoke.cjs` against the local build | All four scripts passed, including responsive navigation, paywall, account controls, mocked Android bridge and the firm animation audit (58 firms, 198 animations) |
| Wrangler 4.170.0 `deploy --dry-run` with tracker config, default site config and site `--env sandbox` | Three bundles validated locally. Initial Wrangler defaults targeted an unwritable configuration path. A task-local Wrangler directory fixed it. |
| Wrangler `d1 migrations apply orbitrading-tracker-db --local --config wrangler.tracker.jsonc` | Applied all eight migrations in an isolated local database. Node SQLite tests separately started with 129 representative live-shaped records and checked history, archive identity, original seed provenance and integrity before and after the upgrade |
| `git diff --check` | No patch whitespace errors |

Browser data and the Firebase login in the rendered dashboard tests were deterministic fixtures. Signed Firebase JWT and allowlist revocation behaviour were exercised at the actual Worker handlers. Remote Firebase login, publisher API endpoints, in-situ Worker CPU and RSS, and a physical iPad or Android APK were outside local verification. No GitHub build, remote migration, deployment or APK release was required for these checks.

| Files | Purpose |
| --- | --- |
| `tracker/http.mjs`, `tracker/adapters.mjs` | Safe targets, stage-specific HTTP errors, bounded vendor redirects, large-board retrieval |
| `tracker/ingestion.mjs`, `tracker/operations.mjs`, `tracker/discovery.mjs` | Scheduler/Queue protections, metering, history, absence, diagnostics and limited discovery |
| `tracker/listings.mjs`, `tracker/worker.mjs`, `app-orbital-v21.js` | Programme evidence, location and date normalisation, safe publication and existing filters |
| `tracker/admin.mjs`, `worker/billing.mjs`, `worker/tracker-admin-page.mjs` | Private, independently authorised operational views and responsive dashboard |
| `tracker/registry.mjs`, `tracker/expanded-boards.json`, `tracker/firms.json`, `tracker/sources.json` | Registry coverage and source holds |
| `tracker/migrations/0007_operations.sql`, `tracker/migrations/0008_verified_corrections.sql` | Additive migration and reviewed posting reconciliation |
| `tracker/deployed-baseline-2026-12-02.json`, `tracker/firm-coverage-research-2026-12-02.json`, `tracker/verified-corrections-2026-12-02.json` | Public recruitment evidence, discrepancy and blocker inventories |
| `scripts/tracker-validation.mjs` | Safe SQL request generator without network capabilities |
| `tests/tracker.test.mjs`, `tests/tracker-admin-smoke.cjs`, `tests/tracker-smoke.cjs` | Deterministic source, data, security, scheduling and visual regressions |
| `docs/recruitment-tracker.md` | Current report and rollout, with the earlier expansion retained below |

The private tracker is deployable for controlled validation after migrations and review. Release readiness still depends on live QRT and Wintermute validation, authorisation for held feeds, real Cloudflare CPU and shared-allowance measurements, and end-to-end Firebase verification in an approved protected gateway. The production site and Android release remain pending approval. No file was removed.

---

# Historical coverage report for commit 0126a0d

The following records the previous research, registry and rollout proposals before the live initial scan. Use the December correction above for current counts, findings, permissions and rollout.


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
