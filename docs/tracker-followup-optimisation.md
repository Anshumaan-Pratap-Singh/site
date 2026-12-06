# Tracker follow-up optimisation

Based on 91908225fb29a28b65f03d2cbddeecc89709ae10. This addresses repository-confirmed outstanding work; the original numbered conversation audit is not available and this is not a claim of 31/31 completion.

- Passive Turso recovery accepts the reviewed report_review table and additive indexes, rejects changes to existing definitions, updates changed primary keys only, deletes obsolete keys only, preserves history, and verifies the entire snapshot before commit. Verification still reads all rows but uses keyset pages instead of OFFSET. No changes to primary D1, secrets or fallback activation.
- Listing cache normalises equivalent request parameters and shares concurrent misses without sharing response streams; saved IDs are excluded. Existing 60-second TTL is unchanged.
- Feed rebuild skips listing selection for empty deltas; coverage summary materialises enabled-source cohort once.
- Deployment runs recovery tests with tracker regressions. No new overall savings claim before matching production observation windows.
