# D1 primary, Turso recovery snapshot

Workers Paid is now active. D1 stays primary for both tracker and billing. The former synthetic Turso database was emptied, reserved, and populated with a verified production snapshot (20 tables, 10,194 rows, run 47567753349). Existing TURSO_DATABASE_URL and TURSO_AUTH_TOKEN names remain unchanged. Remote synthetic benchmarking is disabled.

The daily recovery workflow exports D1 privately, checks schema and row contents, and refreshes the reserved Turso snapshot in a transaction. An unchanged fingerprint skips writes; a failed refresh rolls back to the last complete copy. Additive index changes refresh automatically; structural schema changes stop refresh and require a reviewed schema migration. No raw dump is published, and no automatic failover or dual writes are enabled. Verify live refresh results before relying on the daily schedule. D1 Time Travel remains the first recovery option; Turso is an independent recovery copy.

The paid application guard uses daily reference ceilings of 50M reads and 250k writes (protection at 35M/175k), not a provider limit. Keep row metering and cost-saving query/R2 optimizations. Other account workloads and usage-based charges must be monitored separately.

In an outage, do not automatically send writes to the last snapshot. Freeze D1 writes if possible, establish the recovery point, validate the most recent snapshot and reconcile any newer records before authorizing a switch. Turso remains reserved; the existing backend selection requires a verified manifest. A live cutover would still require production secret bindings, the verified marker, scanner and queue tests, and a deliberate switch. Never switch back to stale D1 after accepting writes on Turso.
