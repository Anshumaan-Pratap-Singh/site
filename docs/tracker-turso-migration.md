# Recruitment tracker: staged Turso migration

The user has cleared the former synthetic Turso database and elected to reuse it for production. It must be empty and reserved before import; synthetic workflows may no longer access it. Billing remains D1. The production tracker still defaults to D1. The new libSQL facade uses the documented Worker web client and preserves prepared statements, RETURNING, change counts and transactional batches. D1 row metrics are unavailable on libSQL, not zero; keep account-level Turso quota monitoring separate.

## Edge gate
The completed edge run 47566266607 passed 86 tracker tests and 20 Worker listing probes against the former synthetic Turso database. Subsequent edge jobs only run compatibility tests and dry-run bundling, without Turso credentials. This does not cover cron or source/queue mutation paths, or production-sized data.

Cloudflare Free has 50 external subrequests per invocation (including source fetches), as opposed to the larger internal binding allowance. Before switching, exercise source ingestion, link checking, discovery, cron/feed build and administrative mutations against a disposable copy, including large sources and retries. Verify CPU and fetch limits and measured Turso monthly read/write use. Do not enable production merely because read tests pass.

## Reuse existing database and secret names
Use the existing `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` secrets unchanged. The destination preflight requires an empty user schema, then atomically creates a reservation marker (1,'reserved'). If any other objects exist, stop without changing them. A reserved marker prevents the previous benchmark's fixture initializer from seeding the destination. Historical benchmark runs must not be rerun. The current benchmark workflow is local-only. No new database or secret is needed. The production Worker continues to use D1 unless `TRACKER_DB_BACKEND=turso` is explicitly selected and the destination marker is changed to 'verified' following data integrity checks.

## Snapshot and switch
1. Wait for the D1 quota to reset and confirm current additive migrations applied. Record a D1 Time Travel recovery bookmark; take a private export into an ephemeral runner or private storage, never a public GitHub artifact. Review any previous tracker backup artifacts for exposure.
2. Stop tracker writes: pause the queue consumer and cron, drain in-flight jobs, temporarily block reports/admin mutations while keeping cached public listings available. Record the exact freeze boundary.
3. Export the frozen D1 database. Import it into the empty production Turso database without firing history triggers during row copy; preserve primary keys/history revisions, then restore indexes/triggers. Compare all tables, ordered content digests, foreign keys and migration state. Preserve the reservation table and update its state to 'verified' only after successful verification.
4. Deploy the tracker with the two production secrets and `TRACKER_DB_BACKEND=turso`. Verify reads, admin, report, source/queue and R2 publishing; only then resume jobs. Do not apply future D1 migrations as if they migrated Turso.
5. D1 is retained as a frozen recovery copy. Before Turso accepts new writes, reverting the Worker is safe. After new writes, never switch back blindly: pause traffic and reconcile/export the new writes first. No automatic fallback to stale D1.

The snapshot/import and cutover are not automated by this candidate; the live switch remains blocked until production credentials, edge and mutation tests, and a verified frozen snapshot are available.
