# OrbiTrading

Static copy of the OrbiTrading app (trading interview question bank, lessons, trainers, market games, firm guides).

- `index.html`, `app-orbital-v21.js`, and the stylesheets referenced by the entry point provide the current workspace.
- `data/`: question banks
- `src/dashboard-orbit.{js,css}` contains the dashboard orbit code and scoped overrides. The shared navigator stays in `orbital-v21.{js,css}`. The other sources in `src/` include historical editable inputs.
- `pyodide/`, `clang/`: in-browser Python and C++ runtimes (pyodide 0.26.4, @yowasp/clang 22.0.0-git20695-13)
- `docs/`: build notes

Note: firm logos in `logos/` are the firms' trademarks, used here for personal practice only.

## Multi-page web build

Run `node scripts/build-pages.cjs _site` (Node 22 recommended). The web app lives at /workspace/, with tabs in the hash like the Admin Panel: /workspace/#dashboard, #trading, #coding, #lessons, #trainers, #games, #firms, and nested views as #tab-view (for example #games-groupmm). The Worker 308-redirects the old clean paths (/dashboard/, /trading/?view=..., /firms.html, /glossary) to the matching workspace address; the static build still emits those folders so old links load. The public Worker root serves the landing page. Android retains its native-compatible hash history.

The build prints timings and validates the staged asset references. Use `node scripts/build-pages.cjs _site --asset-sizes` to add gzip and Brotli size measurements.

Run core checks with `node --test tests/*.test.cjs tests/*.test.mjs`. Browser tooling uses `npm ci --prefix tests` and `tests/node_modules/.bin/playwright install chromium webkit`. With the staged site served on port 8765, run `ORBI_ORBITAL_SCOPE=dashboard ORBI_BROWSER=chromium node tests/orbital-smoke.cjs` for the dashboard. Set `ORBI_SCREENSHOTS=1` for passing screenshots. The web workflow compares pushes against `production-release` and runs the full audit for shared or unknown changes, pull requests, nightly runs and manual runs.

Android automation reuses an existing signed production APK only when its published tag and native build inputs match. Manual Android builds and promotions that need a new APK still use the signing and emulator gates. See the [optimization audit](docs/optimization-audit.md) and [deletion audit](docs/deletion-audit.md).

Production Cloudflare Worker **orbitrading** follows the protected `production-release` branch. The web workflow advances it only after the selected checks pass on the current `main` commit. The Workers Builds deploy command is `node scripts/checked-deploy.cjs`. It probes the live Worker, uploads a version, checks the production preview, and then verifies the promoted version on both serving hostnames. The sandbox Worker follows `main` separately and declares an empty route list. Keep billing mode, keys, prices, and D1 bindings isolated. GitHub publishes production Android builds for validated commits on `production-release`.

The billing rollout notes below record earlier configurations. Use `wrangler.json` and the active workflows for current commands and flags.

The page entries are not an authorization boundary: shared JS and data still contain premium content. Do not launch paid access until server-side content isolation and Stripe entitlement checks are implemented. Public Git history and existing APKs may contain prior copies.


## Subscription gateway (staged, not activated)

Cloudflare Worker serves an allowlisted public authentication shell in enforced mode. All other assets are denied unless a valid short-lived HttpOnly cookie matches an active D1 entitlement. The Firebase ID token is verified against Google's public keys and project ID. Stripe is the authoritative subscription source; signed webhooks reconcile D1 against the current subscription and revoke access. All protected responses are no-store. Never add payment secrets to this repository.

Deployment is deliberately PAYWALL_MODE=off until the owner has configured and tested billing. To configure the sandbox: create a GBP recurring Stripe price, enable the Stripe customer portal, add Worker secrets STRIPE_SECRET_KEY (test key), STRIPE_WEBHOOK_SECRET, and STRIPE_PRICE_ID (price ID can be a variable); create an endpoint for /api/billing/webhook and select checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, customer.subscription.created/updated/deleted/paused/resumed, invoice.paid/payment_failed. Use an isolated test Worker/database before enforcing on the production host. Stripe mode and DB must not be shared between sandbox and live. Before live activation make the source repository private, stop public GitHub Pages, remove downloadable APKs containing premium data and rotate/migrate premium content where necessary. Existing downloads cannot be recalled. The APK currently uses bundled assets and is not yet paywall-compliant; migrate it to remote authenticated delivery and verify account/progress migration before releasing a paid version. Paywall requires internet; do not enable offline service workers for premium assets. No paid launch until live end-to-end payment/cancellation tests and content-access checks pass.

Test: node --test tests/billing.test.mjs (Node 22). Apply migrations/0001_billing.sql via Wrangler or D1 API. Set PAYWALL_MODE=enforced only after verifying all required settings. Existing users without subscriptions will see a subscribe screen. Change the mode in source configuration as well as deployment settings to avoid accidental reversion.

### Isolated sandbox and Android migration

The sandbox environment uses its own D1 database, the existing test-mode GBP 9.99/month Stripe price, and enforced access by default. Deploy with `npx wrangler deploy --env sandbox`; add test credentials to this Worker only. Authorize its hostname in Firebase Authentication before testing sign-in. Production has a different D1 database and stays off until owner approval and live credentials. The sandbox test price is not a live pricing decision.

For an Android paywall release, set GitHub repository variable ORBI_REMOTE_ANDROID=true only after production enforcement is ready and cloud sync/backup recovery is tested. The build omits premium assets and opens the trusted production Worker. Signed-in users should recover their synced progress; export backups before updating if there is any unsynced local progress. Checkout opens in the browser; refresh the app after purchase. A remote-mode build needs sign-in, billing, backup/restore, native bridge and migration testing before customer distribution. Do not distribute the legacy bundled APK as a paid product.

### Mobile Google sign-in

The login screen now reports popup errors. Sandbox offers an explicit full-page Google sign-in route using a same-origin Firebase helper proxy. To enable the full-page option, add `https://orbitrading-paywall-test.amsmzk07.workers.dev/__/auth/handler` to the existing Google OAuth web client's authorized redirect URIs (Google Cloud Console > Google Auth Platform > Clients). Do not remove the existing firebaseapp.com redirect URI. The standard popup remains on the original Firebase auth domain; Android's native Google bridge is unchanged. The full-page option is sandbox-only until verified. See https://firebase.google.com/docs/auth/web/redirect-best-practices.

### Inline Stripe Payment Element

Checkout uses custom UI mode on the Clover API for Checkout Sessions, with Stripe.js loaded directly from js.stripe.com. The authenticated checkout endpoint returns only its own customer session's client secret and the matching publishable key. Add STRIPE_PUBLISHABLE_KEY to the sandbox Worker's Variables and Secrets (pk_test_ for the Mercurial sandbox); do not put a secret key in this variable. No live payment setup is changed. Existing hosted sessions for this user's subscription are expired before creating a new inline checkout, and open custom sessions are reused. Only card payment is enabled for initial sandbox verification; additional methods can be enabled once tested. The server still checks Stripe's actual subscription status before granting access. Test the real Stripe iframe with an actual sandbox purchase, declined card and 3DS challenge before enabling production. Customer Portal remains Stripe-hosted.

## Free trial (3 days, one per account and card)

New accounts get a 3-day, card-required trial (`TRIAL_DAYS` in `worker/billing.mjs`). An account that has ever had a subscription gets no trial. On `customer.subscription.created/updated` the Worker hashes the card's Stripe fingerprint (PayPal: payer ID) into D1 `trial_cards` (`migrations/0004_trial_cards.sql`); if another subscription already used that card, or the card cannot be identified, the trial is ended at once (`trial_end=now`) so the first payment is taken immediately. Trial checkouts (`payment_status=no_payment_required`) still queue a contract confirmation. Changing the terms or subscription policy means regenerating `CONTRACT_SNAPSHOT` with `node scripts/contract-snapshot.mjs` and bumping `POLICY_VERSION` (`tests/legal-snapshot.test.mjs` enforces this). Tests: `tests/billing-trial.test.mjs`.

## UI design standard — shared dark palette

Use the same base colours throughout OrbiTrading's dashboard, question banks, lessons, trainers, games, account menu, authentication, subscription paywall and embedded Stripe payment form. The canonical dark-theme tokens are defined at the top of `auth.css`. Reuse these tokens instead of introducing slightly different hard-coded colours for new components.

| Role | CSS token | Hex |
| --- | --- | --- |
| Page background | `--orbi-dark-bg` | `#171820` |
| Card / panel surface | `--orbi-dark-surface` | `#20222D` |
| Input background | `--orbi-dark-field` | `#20212C` |
| Raised / hover surface | `--orbi-dark-surface-2` | `#292B38` |
| Standard card border / divider | `--orbi-dark-line` | `#414353` |
| Standard input border | `--orbi-dark-field-line` | `#40516a` |
| Primary text | `--orbi-dark-text` | `#F0F0F7` |
| Secondary text | `--orbi-dark-text-2` | `#C5C7D7` |
| Muted text / placeholder | `--orbi-dark-muted` | `#A6A8BB` |
| Primary accent / focused control | `--orbi-dark-accent` | `#6aa5ff` |
| Error / danger | `--orbi-dark-danger` | `#EF849E` |

### Rules for future UI updates

- Use subtle, consistent 1px neutral borders for ordinary cards and text fields; do not make checkout inputs brighter than equivalent login or app inputs.
- Reserve lavender accent borders and subtle focus rings for focused or selected controls, and lavender fills for primary actions. Keep secondary actions visually quieter.
- Preserve clear keyboard focus, readable labels and error states. Do not use decorative colour as a substitute for status text.
- Keep intentional orbital artwork, firm-specific animation colours and semantic chart colours; the shared palette governs the ordinary interface, not every decorative element.
- In `orbital-v21.css`, the dark theme maps its existing semantic variables to these shared tokens. In `auth.css` and `paywall.css`, consume the same tokens. Preserve the separate light theme.
- Stripe's Payment Element lives in an iframe, so `paywall.js` resolves the CSS token values with `getComputedStyle` and passes them into Stripe's Appearance API. Update the shared palette first rather than overriding Stripe with independent hex values.
- Check new screens on desktop, tablet and mobile for matching colours, consistent typography and spacing, and no clipping. `tests/paywall-smoke.cjs` includes a regression check for the Stripe input border, field background and accent.
- For future visual changes, retain the established layout unless a redesign is specifically requested.

### Checkout confirmation and sandbox presentation

The server creates the Stripe Customer with the verified Firebase email. Do not pass `email` again to `actions.confirm()` for that Checkout Session. The Stripe.js testing assistant is disabled through `developerTools.assistant.enabled: false` in the Stripe constructor. This hides only the development overlay, not payment consent, validation or bank authentication. Regression tests exercise both settings.

### Native subscription management

The account menu opens an in-site billing dialog. It shows the configured plan, status, period end, masked card details and recent invoices. Cancellation is at period end, with explicit confirmation; resuming removes that scheduled cancellation. New card setup uses a Stripe Card Element and off-session SetupIntent, then the authenticated server verifies the succeeded SetupIntent, customer, subscription metadata, payment method ownership, mode and age before changing the subscription default. Only the signed-in user's configured subscription is mutable. Invoice links may open Stripe-hosted documents; bank authentication may still require an external verification step. The legacy portal endpoint remains available as a backend fallback, but the account menu no longer redirects to it. No real payments are enabled. Verify live sandbox cancellation, renewal and card replacement before production enforcement.

### Loading and screen transitions

Authentication, entitlement checks and protected workspace initialization use one shared `window.OrbiLoading` controller in `auth.js` and the orbital loading styles in `auth.css`. Use the shared palette, existing three-bar brand mark, restrained orbit animation and reduced-motion support. Keep the loader visible only while real work is pending; remove it before showing a login form, subscription panel, error or loaded workspace. Do not introduce a separate splash palette or artificial delay. The web manifest and initial browser background use the same dark base, while the saved in-app theme remains unchanged.

### App icon

The canonical launcher and web icon is the static orbital loading-screen mark: three ascending lavender bars with two concentric rings on the shared dark background. The source is `icons/icon-source.svg`; PNG exports include web, Apple touch and Android adaptive launcher icons, with vector fallback icons for older supported Android versions. Keep the mark within the adaptive safe zone, with no text inside the icon.

### Android subscription rollout (sandbox first)

All newly distributed APKs now use remote delivery and contain no website assets. CI verifies that the APK has no files under assets/site/. The default Android channel is sandbox, published as a prerelease, pointing to the existing test Worker; it does not change production billing. The same signed package can upgrade the old app, but WebView storage is origin-specific: export a backup and sync progress before installing, then sign into the same Firebase account. No automatic local-storage migration is claimed. Use the origin-scoped AndroidX WebView message bridge (main frame and trusted HTTPS host only), rather than exposing a JavaScript interface to Stripe or bank frames. Native Google account selection remains supported. The inline payment flow requires on-device verification; if a bank or WebView has trouble, open the same site in the system browser and refresh access after returning. The production Android channel is selected only by setting the GitHub variable ORBI_ANDROID_CHANNEL=production after production enforcement, credential setup, sign-in, data migration and on-device acceptance testing. Existing legacy releases and public repository copies remain accessible until separately restricted. Do not enable live payments before selecting a live Stripe price and confirming account readiness.

### Live billing configuration (staged)

Live Stripe product `orbitrading_premium`, monthly GBP 9.99 price `price_1UhPxF3q0YxabAGfNx6OWRFr`, and production subscription webhook are configured. `STRIPE_WEBHOOK_SECRET` is stored only in Cloudflare. Production remains `PAYWALL_MODE=off`. Add the matching live `STRIPE_SECRET_KEY` (secret) and `STRIPE_PUBLISHABLE_KEY` (public variable) before testing or activation. Confirm identity verification and Stripe account readiness, legal disclosures, tax obligations and secure delivery before changing the mode. The webhook is registered but cannot process events while the production gateway remains off.

### Production host rename

The production Worker and future production Android builds use `orbitrading.amsmzk07.workers.dev`. The live Stripe webhook has been updated to the new URL; its signing secret is unchanged. Add the new hostname to Firebase Authentication's authorised domains before launch. With `PAYWALL_MODE=off`, GET `/api/billing/preflight` only validates the live price, key configuration and database read access and reports a boolean readiness result. It never creates a customer, charge or subscription, does not verify Stripe identity or all write permissions, and cannot enable payments. The endpoint is disabled when the paywall is enforced.

### UK legal launch checklist (draft 30 November 2026)

Draft pages are under legal/terms/, legal/privacy/ and legal/subscriptions/; they are public before authentication and linked from login, paywall and account menu. The pages are deliberately marked pre-launch drafts and noindex. Before approval: insert the sole trader's legal identity, valid geographical business address, monitored support email and applicable telephone; agree target countries, age eligibility, 14-day full-refund proposal and actual data retention/deletion periods; assess UK GDPR, ICO fee and children's code; verify provider contracts, transfer safeguards and actual cookies/storage; implement final checkout terms acceptance, durable contract confirmation, refund requests, cancellation confirmation and renewal reminders, and confirm forthcoming UK subscription rules scheduled for 1 January 2027. Confirm all consumer rights, policies and operational controls with a qualified UK adviser. Set LEGAL_READY=true only after final policies replace draft content and those checks are completed. The live checkout route refuses to create a Stripe Checkout Session until then. Sandbox remains unaffected. Sources: https://www.gov.uk/online-and-distance-selling-for-businesses ; https://www.gov.uk/government/publications/subscription-contracts ; https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-be-informed/ .

### Launch eligibility and trader details

The draft legal pages identify the individual trader and business support email. The commercial launch is UK-only, age 18+. Implement proportionate age and UK residency/billing eligibility checks and assess the likelihood of access by children under the ICO Children's Code; a terms-only age statement does not establish compliance. The full geographical address has been approved for publication by the owner and is included in the draft policies. LEGAL_READY remains false; checkout consent recording and durable confirmation are also outstanding.

### Checkout consent and trader address

Owner authorised publication of the full correspondence address. The checkout requires three unticked affirmative declarations (18+/UK residency, terms, and immediate digital supply acknowledgement). The Worker validates all three plus current policy version, restricts live checkout to UK geolocation, and attaches versioned timestamped consent metadata to Stripe. This is self-declaration plus IP geography, not independent age or residency verification. Paid checkout webhooks queue an idempotent confirmation record in D1 using migration 0002. The record is **not sent yet**: a verified transactional email sender, delivery/retry process, complete durable contract information, cancellation/renewal notices, retention and deletion procedures and legal classification review remain mandatory before setting LEGAL_READY=true. Keep the statutory-rights savings clause; do not represent a blanket waiver. Monthly GBP 9.99 only. No six-month plan.

### Legal and privacy review — 30 November 2026

Status: not approved for live checkout. Customer identity and geographical contact address, monthly price, renewal/cancel flow and statutory-rights savings clause are present. Verify trader phone disclosure where available; draft status remains. UK Consumer Contracts Regulations 2013 reg 16 requires durable contract confirmation including actual consent acknowledgement; Stripe automatic payment receipts do not prove that this confirmation was supplied. Configure successful payment/refund receipts and subscription reminders in Stripe Dashboard; separately deliver full versioned contractual information and consent confirmation before supply where required, test email/cancellation/renewal notices and keep delivery evidence. Draft 2026 subscription regulations specify 1 Jan 2027; verify final commencement and notice/cancellation rules. No blanket waiver for a mixed service. Use explicit payment obligation wording and confirm UK billing address before sale. Age self-declaration + IP geography are limited controls: assess likelihood of children's access before registration, document DPIA and proportionate age assurance or apply child-safe defaults. Verify Firestore rules and tenant isolation, deletion/export across auth/Firestore/D1/Stripe, backups, legal retention periods and provider DPA/UK transfer safeguards. Audit browser/Android storage, Google Fonts/Stripe requests and any optional tracking; cookie consent where required. Complete ICO fee assessment, breach handling and rights-request process. Review third-party question/code/logo licensing, accommodation permission for business use, and UK tax status. No live payments until these checks pass. See https://www.legislation.gov.uk/uksi/2013/3134/regulation/16 ; https://www.legislation.gov.uk/ukdsi/2026/9780348287912 ; https://ico.org.uk/for-organisations/data-protection-fee/data-protection-fee-self-assessment/ .

### Staged production gate and contract documents

Production PAYWALL_MODE=enforced with LEGAL_READY=false: premium files require an entitlement and new checkout is disabled. Do not set LEGAL_READY=true until business address permission or compliant alternative, final legal policies, durable delivery/notification, privacy and payment checks are complete. D1 stores immutable-by-application confirmation text and policy version; the authenticated account can list/download PDF copies after cancellation (while account retained). The post-payment return opens the confirmation dialog, which may require refreshing until the webhook arrives. PDF is not itself proof the contract was delivered; implement and verify timely delivery and full final terms before supply, including users who close checkout or never return. Old v1 records are not full snapshots; keep those as originally recorded. Native Android blob download not verified: use the web browser. All current contract snapshots are pre-launch drafts. No live transactions should be attempted.

### Express wallet checkout

Apple Pay and Google Pay use the card payment method and Stripe Express Checkout Element. Both production and sandbox payment method domains are registered. Render only available official wallet buttons; Android WebView uses the existing trusted external-browser payment fallback. PayPal requires Stripe account activation and recurring approval: only set STRIPE_PAYPAL_ENABLED=true as a Worker text variable in the relevant environment once Stripe confirms recurring PayPal is available. The same Firebase, consent, price, checkout session, webhook and entitlement checks apply to wallet purchases. Test physical wallet devices, redirects and subscription renewal before live checkout. LEGAL_READY remains false.

### Owner-requested live checkout activation

On 30 November 2026 the owner explicitly requested live payment activation. Production uses LIVE_CHECKOUT_ENABLED=true with PAYWALL_MODE=enforced. LEGAL_READY remains false: this is not a certification of compliance. Outstanding items include business-location permission/address, final consumer policies, reliable durable contract delivery, data protection checks and end-to-end wallet/payment testing. The owner should resolve these urgently; a completed live charge has not been tested. To suspend new purchases, set LIVE_CHECKOUT_ENABLED=false in wrangler.json and redeploy (existing subscribers can still manage billing). The checkout switch is independent of LEGAL_READY so readiness is not misrepresented. Sandbox remains isolated.

### Android production channel

Main-branch APK builds now always target the production host (orbitrading.amsmzk07.workers.dev) and no longer inherit a potentially stale repository channel variable. A manual Android workflow dispatch can explicitly select sandbox for a private prerelease. The build verifies the expected host in compiled DEX and rejects the alternate host or bundled website content. Existing sandbox APKs cannot switch hosts remotely; install the new signed production release. Export local progress before switching web storage origins and sign into the same Firebase account. No Stripe keys are embedded in the APK. The production server determines live checkout availability.

### Android wallet checkout

The Android plan screen now offers a Google Pay / wallet checkout action after the same three consent checkboxes. It creates a hosted Stripe Checkout Session for the authenticated Firebase customer and the same recurring price. The native bridge opens only an HTTPS checkout.stripe.com/c/pay/ URL in the external browser; no Firebase token is transferred. Session reuse and expiry prevent parallel payable hosted and custom sessions. Stripe selects eligible wallets; Apple Pay is not supported on Android. App resume rechecks the server entitlement. Physical-device wallet authorization and recurring renewal still require testing. Card checkout remains available in-app.

### Safari and iPad wallet display

Apple Pay and Google Pay are requested with Stripe Express Checkout paymentMethods set to always, including Safari-based browsers. Stripe still decides device, currency and wallet eligibility. A separate hosted Stripe wallet checkout action is available on the web plan and card screens; the same server-side consent, customer and subscription checks apply. Do not claim actual wallet availability until tested on a compatible physical device.

### Inline wallet checkout (supersedes previous hosted-button UI)

The purchase window uses Stripe Express Checkout above “or pay with card”, no browser wallet buttons. The Checkout-specific SDK supports ready, loaderror and confirm; the unsupported availablepaymentmethodschange event was removed. Tests reject unknown Stripe events and check DOM geometry. Android WebView Payment Request is enabled on supported versions with AndroidX WebKit 1.14 and payment app discovery queries. Google Pay WebView production approval in Google Pay & Wallet Console and current Google Play services/WebView are prerequisites; physical-device payment support is not yet verified. Existing subscription management remains available for existing subscriptions and through the account menu.

Google Pay brand review: request the official Stripe-rendered `subscribe` button type rather than the default personalized card-mark style. Google controls the rendered branding; do not overlay or alter logos or add a plus symbol manually. Retake the real checkout screenshot on an eligible device after deployment; approval is not verified by the mocked test.

### Web Google Identity Services sign-in

Production and sandbox web login render Google’s official GIS button, use FedCM where supported and request One Tap once per page (not after explicit sign-out in the same session). The Google ID token is exchanged using Firebase GoogleAuthProvider.credential and signInWithCredential; existing Firebase UID, Stripe entitlement and Firestore data remain authoritative. Android continues native Credential Manager sign-in. The same-tab Firebase OAuth option remains available if browser privacy blocks GIS. In Google Cloud, add both HTTPS worker origins to the existing Web OAuth client (the same public client ID used by Android), and authorize both /__/auth/handler redirect URIs for the fallback. No Google Cloud access is connected, so these settings and actual account sign-in must be verified manually. GIS may display a Google-controlled popup on browsers without FedCM; it does not redirect that popup to the Firebase domain.

GIS button rendering: use the official medium dark-outline pill, which Google documents as not supporting personalized button content. This prevents the generic-to-personalized swap; keep a stable row and normal iframe color scheme. Google One Tap and FedCM authentication remain unchanged; actual Safari rendering needs device verification.

The Microsoft control retains its original OrbiTrading palette. Google uses the supported filled_black theme (#202124), the closest available GIS theme to the existing #20212c field color. Medium size avoids the personalized account-card swap. Arbitrary iframe branding colors are not supported; no simulated button or iframe overlays are used.

### Same-tab Google OAuth (supersedes GIS button styling)

Web sign-in now uses the exact same local `.au-sso` button styling as Microsoft, and calls Firebase signInWithRedirect rather than a GIS iframe or pop-up. Production and sandbox initialize Firebase with their own host as authDomain consistently before and after the redirect. The Worker forwards only the Firebase auth helper paths to the fixed Firebase origin. Android retains native sign-in. One Tap and the personalized GIS button are intentionally removed. Google Cloud must authorize `https://orbitrading.amsmzk07.workers.dev/__/auth/handler` and `https://orbitrading-paywall-test.amsmzk07.workers.dev/__/auth/handler` as redirect URIs on the existing Web OAuth client; Firebase authorized domains must contain both hosts. No real Google login has been verified. Google controls the account chooser page.

### Production custom domain

`https://orbitrading.org` routes to the existing production Worker and the same live D1 database. Keep the workers.dev production hostname enabled for existing Android releases and Stripe webhook delivery. The Firebase config uses the custom domain as authDomain, so add `orbitrading.org` to Firebase authorized domains and `https://orbitrading.org/__/auth/handler` to the existing Google web OAuth client's authorized redirect URIs; retain existing entries. Register the new hostname as a live Stripe payment method domain for wallet checkout. Local browser storage and auth sessions are per origin; sign in again and sync or export local progress before switching. Sandbox remains isolated.

### Unified public-screen appearance

Login, registration, paywall, inline checkout and billing dialogs use the same `tradermath-theme` preference as the application. Switching theme updates the mounted Stripe appearance in place without reinitializing checkout or clearing payment fields. Provider-controlled account choosers and wallet sheets keep their native styling. Verify on actual Safari and Android devices before launch.

### Public launch

All Worker hostnames and the custom-domain homepage serve the public landing page. /workspace/ enters the existing app, including new Android releases; legacy Android clients and old hash links are redirected from the homepage into the app. Existing webhook URLs are unchanged. /demo/ offers original public trading, coding, mental maths and simulated market-making samples; no Premium bank is loaded. The separate study planner and its navigation have been removed. Theme menus use the dashboard Light / Dark / System selector style and the same preference. Demo history is browser-local. Health checks and SEO remain. Verify physical devices and real payment appearance before launch.

### Support email

The public support, complaints and privacy contact is `support@orbitrading.org`. Cloudflare Email Routing forwards incoming messages to the verified destination mailbox. Email Routing does not provide outbound SMTP or replace Firebase and Stripe sender configuration. Existing stored subscription confirmations are unchanged.

### Actual market-game demo

The build generates `/demo/games.js` from the live React, math, shared game UI, card art and market game components in `app-orbital-v21.js`. The public demo exposes ten standalone games using only their Easy presets; Superday and the paid application, banks, lessons and trainers remain protected. The demo is not a second implementation of game mechanics. Public game assets are explicitly allowlisted; no subscription session is created. Source markers fail the build if the compiled app changes structure. Game setup shell is adapted to lock the difficulty. Actual browser smoke tests run all ten game components.

The primary dark-mode brand accent is `#6AA5FF`, sampled from the market-game timer ring. Light mode uses a consistent deeper blue (`#4C75B2`); game-specific semantic colours remain distinct.

Authentication chart and mesh use theme-aware accent-derived colours; light mode no longer inverts the dark artwork. All primary light-mode controls share the same accent.

The public landing navigator is generated from dashboard orbital CSS and shared icon/halo animation functions at build time. It retains the desktop side arc and mobile bottom dock with five public destinations. Only landing layout offsets and five-node positioning are adapted; protected app data and runtime are not included.

The landing and free game demo share the same dashboard-derived orbital navigator. Demo is the final item (bottom on desktop, rightmost on mobile); the build generates the demo links from the landing nav markup. On the demo page the Demo tab stays selected throughout game selection and play, and the other tabs return to their landing sections.

The free Fermi demo uses 23 representative production questions, not the full 211-question bank; its seen-question state is isolated from Premium. Game interfaces and Easy settings are otherwise unchanged.

All website visits and new native app launches begin on the landing page. The Home Screen manifest starts at `/landing/`; sign-in has a Back link (returns to Demo when entered there). Shared cross-document view transitions retain the public orbital rail on compatible browsers; older browsers have a short entry animation. Navigator labels appear only for the selected tab; accessible labels remain available.

Trading Questions, Coding Bank and Lessons share the same library hub diameter, column geometry and toolbar spacing. Expanded runner settings may increase content height to preserve access to controls.


### Workspace performance and release validation

The premium build extracts tracker, firm information and card art into on-demand JavaScript modules. The shared readiness model remains in the initial bundle. The 3D dice engine loads when a dice game mounts; its existing 2D fallback stays available. Original card art mounts near the viewport and long list rows use browser rendering containment. Question banks are deduplicated in memory only; protected responses remain no-store. Cloud and question initialization overlap. Original stylesheets are retained for maintenance and the public demo; the authenticated workspace combines them in original cascade order. The build prints raw, gzip and Brotli sizes. Historical bundles are retained until their references and rollback requirements are verified.


Readiness v2 uses difficulty caps, recent evidence, breadth, consistency and weakest core skills. The scoring bands are internal practice targets, not validated employer pass marks. Only full recorded Python submissions currently receive additional coding evidence. The replay presents available recorded decisions and quotes, not a reconstructed full market path or old sessions with aggregate-only data.

Rankings require explicit opt-in, server-scored daily arithmetic and one attempt per account. Before activation, apply migrations/0003_rankings.sql in sandbox, test the full flow, review the privacy notice, and set RANKINGS_ENABLED=true only after verification. External assistance cannot be ruled out. The release-ready job requires both web-build and browser-smoke. Cloudflare's own auto-build trigger is independent: production promotion must be connected to a validated release branch or equivalent gate before automatic production deploys can be considered protected.


### Release safety, readiness and rankings (1 December 2026)

The production Cloudflare build command must execute the billing, game-engine, ranking and release-health tests before building. The checked-deploy script captures the previous single-version deployment, validates public health and access isolation, deploys, retries public health checks, and requests rollback to the previously healthy version if those checks fail. It does not roll back database changes; keep migrations additive and test them in the separate sandbox first. Browser checks and the scheduled four-viewport, three-difficulty matrix still need to pass. The leaderboard is gated by RANKINGS_ENABLED and migrations/0003_rankings.sql. Enable only after integration and privacy checks; do not submit historical/local scores. Opt-in ranked attempts use pseudonymous aliases and server-calculated scores. This cannot prove unaided human performance. Coding and practice readiness scores are local learning estimates, not hiring probabilities. Replay shows only recorded decisions.


Production Workers Builds is configured to follow `production-release` only. GitHub advances that branch by fast-forward only after both unit/build and browser suites succeed on the current main commit. A main push alone no longer authorises production deployment. The checked deploy still performs public health and premium isolation verification and explicit version rollback. Do not push unvalidated commits directly to the production-release branch.

## Customer emails (Resend)

`worker/email.mjs` sends through Resend from `noreply@orbitrading.org` (replies to support@). The Worker secret `RESEND_API_KEY` must be set on both Workers. Emails:

- Contract confirmation with PDF (checkout webhook; retried by the cron for 30 days).
- Free-trial reminder about 24-25 hours before a trial ends (`trial_reminders`).
- Cooling-off notice on the first payment after a trial; **Cancel and refund** in Manage subscription refunds the unused days pro rata for 14 days (UK direct subscriptions; Onelink handles non-UK refunds).
- Cancellation confirmation and end-of-contract notice (subscription webhooks; skipped after account deletion or a cooling-off refund).
- Renewal reminder about 3 days before a payment, at least every 6 months (`renewal_reminders`).
- Account deletion confirmation.

Notices go through the `email_outbox` table (sent rows deleted after 30 days). The hourly cron (`7 * * * *`) retries unsent mail and sends due reminders. Apply `migrations/0005_*` and `0006_*` to each billing D1 database before deploying a Worker that needs them. Stripe webhooks must include `customer.subscription.*` and `invoice.paid`.
