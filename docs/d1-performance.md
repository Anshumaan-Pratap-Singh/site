# Free-tier infrastructure performance

The tracker uses indexed scheduling, set-based firm discovery, periodic registry reconciliation, a private R2 feed sidecar for incremental builds, and a six-hour registry repair. Full feed generation remains every two hours for time-dependent states; the sidecar is never served to users. A D1 lease prevents overlapping rebuilds. The public API shape is unchanged.

D1 telemetry is approximate and tracker-only. Stages use the larger fraction of the read/write allowance: normal below 60%, conservation at 60% (defer audit, discovery and link checks; retain ordinary source scans), protection at 70% (defer new scheduled work and uncached reads), emergency at 85% (same fail-safe with more severe status). Existing queue work may finish. All stages reset by UTC day.

Archive/recent query responses can use a bounded isolate-local cache (60 seconds; 24 entries); saved lists are excluded. Cache data never includes identity or authorisation. R2 cached recent feed reads do not require D1. No paid service is enabled.

Production validation: compare same-length UTC windows and similar workload in Cloudflare D1 insights, verify billing and tracker health, monitor feed freshness, queue retries, CPU, R2 operations and account-wide usage. Do not treat local SQLite instruction counts as actual billed D1 rows. Do not drop indexes or archive/delete operational records until production plans and recovery tests justify it.

## Account analytics and deployment recovery
The administrator-only Infrastructure view is independent of D1. To enable account metrics, configure server-side Worker secrets CF_ANALYTICS_ACCOUNT_ID and CF_ANALYTICS_TOKEN on the main OrbiTrading gateway. The token must have only Account Analytics Read and read-only D1 access for this account; never use a deployment token. The view uses short-lived caching and displays unavailable datasets explicitly. D1 insights and GraphQL metrics are analytics estimates, not invoices. No credentials are committed.
A scheduled GitHub Actions workflow at 00:20 UTC retries only the current deploy/tracker candidate if its previous run failed with the specific D1 quota error. The existing deployment workflow still runs its tests, backup and migrations. Other failures need manual review.

## Further efficiency and verification
The admin dashboard retains its current view on failed refreshes. R2 uses conditional object reads, and source-health flag changes invalidate the feed even without new opportunity-history rows. Unchanged Firebase progress and preference writes are suppressed only after reading and merging remote state; no identity, authorisation or cross-device merge rules are weakened. Snapshot matching computes duplicate URL counts once rather than per incoming record, and the audit evaluates enabled firms as a set. Tracker-only commits select three targeted browser jobs instead of eleven, while all unit tests and the nightly full matrix remain in place. Changes involving shared UI, auth, billing, native code, unknown paths or deletions retain the full audit.

## Continuous performance monitoring
The tracker emits sampled, anonymous listing-delivery metrics to Workers Analytics Engine (one in ten requests), without additional D1 writes. The optional independent Infrastructure view can retrieve estimated cache-served share and latency using its read-only Account Analytics token. No query text, account identity, or listing contents are recorded. Free-tier availability and account limits still apply. The web build reports raw and gzip sizes for key startup/deferred assets and fails on explicit raw-size ceilings (app 1.90 MB, workspace CSS 1.75 MB, cloud SDK 0.30 MB, dice 0.55 MB). These are initial regression ceilings, not claims about measured device latency.
