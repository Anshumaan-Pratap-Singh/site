# Admin Panel

The Admin Panel (formerly "admin dashboard") lives at `/admin/` and `/tracker-admin/`. It uses the same app shell markup as the Dashboard (`#root .app > header.top > nav.tabs`, loaded with `/workspace.css`), so the header, logo, theme control and orbital rail (desktop arc, mobile bottom bar) are the shared app components, not copies. Section icons are generated rail glyphs.

## Source layout

- `worker/admin-panel/panel.js`, `panel.css` — Admin Panel browser code and styles.
- `worker/admin-panel/tracker.js`, `tracker.css` — Recruitment tracker section.
- `worker/admin-panel/shell.mjs`, `nav.mjs` — shared page shell and section list.
- `worker/admin-panel/assets.mjs` — generated; run `node scripts/build-admin-panel.cjs` after editing the files above (`--check` verifies it, and the unit tests run the check).
- Display values are capitalised in the browser (`production` → `Production`, `past_due` → `Past due`); identifiers, codes, emails and numbers are shown exactly.

## Live provider data and connections

- Finance lists every active Stripe promotion code (including codes made directly in Stripe, such as RV50), all coupons, active products and prices, and the latest payments, invoices and refunds. Any active promotion code can be disabled after confirmation. Users lists live Stripe subscriptions and trials.
- Systems → Connections checks the billing D1 database, Stripe, Stripe webhooks, Firebase sign-in, the tracker Worker, Turso, Cloudflare analytics, GitHub and Resend. Each shows Working, Needs attention, Not configured (with the missing secret names) or Error (with the provider reason). Secret values are never returned.
- Administrative writes need the explicit CONFIRM step; the 15-minute recent sign-in requirement was removed at the owner's request (December 2026).

## Secrets

| Worker secret | Used for | GitHub repository secret copied by `worker-secrets.yml` |
| --- | --- | --- |
| `CF_ANALYTICS_TOKEN` | Cloudflare usage/error metrics (read-only token: Account Analytics Read, D1 Read) | `CF_ANALYTICS_TOKEN` |
| `CF_ANALYTICS_ACCOUNT_ID` | Cloudflare metrics | `CLOUDFLARE_ACCOUNT_ID` |
| `RESEND_API_KEY` | Contract, reminder and service emails | `RESEND_API_KEY` |
| `FIREBASE_AUTH_SERVICE_ACCOUNT` | Firebase Auth account lookup for access policies; dedicated service-account JSON with Firebase Authentication Viewer (`roles/firebaseauth.viewer`) on `trading-practice-aps` | Set directly on the Worker; never commit |
| `GITHUB_TOKEN` | Build status without shared rate limits (fine-grained, read-only Actions + Contents on `site`) | `ORBI_GITHUB_TOKEN` |

GitHub reserves the `GITHUB_` prefix for built-in Actions secrets; the optional repository secret `ORBI_GITHUB_TOKEN` must contain a persistent read-only personal access token, not the short-lived Actions token. The Worker uses `GITHUB_TOKEN`.

The sync workflow only adds secrets the Worker does not already have and never overwrites or prints values. Turso secrets live on the `orbitrading-tracker` Worker and are copied by the tracker deploy workflow.

### Firebase account lookup for complimentary access

Create a dedicated service account in Google Cloud project `trading-practice-aps`, grant it Firebase Authentication Viewer (or a custom role containing only `firebaseauth.users.get`), generate its JSON key and store the complete JSON as the encrypted `FIREBASE_AUTH_SERVICE_ACCOUNT` secret on the `orbitrading` Worker. Never commit the key or expose it to browser code. The Worker exchanges a signed assertion for a short-lived Google OAuth token and queries the Firebase Authentication directory only for owner-authorized access-policy changes. It does not modify Firebase accounts or Stripe subscriptions. Without the secret, previously supported billing-linked lookups continue working; new Firebase-only accounts require the secret. Clearing an existing policy by UID works even if the user has been deleted.

## History

Eight sections: Overview, Users, Finance, Analytics, Content, Tracker, Systems, Operations. Open from the administrator-only profile menu. The Users directory includes only active recorded entitlements (including trials); names/emails use Stripe billing identity, not Firebase directory access. Renewal changes require a recent sign-in and an audit intent; no immediate charges or refunds. Finance is bounded provider reporting with separate currencies, list-price MRR, and manually entered expenses; it is not statutory accounts. Analytics includes ranked attempts, opt-in product usage and checkout conversion. Existing trading/coding questions support validated text/answer revisions, drafts, publish, rollback and repository-conflict checks; lesson theory and selected custom practice configurations are editable; executable game logic and coding tests remain repository-controlled. Tracker retains existing audited actions. Systems reads configured Cloudflare and public GitHub metrics. Operations has checkout/tracker pause flags, subscriber announcements, subscriber support tickets and a read-only audit log. No Paddle, general event analytics, Firebase role administration, central crash collection or automatic tax accounting integration. Before enabling writes apply additive migration 0007_admin_workspace.sql to both billing environments; no existing rows are changed. CI screenshot artifact uses deterministic test records, not customer data. All administrative routes remain UID-protected and no-store.

## Expanded workspace

Migrations 0008–0011 add opt-in analytics, content lifecycle, access policies/delegation and campaign consent/delivery. All eight sections retain the existing shared orbital rail, theme and compact controls; mobile tables become labelled stacked rows. Analytics reports consenting users only, with 90-day retention and erasure on withdrawal/deletion. Complimentary access and suspensions are independent of Stripe billing; only owner UIDs can alter them or delegate roles. Product-scoped promotions are created through the pinned Stripe API and only codes created by this panel can be disabled. Invoice-based cohort reports suppress incomplete churn/lifetime metrics; they are not predicted LTV or statutory tax filings. Scheduled trading revisions run on hourly billing cron. New numerical trading questions can be drafted/published and both banks archived/restored. Executable coding harnesses, lesson checks and trainer/game engines remain repository-controlled. Marketing requires a separate verified-email opt-in, explicit owner queue confirmation, and live Resend configuration; no default campaigns or sends. Tracker service-health probe uses the private named entrypoint and requires the separate tracker Worker deployment; it never switches backend. Configurable budget projections are not provider invoices. Direct deployment rollback still uses the provider/repository recovery path, not an exposed write token.

Checkout conversion uses existing Stripe session history, not additional tracking. It distinguishes completed/expired/open sessions, unique customer conversion and paid/free/pending completions, with rates withheld when provider results are incomplete. It is not a landing-page or later trial-to-paid funnel.

Lesson editing: the build generates a protected catalogue from the actual compiled lesson definitions. Administrators can edit titles, descriptions, theory, examples, traps and tips using the existing audited revisions and scheduling. On initial authenticated workspace unlock, only published, source-matching patches are delivered. IDs, group membership, practice checks, drill definitions and executable code cannot be changed. Demos and offline defaults remain unchanged. No new migration is required for this extension.

Practice presets: 18 verified trainers/games support audited custom numeric presets. Server and actual runtime validate activity fields/ranges; the user explicitly selects the optional platform preset, retaining standard difficulty modes, real tests and ranked scoring. No compiled engine execution or scoring code is editable.

All eight admin pages use a shared compact Lessons-style title card. Tracker reports are stored in the existing private report table and exposed to authorised administrators through User reports, with search, status filters, pagination, resolve and reopen controls. Tracker migration 0018 adds review state without changing submitted reports. The tracker Worker must be deployed through its separately tested workflow.

### Country and regional price management

Finance → Country and regional price management lets the owner enable or disable supported tax-covered markets, assign a verified monthly Stripe price and create a new tax-inclusive price. UK direct checkout is retained; international checkout is Managed Payments only. D1 stores rules and immutable price history in the existing admin settings table, with audited mutations. Changes apply to new checkouts without a deploy. Existing subscriptions retain their prices and entitlements. Verify local legal obligations and Stripe eligibility before enabling any additional market. Existing open Stripe sessions can remain payable until they expire. New price creation does not assign a country automatically.
