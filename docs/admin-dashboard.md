# Platform administration

The administration workspace lives at `/admin/`. It appears as **Admin dashboard** in the authenticated workspace's existing account menu after a successful server-side UID check. It shares the same five-node orbital navigation component (desktop left rail, mobile bottom arc), brand assets, theme control and workspace theme tokens with the public and authenticated application.

## Access boundary

- Use the existing Worker `ADMIN_UIDS` environment variable (JSON array of Firebase UIDs). Never place UIDs or administrator roles in client source.
- Every `/api/admin/` route verifies a signed Firebase ID token and checks the current allowlist; the existing tracker administrative endpoints use the same verifier.
- The public, unprivileged HTML shell contains no account data and never reveals the protected navigator or results until authorisation succeeds. On sign-out, an identity change, or a denied request, administrative content is erased.
- API data is private, no-store; read-only account search uses a same-origin bounded JSON POST so UID search values are not put in query strings.
- No administrative access is granted from Stripe subscription state, a local-storage value, an email address, or an unverified client claim.

## Implemented

- Overview: live D1 entitlement and billing-account aggregates, ranked activity aggregates, tracker overview and service-response status.
- Users: paginated billing-linked account records and exact-UID search; ranked-practice counts over the past 30 days.
- Billing: local entitlement counts and statuses, billing configuration check, most recent recorded webhook timestamp and authenticated Stripe dashboard link. These are not revenue or complete subscription statistics.
- Tracker: existing tracker operations, coverage, routes, opportunity review and audited controls under the common orbital navigation.
- System: actual Worker version metadata, paywall/environment state, database and tracker response checks, GitHub Actions and Cloudflare dashboard links.
- Security: server-side allowlist, no-store data and existing tracker action audit history.

## Not yet implemented

Full Firebase account administration requires an appropriately scoped Firebase Admin integration. Accurate Stripe revenue and discount management requires verified restricted-key permissions, reconciliation and auditable mutation endpoints. Content publishing/versioning, general feature flags, granular telemetry and alerts, moderation, support, deployment controls and a platform-wide mutation audit log require additional storage, permissions and tests. They are intentionally not represented as working controls in this change. Do not infer registration totals or revenue from the local billing tables.

## Verification

Run the repository's existing build/unit tests and account-menu and tracker-admin browser smoke suites. The added tests cover signed administrator versus non-administrator identities, direct API requests, cross-origin denial, account lookups, profile navigation, shared orbital navigation and clearing displayed data on access denial. Validate both themes and phone/tablet/desktop layouts before deployment. No new infrastructure credential or database migration is required by this change.
