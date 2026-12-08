# src/ is historical

The site loads `app-orbital-v21.js` (see `index.html` and `scripts/build-pages.cjs`). Since 1 December 2026 that
bundle has been edited directly: the recruitment tracker UI and its IndexedDB cache, the real-assessment trainers
(`src/rg/`), the formula sheet, taxonomy changes and many fixes exist only there. **`app-orbital-v21.js` is the
source of truth.**

- `build.py.txt` rebuilds an old `app.js` from the files here. It produces about 1.63 MB versus the live 1.81 MB
  bundle and is missing those features, so it now refuses to write inside the repository.
- `patch_g2.py.txt` and `patch_cloud.py.txt` targeted the old `app.js`, which is no longer shipped or kept; they exit.
- `rg/patch.py.txt` documents how the real-assessment trainers were first applied. It reads from paths outside the
  repository and must not be re-run against the current bundle.
- The `tip_*.jsx.txt` and `tr_*.jsx.txt` files are useful as readable references, but edits to them do not reach
  the site. Make changes in `app-orbital-v21.js` (and the matching tests).

`tip_cloud.src.js.txt` is different: `cloud.js` is still built from it by `scripts/build-cloud.cjs`, and tests check
that they match.
