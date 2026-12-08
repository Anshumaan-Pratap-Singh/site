# Publishing the private Coding Bank

Author and review the full-schema JSON in a restricted directory outside this
public checkout. Use mode 0700 on the directory and mode 0600 on the JSON.
Preserve question IDs across releases. The two checked-in JSON files contain
catalogue metadata and integrity addresses.

1. Run `node scripts/validate-private-coding.cjs PRIVATE_BANK_JSON`. Verify both
   references locally with `python3 scripts/validate-native-coding.py PRIVATE_BANK_JSON`
   and with all cases in the shipping Pyodide and Clang browser adapters.
   Run `node scripts/validate-native-spsc.cjs PRIVATE_BANK_JSON` for native C++20 pthread validation. Keep any diagnostic source, private cases and browser outputs
   in the restricted workspace.
2. Run `node scripts/pack-coding-bank.cjs PRIVATE_BANK_JSON PRIVATE_OUTPUT_DIR`.
   This extracts immutable private packs and the public release manifests.
3. With appropriate R2 operator access, use
   `wrangler r2 object put orbitrading-coding-private/sha256/PACK --file FILE --remote --content-type application/octet-stream`.
   Read each uploaded object back and compare its SHA-256 to its filename before
   activating the manifest. Leave managed and custom public bucket URLs disabled.
   The sandbox Worker (`--env sandbox`) uses its own bucket, `orbitrading-coding-sandbox`.
   Create it once (`wrangler r2 bucket create orbitrading-coding-sandbox`) and put the
   same packs there before deploying the sandbox, or sandbox Coding Bank reads fail.
4. Run the pack command again with `--write-release-manifest`. Review the Git
   diff for metadata only. Public Actions uses synthetic smoke-test fixtures.
   Build output, APKs and public build logs must contain no private source data.
5. Push the reviewed commit to `main` and follow the existing production
   promotion workflow. Verify Cloudflare and the Android release independently.
   Roll back by deploying the immediately preceding healthy Worker version. Its
   manifest points to its own immutable packs, which must be retained.

Question reads use the subscription gateway and verify the SHA-256 of the exact
byte range fetched. The Worker sends protected payloads with
`Cache-Control: private, no-store`. The Android build loads the hosted app.

An entitled browser downloads local evaluation cases at submission time. These
cases can be inspected by the recipient. The browser adapters cannot create
native threads, so serialized interleaving checks and native threaded checks
serve different purposes. Public Git history still contains the original 16
questions and their old cases.
