# Recruitment tracker: staged Turso migration

The benchmark database is synthetic and **must never serve production**. Billing remains D1. The production tracker still defaults to D1. The new libSQL facade uses the documented Worker web client and preserves prepared statements, RETURNING, change counts and transactional batches. D1 row metrics are unavailable on libSQL, not zero; keep account-level Turso quota monitoring separate.

## Edge gate
The Turso edge workflow tests the existing tracker suite, bundles the real Worker and deploys a short-lived, authenticated probe Worker using the existing **benchmark-only** secrets. No production D1 data is accessed. Four actual listing paths are exercised five times; only timings, counts and call counts are recorded. Probe is deleted at job exit. This does not cover cron or source/queue mutation paths, or production-sized data.

Cloudflare Free has 50 external subrequests per invocation (including source fetches), as opposed to the larger internal binding allowance. Before switching, exercise source ingestion, link checking, discovery, cron/feed build and administrative mutations against a disposable copy, including large sources and retries. Verify CPU and fetch limits and measured Turso monthly read/write use. Do not enable production merely because read tests pass.

## Production database setup (not yet provisioned)
Create an empty Turso **libSQL** database named `orbitrading-tracker` in the tested European region. Create a database-scoped read/write token. Do not reuse the benchmark database or token. Keep the credentials in GitHub secrets and Worker secrets named `TRACKER_TURSO_DATABASE_URL` and `TRACKER_TURSO_AUTH_TOKEN`. Do not paste credentials into chat or commit them. The adapter rejects a benchmark hostname. The production Worker continues to use D1 unless `TRACKER_DB_BACKEND=turso` is explicitly selected and the destination has a verified migration marker.

## Snapshot and switch
1. Wait for the D1 quota to reset and confirm current additive migrations applied. Record a D1 Time Travel recovery bookmark; take a private export into an ephemeral runner or private storage, never a public GitHub artifact. Review any previous tracker backup artifacts for exposure.
2. Stop tracker writes: pause the queue consumer and cron, drain in-flight jobs, temporarily block reports/admin mutations while keeping cached public listings available. Record the exact freeze boundary.
3. Export the frozen D1 database. Import it into the empty production Turso database without firing history triggers during row copy; preserve primary keys/history revisions, then restore indexes/triggers. Compare all tables, ordered content digests, foreign keys and migration state. Create `tracker_migration_manifest(id INTEGER PRIMARY KEY,state TEXT NOT NULL)` with (1,'verified') only after successful verification.
4. Deploy the tracker with the two production secrets and `TRACKER_DB_BACKEND=turso`. Verify reads, admin, report, source/queue and R2 publishing; only then resume jobs. Do not apply future D1 migrations as if they migrated Turso.
5. D1 is retained as a frozen recovery copy. Before Turso accepts new writes, reverting the Worker is safe. After new writes, never switch back blindly: pause traffic and reconcile/export the new writes first. No automatic fallback to stale D1.

The snapshot/import and cutover are not automated by this candidate; the live switch remains blocked until production credentials, edge and mutation tests, and a verified frozen snapshot are available.
