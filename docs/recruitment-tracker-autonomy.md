# Recruitment tracker: autonomous monitoring (4 December 2026)

This change extends the existing tracker Worker (`tracker/`, deployed as `orbitrading-tracker`).
It does not replace it. Read `docs/recruitment-tracker.md` for the original design.

Status: **implemented and tested locally. Not deployed.** The owner chose "pull request only, no deploy".
Nothing below has run in production yet. Every production claim must wait for the rollout in section 9.

## 1. Verified baseline (production, 4 Dec 2026 11:30 UTC)

Source: read-only SQL on production D1 through the Cloudflare connector. Full data: `tracker/audit/baseline-2026-12-04.json`.

| Metric | Value |
| --- | --- |
| Registered firms | 222 |
| Registered routes (source_health) | 126 |
| Routes the scheduler dispatches (registry_state = enabled) | 95 |
| Routes held for permission / technical reasons | 20 / 12 |
| Routes with a successful scan | 92 (91 healthy now) |
| Firms with a healthy route in the last 24 h | 79 (35.6%) |
| Firms with no route | 122 |
| Stored opportunities | 202 (Spring 14, Summer 188; open 40, unknown 158, closed 4) |
| Scan attempts in last 24 h / successful | 1,151 / 1,106 (96.1%) |
| Mean / max successful scan duration | 1,106 ms / 7,513 ms |
| Daily source-attempt budget used yesterday | 1,150 of 1,150 (budget-bound) |

The historical "222 firms, 126 routes, 94 enabled" figures matched the code registry, but
"enabled" there included held routes. Only 95 routes were actually dispatched.

## 2. Root causes found

1. **Insights and competitions were not separated.** Insights were merged into spring weeks, and competitions were not recognised.
2. **Only Greenhouse and Lever worked.** 27 Workday and 7 Oracle portals had already been found on employer pages
   (Lloyds, JPMorgan, Goldman Sachs, RBC, Wells Fargo, BNY, PwC, BMO, Mizuho, MUFG and others) but had no adapter.
3. **Routes lived only in code.** Any new or replacement route needed a deployment.
4. **No route verification state.** A registered route and a working route were not distinguished in data.
5. **No autonomous discovery or rediscovery.** Broken routes were paused and stayed broken.
6. **Field changes were invisible.** History recorded only open/closed transitions, not deadline or eligibility changes.
7. **Scan frequency was capped by the daily source budget, not by need.**

## 3. What changed

### Programme types (`tracker/taxonomy.mjs`)
Owner decision (4 Dec 2026): track only **spring weeks, insights, summer internships and competitions**.
- Spring/Summer acceptance is unchanged (`listings.category()`).
- The old "Spring" bucket is split: titles naming "spring" are spring weeks; other insight, discovery, open and taster days are `Insight`.
- `Competition`: competitions, challenges, hackathons, datathons, trading games and similar, run or sponsored by a tracked firm
  and published on its own pages or boards. Job titles that merely mention a challenge are rejected.
- Internships without a stated season stay in the administrator review queue.
- Graduate, placement, off-cycle and experienced roles are not stored.
- Installed clients without `scope=all` still receive only Spring and Summer: insights are reported as Spring, competitions omitted.

### Adapters (`tracker/platforms.mjs`)
| Platform | Endpoint | Completeness |
| --- | --- | --- |
| Workday | Candidate site JSON (`/wday/cxs/{tenant}/{site}/jobs`, POST search; detail GET) | Complete only when every search query is paged to the end |
| Oracle Recruiting Cloud | `recruitingCEJobRequisitions` / `recruitingCEJobRequisitionDetails` | Same |
| Eightfold | `/api/apply/v2/jobs` with `domain` | Same |
| Recruitee | `/api/offers/` | Whole board |
| Breezy | `/json` | Whole board |
| Pinpoint | `/postings.json` | Whole board |
| Personio | `/xml` | Whole board |
| Workable | `apply.workable.com/api/v1/widget/accounts/{account}?details=true` (replaces the redirecting route) | Whole board |
| Lever EU | `api.eu.lever.co` | Whole board |

All of them use the existing request path: origin lease, robots.txt, crawl delay, size limits, redirect rules and
budgets. A 401/403 or robots refusal pauses the route permanently. Nothing retries around an access control.
List-and-detail adapters cache details in `source_health.metadata` and fetch at most five new details per scan.

**Policy decision to review.** The previous registry held Workday and Oracle portals as "permission" with the note
"internal CXS requests are not used". The specification lists public ATS endpoints and public page network requests
as sources to investigate. These endpoints are unauthenticated and serve the employer's public careers site.
This change uses them, subject to robots.txt and every other safeguard. Firms whose own terms restrict automated use
(G-Research, Citadel, D. E. Shaw) stay excluded. Revert by removing `portalAdapters` entries in `registry.mjs`.

### Routes added
`registry.mjs` turns firms.json portals into routes: 38 routes for 37 firms (Workday 26, Oracle 7, Eightfold 2,
Recruitee 2, Breezy 1), plus the 4 Workable routes that were previously held. All start **unverified**.

### Verification state (migration 0011)
- `source_health.validations`, `verified_at`: a route is verified after two successful, structurally valid scans.
  Existing routes that have succeeded in production are backfilled to verified.
- Listings from an unverified route are never labelled verified.

### Runtime routes, discovery and recovery
- `tracker_route`: routes registered by discovery. They are scanned without a deployment. Stored rows carry only an
  evidence URL and platform; the request URL is rebuilt from a fixed allow-list of ATS host patterns.
- `firm-discovery.mjs`: one firm per cron slot (max 48 per day). It reads up to three of the employer's own careers
  pages and registers links to supported ATS tenants as active, unverified routes.
  Unsupported platforms (Oleeo/tal.net, iCIMS, Avature, SuccessFactors, Taleo, and others) are recorded as gaps.
- Every firm is visited within about five days, then every 14 days (no route), 30 days (route found) or 60 days (verified route).
- Quarantine: an unverified route is quarantined after three failures or any access refusal. A verified route that
  is automatically paused (five failures) triggers rediscovery. Quarantined routes get one retry after 14 days unless the
  refusal was a policy one. A replacement route retires the route it replaces once it is verified.

### History and status
- Field changes (title, opening and closing dates, deadline instant, programme dates, location, eligibility,
  graduation years, degree requirement, duration) are written to `opportunity_history` with `reason='field_change'`.
- `occurred_at` column added for publisher event times (not yet populated by adapters; see backlog).
- `scope=all` listings return a differentiated `status`: confirmed_open, confirmed_upcoming, confirmed_closed,
  confirmed_reopened, rolling, pending_verification, potentially_closed, temporarily_unavailable, stale, unknown.
  Source failure never produces "closed".

### Scheduling
- Imminent opening or deadline (within 48 h): every 30 minutes at most.
- UK peak months (Jan to Mar, Aug to Nov): quiet sources at most every 6 h.
- Outside peak: quiet sources at most every 12 h. Never less than daily.

### Users and administrators
- Website tracker requests `scope=all` and has four separate filters: Spring Weeks, Insights, Summer Internships, Competitions.
  Built-in rows typed "Spring" without "spring" in the name are shown as insights.
  Without `scope=all`, the API still returns only Spring/Summer, so installed clients keep working.
- Dashboard: new Firms, Discovered routes, Events and New firm review views; verification panel on the overview;
  actions (scan route, scan firm, pause, resume, rediscover, approve/reject route, review new firm).
  Actions are POST-only, same-origin, Firebase-admin only, recorded with a hashed actor. Resume cannot clear a
  robots or 401/403 refusal.

### Firm data
- `firms.json` gains `classifications` (multi-label). Display `sector` is unchanged, so filters keep working.
  Commodity houses, market makers, quant funds, brokers, exchanges, crypto firms and venture firms are labelled accurately.
  BDO is `accounting_firm`; Big Four is exactly Deloitte, PwC, EY and KPMG (enforced by the register script).
- Relevance flagged for review: EQT Corporation (US gas producer), RCLCO (real-estate consultancy).
- `tracker/audit/firm-register.json`: investigation outcome for all 222 firms.

## 4. Free-plan budget arithmetic

Cloudflare Workers Free: 50 external subrequests and 1,000 Cloudflare-service subrequests per invocation,
10 ms CPU per invocation, 100,000 requests per day. Queue operations: about 10,000 per day.

| Budget (per UTC day) | Before | After | Reason |
| --- | --- | --- | --- |
| source | 1,150 | 1,400 | 38 new routes at 6 h ≈ 150 scans/day |
| dispatch | 1,350 | 2,100 | ≈ 3 queue operations each, ≈ 6,300 total (13 Dec: +400 for seed re-checks) |
| consume | 2,200 | 3,000 | |
| posting | — | 400 | Seed listings re-read from their own link (tracker/postings.mjs): ≈ 550 rows every 1–3 days, at most 4 per slot |
| external | 3,500 | 6,500 | Workday/Oracle scans use up to 17 requests; seed re-checks 1–3 each |
| detail | 550 | 900 | Detail cache keeps steady-state use low |
| discover | — | 48 | One firm per slot |
| admin | 480 | 600 | Actions |

Per-scan worst case: 1 robots + 12 list pages + 5 details = 18 external requests (limit 50).
D1 queries per Workday scan measured in tests: under 40 (limit 1,000).
Budget reservations are taken in blocks of six, so unused units count as spent (conservative).
These are estimates. Real usage must be read from Cloudflare analytics after deployment.

## 5. Measurement definitions

| Metric | Denominator | Window | Method |
| --- | --- | --- | --- |
| Firm coverage | All registered firms (222), never fewer | Snapshot | Firm has ≥1 enabled, verified, non-quarantined route that succeeded in 24 h |
| Route verification | Dispatched routes | Snapshot | validations ≥ 2 and not quarantined |
| Scan success rate | Non-deferred attempts | 24 h, 7 d, 30 d | tracker_attempt outcomes |
| Vacancy recall | Relevant postings on the official board | Sample per audit | **Unmeasured.** Needs independent sampling (backlog B3) |
| Classification precision | Stored broad roles | Sample | **Unmeasured on live data** |
| Status accuracy | Sampled listings | Sample | **Unmeasured** |
| Detection latency | New postings with a publisher posting date | 30 d | first_seen minus postedOn. **Unmeasured** until deployed |

## 6. Acceptance targets: status at 4 Dec 2026

| Target | Status |
| --- | --- |
| 100% of firms investigated | Desk investigation recorded for 222/222. Live autonomous discovery: 0/222 (not deployed) |
| ≥95% firms with functioning monitoring | **Not met.** Baseline 35.6%. Best case after rollout if every new route verifies: 120/222 (54.1%), before autonomous discovery adds more. Remaining firms use Oleeo, iCIMS, Avature, SuccessFactors, custom sites, or restrictive terms |
| ≥98% recall, ≥98% precision, ≥99% status accuracy | Unmeasured |
| ≥99% scheduled scan success | Baseline 96.1% in 24 h (includes 94 host-cooldown deferrals in 7 d) |
| <6 h detection | Design: ≤6 h peak, ≤12 h off-peak, ≤30 min near announced dates. Unmeasured |
| Zero routine manual updates / builds for data | Met for API data after rollout. **Not met** for the bundle's static ROWS (backlog B1) |
| Zero unapproved spend | Met. Free plan only |

## 7. Tests

- `tests/tracker-autonomy.test.mjs`: 17 tests, mocked network.
- `tests/tracker.test.mjs`: 44 existing tests updated where behaviour intentionally changed.
- Full suite `node --test tests/*.test.cjs tests/*.test.mjs`: 163 passed.
- Browser: `tests/tracker-smoke.cjs` (6 viewports, extended for insight and competition listings) and
  `tests/tracker-admin-smoke.cjs` (5 viewports) passed with local Chrome.
- None of this is live-source verification.

## 8. Security notes

- Discovery fetches only pages on the employer's registrable domain, through robots and origin leases.
- Stored routes cannot redirect requests to arbitrary hosts (rebuilt from allow-listed patterns; tested with a tampered row).
- Admin actions accept identifiers only, never URLs, and are rate-limited by the admin budget.
- Page content is data. It can only produce routes matching fixed ATS URL patterns.

## 9. Rollout (owner or an authorised agent)

1. Back up: `wrangler d1 export orbitrading-tracker-db --remote --output backup-2026-12-04.sql`.
2. Apply migration: `wrangler d1 migrations apply orbitrading-tracker-db --remote -c wrangler.tracker.jsonc`.
   Additive only. The current Worker keeps working with the new columns.
3. Deploy the tracker Worker: `wrangler deploy -c wrangler.tracker.jsonc`.
4. Deploy the website (gateway forwards `scope` and `kind`; tracker UI). Android loads remote content, so no APK.
5. Verify within 2 hours: admin overview shows discovery activity; `tracker_firm_state` rows appear;
   new Workday/Oracle routes show attempts; no rise in `database_or_runtime` errors; listings still load.
6. After 24 hours: count routes with validations ≥ 2, quarantined routes and their reasons, Worker CPU errors
   (`exceededCpu`) in Cloudflare analytics.
7. 7 and 30 days: scan success rate, budget headroom, false-closure incidents (closures later reversed).

Rollback: redeploy the previous tracker Worker version. Migration 0011 is additive and can stay.
To stop only discovery, set the `discover` budget to 0 and redeploy.
