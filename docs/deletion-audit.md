# Repository deletion audit

Removed **38 tracked files totaling 3,162,218 bytes** from the checkout. The source baseline is `63b544f`. The report counts file contents and excludes Git object storage and filesystem allocation overhead.

## Verification used in the table

- **A** means the staged build from `63b544f` already omitted the filename. The production build follows the HTML entry graph and explicit dynamic asset copies. The new build confirms that the filenames remain absent and that local page, CSS, offline, and representative runtime asset references resolve.
- **B** means the retained tree was scanned at filename boundaries and the supported build entry, dynamic paths, service-worker lists, Cloudflare asset routing, and Android packaging rules were inspected. Current HTML uses v21, Cloudflare stages from `_site`, and distributed APKs load the remote Worker.
- **C** means the retained documentation contained the sole active-tree filename mention. The Lessons note now documents its historical status and the current build entry. The earlier file remains available from its historical commits.
- **D** means the Git blob matches another removed file byte for byte. The exact matches are listed in the reason column.

GitHub’s Pages endpoint returned 404 for this repository. Bundled React licence notices were also checked against the retained v21 bundle. Published Android downloads are versioned GitHub Release assets, outside the checkout. Existing Cloudflare asset paths and service-worker filenames were compared against the staged baseline. Source URLs pinned to Git commits and existing releases still refer to their historical revisions.

| Deleted file | Bytes | Former purpose | Reason | Verification |
| --- | ---: | --- | --- | --- |
| `app-orbital-v20.js` | 1,829,192 | v20 workspace bundle with the preceding Lessons implementation | Superseded by the v21 workspace bundle; the earlier version is in Git history. | A, B, C |
| `motion-orbital-v19.js` | 15,131 | v19 orbital page-transition and animation adapter | The entry point loads the v21 motion adapter. | A, B |
| `orbital-v10.css` | 61,790 | v10 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v10.js` | 7,448 | v10 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v9.js`. | A, B, D |
| `orbital-v11.css` | 63,227 | v11 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v11.js` | 8,710 | v11 orbital interface runtime | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v12.css` | 66,840 | v12 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v12.js` | 8,964 | v12 orbital interface runtime | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v13.css` | 78,392 | v13 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v13.js` | 9,115 | v13 orbital interface runtime | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v14.css` | 81,475 | v14 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v14.js` | 9,289 | v14 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v15.js`. | A, B, D |
| `orbital-v15.css` | 82,486 | v15 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v15.js` | 9,289 | v15 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v14.js`. | A, B, D |
| `orbital-v16.css` | 85,351 | v16 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v16.js` | 10,182 | v16 orbital interface runtime | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v17.css` | 84,686 | v17 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v17.js` | 10,893 | v17 orbital interface runtime | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v18.css` | 86,499 | v18 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v18.js` | 13,404 | v18 orbital interface runtime | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v19.css` | 87,110 | v19 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v19.js` | 15,257 | v19 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v20.js`. | A, B, D |
| `orbital-v20.css` | 95,246 | v20 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v20.js` | 15,257 | v20 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v19.js`. | A, B, D |
| `orbital-v4.css` | 25,420 | v4 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v4.js` | 4,185 | v4 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital.js`. | A, B, D |
| `orbital-v5.css` | 35,107 | v5 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v5.js` | 4,891 | v5 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v6.js`, `orbital-v7.js`. | A, B, D |
| `orbital-v6.css` | 40,917 | v6 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v6.js` | 4,891 | v6 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v5.js`, `orbital-v7.js`. | A, B, D |
| `orbital-v7.css` | 49,994 | v7 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v7.js` | 4,891 | v7 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v5.js`, `orbital-v6.js`. | A, B, D |
| `orbital-v8.css` | 53,848 | v8 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v8.js` | 6,656 | v8 orbital interface runtime | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v9.css` | 60,489 | v9 orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital-v9.js` | 7,448 | v9 orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v10.js`. | A, B, D |
| `orbital.css` | 24,063 | Original orbital interface stylesheet | The current app and public build derive their orbital UI from v21. | A, B |
| `orbital.js` | 4,185 | Original orbital interface runtime | The current app and public build derive their orbital UI from v21. Exact match for `orbital-v4.js`. | A, B, D |
