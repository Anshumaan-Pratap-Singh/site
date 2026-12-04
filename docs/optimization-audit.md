# OrbiTrading optimization audit

The source comparison starts at `63b544f` on `main`, which already includes the enlarged dashboard satellites. The release planner uses the most recently promoted `production-release` tip. The two refs serve different measurements. See the [deletion audit](deletion-audit.md) for every removed path and its verification.

## Measured baseline and candidate

| Metric | Baseline | Candidate | Measurement |
| --- | ---: | ---: | --- |
| Tracked file count | 437 | 413 | Checkout contents, excluding Git metadata and locally installed tools |
| Tracked file contents | 58.03 MB | 54.9 MB | Sum of file bytes rather than filesystem blocks. The exact deletion total is 3,162,218 bytes before adding the new files and reports. |
| Staged production website | 52,746,276 bytes | 52,747,002 bytes | 231 files in both builds. The optimized orbital script and its offline cache revision are the only changed deployment files. |
| Staged JavaScript | 5,627,565 bytes | 5,628,291 bytes | Includes the public demo and vendored runtimes. The initial workspace bundle remains 1,493,036 bytes. |
| Staged CSS | 3,488,663 bytes | 3,488,663 bytes | All generated CSS is byte-identical, including the 1,636,545-byte workspace stylesheet. |
| Node dependencies | 0 web, 1 direct browser-test dependency | 0 web, 1 direct browser-test dependency | Playwright was already installed by CI. It and its one transitive Node dependency now have a lockfile. |
| Android dependencies | 5 declared native libraries | 5 declared native libraries | Gradle declarations are byte-identical. |
| APK size | 2,522,234 bytes for the signed production download `v1.4.1-build.320` | 3,176,532 bytes for the local production-channel debug APK | Different build types. There is no measured signed APK size reduction. Native source and resource packaging inputs are identical. |
| Local web staging wall time | 23.24 s | 0.98 s in the candidate validation run | Baseline included default compression reporting. Candidate builds retain the report as an opt-in flag and validate staged asset references by default. |
| Baseline GitHub Actions elapsed time | 6 min 13 s | See the candidate CI run | A previous successful main promotion, from first job start to release-ready completion. |
| Baseline GitHub Actions runner usage | 30 min 51 s of runner time | See the candidate CI run | Sum of job durations, distinct from elapsed time. Rounding each job to a minute totals 39 runner-minute units. |
| Eligible dashboard browser jobs | 10 | 2 | Matrix selection on isolated dashboard inputs. An 80% reduction in job count. Runner savings depend on actual job duration and cache hits. |
| Full browser matrix | 12 jobs | 11 jobs | Shares browser setup for the short firm checks, adds WebKit dashboard coverage and brings tracker administration into the existing navigation job. |
| Original full Chromium orbital suite | 164.9 s | 273.7 s full under concurrent local audit load | Same assertions continue on full runs. The targeted lane completed in 44.8 s during the concurrent audit and in 30.0 s on an earlier implementation run. |
| Original Chromium public suite | 84.9 s | 89.4 s in the first candidate run | Local elapsed time includes application countdowns and external font loading. These runs did not demonstrate an elapsed-time improvement. |

The historical GitHub timing comes from [run 47123611522](https://github.com/Anshumaan-Pratap-Singh/site/actions/runs/47123611522). The first optimization candidate changes shared scripts and therefore exercises the full matrix. An isolated follow-up on the new dashboard sources is needed to measure its delivered runner-minute and elapsed-time savings. No billed-minute savings are inferred from elapsed time.

## Dashboard performance

The discrete solver searched the same candidate order and produced an identical orbit path, transforms, depth metadata and sizing for all six tested viewport geometries. This was checked by comparing the complete solver return values against the original code. The table shows the median wall time of three runs per geometry in the same Node process.

| Grid width × height, core radius, satellite radius | Original | Optimized |
| --- | ---: | ---: |
| 652 × 720, 190, 392.5 | 1,028 ms | 228 ms |
| 580 × 648, 159, 368 | 1,468 ms | 278 ms |
| 350 × 330, 76, 245 | 3,459 ms | 705 ms |
| 810 × 550, 140, 290 | 114 ms | 106 ms |
| 370 × 396, 89, 260 | 3,258 ms | 507 ms |
| 320 × 280, 73, 170 | 511 ms | 293 ms |

Browser measurements use fresh Chromium contexts against loopback builds, with account services and external fonts replaced by empty responses. Browser process load, steady-state frame cadence and heap vary under test concurrency. None of these samples represents a physical iPad, phone, or a live subscribed session.


The median of three observed runs per revision is shown below. Concurrent CPU-heavy regression tests made the elapsed values and frame cadence variable. The startup and resize gains agree with the isolated solver measurement. Navigation, frame cadence and heap should be treated as diagnostic samples. The 820 px tablet resize could retain the same clamped orbit dimensions, so tablet resize has no comparable duration.

| Browser metric | Desktop baseline | Desktop candidate | Phone baseline | Phone candidate  iPad-sized baseline | iPad-sized candidate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Dashboard ready | 16,000.6 ms | 4,662.1 ms | 17,239.1 ms | 6,055.9 ms | 6,610.3 ms | 2,301.5 ms |
| Orbit rebuild after resize | 6,563.3 ms | 2,207.9 ms | 2,198.9 ms | 1,185.7 ms | — | — |
| Trading Questions navigation | 419.9 ms | 397.3 ms | 252.2 ms | 302.3 ms | 175.1 ms | 102.6 ms |
| Renderer script time through startup | 14,664.1 ms | 3,645.9 ms | 16,477.0 ms | 4,596.6 ms | 6,073.6 ms | 1,743.8 ms |
| Renderer task time through startup | 16,019.7 ms | 4,855.1 ms | 17,655.3 ms | 6,135.8 ms | 6,732.0 ms | 2,282.8 ms |
| Frame interval at p95 after startup | 66.7 ms | 66.7 ms | 33.3 ms | 33.3 ms | 33.3 ms | 16.7 ms |
| Live JS heap after startup | 24.43 MB | 17.06 MB | 41.79 MB | 26.85 MB | 24.94 MB | 23.68 MB |

## Implementation inventory

| Optimization | Affected files | Previous behavior | New behavior and evidence | Trade-off |
| --- | --- | --- | --- | --- |
| Dashboard ownership | `orbital-v21.js`, `orbital-v21.css`, `src/dashboard-orbit.js`, `src/dashboard-orbit.css`, `scripts/build-pages.cjs` | Workspace and public sources were mixed with dashboard edits. | Dedicated source inputs cover the solver and the late orbit-specific style rules. Dashboard styles are checked for scope, then inserted at their cascade positions. Public output and CSS match byte for byte. | Early dashboard rules that interact with shared layout stay in the shared stylesheet. |
| Dependency-driven CI | `scripts/select-audits.cjs`, `tests/select-audits.test.cjs`, `.github/workflows/pages.yml` | Broad visual filename filters commonly selected ten jobs. Planning also needed its own runner. | The isolated dashboard and public shell each select Chromium and WebKit. Changes combine across the promoted-commit diff. Shared and structural changes, failed baseline discovery, manual runs, pull requests and nightly runs select the full matrix. Selection now runs with the build. | The first migration is intentionally a full audit, as are future changes to the shared application bundle. |
| Browser setup and diagnostics | `.github/actions/playwright/action.yml`, `tests/package*.json`, `.github/workflows/pages.yml`, `.github/workflows/game-matrix.yml` | Each job installed a Playwright version without a lockfile and downloaded its browser. | Lockfile-verified package installation and engine-specific browser caches keyed by platform and lockfile. Readiness polling replaces assuming the HTTP server is ready. Failed jobs upload the server log and available screenshots. | Browser system libraries still install when a runner requires them. |
| CSS compaction | `scripts/compact-css.cjs`, `tests/build-assets.test.cjs` | The growing output string was repeatedly accessed to read its last character. | Tracks the last character independently, then joins the chunks once. Candidate CSS stage was 118 ms in the 0.98 s build. Workspace CSS remains byte-identical. | Uses a temporary list of chunks during staging. |
| Shared transforms and checks | `scripts/build-pages.cjs`, `scripts/build-demo.cjs`, `scripts/optimise-app.cjs` | Premium and demo repeated transformations, spawned Node for syntax checks and copied or reread some of the same inputs. | Both outputs reuse the same in-process intermediate source. Generated classic scripts, including deferred sections, are parsed in-process. Demo and premium bundle sizes are unchanged. | Compiler-module import targets have a separate staging graph check. |
| Reference validation and packaging | `scripts/build-pages.cjs`, `scripts/validate-site.cjs`, `scripts/build-landing-orbit.cjs`, `scripts/css-rules.cjs`, `tests/build-assets.test.cjs` | A missing copied asset or generated link could reach a browser before discovery. | Checks the staged HTML, CSS, manifest, offline inventories, C++ worker imports and explicit dynamic runtime inputs. Uses filesystem copy-on-write where available. Compression measurements are opt-in. | Browser suites still cover runtime URLs and request behavior that static checks cannot infer. |
| Build artifact transfer | `.github/workflows/pages.yml`, `.github/workflows/game-matrix.yml`, `.github/workflows/android.yml` | Default compression for staged assets and APK archives. | Browser jobs reuse the same validated web artifact per workflow. A local ZIP comparison of levels 6 and 1 measured 3.41 s versus 2.21 s and 36.88 MB versus 37.79 MB. The APK artifact wraps an already compressed archive without recompressing it. | The staged web archive was 0.91 MB larger in the local compression comparison. |
| Orbit search and resize | `src/dashboard-orbit.js` | Fully scanned impossible fits, eagerly built candidate variants and repeated projection and orientation work. Every ResizeObserver delivery could enter measurement. | Exits monotonically infeasible bounds early, materializes only visited variants, shares invariant orientation and arc-length work, projects rejected frames on demand, and coalesces resize notifications. Exact keyframe results match in the solver comparison. | Constrained sizes still run the full safety checks and can remain the slowest layouts. |
| Browser waits and checks | `tests/browser-diagnostics.cjs`, `tests/orbital-smoke.cjs`, `tests/game-trainer-smoke.cjs`, `tests/public-site-smoke.cjs`, `tests/tracker-admin-smoke.cjs` | The orbit geometry assertion was duplicated. Success screenshots ran on every build. Several layout checks slept for a fixed time. | Reuses the geometry assertion for desktop and mobile, waits for applicable animation and rail state, and makes passing screenshots opt-in. Tracker admin uses generated assets and asserts the existing light palette. | Explicit sampling windows remain where the test measures animation behavior over time. |
| Android release reuse | `.github/workflows/android.yml`, `scripts/android-release-needed.cjs`, `tests/android-release.test.cjs` | Every qualifying web promotion started native packaging and required the emulator. | An automatic promotion can reuse a verified signed production APK when its tag, release assets and native-input tree match. Native changes, manual builds and uncertain publication evidence keep the normal build and signed release validation. Gradle continues to use its managed dependency cache. | The optimization commit itself changes native-release automation and will need one normal build. |
| Source-only cleanup | 38 paths in the [deletion audit](deletion-audit.md), plus `.gitignore`, `README.md`, `docs/orbital-lessons.md` | Several superseded orbital variants stayed in the checkout. | Removes 3.16 MB of historical tracked files and ignores local screenshot and APK outputs. | Existing legacy source reconstruction inputs and historical licensing and migration material stay available. |

The inventory covered tracked root assets, Android resources and Gradle inputs, card artwork, C++ and Python runtimes, question data, landing/demo/legal templates, icons and logos, migrations, scripts, editable source fragments, tracker data and Worker modules. Dynamic filenames remain important for card ranks and suits, firm logos, lesson artwork, compiler resources, deferred app sections and offline navigation. Their active assets were retained. Worker and tracker configuration and workflow files were reviewed for their build and release roles. Browser regression measurement covers the shipped app and its simulated service interactions. Authenticated live accounts, physical devices, paid transactions and long-tail client distributions require separate evidence.
