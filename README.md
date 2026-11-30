# OrbiTrading

Static copy of the OrbiTrading app (trading interview question bank, lessons, trainers, market games, firm guides).

- `index.html`, `app.js`, `*.css`: the built app
- `data/`: question banks
- `src/`: sources (`*.txt`) and build/test scripts — see `docs/build-notes.md`
- `pyodide/`, `clang/`: in-browser Python and C++ runtimes (pyodide 0.26.4, @yowasp/clang 22.0.0-git20695-13)
- `docs/`: build notes

Note: firm logos in `logos/` are the firms' trademarks, used here for personal practice only.

## Multi-page web build

Run `node scripts/build-pages.cjs _site` (Node 22 recommended). Generated HTML routes: /, /dashboard/, /trading/, /coding/, /lessons/, /trainers/, /games/, /firms/ and /glossary/. Dashboard canonicalizes to root. Old hash links migrate; nested views use ?view=...; browser history preserves the animated shared runtime. Android retains its native-compatible hash history.

Cloudflare Worker **trading-practice**: connect this repo's main branch in Workers & Pages, set build command `node scripts/build-pages.cjs _site` and deploy command `npx wrangler deploy`. Review existing Worker bindings/settings before replacing a deployed configuration. GitHub Actions builds and tests the artifact; it does not itself deploy to Cloudflare.

The page entries are not an authorization boundary: shared JS and data still contain premium content. Do not launch paid access until server-side content isolation and Stripe entitlement checks are implemented. Public Git history and existing APKs may contain prior copies.
