# AGENTS.md — OrbiTrading engineering instructions

## Scope and priorities
OrbiTrading is a quantitative trading interview preparation platform. Maintain the existing product, not a replacement or generic redesign. These instructions apply repository-wide unless a more specific instruction or explicit current user request overrides them. Prioritise correctness, security, accessibility, visual consistency, responsiveness, and performance. Preserve existing functionality and content unless removal is requested. The owner primarily works from an iPad: perform repository changes directly when authorised rather than handing over terminal commands.

## Repository and architecture
- Production source is the site repository; do not modify site2 or trading-practice-orbital unless explicitly requested.
- Production domain: https://orbitrading.org. Cloudflare Workers serves the application and billing gateway; Firebase provides identity; Stripe provides subscriptions; D1 stores billing entitlements and sessions. Android APK uses remotely hosted application content. Inspect current configuration before assuming any implementation detail.
- Keep production and sandbox isolated: live versus test Stripe credentials, prices, webhook secrets, databases and endpoints. Never copy secrets into source, logs, screenshots, APKs or public documentation.
- Inspect README, workflows, package scripts, wrangler configuration, Android project and relevant tests before changing architecture. Existing code is authoritative for implementation details, not historical assumptions.

## Workflow and delivery
1. Inspect the current branch, working tree, relevant files, dependencies and tests. Identify the actual root cause and affected paths, including demos and mobile variants.
2. Make a coherent, minimal change set. For broad audits, work systematically across all modules and track findings and fixes; do not silently omit sections.
3. Run relevant unit, integration, syntax, browser and build checks locally or in the agent environment before pushing. Add regression tests for each reproducible defect where practical. Never claim tests passed if not run.
4. Review the complete diff for unrelated changes, lost functionality, security regressions, secrets, generated files and accidental reversions. Preserve concurrent changes.
5. Commit and push authorised changes through the appropriate workflow; prefer one coherent commit or PR over repeated tiny pushes. Never force-push or rewrite release history without explicit approval. If branch protection requires a PR, create it and report the remaining approval.
6. Verify actual Cloudflare deployment and GitHub Actions/APK release status independently. A commit, successful build, published release and live deployment are different states. Report commit SHA, version/build number, test results, links and any blockers. Do not claim deployment or publication without evidence.
7. For user-facing changes ensure both web and Android distribution are updated as appropriate. Batch changes to avoid wasting limited build minutes. Do not trigger repeated builds just to check status; do not bypass CI protections or usage limits.

## Design system
- Preserve sophisticated orbital visual identity, existing blue accent palette and dark navy surfaces. Maintain relative lightness/saturation when adjusting colours. No residual purple accents, random excessively dark blues, or conspicuous yellow rectangular highlights.
- Support both light and dark modes; inspect contrast, icons, card art, overlays, inputs, charts, focus states and dialogs in both. Theme controls only in intended locations.
- Use existing shared tokens and components rather than page-specific approximations. Align text, icons, baselines and optical centres; balance top/bottom padding. Avoid clipping, awkward whitespace, oversized text and inconsistent button dimensions.
- Keep OrbiTrading header/logo aligned with saved/synced status across pages. Use consistent current brand assets, including raster app icons where applicable. Do not substitute a generic logo.
- Trading Questions is the current anchor for central circle size and position; align Dashboard, Coding Bank, Lessons, Trainers, Market Games and Firms as applicable. Lessons back button is the anchor for all back buttons. Reuse the shared implementation.
- Desktop navigation is centred and orbital; mobile navigation is the same visual concept rotated into a bottom bar. Reveal labels only for the selected navigation item where applicable. Keep content clear of navigation and safe areas.
- Dashboard orbital motion is genuinely three-dimensional: continuous rotation in multiple axes, perspective scaling, correct depth order, and smooth direction changes. Orbiting nodes remain on their orbital tracks. Avoid fully hiding nodes behind the central circle or excessively obscuring it. Smoothly expand trajectories when needed for depth transitions; only affected nodes need to clear the centre. Avoid abrupt clipping, jumps and unnatural direction changes.
- Firms page retains its category layout and tracker, with central circle consistent with other pages; no extra orbiting firm category nodes unless requested. Accordion backgrounds animate between open and closed states. Single click opens categories. Preserve individual firm artwork and animation colours; do not introduce duplicate logo flashes or blinking at animation completion.
- Keep unique, sophisticated existing card artwork and animations. Do not resurrect rejected animation redesigns. Similar content may share animation only when genuinely appropriate.
- Landing is default on all devices; landing, demo, FAQ and sign-in should transition seamlessly using the same navigation/transition principles as internal pages. Sign-in has a back button. Avoid white flashes, missing logos, width shifts, and duplicate navigation/icons. Preserve scroll frame width.
- Do not reintroduce removed glossary tab or runner settings unless requested.

## Responsive layouts and accessibility
- Test real narrow phone viewports, tablet portrait/landscape, and desktop; do not assume desktop scaling is a mobile layout.
- Fit game/trainer controls, score, question, keypad and feedback into available mobile viewport where practical. Use internal scrolling for long content, not hidden controls or unnecessary whole-page scrolling. Respect dynamic viewport height, keyboard, safe-area insets and bottom navigation.
- Settings should fit sensibly on one screen where practical, with top five sessions and proportionate components. Avoid giant unused regions, clipping and inaccessible controls.
- Keep question banks, lessons and games browsable with filters and appropriately sized scrollable content regions; do not imply only the visible items exist.
- Maintain keyboard operation, visible focus, accessible names, sufficient contrast and reduced-motion support. Respect existing content-copy restrictions where implemented; do not break editable answers, keyboard shortcuts, assistive technology or authentication. Client-side copy restrictions are not security boundaries.

## Trainers, games and learning content
- Audit every trainer and game, not only a representative example, when asked for a full audit. Include authenticated and demo versions.
- Verify input handling (physical Enter, mobile keypad, touch, repeated answers, invalid input, empty input), start/reset/restart, timers, scoring, feedback, difficulty, state transitions and completion. Prevent duplicate submissions, stale timers/listeners, race conditions and dead controls.
- Specifically regression-test mental maths hard mode and all other answer modes where Enter or repeated input previously did nothing.
- Preserve card face artwork for J/Q/K, suit accuracy and smooth card animations. Odds betting should reuse the same dice implementation as the market-making dice game where appropriate.
- Verify mathematical correctness, probabilities, expected values, rounding, question answers and explanations. Preserve educational content and difficulty unless asked to change it.
- Maintain realistic firm-specific readiness scores, performance replay, mistake categorisation, coding feedback and global leaderboards where implemented. Do not invent capabilities or claim a feature exists without checking.
- For coding execution, maintain sandboxing, time/resource limits, safe handling of untrusted code and useful diagnostics; optimise without weakening isolation.

## Billing, authentication and security
- Never disable the production paywall to solve deployment or billing errors. Never expose premium assets or grant access based on client-side flags.
- Keep live and test Stripe mode consistent with secret/publishable key prefixes and price IDs. Restricted keys (rk_live_ / rk_test_) may be supported; verify required permissions. Do not rotate or replace credentials without explicit approval.
- Existing verified subscribers should not lose access merely because a build is running. Preserve existing valid server-side sessions through transient billing errors within bounded verification limits. Do not extend stale authorisation indefinitely or override confirmed cancellation/revocation. New purchases must fail safely when configuration is unhealthy.
- Investigate deployment-related Stripe configuration mismatch at its source, not just UI symptoms. Preserve production bindings during builds; verify candidate configuration before traffic cutover where infrastructure supports it. Keep last known healthy production version serving until replacement is ready. Maintain rollback plan.
- Retry transient verification failures with bounded backoff rather than immediately reloading active sessions. Distinguish transient failures from confirmed unauthorised responses. Test expired sessions, logout, user switching, cancellation, invalid tokens, missing database, wrong Stripe mode, and recovery.
- Authenticate and authorise protected routes server-side; validate origin, Firebase identity, webhook signatures and Stripe events. Use idempotency and safe error messages; never log secrets or sensitive customer data.
- Keep checkout, subscription management, legal confirmations and payment settings intact unless specifically requested. Do not perform real charges or destructive billing operations as tests. Google Pay work is currently deferred unless the owner explicitly requests it.
- Preserve smooth Google/Microsoft sign-in UI and existing approved auth flow; do not introduce unnecessary popups or fallback buttons.

## Performance and quality
- Optimise without reducing visual quality or correctness. Measure before/after where possible; report actual metrics rather than fabricated estimates.
- Prefer shared components, bounded animation loops, efficient transforms, lifecycle cleanup, lazy loading and avoiding repeated layout reads/writes. Pause unnecessary offscreen work; respect reduced motion.
- Avoid expanding expensive browser audits on every trivial change. Use targeted checks for small changes and full suites for broad changes, releases or high-risk modifications. Do not remove necessary coverage simply to save minutes.
- Verify browser console, network errors, layout overflow, interaction responsiveness, animation smoothness, and memory/resource cleanup. Capture screenshots or recordings when useful; inspect actual rendered output before declaring a visual fix.
- Keep APK signing, package identity, versionName/versionCode and release naming consistent with current project conventions. Increment release versions appropriately; do not commit generated APK/checksum artefacts unless existing release process explicitly requires them. Verify installability and published asset integrity where possible.

## Communication and acceptance
- Be direct and complete. For requested exhaustive audits, provide findings, changes, evidence and remaining issues; no placeholders or invented results.
- Distinguish implemented, committed, tested, deployed and verified. Explicitly disclose untested paths, assumptions, blockers, scope decisions and any regressions.
- Do not repeatedly ask the owner to do work the agent can perform. Ask only for essential missing permissions, secrets (through secure configuration, never chat), or consequential decisions.
- For visual requests preserve approved designs; if a redesign is requested for comparison, keep alternatives isolated until selected.
- If a request conflicts with security, existing approved design, or release integrity, explain the tradeoff and choose the safest compatible implementation.
- Current priority: investigate and resolve build-related billing configuration inconsistency and verify uninterrupted access end-to-end. Recent mitigation commits are not proof of a complete fix. Also verify outstanding trainer input issues. Recheck current repository state before acting.
