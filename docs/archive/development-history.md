> **Archived 24 December 2026.** The full development log, moved here verbatim from `docs/progress.md` as it stood on team `main` at 85ae17f. Current status and milestones: [progress.md](../progress.md). Current specification: [product-spec.md](../product-spec.md).

# Progress

## V3.2 Task 9: cinematic landing page (G08, 24 December 2026)

Art-direction and composition upgrade of `src/app/landing/LandingScreen.tsx` and `landing.css`; every existing function stays (Start / Continue investigating, Save progress / Load saved progress with the `.rustcoast` preview and confirm, teacher access, the portable file, offline status, the 3D/2D toggle and the SVG illustration for 2D or no WebGL). Copy is in `strings.landing`: the G08 headline "A coast under threat. A mystery to uncover.", the brief's supporting line, "Start investigating" and "Explore the experiments". Page order: hero, six experiments, how an investigation works, a new Field Scan and notebook section, a new careers section, teachers and offline, footer. The two new sections only read existing content: the three field tasks and their safety line (`src/content/tasks.ts`), the Field Scan and notebook intros (`strings.fieldScan`, `strings.hub`), one curated example labelled "Curated example" (`fieldExamples.ts`), and the five sourced career roles with what they do (`careers.ts`, in experiment order; none after Exp5). No new facts, statistics or recognition claims.

Hero still: `scripts/render-hero.mjs` (developer tool, run by hand) starts the Vite dev server in-process, opens the real landing in Playwright Chromium with 3D chosen and reduced motion on, blocks every non-local request, refuses software WebGL, and screenshots the real `buildCoastWorld` scene with transparency; Chromium encodes WebP. Output: `src/assets/landing/hero-coast.webp` (1622 x 1000, 136.2 KB) and `hero-coast-mobile.webp` (1080 x 666, 82.7 KB), CREDITS row "own render". `CoastPoster` shows the still at once in 3D and drops it when `CoastScene3D` reports its first frame (`onReady`, `data-ready`). The still is framed at the 3D camera's break-even aspect (1.2 / 0.74) and the 3D stage box is pinned to that aspect, so the still and the live scene line up (measured: 0.3% of pixels differ by more than 40/255 at 1440 x 900). The town is drawn larger than its window and runs off the right edge (desktop) or both sides (phones); the scene starts where the copy column ends, so it never sits behind the words.

Byte cost (HEAD ceeb586 to this task): dist 3483.0 to 4004.3 KB (the two stills, 219 KB, plus the portable copy of the single file in dist), single file 1735.0 to 2032.0 KB (+297 KB: base64 of both stills), first-screen JS gzip 238.6 to 240.9 KB. `scripts/check-budgets.mjs` now also fails the build if a hero still is over 200 KB. Screenshots reviewed at 1440x900, 1366x768, 1024x768, 768x1024, 390x844 and 360x740; the primary action is in view at all of them.

Tests: `e2e/landing.spec.ts` (headline and supporting line, section order, Explore the experiments focuses the list, Field Scan section never claims recognition, careers list, save/load and teacher present, poster first then live scene, phone still, WebP byte budgets in source and build, no request beyond the site, Start in view at five sizes including 768x1024); headline text updated in `single-file`, `offline`, `exp3-journey` and `dev-only` specs.

Open: the Field Scan heading "Look for corrosion in the real world", the careers line "When you finish most labs, you meet someone whose job uses the same science" and the curated-example notebook excerpt are new framing copy for educator review. The hero still must be re-rendered (`node scripts/render-hero.mjs`, needs a GPU) whenever the coast world or the landing camera changes, or the poster will not match the live scene.

## V3.2 Task 6: careers audit (G09, 23 December 2026)

Audit result: career cards show only on the lab complete panel, which `LabFrame` renders only when `evaluateCompletion` says the lab is complete (`src/ui/labframe/LabFrame.tsx:407`, panel at `:1153`). A card writes nothing except a "hidden" preference in localStorage (`src/ui/careerDismiss.ts:6,35`), which is not evidence, not backed up and not in teacher results. Skipping with "Hide this card" is harmless (focus returns to the retry button, `LabFrame.tsx:1163-1168`). Only one change was needed: each mapping now has a short "how this lab's science is used in the job" line (`CAREER_LINK_BY_EXPERIMENT`, `src/content/careers.ts:95`), shown at the top of the existing card. Wording reuses each card's own sourced day-to-day or fact text; no new professions or facts, no PLACEHOLDER lines. The optional card after the shipyard decision was skipped: the card is built into the lab complete panel and the challenge screen would need a new surface and dismiss handling for no required gain.

Needs educator review: the five link lines, especially Exp3. It now says a zinc block on a steel hull works like the fruit cell's two metals, reusing the lab's own reviewed transfer item (`experimentDefs.ts`, fruit-juice-objective), and gives no fruit-cell numbers.

| Experiment | Career | Trigger | Awards nothing | Evidence |
|---|---|---|---|---|
| 1 corrosion-exposure | Corrosion engineer | Lab complete panel after canonical completion | Yes | `careers.ts:78-84`, `LabFrame.tsx:1159,1193` |
| 2 mr-copper-miss-sulfate | Materials engineer | same | Yes | same |
| 3 fruit-juice-objective | Marine engineer | same | Yes | same |
| 4 poly-coat | Coatings inspector | same | Yes | same |
| 5 quick-silver | None by design (no sourced role fits) | n/a | n/a | `careers.ts:77` comment |
| 6 silver-pennies | Cathodic protection technician | same | Yes | same |

Tests: `src/content/careers.test.ts` (every mapping has a card and a link line; Exp5 has none), existing content validation tests, and an `e2e/exp6-journey.spec.ts` check that the card with its link line shows after completion and can be hidden.

## V3.2 Task 3: route rendering, soft lock and class-scope town (23 December 2026)

The six town places are now stops on one expedition route, drawn from one polyline (`EXPEDITION_ROUTE` / `routeLegs()` in `src/ui/world/geo.ts`, along the existing streets and keeping right so a way in and out never overlap). 3D: five separate ribbon meshes (`src/ui/world/routeMesh.ts`), not merged into the world, that swap a prebuilt shape and one of two shared materials when progress changes (walked = solid zinc teal, ahead = charcoal dashes; never crimson in scenery). 2D: matching SVG legs in `IllustratedMap.tsx`, with a small key. A leg is walked when the stop it leads into is Completed or Mastered (`walkedLegs` in `src/town/route.ts`). Pins carry `data-route-state` and a shape per state (lock badge, number, half-filled badge, check, check plus flag), a "Next stop" tag and screen-reader text such as "Stop 2 of 6, locked: finish stop 1 first". A locked stop stays selectable; its panel says which stop to finish first, offers "Go to stop N" and still links to the same canonical attempt ("Start investigation anyway"). The town follows the active learner: `#/explore?profile=…` (shell Explore link, lab and challenge "back to the town", Tasks map links) loads that learner's projection and passes the class's `experimentIds` as `assignedIds` (`loadAssignedExperimentIds` in `src/data/tasks.ts`). Tests: `src/ui/world/geo.test.ts`, route/hub/world/router/data unit tests, e2e `town.spec.ts` (fresh route, locked pin, in progress never locked, catalogue and landing still open every lab, completing Exp1 opens stop 2, class learner's assigned labs open). Open: the 3D roads and surf are not visible from above (ribbon faces wind downward and their materials are front-sided; the route uses double-sided materials); `field-scan.spec.ts` still expects backup version 6 after Task 2.

## V3.2 Task 2: per-learner application records, backup v7 (23 December 2026)

Application (town challenge) decisions are now per learner: `townChallenge:<scope>:<id>` in `meta`, the legacy device-wide key migrates to the explore scope on first read/export, `loadTaskEvidence(scope)` reads every scope, the challenge route takes `?profile=`, and `.rustcoast` file version 7 carries `data.townChallenges[]` (v1-v6 still import and keep device decisions). Teacher results and the six-lab completion are unchanged. See `docs/storage.md`. Tests: `src/data/backupTownChallenges.test.ts`, `townChallenges.test.ts`, `backupRollback.test.ts`, e2e `town-challenge.spec.ts` (save, clear, restore).

## Bridge/Pipeline pre-guide preparation (17 December 2026; active branch `arena/c14b7d81-rust`)

The owner approved `docs/superpowers/plans/2026-12-17-bridge-pipeline-missions.md`. Stage A's draft evidence ledger/baseline and the Bridge/Pipeline flow skeleton are complete. Stage B now includes the behavior-preserving mission-view extraction, generic scenario field names, a Shipyard-only visual adapter seam, and isolated draft-only experiment/prediction types with tests. Layout capture, production reference validation, mission-specific fix choices/visuals/content, and all guide/science-dependent gates remain open; no procedure or science-dependent code is being inferred. This does **not** complete either mission or approve any new procedure/science claim.

- Added `docs/ckit-mission-crosswalk.md` with per-mission `PENDING GUIDE`, `PENDING SCIENCE`, `DRAFT`, and `PLACEHOLDER` records. No actual cKit guide or expert response was found in the repository, so official procedure and safety rows remain pending.
- Added `docs/superpowers/specs/2026-12-17-bridge-pipeline-screen-flows.md` with the candidate journey and a region-level responsive shell sketch (not a screenshot/sign-off). It keeps the 30-/50-year horizons as story parameters and leaves guide-dependent steps, predictions, environment choices, and repair options open.
- Extracted mission-step presentation into `src/app/mission/MissionStepView.tsx`; `MissionScreen.tsx` retains state, profile checks, checkpoint saving, and focus/persistence orchestration. Added the typed `MissionVisual` adapter seam (only Shipyard/Boat is registered), generalized the fix scenario names to `steelAreaM2` and optional `galvanicPartner`, and added design-only `MissionFlowDraft` variants plus pure validation tests. These drafts are not wired into production mission content, the reducer, or persistence; no saved checkpoint shape, simulation value, or playable mission route changed.
- Bridge and Pipeline still open the existing “being built” screen. The soil/fresh-water CP current-density value remains `PLACEHOLDER` 0.1 A/m²; paint-breakdown/CP behavior remains a science gate. No mission claim or assessment answer has been added.

### Verification (17 December 2026)

Node 24.24.0:
- `npm run typecheck`: passed.
- `npm test`: **52 files / 565 tests passed**. Existing lowercase SVG `<clipPath />` casing warnings remain in `src/ui/town/structures.test.ts`.
- `npm run build`: passed. PWA `dist/` 875.7 KB / 5,120 KB; single-file `dist-single/rust-coast.html` 887.8 KB / 5,120 KB; first-screen JavaScript 165.6 KB gzip / 500 KB. Vite also emits its existing advisory that one minified chunk is over 500 KB; configured budgets pass.
- Full Playwright suite after the architecture changes: **140/140 passed** with Playwright 1.66.1 and temporary `@sparticuz/chromium` 158.0.1 (Chromium 158.0.8127.0), using a temporary config outside the repository. This is useful headless coverage, not equivalent to Playwright-managed Chromium 161.0.8219.4 or Firefox/Edge; the substitute uses serverless flags including disabled web security and no sandbox. The ordinary config cannot launch here because the managed Chromium binary is absent.
- `npm ci` installed the locked 381 packages; no package manifest or lockfile changes were made. npm reported four moderate build-tool advisories; no forced update was attempted.

**Next gate:** obtain and read the real cKit teacher's guide, then send the exact crosswalk/scenario and model questions for expert review. Until those inputs are available, continue only with kit-independent preparation; do not expose Bridge/Pipeline as playable or treat placeholders as confirmed.

## Student, Teacher, and Your data UI implementation (18 December 2026)

Implemented the plan in `docs/superpowers/plans/2026-12-18-ui-completion.md` on active branch `arena/2247a0d2-rust`.

- Added a shared responsive page frame and purposeful Student, Teacher, and Your data screens. Explore remains the open, town-first default; there is no login, role gate, or server-backed sync.
- Student can import a validated class pack, choose a roster nickname, start a class profile, see only assigned playable missions and true progress states, and explicitly export a result file. Teacher can set a local mode-separating PIN, create/import classes, assign missions and hints, export packs, validate/import result files, and review a real accessible table. The sample dashboard is explicitly separate from local class records.
- Your data now explains device-local storage and retains backup/restore behavior. Schema v2 and the v1 migration keep class/result data local and backups compatible. Classroom exchange uses versioned, checksummed files.
- Mission navigation keeps student profiles within Student and preserves the Explore restore hand-off. Axe review found and fixed keyboard access for horizontally scrollable class tables.

### Verification (18 December 2026)

Node 24.24.0:
- `npm run typecheck`: passed.
- `npm test`: **50 files / 557 tests passed**. Existing lowercase SVG `<clipPath />` casing warnings remain in `src/ui/town/structures.test.ts`.
- `npm run build`: PWA and self-contained single-file builds passed. Budgets: `dist/` 875.0 KB / 5,120 KB; `dist-single/rust-coast.html` 887.0 KB / 5,120 KB; first-screen JS 165.6 KB gzip / 500 KB. Vite still prints its generic >500 KB minified-chunk warning; configured budgets pass.
- Full Playwright suite: **142/142 passed** (8.5 minutes), including the new classroom workflows, WCAG axe checks, PWA/offline paths, and single-file routes. No foreign requests were observed by the test helper.
- Browser caveat: this E2E run used a temporary Playwright config and `@sparticuz/chromium` 158.0.1 because no managed browser/system Chromium is installed here. Its serverless launch flags disable web security; this is a useful headless verification, not equivalent to Playwright-managed Chromium 160 or Firefox/Edge coverage.

Final screenshots, manual screen-reader/high-zoom and real-device checks, plus Firefox/Edge/managed-Chromium runs remain follow-up verification. These are not represented as completed.

## Earlier checkout baseline (17 December 2026; historical)

Branch `arena/5df84015-rust`, Node 24.24.0. This records the state of that earlier checkout, not the active branch above.

- `npm ci`: 381 packages installed, 382 audited. The committed package files were unchanged. npm reported four moderate build-tool advisories and deprecated `glob@11.1.0`; no `--force` fix was applied.
- `npm run typecheck`: passed. `npm test`: 45 files / 535 tests passed. Existing React test warnings remain for lowercase SVG `<clipPath />` casing in `src/ui/town/structures.test.ts`.
- `npm run build`: PWA 827.2 KB of 5,120 KB; single file 838.8 KB of 5,120 KB; first-screen JS 154.1 KB gzip of 500 KB. Both build and budget checks passed.
- `npm run test:e2e -- --list`: 129 tests discovered. There is no Playwright browser cache or system Chromium/Firefox/Edge here. The Playwright browser-list command also found no `.links` directory in its expected cache.
- To exercise the browser suite anyway, an untracked temporary Chromium 158.0.8127.0 binary from `@sparticuz/chromium@158.0.1` was launched using a temporary config outside the repo. Playwright 1.66 expects Chromium 160.0.8195.19; the substitute uses serverless launch flags (including disabled web security), so this is a useful headless baseline, not a substitute for the managed-browser/cross-browser check. The browser-environment workaround itself changed no project source or package files.
- Full Chromium E2E run on the lockfile-restored dependency tree: **129 passed** (7.9 minutes), covering PWA/offline, shipyard, town, single-file and update flows. An earlier diagnostic full run had two intermittent town failures (shipyard hotspot click during the restore hand-off; delayed mentor line after seeded progress). Both passed focused reruns, and the subsequent full run passed. Another earlier update-test error came from nested `npx` inheriting the outer Node-package command environment; the update test passed after cleaning that environment.
- Firefox/Edge and Playwright-managed Chromium coverage remain outstanding. The cKit/teacher guide is expected on 18 December; expert, playtest, team eligibility and handoff confirmations remain external inputs, not verified here.

## Task 2A: Town-first first-visit orientation (done 17 December 2026)

Implementation follows the approved first-open decision in `docs/superpowers/specs/2026-12-13-rust-coast-design.md` §4. The town still opens immediately, with no splash/title, login or role-selection gate. Engineer Ama's compact orientation is separate from the existing roughly 60-second shipyard tutorial.

- The orientation reuses the mentor surface: bottom-left over the desktop town, and in normal flow above the phone place cards. It has a visible heading, approved copy, a direct **Start at the shipyard** link and an **Explore on my own** button. Either action dismisses it; starting the mission returns to an unobstructed town.
- Dismissal uses local storage, then session storage, then an in-memory fallback. Storage failures do not warn or block the town. Direct mission links bypass the orientation.
- Automated coverage checks first/return visits, structure and teacher-menu availability, no overlap with the shipyard sign, mission navigation, persistence, both storage-failure fallbacks, keyboard Enter/Space and focus visibility, touch-sized phone controls, reduced motion, axe on desktop/phone, and offline rendering/dismissal.
- `npm run typecheck`: passed. `npm test`: **46 files / 539 tests passed**; existing React warnings about lowercase SVG `<clipPath />` casing remain in `src/ui/town/structures.test.ts`.
- `npm run build`: passed. PWA `dist/` 830.1 KB / 5,120 KB; single-file HTML 841.7 KB / 5,120 KB; first-screen JS 154.6 KB gzip / 500 KB.
- Full E2E: **140/140 passed** in 8.8 minutes, including 11 first-visit/workflow tests. This used the same untracked temporary Chromium 158.0.8127.0 and temporary Playwright config described above—not the Playwright-managed Chromium 160 build or a cross-browser run. Firefox/Edge, managed Chromium, and manual real-device checks remain outstanding.
- Reviewed fresh desktop and phone captures: `test-results/first-visit-town-after.png` and `test-results/first-visit-phone-after.png`. The shipyard CTA text is white on the dark button (computed `rgb(255, 255, 255)`); the phone view fits 390 px without horizontal overflow.

## Shipyard selection-to-next workflow follow-up (17 December 2026)

- On the mission prediction screen, selecting a radio choice previously left **Next** disabled until the student used a separate “Lock in my prediction” button. The prediction page now has one action: choosing a metal enables **Next**, and pressing it records the prediction and advances to the run. Practice predictions on non-mission pairs retain their separate lock-and-reveal behavior.
- `e2e/shipyard.spec.ts` now checks that **Next** is disabled before a prediction and enabled immediately after selection. A full first-visit journey starts in town, uses Ama's shipyard link, completes the brief/tutorial, bench setup, prediction, run, observe/dive, explanations, fix and payoff, then returns to the restored town. Pointer and keyboard-only full journeys also cover the updated prediction step.
- Final verification after this change: `npm run typecheck` passed; `npm test` **46 files / 539 tests passed**; `npm run build` passed (PWA 830.1 KB, single-file 841.7 KB, first-screen JS 154.6 KB gzip); full E2E **140/140 passed** in 8.8 minutes. Existing SVG `<clipPath />` test warnings remain. The temporary-browser and cross-browser caveat above still applies.

This closes the isolated first-visit orientation and shipyard selection-to-next workflow follow-up. The bridge/pipeline missions, teacher/student workflow, science and cKit review, external confirmations, real-device checks and submission package remain outstanding as listed in the completion plan.

## Milestone 1: Foundation (done 15 December 2026)

Branch `m1-foundation`. Plan: `docs/superpowers/plans/2026-12-15-m1-foundation.md`.

### What's done
- Vite + React + TypeScript (strict) project with Zustand, Dexie, Motion, vite-plugin-pwa, vite-plugin-singlefile, Vitest and Playwright.
- `npm run build` produces the PWA in `dist/` and a self-contained `dist-single/rust-coast.html`, then checks the size budgets. `npm run preview` serves the PWA.
- Offline caching through a service worker, with the "A new version is ready. Reload to update." prompt.
- A Dexie database with tables for profiles, progress, classes, results and meta. Every record carries `schemaVersion` (currently 1).
- A storage check at startup. If the browser can't save, the app warns the user.
- Persistent storage is requested once per device, only after the first meaningful save: a student profile or class created, or a mission completed. It's never requested at startup. The answer is recorded on the device. If it isn't granted, nothing alarming appears; the Your data screen suggests backing up now and then, and the Your data link is on every screen.
- Backup and restore of all data as a JSON file on the Your data screen. Bad, damaged or newer files are rejected with a clear message and nothing changes. Restore is all-or-nothing. On iPad and iPhone the screen shows a tip to install the app.
- Empty typed content files in `src/content/` (missions, dialogue, quiz, lesson plans, simulation values), one strings file, and a content validator that requires a source for every simulation number.
- An app shell with hash routes for explore (the default), student, teacher and Your data. All screens are placeholders.
- README with the Node version and every way to run the app.

### Evidence (15 December 2026)
- `npm run typecheck`: clean.
- `npm test`: 9 files, 68 tests passed. These include the e2e request classifier, field-by-field checks that reject damaged backup records, a check that the app accepts its own backups, and the once-per-device persistent-storage rules.
- `npm run build`: both outputs built. Budgets: `dist/` 345.2 KB of 5 MB; `rust-coast.html` 320.1 KB of 5 MB; first-screen JS 100.7 KB gzipped of 500 KB.
- `npm run test:e2e`: 12 passed on the development Mac (Chromium; Firefox and Edge skipped there) and 34 passed on CI (Chromium, Firefox and Edge, see Browsers below). Every test fails automatically if the app requests another site, from any page or the service worker. The tests cover:
  - working offline after the first visit
  - a deep link opening offline
  - backup download, then restore, surviving a reload
  - a bad file being rejected
  - the update prompt after a rebuild
  - the single file opening from `file://` with every route
  - the single file having working storage (Chromium: `ok`) and no service worker
  - blocked storage: the warning shows and backup and restore are disabled
  - saved data surviving a reload (PWA and single file)
  - no alarm when persistent storage isn't granted, with the Your data link on every screen
- The offline test was checked to be real: with service workers blocked, the same offline reload fails.

### Browsers
The e2e suite runs in every browser available on the machine and names any it skips. CI (`.github/workflows/ci.yml`) runs type check, unit tests, build with the budget check, and the full e2e suite on every push, on GitHub's `ubuntu-latest` runner.

| Browser | Where | PWA works offline after one visit | Single file opens from file:// | Data saves and survives a reload |
|---|---|---|---|---|
| Chromium | Development Mac and CI | Pass | Pass | Pass (PWA and single file) |
| Firefox | CI (Linux) | Pass | Pass | Pass (PWA and single file) |
| Microsoft Edge | CI (Linux) | Pass | Pass | Pass (PWA and single file) |

CI run 49643562376 on commit `544a1b9`: 34 e2e tests passed (11 per browser plus the update-prompt test).

- **Firefox on the development Mac:** Playwright's Firefox won't start on macOS 27 ("Could not find profile folder"). This is the browser build, not the app, and the suite skips it there with that reason. CI covers Firefox.
- **Edge on CI:** the first run failed one test because Edge loads its own `edge://` downloads panel during the backup download. The offline check now counts only network requests (`http`, `https`, `ws`, `wss`), so browser-internal pages are ignored. Unit tests pin that rule.

### Before submission: manual checks on real devices
Automated tests can't stand in for these. **Edge and iPad Safari need a manual check on real devices before submission.**
- **Microsoft Edge on Windows** (the target school laptops): CI only runs Edge on Linux. Open the hosted PWA once online, go offline and reload, open a deep link offline, back up and restore, reload and confirm data is kept. Then open `rust-coast.html` from a USB stick or folder and repeat the save-and-reload check.
- **iPad Safari:** Playwright can't drive iPad Safari. Open the hosted PWA once online, go offline and reload, save data and reload. Add it to the Home Screen and repeat. Confirm the install tip shows in Safari but not in the installed app.

### Known small issues (from review, deferred)
- If the database never finishes opening, the app waits forever without a warning.
- A failed backup download or file read shows no message.
- A few visible words live outside `strings.ts` (the default nickname "Explorer", the app name in the manifest).
- `npm run test:e2e` rebuilds `dist/` during the update test; run `npm run build` again before deploying from a local folder.

### Open questions
- **Real-device checks:** who will run the Edge-on-Windows and iPad Safari checks above, and when?
- `npm audit`: 4 moderate entries (glob and minimatch, pulled in through vite-plugin-pwa → workbox-build). They're build-time only and never in the shipped app. No non-breaking fix exists; `--force` would downgrade vite-plugin-pwa 2 → 1. Recheck when vite-plugin-pwa or workbox-build release an update.

## Milestone 2: Simulation engine (done 15 December 2026)

Branch `m2-simulation`. Plan: `docs/superpowers/plans/2026-12-15-m2-simulation.md`. Model notes for reviewers: `docs/simulation-model.md`.

### What's done
- `src/content/simulation.ts`: every number cited from `docs/science-sources.md`, with its confidence label. A test fails if a cited URL isn't in that document, if a source lacks a confidence label, or if anything marked unverified is used.
- `src/sim/` (no React or DOM; enforced by its own type config and a test):
  - galvanic potentials for the seven metals
  - anode/cathode selection
  - voltmeter readings with jitter and a source-based range
  - corrosion rate = base rate × environment factor (five environments, 5–30 °C)
  - the area effect
  - coatings and scratches (zinc protects, tin accelerates)
  - sacrificial anode depletion
  - impressed current
  - a logarithmic 1 day – 50 year dial
  - fast-forwarding a structure through time
- **Unconfirmed pairs:** Sn–Pb, Sn–Cu and Pb–Cu are marked unconfirmed. The engine labels them, and `validateContent` rejects quiz questions that use them.

### Placeholders (no source yet)
- Dry-air rates for Mg, Al, Sn, Pb and Cu (set to steel's 1 µm/y).
- Voltmeter jitter ±0.01 V.
- Area-ratio cap 100:1.
- Protection current density in soil and fresh water, 0.1 A/m². Seawater now uses DNV-RP-B401 (tropical mean 0.070 A/m²). The soil figure matters most, because the pipeline mission is underground.

### What's next
1. Style guide (spec §9).
2. The shipyard mission end to end (spec §13 item 3), using `galvanicCouple` and `voltmeterReading`. Its prediction questions must set `galvanicPair`, so the unconfirmed-pair rule applies.
3. Send `docs/simulation-model.md` and the placeholder list to AMPP's experts when the kit arrives (spec §6).


## Style guide (done 16 December 2026)

Branch `style-guide`. Dev-only page at `/styleguide` (`npm run dev`); it is never built into the app (an e2e test checks).

- Tokens in `src/styles/tokens.css`: the §9 palette, the rust ramp (corrosion only), Ink `#102A3C` and Paper `#FFFFFF` for text, three tones per material, a 1.25 type scale from 16 px, outline and focus ring.
- Fonts bundled locally (Latin subsets, about 75 KB): Bricolage Grotesque and Atkinson Hyperlegible, both OFL, listed in CREDITS.md. The app itself doesn't load them yet.
- Reusable pieces in `src/ui/`: isometric block, rust plate (masks from `scripts/generate-rust-masks.mjs`, checked at build), mentor bust with five expressions, salt-water drop with a placeholder atom view.
- Contrast: all 55 palette pairs checked; every pairing used for text passes AA (unit-tested).

### Rules the contrast check set
- On harbour blue, use Paper buttons only (Ink on Harbour is 2.75:1).
- Harbour-blue text on Spray or Sand is large-text only (4.05, 3.85).
- Zinc spark (1.66) and Galvanized (2.61) need a darker edge on white; draw them on blue or with an outline.
- Rust 2 is large-text and graphics only against Paper or Ink, so never put body text on it.

### App shell
The app now uses the tokens and bundled fonts (branch `app-tokens`): Atkinson Hyperlegible for text, Bricolage Grotesque for headings, Ink on Paper, harbour-blue links and an ink focus ring. Layouts are unchanged; element positions and widths were compared before and after on all four screens. An e2e test checks the fonts load in the offline PWA and in the single file. The fonts add about 76 KB to each build (PWA 421 KB, single file 421 KB).

### What's next
- The shipyard mission (spec §13 item 3).

## Milestone 4: Shipyard mission (done 16 December 2026)

Branch `m4-shipyard`. Plan: `docs/superpowers/plans/2026-12-16-m4-shipyard.md`.

### What's done
The whole shipyard mission works end to end at `#/mission/shipyard` (the screen loads on demand):
- the brief scene with Kojo, then a 60-second tutorial (place, clip, turn the dial)
- the lab bench: drag, tap or keyboard to build a pair; clips, voltmeter, wires
- predict, then the time dial (one day to fifty years) with a sky that follows the dial
- observe, with the drop dive (the atom view of the anode and cathode reactions)
- explain (two questions, hints on a wrong answer), then fix the boat (anodes that must last the mission's design life, a budget in credits)
- fast-forward 20 years, the result card, the failure scene or the restored boat
- the payoff: career card, three stars, the prediction record
- reset experiment and play again; progress saved and restored; Explore shows the shipyard solved
- Done in this last task: journey, keyboard, reduced-motion, offline and dive-reload tests; axe on every step; the first scene line is now read out (the Next button describes it); a failed save now warns the student.

### Evidence (16 December 2026, after the review fixes)
- Unit tests: 406 passing in 34 files (`npm test`). `npm run typecheck` clean.
- `npm run build`: PWA `dist/` 742 KB and `dist-single/rust-coast.html` 754 KB, both under the 5 MB budget. First-screen JS 103.9 KB gzipped (budget 500 KB).
- e2e (Chromium): 77 passing.
- Throttled run (`npm run perf:shipyard`, 1366×768, CPU throttled 4×): 60 fps sweeping the time dial, 59–60 fps in the drop dive, 60 fps in the 20-year fast-forward; no frame over 50 ms. axe: 0 problems on 23 screens. Rerun with `PERF_CPU_THROTTLE=1` on a real Chromebook (see `scripts/perf/README.md`).
- axe (WCAG 2.0 and 2.1, A and AA, via `@axe-core/playwright`, a test-only dev dependency): 0 violations on every step, including the dive open, a wrong-explanation hint, over budget, the failure card, the reset question, the night sky, the restored boat and the career card. Four real problems were fixed along the way; nothing is excluded.
- e2e (Chromium; Firefox and Edge aren't available on this machine): 65 passing. The whole suite ran three times in a row with 65 of 65 passing each time, so no flakes seen.
- Journey tests: pointer, keyboard only (Tab, Enter, Space, arrows, Page keys; focus ring checked on each stop), reduced motion, offline after a first online visit, and reload in the middle of the dive.
- The night sky was checked at 1366 px wide: ink outlines and labels stay readable on the night tint, and axe passes there.

### Placeholders (no source yet)
New in this milestone:
- Sea temperature 25 °C (the model's reference; no cited Gulf of Guinea figure).
- Hull corrosion allowance 1000 µm (no source in `science-sources.md`).

Still open from milestone 2: dry-air rates for Mg, Al, Sn, Pb and Cu (set to steel's); voltmeter jitter ±0.01 V; area-ratio cap 100:1; protection current density in soil and fresh water (0.1 A/m²). Prices and the budget size in the fix step are game values, not measurements.

### Known small issues (deferred from review)
- A few unit tests are thin: the "doing nothing fails" check, paint and anode wiring (tested only indirectly), the boundaries where loss equals the allowance or cost equals the budget, and a few invalid-action paths.
- Focus ring: after a mouse click on the scene panel the ring isn't shown; Enter held down can skip lines quickly.
- A few details to tidy: some words live outside `strings.ts` (the Kojo bust label, capital letters in the predict panel, unused strings); the voltmeter can flash "—" for one frame when the pair changes.
- Touch: the tray now uses `touch-action: pan-y` so a tablet can scroll past it, which means a drag that starts with an upward swipe is taken by the page; tap-tap and the keyboard still work (needs a real-device check); drag listeners aren't removed if the screen closes mid-drag.
- The reduced-motion dive and the second-success tests check the end state, not each frame. Some new e2e tests were never seen failing first.
- The atom view recalculates a few things on each frame; fine today, worth tuning if it slows on old devices.

### Final-review fixes (milestone 4)
- The shipyard offers anodes only: paint with anodes always did worse than anodes alone (see `docs/simulation-model.md`).
- After setup the bench is read-only and built from the saved pair with both wires on, so a reload shows the same experiment and the rust never shrinks.
- A practice pair shows right or wrong straight away; the explain step has "Look again"; a repeated wrong answer is announced again; saved states are checked against each other; reset works on explain, fix and the result; dial saves are throttled; stars show only for solved missions.

### Accessibility
- **Slashed zeros are kept on purpose (decided 16 December 2026).** Body text uses Atkinson Hyperlegible, which draws 0 with a slash so it can't be mistaken for the letter O. It's a legibility feature for low-vision readers, so numbers inside sentences ("100 percent", "40 credits each") show a slashed zero. Bricolage Grotesque stays for big standalone numbers such as the voltmeter reading.
- Focus moves to the new heading on every step change; every drag has tap and keyboard alternatives; axe (WCAG 2.0 and 2.1, A and AA) passes on all 23 screens.

### Code review fixes (16 December 2026)
- Focus moves to the new heading on every step change (it used to fall to the page body).
- A fix only counts if its anodes last the structure's design life, which DNV-RP-B401 requires. DNV doesn't set the length: the shipyard's 20 years is a story parameter in `src/content/missions.ts`. Before, every winning fix ran out of anodes in 5 to 7 years and passed only by staying under the placeholder allowance. Anode sizes are retuned (game values: Zn 36 kg, Al 20 kg, Mg 36 kg); the result card says when anodes ran out; the fix intro says anodes wear away.
- Budget shown in credits with a coin (a game unit, not real money).
- The success scene says real ships use paint as well as anodes, and that paint comes at the bridge.
- Picking magnesium shows one line: it's mostly used in soil and fresh water, and ship hulls in seawater usually get zinc or aluminium (content data with its source, `docs/science-sources.md` §4).
- Saved progress survives content updates to the explain questions: checkpoint version 2 saves the question ids with the explain record, and loading matches them by id (kept questions keep their result, new ones start fresh, removed ones drop out; mid-explain resumes at the first question not yet answered). Version-1 saves are upgraded using the question ids frozen in `src/mission/progress.ts`.
- See what happened asks for a dial turn first; saves to one record run in order; anode count capped; payoff checkpoints must hold a fix that survived; failure years round down; the payoff says "Stars this run".

### What's next
0. Split `MissionScreen.tsx` into one component per step (it is now one long chain of `if` blocks) before the bridge mission adds more.
1. The bridge mission (milestone 5). **First task: fix the coating breakdown factor**, so paint plus anodes is never worse than anodes alone (see `docs/simulation-model.md`); paint comes back as a fix there. Then the pipeline mission (milestone 6). Both reuse the bench, the dial, the explain and fix panels, and the payoff.
1b. The glossary (spec §10: tap a technical word for a one-line definition). This milestone is the first to show words like anode, cathode, ion and hydroxide, and no plan covers it yet.
2. Anodes that wear out during a run, other metals' corrosion products, and read aloud (see `docs/simulation-model.md`, "What the model leaves out").
3. Send the placeholder list to AMPP's experts when the kit arrives.

### Open questions
- **Edge and iPad:** the Edge (Windows) and iPad Safari checks are still to do on real devices. Only Chromium ran here; Firefox and Edge weren't available on this machine.
- **Real cKit voltages:** the kit's cell voltages in its own electrolyte are still unreported; the voltmeter shows the library series for now.

## The town (done 16 December 2026)

Explore (`#/`) now opens an isometric coastline town instead of a list.

### What's done
- Five places: the shipyard, bridge and pipeline look and behave as playable (outlined, tappable, linking to their missions). The pier and market are locked: dashed outline, and tapping says "coming soon".
- The bridge and pipeline missions open a short "This mission is being built" screen with a way back, until the missions exist.
- Gentle panning at 1366×768: drag, arrow keys, the Look buttons, and focus (Tab to a place that's out of sight and the view moves to it; a tap or click doesn't move the view). A drag under 6 px is a tap; a longer drag never opens a mission on release. Two fingers are left to the browser, so a tablet can still pinch-zoom over the town.
- Each place's rust comes from saved progress and only appears on steel. A solved mission shows clean metal. If saved progress hasn't loaded after 2 s, the town draws every place unsolved.
- Saying the same thing twice (tapping a coming-soon place again) is announced again. The coming-soon places act like buttons: Enter once per press, Space on release.
- Ambient life is sparse: three canoes, four walkers, two gulls, and waves. It stops with reduced motion.
- Back from a solved shipyard (`#/?restored=shipyard`) the view glides to the shipyard and the rust peels away, once. The hash is cleaned to `#/` as the restore starts, so Back or a reload never replays it, and it plays only once per visit (not again on a resize, a phone switch or a reduced-motion change). An unsolved or unknown id does nothing, and its hash is cleaned straight away. Reduced motion skips the animation.
- Phones (shorter side under 500 px): five cards in a row in landscape, and the same cards under "Turn your phone sideways to see the town" in portrait. No orientation lock. Resizing across the line works.
- Town values live in `src/content/town.ts`; the words are in `strings.ts`.

### Evidence (16 December 2026)
- Unit tests: 486 passing in 42 files. `npm run typecheck` clean.
- `npm run build`: PWA `dist/` 786.3 KB and `dist-single/rust-coast.html` 797.9 KB, both under the 5 MB budget. First-screen JS 142.8 KB gzipped (budget 500 KB; the town added about 39 KB).
- e2e (Chromium): 106 passing in the PWA and single-file projects, including the town spec, the offline checks (the town works offline after a first visit) and the single file opened from `file://`. The e2e suite was run on port 4174 because another preview server held 4173.
- axe (WCAG 2.0 and 2.1, A and AA): 0 violations on the town at 1366×768, 1024×768, 844×390 and 390×844, and with a coming-soon message showing.
- Throttled run (`npm run perf:town`, 1366×768, CPU throttled 4×; the busy-loop check read 2.9 to 3.7×):

| What | fps | Slowest frame |
|---|---|---|
| Drag pan, 3 s | 58.4 to 59.7 | 33 to 50 ms (one run had a single 83 ms frame) |
| Keyboard glide to the pipeline | 60 | 17 ms |
| Restore, after the first paint | 60 | 17 ms |
| Restore, every frame (includes the town's first paint) | 57.2 to 58.3 | 50 to 67 ms |

  Apart from that one 83 ms drag frame in a single run, no frame went over 50 ms while panning or gliding. The restore starts as the town first paints. The 50 to 67 ms frames in the restore row are that first paint (frames 3 to 5 after the heading appears). A separate check of a plain `#/` load, with no restore, showed one 83 ms frame at the same point, so the long frames come from drawing the town, not from the restore. After that first paint the restore runs at 60 fps. No performance changes were needed. Reduce the first-paint cost if it matters on slow Chromebooks.
- Screenshots from the run are in `scripts/perf/out/` (not committed).

### What's next
- Sound: the town's ambient bed (§9) isn't in this plan.
- The bridge and pipeline missions are still "being built" (milestones 5 and 6).
- The first paint of the town takes a few long frames on a throttled CPU. Check on a real Chromebook (`PERF_CPU_THROTTLE=1`, see `scripts/perf/README.md`).

### Open questions
- **Ghanaian coast details:** a reviewer who knows the coast should check the town's details (§5): the canoes, the market street, the harbour, the river mouth.
- **Palm colours:** §9 has no green, so the palms use palette tones. Owner to confirm.
- **Top navigation:** replaced by the top bar in the town redesign (below).
- **Phones:** the five cards serve as the Places list. Owner to confirm that is enough.

## Town redesign, part 1: the game shell (done 16 December 2026)

Direction: `.superpowers/sdd/2026-12-16-town/redesign-direction.md`. Part 2 (the visual pass: sky band, paint colours, heavy rust and gleam, signboards on posts, canoe and gull play) is next.

### What's done
- **Top bar** on every screen except inside a mission: the "Rust Coast" wordmark (back to the town), "N of 3 restored" with three pips (zinc spark when restored), one mute button, and a menu with Student, Teacher and Your data. The old unstyled nav list is gone. On narrow screens the count reads "1 of 3" (still read out as "1 of 3 restored").
- **Full-screen town:** the town fills everything under the bar, edge to edge, with no page scrollbars at 1366×768, 1024×768, 844×390 and 390×844. The heading "Explore the town" and the Places list stay for screen readers (the list shows itself while it has keyboard focus). The Look buttons are replaced by four edge arrows: they show near their edge or on keyboard focus, and always on touch screens; each pans one arrow-key step and does nothing at the world's edge.
- **Engineer Ama** sits bottom-left over the town (above the cards on phones) with one line about what's next, chosen by progress. The lines are in `src/content/dialogue.ts` (`townMentor`).
- **Hover and focus:** a place lifts 4 px and its sign swings once. Reduced motion: the lift is instant and nothing swings.
- **Sound** (`src/audio/`): synthesised with Web Audio, no files. A quiet knock on hover or keyboard focus (at most every 250 ms), a soft click when a place opens, a muted double knock for coming soon, and a bright two-note chime when a place is restored. Canoe slosh and gull call cues are ready for part 2. Sound starts only after the first press or key; the mute choice is saved in localStorage.
- **Missions:** with no bar inside a mission, a plain "Back to the town" link sits where the nav list was, so a student can leave at any step.
- Icons from Phosphor (MIT), `@phosphor-icons/react` 2.1.10, credited in `CREDITS.md`.

### Evidence (16 December 2026)
- `npm run typecheck` clean. `npm test`: 503 passing in 43 files.
- `npm run build`: `dist/` 812.3 KB, `rust-coast.html` 823.9 KB, first-screen JS 150.2 KB gzipped (was 142.8 KB; budget 500 KB).
- e2e (Chromium, PWA and single file): 117 passing. The town spec passed three runs in a row (39 tests each). axe: 0 violations at the four sizes, with the menu open, with the Places list and an edge arrow focused, and on Student, Teacher and Your data.

### What's next
- Part 2, the visual pass.
- The town's ambient sound bed (§9) is still not in.

### Open questions
- **Mission exit link:** the owner's decision assumed missions have their own back link, but only the payoff had one. A plain "Back to the town" link was added above every mission step as a stopgap. Owner to confirm or design a proper one.
- **Mute button:** its name stays "Mute sound" and `aria-pressed` says whether sound is off (a toggle should not change its name too).

## Town redesign, part 2: the visual pass (done 16 December 2026, with two review fix rounds)

### What's done
- **Decay vs restoration is the progress map.** Unsolved story levels raised (pier 0.95, pipeline 0.92, shipyard 0.90, bridge 0.86, market 0.82; same order as before). Rusting steel shows denser mask patches, a rust stain wash that grows with level, and rust streaks that run off the bottom of steel faces (inside the steel's `data-steel` group). The shipyard, bridge and pipeline show leaning paper-and-ink warning signs while unfixed. A restored place is clean galvanized steel, and a zinc-spark gleam sweeps across its steel faces once (600 ms) when the restore finishes. The gleam is masked to the steel (the shipyard's hull, not the slipway, wheelhouse or crane). Under reduced motion there is no gleam.
- **One paint tone, paint violet** `#6A4FA3` (top `#8A71C4`, right `#4A347A`), added with the owner's approval. The owner approved the violet and chose to drop paint green on 16 December 2026, because green's hue sat within 3 to 7 degrees of zinc spark. Violet is in `tokens.css`, `palette.ts`, the style guide (swatches, ΔE table and hue-gap column) and design §9, for painted wood and fabric only.
  - Canoes, umbrellas, walls and shutters use violet, harbour blue, paper, ink and sand. Every painted surface has stripes or patterns: canoe bands and bow diamonds, alternating umbrella wedges, and a paper band on painted walls.
  - `src/styles/cvd.ts` (Machado 2009 simulation, CIEDE2000) checks that every paint tone stays at least 15 ΔE00 from each rust step and zinc spark in normal, protan, deutan and tritan vision. It also checks at least 30° of CIELAB hue from zinc spark in normal vision.
  - Tests keep the evidence: the first leaf green failed ΔE, and the sea green failed the hue gap.
  - e2e checks the computed fill, stroke and gradient-stop colour of every element in the town: nothing is cyan or teal except the gleam while it sweeps.
- **Sky band:** spray at the top fades to sand at the horizon, with a low paper sun upper left, far hills and a warm haze. The water tower stands against the sky in the first view. All five places show at 1366×768 without panning.
- **Signboards:** one plank per place on two wooden posts standing on the ground beside it. The name is in Bricolage at 18 px. Playable places show stars (ink when earned). Coming-soon places show the name and "Coming soon" (16 px) on one dashed plank. The plank swings from the crossbar.
  - Where each sign stands:
    - shipyard: on the sand at the head of the slipway
    - bridge: on the far bank
    - pipeline: on the land behind the pipe, away from the bridge
    - pier: on the beach at the pier's shore end
    - market: tight to its front
  - The pier and market signs neither share a height nor stand side by side.
  - e2e checks, at 1366×768:
    - no sign covers a place's outline or another sign
    - every sign is within 24 px of its own place's outline (nearest point on any edge)
    - every other place is at least twice as far
    - no sign is taller than 80 px
- **Play:** waves drift along the shore. Two big painted canoes are pulled up on the beach right of the pier and one bobs at sea. The gulls glide. Tapping a canoe rocks it twice, plays the slosh and scatters the gulls. Under reduced motion nothing moves, the tap still sounds, and taps on one canoe are rate-limited to one per rock (1.4 s).
- **Sound on the first gesture:** making an AudioContext costs about 156 ms at 4× CPU throttle.
  - It is now made just after the gesture: once the press is let go, at the next idle moment, falling back to `setTimeout`.
  - A context that already exists is resumed inside the gesture itself.
  - Cues asked for while the context starts are held (up to 3, for 2.5 s at most) and played once it runs, keeping their spacing. So the first canoe tap and the click on unmute are heard.
  - Still nothing before a gesture, and a knock is never held.
- **Restore rendering:** rust plate grids are memoised on the exact visible stage (`stageKey`: shown shapes plus patch shades), so no rust detail is cut.
- **Phone cards:** each card's view box covers the outline plus the warning signs and streak run-off at its rust level, so nothing is clipped.
- **Fixes carried over from part 1:**
  - The menu closes when Tab leaves it.
  - The menu's landmark is named "Pages".
  - The edge arrows use `any-pointer: coarse`.
  - Engineer Ama names the first unsolved playable place.
  - The mission's back link sits inside `<nav aria-label="Leave the mission">`.
- **Pan:** the town's SVG moves by a composited CSS transform (`will-change: transform`).

### Evidence (16 December 2026, fix round 2)
- `npm run typecheck`: clean.
- `npm test`: 535 passing in 45 files.
- e2e (Chromium, PWA and single file): 128 passing. The town spec passed three runs in a row (50 each).
- axe: 0 violations, including on a mission step.
- `npm run build`: `dist/` 827.2 KB, `rust-coast.html` 838.8 KB, first-screen JS 154.3 KB gzipped.
- `npm run perf:town` (4× CPU, three runs):
  - drag pan: 59.7 fps, slowest frame 33 ms, 0 frames over 50 ms (before the audio change: about 57 fps with a 150 to 167 ms frame)
  - keyboard glide: 60 fps
  - restore after the first paint: 53.7 to 54.9 fps, slowest frame 50 to 67 ms, 0 to 2 frames over 50 ms
  - restore including the first paint: 49 to 50 fps

### Open questions
- **Restore frame:** one 50 to 67 ms frame can remain early in the restore, even with the plate memo. A trace showed no main-thread task over 45 ms, so it is likely raster or compositor work as the glide starts. Worth checking on a real low-end device before acting.
- **`window.event`:** the audio deferral reads it to tell whether a press is in progress. It is deprecated but supported in all current engines. Without it, the context is still made at the next idle moment.
- **Mission exit:** the stopgap back link is a landmark. A designed exit is still the owner's call.

## V2 landing page (18 December 2026)

The proposal §5.3 landing page is now the root route (`#/`); the town moved to `#/explore`. Old root links still work: a `#/?restored=…` hand-off landing on the root is forwarded to the town restore, and the town still cleans the address to `#/explore`.

### What's done
- **Landing page** (`src/app/landing/`): distinctive steel-plate wordmark (also in the top bar, which now points home), editorial headline with “corrosion” set in Rust 2, **Start investigating**, **Continue investigation** (shown when this device holds progress, and pointing straight back into an unfinished mission when one is saved), **Save progress** and **Load saved progress** using the existing validated `.rustcoast` backup format with a preview-and-confirm step — never a silent overwrite. Older `.json` backups still load; the parser checks content, not extension. The backup download is now named `.rustcoast` everywhere (was `.json`), matching the class-pack/result files.
- **The miniature:** a procedural Three.js diorama (harbour plinth, sculpted land drums, bridge over an inlet, shipyard with a rusting hull, glowing anode and crane lifting a rust-edged plate, fishing boats and canoes, lighthouse, workshops, market stalls, pipeline, palms) on one fixed three-quarter camera with gentle bobbing, ripples and pointer parallax. It lazy-loads after first paint behind a hand-drawn 2D illustration (`CoastFallback.tsx`) that is the poster, the WebGL fallback and a visitor choice (3D/2D toggle, remembered on device). Reduced motion gets a still 3D frame; losing WebGL at any point falls back to the illustration. Rust colours appear only on steel; zinc spark only on the anode.
- **Six investigations** (`src/content/experiments.ts`): all six official cKit experiments with question, town link and bench summary from the proposal. Only Experiment 3 links to a running bench (the shipyard galvanic mission it builds on); the core two say “Being built next” and the rest “Designed · not built yet”, with no links, so nothing unbuilt looks playable.
- **Teacher and offline sections:** teacher workspace entry with the honest file-based workflow (no live sync claimed), an offline-readiness line driven by the real service-worker/online state, the four distinct file jobs (device progress, `.rustcoast` backup, class packs/results, portable app), and a working **Download the portable app file** link: the build copies the single-file output to `dist/rust-coast-portable.html` (`scripts/copy-portable.mjs`, after the precache is generated, so it downloads on demand). From `file://` the button downloads a copy of the page itself.
- Notebook paper (`#F9F6ED`, proposal §4.2 proposed token) added to `tokens.css`/`palette.ts` with a checked Ink-on-notebook AA pair. Three.js 0.180 (MIT) added and credited in `CREDITS.md`; no model/texture files — all geometry is code.

### Evidence (18 December 2026, this sandbox)
- `npm run typecheck`: clean.
- `npm test`: 575 passing in 54 files (includes new `experiments.test.ts`, `landingProgress.test.ts`, updated router/backup expectations).
- `npm run build`: `dist/` 3008.4 KB of 5 MB (includes the downloadable portable copy), `rust-coast.html` 1511.6 KB, first-screen JS 190.8 KB gzipped of 500 KB (baseline before this change: 882.8 KB / 894.7 KB / 166.2 KB). The Three.js scene is a separate lazy chunk: 525.1 KB minified, 133.8 KB gzipped, outside the first-screen budget. Both builds pass `scripts/check-budgets.mjs` and the single-file self-containment check.
- e2e: NOT run in this sandbox — no browser is installed and the Playwright browser download is unreachable from here. `e2e/landing.spec.ts` (new) plus the route-updated town/offline/data/single-file specs must pass in CI before this is called verified. The live preview served the production build; judge the diorama's framing there and in CI screenshots/first paint.

### What's next
- Run the full e2e suite in CI; fix anything the route move surfaces (town spec hash expectations were updated mechanically to `#/explore`).
- Measure the 3D scene on a real low-spec school laptop/Android phone (proposal §10.4 spike): cold/cached load, frame pacing, memory. If it misses, the 2D illustration is already the complete fallback.
- Build Experiment 3 properly (fruit-juice bench) on the shipyard foundations, then 1 and 4; educator review of experiment copy still pending.

### Open questions
- Palm frond colour: the 3D palms use harbour-right (dark blue) because the palette has no green — same open question as the 2D town.
- The wordmark sub-line hides on narrow screens to keep the header compact; confirm that reads well on phones.

### Refinement (same milestone, brief-conformance pass)
- Header navigation now matches the brief exactly — Experiments, Teacher workspace (a real route link, not a scroll), Offline / download — and stays reachable on phones as a scrollable row instead of hiding.
- Standfirst shortened; the load action reads “Load saved progress (.rustcoast)” verbatim.
- Rebuilt and re-measured: `dist/` 3008.6 KB, `rust-coast.html` 1511.7 KB, first-screen JS 190.8 KB gzipped. Typecheck clean, 575 unit tests pass. E2E still pending CI (no browser in the sandbox).
- CI run on the first PR attempt: 429 passed, 6 failed — all in the new landing spec (wordmark accessible-name mismatch flagged by axe, a poster/3D race in Chromium, and an ambiguous status-role selector in Firefox). Fixed in the app/test; the recorded evidence above is superseded by the green re-run.

### CI fix: force prompt service-worker update checks (2026-12-18)

Runs 50343582081 onward consistently failed only `e2e/update.spec.ts`
("shows the update prompt after a new build"): after an in-place rebuild
and reload, the "A new version is ready" prompt never appeared within 60s,
although it passed in run 50340978729 and the app code had not changed in
any service-worker-relevant way. Workbox's `waiting` event depends on the
browser installing the new worker, and Chrome throttles update checks
triggered by `register()`/navigation to about once a day — in a fresh
profile the reloaded page's `register()` can skip the byte-check entirely.
`UpdatePrompt` now calls `registration.update()` on mount, window focus
and reconnect (forced check, one conditional request, harmless offline),
so the prompt appears promptly for real users too. Locally: typecheck,
unit tests and build budgets pass; the sandbox has no browser, so the
spec itself is verified by CI.

### Candidate B — "Field Guide" alternative landing (2026-12-18, pending owner choice)

At the owner's request, an alternative landing page was built on
`arena/8b542ae2-rust` with identical functionality, palette, strings
contract and performance budgets, but editorial field-guide art direction:
folio masthead, roman-numeral chapters, ruled notebook paper with a margin
rule, the harbour miniature framed as "Plate I" with scale bar, index-style
experiment rows, ledger file-jobs, flat square buttons (no pills/shadows),
and a colophon footer. No new assets or dependencies; the same lazy Three.js
chunk and the same built-in 2D fallback are reused, and all handlers
(start/continue/load/save/portable download/routing) are unchanged.
Verification so far: typecheck, 575 unit tests and production build pass
within budgets (first-screen JS 191.2 KB gzipped); browser e2e/axe run in
CI on the candidate PR. The merged Candidate A (PR #9) remains on `main`
untouched. Nothing is merged from Candidate B until the owner picks a
winner; development then continues with the chosen candidate only.

### Landing audit pass on Candidate B (2026-12-18)

Owner-requested audit of the chosen field-guide landing, retaining its
structure and identity. Findings fixed: masthead nav numerals (I/II/III)
did not match chapter numbers (I–IV) — teacher is now III, offline IV;
teacher kicker repeated its H2 verbatim ("For teachers") — now "The
expedition leader"; hero eyebrow nearly duplicated the folio line — now
"For corrosion investigators · Ages 13–18"; plate heading repeated the
caption title — now lists the plate's contents. Layout: at 705–1024px
(including 200% zoom on a laptop) the single-row header could squeeze and
overflow, so the ≤64rem breakpoint now wraps the masthead to two rows with
a scrollable nav row; folio type tightens on phones. Scene: one key light
now documented/strengthened from the north-west (matching the 2D plate's
sun), houses rebuilt on constant storey heights (two genuine two-storey
buildings), a wet-sand waterline band makes the coastline (and the bridge
inlet) read against the harbour, plus selective detail — three channel
buoys riding the existing bob animation and crate/barrel clutter at the
shipyard. No new assets, components or routes; all handlers/state reused.
Verification: typecheck, 575 unit tests, build budgets pass locally
(first-screen 191.1 KB gzipped). New e2e asserts no horizontal overflow
and visible primary action + plate at 360/768/1024/1440px and at 200%
zoom reflow (720 CSS px); browser results come from CI on the audit PR.

### Integration audit — landing on current main (2026-12-18)

Read-only inspection per AGENTS.md/CLAUDE.md/V2 proposal/README. No functional
code changed by this audit. Recorded commits: local branch HEAD
`8cb678e` (tree identical to `origin/main` tip `fba1792`, the PR #11 merge);
pre-landing base `4bfb1b3`. Working tree clean — no uncommitted changes to
preserve. Integration footprint `4bfb1b3..fba1792`: 39 files, +3314/−186,
concentrated in new `src/app/landing/*`; `src/sim/`, `src/classroom/` and the
teacher screens are untouched.

**Routes (hash, file://-safe):** `#/` home (landing) · `#/explore` town ·
`#/student?profile=` · `#/teacher` · `#/data` · `#/mission/<id>`. Root/unknown
→ home; legacy `#/?restored=<id>` forwards to `#/explore?restored=<id>`.
Landing map: Start investigating → `#/explore`; Continue investigation →
in-progress mission or explore (only when compatible progress exists); Load
saved progress → landing picker → `parseBackup` preview → confirm →
`restoreBackup` (same functions as Your data, no silent overwrite); Save
progress → `exportBackup` download (`.rustcoast`); Experiments/Offline nav →
in-page chapter scrolls; Teacher workspace → `#/teacher`; Your data →
`#/data`; portable download → `rust-coast-portable.html` hosted, or
self-serialized file from `file://`.

**Storage/backup:** Dexie `db.ts` schema v1→v2 (profiles, progress, classes,
results) untouched by the landing work. Backup format `rust-coast-backup`,
content-validated (`parseBackup`), migrations applied on restore; the only
change is the downloaded filename extension `.json` → `.rustcoast` (legacy
`.json` files still load — parsing is by content, not extension). No binary
`.rustcoast` fixtures in-repo: round-trips are generated by unit tests
(`backup.test.ts`) and e2e (`data.spec.ts`, `landing.spec.ts`:
save → load → preview → confirm → status). Teacher formats are distinct and
preserved: class packs `rust-coast-class-pack` (`src/classroom/contracts.ts`),
student result files separate; neither replaces a progress backup.

**Science domain:** `src/sim/` pure TypeScript (potentials, galvanic,
protection, coatings, environment, time, demand, values), unchanged by the
landing; every rule Vitest-covered. Content/sim values stay in
`src/content/`; landing copy lives in `strings.ts`/`experiments.ts`.

**Tests & build:** 53 unit files / 575 tests (`npm test`), typecheck
`tsc -b`, build = rust-mask check + PWA + single-file + portable copy +
budgets (`scripts/check-budgets.mjs`). Measured this audit: `dist/` 3014.6 KB
/ 5120, `rust-coast.html` 1514.7 KB / 5120, first-screen JS 191.1 KB gzipped
/ 500. E2E (Playwright, projects pwa-*/single-*/pwa-update) is **not runnable
in this sandbox** — no system browsers and the Chromium download is blocked
(probed 2026-12-18: download failure); CI is the browser gate and was green
on PR #11 (run 50372791299, 439 tests incl. landing widths 360/768/1024/1440
+ 200% zoom reflow, axe, offline, single-file, classroom, update prompt).

**Fake/placeholder audit:** none found presented as functional. Experiments
1/2/4/5/6 and unbuilt town missions show status text and no links; only
Experiment 3 links to the built shipyard bench. All landing buttons/links
route, scroll, download or restore for real; Save renders only when progress
exists and storage is usable.

**Dependencies/assets:** one new runtime dependency, `three@0.180.0` (MIT,
lazy chunk only, outside first screen; CREDITS.md updated; Phosphor MIT and
fontsource OFL were already present). No missing assets — scene and fallback
are procedural/local; no runtime network requests added.

**File-by-file plan (preserve-first):** keep `router.ts` additive home route;
keep `App.tsx`/`TopBar.tsx` minimal wiring (TopBar suppressed only on home);
keep `src/app/landing/*` isolated (imports data/content only, never sim);
keep `strings.ts`/`experiments.ts` as the content source with honest
statuses; keep `backup.ts` format/migrations byte-compatible (filename only);
do not touch `db.ts`/`schema.ts`, `src/sim/*`, `src/classroom/*` or teacher
screens for landing work; keep `copy-portable.mjs` after `finish-single` and
before budgets; keep `UpdatePrompt` forced update check.

**Safe sequence:** (1) this docs-only audit PR; (2) Experiment 1 vertical
slice on the existing MissionScreen/sim patterns — content in `src/content/`,
chemistry rules with Vitest — flipping only its catalogue status/`benchHref`
in the same PR as its tests; (3) Experiments 4, 2, 6, 5 in proposal order.
Each step: typecheck + unit tests + build budgets locally, full e2e/axe in
CI, merge only when green. Blockers: none for the plan; local browser E2E
remains unavailable in-sandbox (CI covers it).

### Design tokens + shared components formalised (2026-12-18)

Candidate B's visual language became the shared system, additively and
without disturbing working screens: `tokens.css` gained a semantic layer
(--bg/--surface/--ink-soft/--line, --action/--action-hover from harbour-dark,
--focus, --metal, --scenery, --damage-fresh→severe aliased to the rust ramp —
rust still means corrosion only — --protection zinc, --danger; plus spacing
4px grid, radius-sm/lg/full, border/shadow scales, motion durations, control
heights ≥44px, documented breakpoints 44/64/80rem and z-index). `palette.ts`
gained harbour-right + ink-soft with AA pairs checked by contrast.test.ts
(paper-on-harbour-dark ~8.5:1, ink-soft-on-notebook, paper-on-rust-4 danger).
New `src/styles/components.css` (.rc-btn primary/secondary/quiet/danger/sm
with disabled/loading[aria-busy]/pressed states, .rc-tablist tabs with
selected/disabled cues, native .rc-dialog, .rc-field forms with hint/error/
disabled states, .rc-status ok/info/warn/error, .rc-panel notebook panel +
.rc-kicker) imported app-wide from main.tsx; the chunky .mission-btn and the
CI-tuned landing button styles are unchanged. Landing hairlines now alias
--line/--line-strong. The dev-only style guide gained a Components QA section
(real tab keyboard behaviour, native dialog, all states); it remains
serve-only and absent from builds (dev-only.spec.ts). New
design-system.test.ts guards token/component presence, reduced-motion rules
and "no remote URLs in shipped CSS". Verified locally: typecheck clean, 583
unit tests pass, budgets dist/ 3029.2 KB, single 1522.0 KB, first-screen JS
191.2 KB gzipped; built CSS contains no remote URLs and no styleguide.
Browser evidence from CI on the PR.

### Student hub + compact app shell (2026-12-18)

The student screen is now a field-notebook hub on the shared shell, built
without touching landing, backup, sim or teacher foundations. TopBar drops
its disclosure menu for always-visible compact navigation (Home → hub,
Experiments/Notebook → hub sections via `#/student?section=…`, Town,
Your data, quiet Teacher), with section-aware `aria-current`, 44px targets
and a scrollable nav row at ≤64rem (tablet/200% zoom). The hub presents a
scenic town plate (existing Terrain/Decor art, decorative), Recent
investigations and saved Notebook evidence derived from real MissionProgress
records (new pure `hubProgress` helpers + tests; explore profile by default,
class profile when one is selected), and the six-experiment catalogue with
start/resume/review only where a bench exists and progress/assignment allows
— everything else labelled Upcoming/Not assigned, never linked. The
class-pack engine (import, profile creation incl. Explore-progress carry
offer, hints note, results export) is preserved verbatim in the final hub
section; landing backup actions unchanged. Existing e2e updated for the
inline nav (town/data specs); new `student-hub.spec.ts` covers recent/
catalogue/evidence, honest empty states, section deep links and axe at
1366/390px. Local: typecheck clean, 600 unit tests pass, budgets dist/
3045.2 KB, single 1530.0 KB, first-screen 192.7 KB gzipped. Browser evidence
from CI on the PR (no local browser in sandbox).
  CI on PR #13 subsequently passed in full (run 50387562931, 2026-12-18)
  after three fixes found by the browser suite: sub-pixel tolerance in the
  town-fills assertion, catalogue heading scoping in the hub spec, a settle
  wait before the keyboard tab-order walk, and two shell CSS corrections —
  nav links are now border-box so the bar matches its 48px token, and the
  header stays single-row with a sideways-scrolling nav on short landscape
  viewports (max-height 500px) so a sideways phone keeps its game height.

### Interactive field notebook (2026-12-18)

Every investigation now keeps a journal built from typed, shared data
(`src/mission/notebook.ts`): the prediction (durable graded record first),
the trial conditions actually set up (pair, environment, temperature, dial
time, fix choice), observations derived from the sim state the learner saw,
the fix-trial result rows with units, explanation status from the first-try
record, and the learner's own reflection. Content values carry their source;
placeholder model values are flagged as model references, never presented as
cited facts, and sections stay empty until the learner actually gets there —
no invented evidence anywhere. `reflection` lives in MissionState (any-step
`setReflection`, kept across resets like the prediction record) and round-
trips checkpoints; older saves load with an empty reflection.

The same Notebook component renders in three presentations: a sticky
right-hand panel beside the bench on wide layouts (≥80rem), Bench/Notebook
tabs on narrow screens inside the mission, and a full page at
`#/notebook/<missionId>` reached from the hub's notebook section (now grouped
per investigation with Open notebook links) and from the payoff card. The
page carries the explicit .rustcoast backup (Save a backup file) and a
Back-to-the-bench resume/revisit link; reflection saving is explicit with
saved/error feedback. Landing, backup formats, sim and teacher flows are
unchanged. New `e2e/notebook.spec.ts` covers the saved-run page, reflection
round-trip + backup download, honest empty states, the hub link, wide↔phone
mode switching with a draft reflection (no content loss), and axe at
1366/390px. Browser evidence is the PR's CI.
  CI on PR #14 passed in full (run 50421465989, 2026-12-18) after a Firefox
  sequential-focus trap was diagnosed with temporary probe tests (since
  removed): Gecko scopes Tab navigation to the journal subtree when the panel
  trails the stage, looping textarea/Save/body and never wrapping back to the
  bench tray. The panel therefore renders BEFORE the stage in DOM order
  (flex `order` keeps it visually on the right at ≥80rem, sticky only on tall
  viewports, and never an internal scroll container). Do not move the panel
  after the stage without re-checking the shipyard keyboard journey in
  Firefox — Chromium/Edge never showed the trap.

## 2026-12-19 — Three.js town diorama

The full-screen town gains an optional WebGL2 orthographic diorama beside the
flat map (toggle above the town: "3D model" / "Flat map"; the flat map stays
the default and is also the fallback). `src/ui/diorama/dioramaScene.ts` builds
the coast procedurally from the town spec — structures at their tiles
(shipyard quay, hull on blocks, gantry crane with a lifted plate; truss
bridge over the river strip; pipeline along the shore to a jetty; pier with
end hut; market houses, stalls and an umbrella), instanced palms, bollards
and pipeline posts, the spec's canoes plus two riding at anchor, rocks and
foam lines. Six shared geometries and 43 cached materials serve 140 meshes
(measured); rust patches scale with each StructureView level and vanish when
a place is solved. The builder consumes town state only and never recomputes
progress; there is no physics, no textures and no remote assets.

`DioramaScene.tsx` owns the renderer: lazy Three.js import (the landing
miniature shares the same chunks), visibility-gated animation loop, full
disposal on unmount or toggle-away. Navigation is DOM hotspots projected
from the 3D anchors every frame — keyboard users reach every place by
link/button, independent of the canvas, which is aria-hidden decoration.
Pan by drag, zoom by wheel/pinch/buttons with clamped bounds, Reset view
returns to the home framing; returning from a solved mission glides to the
place with a zinc pulse. Without WebGL the flat map stays and the fallback
is announced once in the status line. Measured bundle impact: the diorama
chunk is 18.8 KB raw (7.6 KB gzipped); the shared lazy Three.js chunks
(520.8 KB raw / 130.7 KB gzipped) download only when a 3D scene first opens;
first-screen JS rose 193.7 to 195.6 KB gzipped. Scene counts are asserted
in `dioramaScene.test.ts`; `e2e/diorama.spec.ts` covers the toggle, keyboard
navigation, coming-soon announcements, zoom/reset controls, the return to
the flat map, and axe — branching honestly where headless WebGL is absent.

## 2026-12-19 — Reusable 3D laboratory bench (prototype)

`src/ui/labbench/` adds a fixed-camera close-up virtual bench built from
reusable procedural parts — beakers with orange electrolyte and tick rings,
sample strips with top caps, a digital voltmeter with a canvas-texture
screen and red/black jacks, drooping clip leads with jaws, a battery, and a
layered coated sample (steel/zinc/paint, stepped at the edge with one
scratch of rust) — under one BENCH_DIMS size table with cached materials
(measured: 11 geometries / 42 materials / 79 meshes). It is presented in the
dev style guide beside a flat SVG bench; both presentations share one set of
accessible HTML controls (inventory, beaker slots, clip toggles, voltmeter
observation) driven by the mission bench reducer, with a select-item →
select-target flow so touch and keyboard never need dragging. Item states
(selected: lifted with a zinc ring; placed; inspecting) and contact states
(none/clipped/valid — leads turn zinc-live only on a closed circuit) derive
from the single BenchState, and placement eases into its socket (the snap),
instantly under reduced motion. Readings come from the sim's
voltmeterReading with a pair-seeded RNG: stable per pair, null while the
circuit is open, nothing invented; the section is labelled prototype. The
bench ships dev-only for now (style-guide entry, following the PR #13
pattern); production bundle impact is the labbench strings only
(first-screen 195.6 to 195.9 KB gzipped). The mission bench is untouched.

## 2026-12-19 — Material/effects library for procedural scenes (prototype)

`src/ui/materials/` is a small library for Rust Coast's procedural scenes.
`surfaceState.ts` turns named domain inputs into deterministic visual params:
a metal with a corrosion coverage (the stripLevels/corrosionLevel 0..1), a
deposit (copper on steel), a coated steel using the sim's own Coating type
(paint/zinc/tin film with its scratch areaFraction as the exposed share), or
glass/electrolyte. Each reaction keeps its own colours — iron oxide alone is
orange (rust ramp, pits, then flaking only past 62% coverage); aluminium
dulls to a near-white alumina veil, silver tarnishes dark grey, zinc blooms
white-grey, copper darkens brown-mauve, and copper deposits stay metallic
copper. Nothing is driven by elapsed time. One seeded pattern generator
(patternBlobs) feeds both the 3D canvas masks and the flat SVG, so both
presentations show the same pattern for the same named state.

`materialFactory.ts` builds cached MeshStandardMaterials from those params:
small generated canvas colour+roughness masks (Standard) or vertex-colour
tinted plates (Lite), with basic roughness/metalness variation. `effects.ts`
provides the quality tiers (Lite 3D: pixelRatio 1, no shadows, 26 bubbles,
12-segment water, 64px masks, vertex plates; Standard: capped pixel ratio,
1024 shadows, 90 bubbles, 26-segment water, 128px masks), a visibility-
gated ticker (while hidden it does not advance — unit-tested, and the
showcase also stops its RAF), sparse recycled bubbles, and stylised lapping
water. No fluid sim, bloom, SSAO, noise filters or external textures.
`MaterialsShowcase` presents the comparative grid (6 families × clean/early/
moderate/advanced) in the dev style guide with Lite/Standard and Static
toggles, reduced-motion freezing, a WebGL fallback to the flat samples, and
one labelled legend carrying the same observation meaning in both views.
Mission scenes are untouched; production impact is the materials strings
only (first-screen 195.9 to 196.6 KB gzipped). 26 new unit tests cover the
state mapping, factory and ticker.

## 2026-12-19 — Inside the drop: the droplet teaching moment

`src/ui/dropdetail/` is the signature moment: a drop of electrolyte that,
only on an explicit "Look inside the drop" press, expands (a CSS circular
reveal from the drop, with one local highlight) into a labelled diagram of
the hidden cell in the current lab setup. It is wired into both the reusable
LabBench and the mission bench, and shown preset (steel/copper, clipped) in
the dev style guide. It is never a loading screen and never autoplays.

`dropletModel.ts` derives everything from the bench's domain state via the
sim's galvanicCouple: the more active metal is the anode, the nobler the
cathode. Electrons travel anode → cathode through the metallic pathway
only; positive ions move through the electrolyte towards the cathode and
negative ions towards the anode (the same directions the shipyard quiz
teaches). Honest states are drawn too: fewer than two metals, the same
metal twice, a pair too close to call (tin/copper, under the 50 mV
threshold), a disputed pair flagged unconfirmed (lead/copper), an open
circuit with a visibly broken wire, and a dry build with no electrolyte.
Carrier motion is declarative SVG animateMotion along fixed paths — no
molecular dynamics, no generic atom theatre, no shader. Pause and Skip
buttons freeze the flow; skipped/reduced-motion/hidden-page all hold the
diagram still at its fully labelled static state (reduced motion turns the
expansion into a fade). The panel carries a text explanation and a symbol
legend, focus moves to the panel on open and back to the drop on close, and
the SVG itself has a text equivalent. 11 new unit tests pin the roles,
directions and no-cell states. Production cost: the component in the
mission bundle only (first-screen 196.6 → 197.3 KB gzipped).

### Correction (same day, after first CI run)

The first cut also put an inline trigger on the mission bench, which
collided with the mission's existing "Look inside the drop" dive button
(33 e2e failures). The moment now lives where the product already looks
inside the drop: the diagram panel is the content of the mission's dive
dialog, replacing the canvas atom animation (AtomView and its model are
deleted; their sourced ion charges and half-equations carry over into
`dropletModel.anodeEquation` and the panel text). The dive dialog's focus
trap now cycles through all its controls so Pause/Skip are keyboard
reachable; Escape, focus return to the drop, and the reduced-motion fade
are unchanged. The inline expanding-drop version remains on the reusable
LabBench for other labs to adopt.

## 2026-12-19 — Rendering adapter boundary and quality tiers

`src/ui/render/quality.ts` is the pure boundary domain: simulation and
experiment state stay in their pure modules, and presentations consume the
same snapshots and actions. A quality tier changes only presentation cost:
2D (flat), Lite 3D (DPR cap 1, no shadows), Standard 3D (DPR cap 2, 1024px
shadows, antialiasing; the conservative default), and High 3D (2048px
shadows) which stays locked in the UI until a measured Standard scene
reports stats inside the shared budget (16 geometries / 48 materials /
120 meshes). The picker (`QualitySettings`) is a native radio fieldset;
the choice persists in localStorage under its own key, separate from the
reduced-motion media query, and loading/saving never throws.

The reusable LabBench is the first full adopter. Both bench presentations
now consume the one `BenchPresentationProps` snapshot built by
`benchPresentationFor` (state + inspectId + the model-derived reading) —
Bench2D no longer takes the whole hook API, and neither renderer computes
science. Exactly one scene is mounted at a time; switching tier remounts
the lazy 3D presenter with the new settings and disposes the old renderer
(including forceContextLoss), while bench state, evidence and readings
live above the presentations and are untouched. Bench3D now renders on
demand (frames only while the snapshot changed recently, the selection
ring pulses, or a resize/restore forces one; idle frames are skipped),
keeps its hidden/off-screen pauses, and handles context loss: the canvas
event prevents default, reports up, and `presentationFor` demotes to the
flat bench with a visible notice — re-choosing a tier retries. WebGL
absence is probed the same way. No scientific feature depends on tier.

Checks: 11 quality-domain tests (settings/caps, presentation decision
matrix incl. context-lost and no-WebGL, High budget gate, hostile-storage
persistence) and 9 renderer-parity tests (snapshot identity, placements
and contacts agreeing between the model and the 3D builder, reading
identical across tiers and fallbacks). Production cost: strings + the
picker in the style-guide bundle only (first-screen 197.1 → 197.2 KB gz).

## 2026-12-19 — Performance/portability gate: ADJUST

Measured gate (full table in `docs/performance-gate.md`): build budgets
pass with headroom — `dist/` 3185.5 KB of 5 MB, portable single file
1600.4 KB (~508 KB gz), first-screen JS 197.2 KB gz of 500 KB. Three.js
is direct (0.180.0 with React 19.3.1) in lazy chunks totalling ~128 KB
gz, never first-screen; R3F was rejected with reasons (same three payload
plus a reconciler layer the imperative builders do not need). file://
portability and offline PWA behaviour are browser-verified in CI
(`single-file.spec.ts`, `offline.spec.ts`, zero-cross-origin fixture).
Two gaps closed this change: the town diorama gained the context-loss
listener the bench/landing already had, and `e2e/webgl-fallback.spec.ts`
proves WebGL-off and runtime context loss both land on the announced flat
map with evidence intact. Explicitly not measured: FPS, cold/cached
load and memory on low-spec physical hardware — this sandbox has no
browser or device, and CI renders with software GL. Verdict ADJUST:
2D/2.5D is the guaranteed path (town defaults flat; the science never
touches WebGL), 3D stays lazy/opt-in behind persisted quality tiers, and
one `scripts/perf` run on target-class hardware is required before any
3D-default promotion. Remaining product work does not depend on 3D.

## 2026-12-19 — Storage formats documented; backup schema v3 (checksum + settings)

`docs/storage.md` now records the actual formats from source: Dexie
IndexedDB (`rust-coast`, DB v1→v2→v3), the `.rustcoast` backup JSON
(content-checked, `.json` legacy files still load), and the teacher
formats (class pack / student results, classroom file v1 with FNV-1a
checksums and 100k-char caps) — distinguished by their `format` fields,
never filenames. Gaps found and closed with a minimal compatible change:
backups had no integrity check and no size limit, so v3 adds a required
FNV-1a checksum over the canonical file content, a 10M-char cap checked
before parsing, and an optional `settings.renderTier` that restore
reapplies. `SCHEMA_VERSION` 2 → 3 with a stamp-only Dexie v3 upgrade;
backup migration 1 → 2 → 3 computes the checksum over migrated content,
and old files on disk are never modified. Teacher formats unchanged
(already checksummed/capped, stay v1). Restore re-verifies the checksum
inside `restoreBackup` before its single transaction, so corrupted or
tampered files cannot alter current data; the confirmation dialog and
distinct error messages (not-a-backup / newer / damaged / too-large /
checksum-changed) are unchanged in flow. The storage-unavailable alert
now says to export before leaving. Autosave was verified already flushes
on `pagehide` and unmount. Tests: 7 new (v3 checksum round-trip, tamper
rejection at parse and at restore, oversize, bad settings tier, v2
fixture migration, Dexie v2→v3) using hand-built v1/v2 fixtures shaped
exactly as the old exporters wrote them; 702 unit tests pass. Known
limits documented in storage.md: opaque checkpoint/payload, legacy
backups structural-only integrity, FNV-1a is accident detection, not
security.

## 2026-12-19 — Visible local progress workflow completed

The landing page already had the repository agent's wiring (conditional
Continue investigation, Load with preview+confirm, Save when data
exists); this change completes the workflow around it. Restore previews
now show safe metadata — profile names (capped list), backup date,
latest progress date, record counts and compatibility — via the shared
`backupPreview` in the data layer, on both the landing panel and Your
data. Your data gains an autosave status line (last progress save time
from the records themselves) and **Clear local data**: explicit
confirmation with focus management matching the restore flow, wiping all
tables plus meta in one transaction and recreating the explore profile;
cancel returns focus to the Clear button and changes nothing. The
notebook panel shows an autosave hint while idle (mission progress
autosaves; the reflection saves on its button, whose saved/error states
already existed). All states are covered: incompatible (newer), corrupted
(damaged/checksum), wrong file, cancellation with focus return, and
browser-storage failure (existing alert + disabled actions). Downloads
and pickers are browser-native; no upload, account or File System Access
requirement; the v3 file schema from the storage change is preserved
unchanged. Tests: unit coverage for preview/clear (704 total) and e2e for
preview lines, both landing and Your data, plus the clear cancel/confirm
flow with keyboard focus assertions; offline behaviour is covered by the
existing offline suite (all of this is local-file based).

## 2026-12-19 — Pure experiment session domain; town view toggle locked by construction

The scientific experiment domain is implemented and unit-tested before any
presentation, following src/sim conventions (pure TypeScript, sourced
values, no DOM/storage — the boundary test covers the new file). Stable
official ids come from the existing catalogue; typed definitions in
`src/content/experimentDefs.ts` (apparatus variables, observation channels,
prediction and explanation items, sources, assumptions) cover all six
experiments. `src/sim/experiment.ts` is the session machine: typed actions,
apparatus validity with `missing:`/`invalid:`/`inapplicable:` problems,
phases setup→predict→run→observe→explain→complete, graded predictions
(unconfirmed/disputed pairs grade `ungraded`, never right/wrong), evidence
checkpoints frozen at trial time and never rewritten by later attempts,
retry keeping the evidence trail and first-try records, and a completion
summary for assessment. Observations are deterministic and sourced through
the existing sim functions with live provenance (including placeholder
flags); disconnected, missing-apparatus, no-electrolyte, below-threshold
and unconfirmed are distinct unavailable states — never a 0 reading — while
a same-metal pair is a true 0 V reading. No corrosion rate is invented:
Experiments 4–6 expectation channels are qualitative with stated
assumptions (no sourced Al/polymer, tarnish-kinetics or plating numbers
exist in the repo), and the defs test locks that. Application challenges
stay separate linked content: only Fruit Juice Objective links the
shipyard mission, with the mission's design-life/budget/allowance recorded
as its own assumptions; sessions never read mission state. Persistence
reuses the existing device-local `meta` table with versioned checkpoints
(v2; v1 fixture migrates), strict load validation and resume mid-flow —
a documented deviation: sessions are not carried in `.rustcoast` backups,
so Dexie and backup schemas stay at v3 (docs/experiment-domain.md). Tests:
46 new (domain incl. a synthetic FIXTURE definition proving genericity,
content defs, persistence, town view) — 750 total, no presentation added
for experiments 1, 2, 4, 5, 6 yet.

Also fixed: the town's 3D model / flat map toggle. The picked mode, both
buttons' pressed states and the drawing on screen now come from one pure
decision (`townViewFor` in `src/town/viewMode.ts`) instead of three
separately computed expressions, so the selected button and the visible
town cannot disagree; unit tests lock the full mapping table (including
the WebGL-failure fallback: flat map shown and pressed, 3D disabled) and
e2e now asserts pressed states plus `data-town-view` on arrival and after
switching back. (The bench/materials/landing toggles were audited in
passing and already map label→view correctly; left untouched.)

## 2026-12-19 — Shared lab frame around the experiment domain

The presentation frame the domain was waiting for (`src/ui/labframe/`,
route `#/experiment/<id>`, linked from every landing catalogue card): wide
screens put the bench and stage panel first with the evidence notebook as a
sticky side panel; narrow screens use Bench/Notebook toggle buttons
(panel-before-stage DOM order, as in the mission notebook). Objective from
the catalogue, a five-stage navigation that explains locked/finished stages
instead of silently ignoring clicks, and a contextual hint line + Hint
button. Apparatus/inventory controls are generated from each definition's
variables as HTML radios/checkboxes/number inputs — tap and keyboard alike,
nothing canvas-only, nothing draggable-required. Invalid advances state
the reason (the domain's own `missing:`/`invalid:` problems, "choose a
prediction first", temperature bounds) in a polite status line and inline
errors; the bench drawings are decoration with every state also present as
text (empty-bench state included). The galvanic bench reuses the chosen
2D/3D presentation adapters through the existing quality tiers (reading
from the domain's frozen observation, never the mission jitter model);
other experiments get a generic schematic bench driven by the same state.
Simulated time is a domain trial condition (checkpoint v3, v1/v2 migrate):
a stepper sets simulated elapsed minutes, recorded in evidence checkpoints
and labelled as simulated — readings never wait on it and completion never
depends on it. Completion comes only from domain evidence (trial +
explanations). Undo is a frame-level state-history pop (Ctrl/Cmd+Z outside
text fields); reset and retry are confirmed with focus-managed dialogs
(cancel returns focus and changes nothing). Sessions autosave on every
change and resume mid-flow or complete after reload. No chemistry was added
to the frame: eligibility/mapping in `benchMapping.ts` is structural, and
all readings/grades come from `src/sim/experiment.ts`. Tests: 780 unit
(30 new incl. simulated-time domain behaviour, formatting and bench
mapping) plus a new e2e suite covering empty state, invalid advance, the
full valid flow, keyboard-only play, mobile tabs, undo, reset confirmation
and resume. Budgets fine (first-screen 204.6 KB gz; labframe lazy).

## 2026-12-20 — Experiment 3 end-to-end verification (gate: first official experiment)

Verified Exp3 on actual repository builds: landing → new profile → direct lab
entry → predict → six guide pairs + glass + reversal + copper-zero +
disconnected → record evidence (reflection) → explain/quiz (8 items) →
exit/reload/resume → `.rustcoast` export → import on a fresh context →
teacher result output; the same journey under forced 2D and standard/3D
tiers; invalid import file; offline reload mid-flow; standalone `file://`
trial. Gate verdict: **pass on all five axes** — scientific logic (guide
volts 1.800/0.920/0.820/0.550/0.400/0.280 V; glass nonconductive never a zero;
disconnected distinct from true zero; reversed sign), teacher-facing output
(export carries completed + first-try/retries; fresh-context import renders
it), save/restore (durable checkpoint poll + reload; offline apparatus
survives), accessible equivalents (evidence in text on both adapters; axe
clean incl. the fix below), offline distribution (PWA offline test +
standalone HTML from `file://`).

Failures found, fixed narrowly, and re-run (CI runs on PR #29):

1. Axe `scrollable-region-focusable` on the LabFrame notebook `<aside>`
   (pre-existing, never axe-checked on lab pages) — aside is now
   `tabIndex={0}`; also the first run exceeded the workflow's 20-minute job
   cap with the duplicated journeys. Full journeys are Chromium-scoped
   (documented in the spec header); Firefox/Edge retain equivalent Exp3
   coverage via `labframe.spec.ts`/`classroom.spec.ts`.
2. Results export stalled: bare `/#/student` has no selected profile and
   `saveResults` early-returns, so no download fired. Journey now returns
   via the profile-carrying student URL. CI job cap raised 20 → 30 minutes.
3. Journey parsed `profile` from URL search params (it rides in the hash) —
   fixed to hash parsing. Offline test raced the async autosave — it now
   polls the checkpoint until the full apparatus is durable before reload.
4. Teacher-row assertion hit strict-mode (lesson section also matches the
   title) — assertion scoped to the result row. The row itself rendered
   correctly ("Ama — Fruit Juice Objective (completed in the lab; …)").

Final CI (run 50619630484): **529 passed, 6 skipped** (4 = Chromium-scoped
journeys on Firefox/Edge, 2 pre-existing), suite 20.4 min, job wall
11:32:55→11:54:13Z. Also found and fixed en route: the student hub Exp3 card
had no lab link carrying the student profile (classroom students could not
reach a student-profile lab session from the UI) — hub now links the lab
with `experimentHref(exp.id, hubProfileId)`. `exp3-journey.spec.ts` and
`classroom.spec.ts` are both in Playwright `testMatch` (classroom was
silently excluded before this change; verified with `--list`).

Coverage and limits, stated plainly:

- Browsers: Playwright-managed Chromium/Firefox/Edge on GitHub
  `ubuntu-latest`. The two long journeys run on Chromium only (see above);
  the 3D-tier journey records the mounted adapter as a test annotation
  (software WebGL in CI; a 2D fallback would be annotated, not silent) —
  the annotation is in the run's Playwright report, not retrievable from
  check-run annotations after the fact.
- Hardware: CI runners only. No physical/low-spec device, no FPS or memory
  measurement (unchanged from the earlier perf-gate ADJUST note). This
  sandbox has no browser: local gates were typecheck, unit tests and build.
- Local gates at verification time: `npm run typecheck` clean;
  `npm test` **811 passed**; `npm run build` within budgets — `dist/`
  3465.4 KB / 5120 KB, `dist-single/rust-coast.html` 1740.4 KB / 5120 KB,
  first-screen JS 218.2 KB gzip / 500 KB.
- Source comments verified against behaviour during the journey: readings
  come only from domain observations (no meter numbers in render code —
  confirmed by grep), glass/disconnected/true-zero stay three distinct
  states in both evidence table and live announcements.

## 2026-12-20 — Experiment 1 official implementation: guide-shaped steel-wool comparison (PR #30)

Replaced Exp1's numeric µm/year ladder with the cKit teacher-guide model
(guide pp. 3–8; proposal §6): four identical virtual steel-wool containers
(water, salt water, hydrogen peroxide alone, peroxide+salt) compared at the
guide checkpoints — early look at 15+ simulated minutes, later look at 24
simulated hours (1440). Checkpoint looks are gated on simulated time and
report unavailable (`too-early`) before their checkpoint; wording
reproduces the guide example table verbatim as example outcomes, never a
corrosion rate (the sourced ladder remains for mission/coatings/galvanic,
which use it legitimately). Prediction is required before any trial runs
and is graded against the guide's most-changed container (peroxide+salt by
24 h). The six-item explanation teaches ACME (anode, cathode, metallic
pathway, electrolyte), anode/cathode sites distributed across one wool
piece, dissolved ions strengthening the electrolyte pathway, oxygen as a
reactant, and why peroxide bubbles are not proof of hydrogen (peroxide may
release oxygen bubbles — the wool, not the fizz, is the corrosion
evidence). No real-world mixing procedure is given anywhere; the
peroxide+salt container is virtual-bench only. Domain tests cover all four
liquids × both checkpoints, gating boundaries (14/15 min, 1439/1440 min),
missing/invalid liquids, prediction-required trials, grading, and
retry/resume evidence trails. A new Chromium-scoped
`e2e/exp1-journey.spec.ts` (in `testMatch`, verified with `--list`) walks
predict → early look → ACME → complete → retry → water at 24 h → notebook
comparison.

Gates: `npm run typecheck` clean; `npm test` **815 passed**; `npm run build`
within budgets — `dist/` 3480.0 KB / 5120 KB, `dist-single/rust-coast.html`
1747.7 KB / 5120 KB, first-screen JS 220.3 KB gzip / 500 KB. CI run
50627078930 failed twice on the new journey's UI assumptions (retry-confirm
label is 'Yes, continue'; the Notebook tab exists only in the mobile
layout), fixed in `3fd4837` and `eb06b9e`; run 50631544902 passes.

## 2026-12-20 — Exp1 virtual bench: recorded-evidence steel-wool vessels (PR #31)

The schematic tiles for Corrosion Exposure are replaced by a comparative
bench of four identical labelled vessels (same stylized wool sample),
driven only by recorded domain evidence. `steelWoolView.ts` attributes
each checkpoint to the liquid actually run via its unique early-look
code — separating water from salt water at the later look, where both
read "Visible rust" — and maps codes to presentation traits: low-cost
rust mask, murk with particles, bubbles (peroxide+salt early only),
darkened/disintegrated subset strands (peroxide+salt later only).
Peroxide-alone codes are clean by construction (unit-test invariant:
never rust/darkened/bubbles). An Early/Later toggle (`aria-pressed`)
switches the recorded look each vessel shows; unrecorded looks draw
pristine wool and say so. During setup each vessel label wraps the real
`medium` radio (keyboard arrows, focus ring, 44px targets), replacing
the setup fieldset for this experiment; later phases render inspection
figures. The accessible observation list states every liquid's recorded
looks in the domain's own words — never colour alone. Prediction,
notebook, explanation and teacher paths unchanged; pure SVG in every
quality tier/fallback. Gates: typecheck clean; **822 unit tests**;
build within budgets (dist 3496.0 KB, dist-single 1755.8 KB,
first-screen 220.4 KB gz). CI run 50636569053 passes (17m47s), including
new journey assertions on vessel traits, look switching and list wording.

## 2026-12-20 — Exp1 explanation/assessment completion (PR #32)

The Exp1 explanation grows from six to eight source-backed items: ACME
labels and site roles (existing), a new observation-vs-interpretation
item (murk/colour are camera-recordable observations; ions helping the
cell is the separate interpretation step — distractors swap the steps),
the four-liquid 24 h pattern, dissolved ions/electrolyte, oxygen +
peroxide-bubble caution, a new protective-choice item for a fictional
coastal steel fitting (reduce wetting / intact barrier, explicitly the
game model rather than engineering advice; distractors: coating shine,
adding salt water), and the qualitative-limits closer. No item asserts
a corrosion rate or universal quantity. A low-cost labelled
corrosion-cell SVG (`CorrosionCellDiagram`, Exp3 diagram pattern:
toggle, always-visible text equivalent, aria-label, reduced-motion-safe
electron-flow dashes) shows anode/cathode sites, metallic pathway,
electrolyte with ions, and oxygen. Teacher mapping: second shipped
lesson plan (`corrosion-exposure-acme-lesson`, validated ids; safety
notes forbid mixing peroxide with salt outside the virtual bench) plus
the existing additive result contracts. The e2e journey now runs all
four liquids at 24 h (both checkpoint looks recorded per trial),
asserting cell texts, vessel traits per look, the diagram, all eight
answers per attempt, and the cross-attempt notebook. Gates: typecheck
clean; **822 unit tests**; build within budgets (dist 3519.1 KB,
dist-single 1767.4 KB, first-screen 223.0 KB gz). CI run 50641367713
passes (21m51s — the four-attempt journey lengthens the job; still
inside the 30-minute cap).

## 2026-12-20 — Experiment 4 Poly Coat: official soda-can implementation (PR #33)

Replaced the generic coating-barrier def with the cKit guide model
(pp. 23–28): lined vs bare soda-can aluminium across six environments
(water, cola, vinegar, strong acid, strong base, copper sulfate+salt),
twelve qualitative recorded outcomes (lined shielded in mild liquids;
strong acid/base vigorous with liner left behind; copper sulfate
deposits copper — explicitly not rust). New `polycoat-reaction`
derivation and reusable `choice-in` grading (either strong environment
is the vigorous prediction). Nine-item explanation: oxide passivation,
oxide-vs-polymer distinction, slow weak-acid disturbance, amphoteric
attack, hydrogen gas interpretation, liner-remains mechanism,
copper-not-rust, pH-not-everything, and a fictional-panel protective
choice framed as the game model. Comparative SVG bench (sample cards +
six environment vessels) driven only by recorded checkpoint codes via
`polyCoatView`; no concentrations, mixing instructions, reenactment or
rates anywhere. Third teacher lesson plan shipped; science-sources
Topic 8 records the basis. Cascade regression tests moved to a local
fixture def (no shipped def keeps a `requires` pair after the redesign).
Gates: typecheck clean; **832 unit tests** (domain matrix, six-trial
sessions, reset/round-trip, completion; bench attribution/traits);
build within budgets (dist 3563.0 KB, dist-single 1789.4 KB,
first-screen 227.3 KB gz). CI run 50646497405 passes (20m0s).

## 2026-12-20 — Exp4 bench upgrade: cross-section, checkpoint times, progress (PR #34)

Poly Coat's bench gains an optional labelled cross-section of the can
wall (polymer liner / oxide film / aluminium metal, deposited copper as
its own band) whose layer states follow the selected combination's
recorded evidence: intact liner, detached left-behind film over thinned
metal, oxide intact/disturbed/broken, copper coat. Layer functions are
always-visible HTML legend text with a dynamic state line. Vessel
statuses and the journal list now carry "recorded at ... simulated
time" from the frozen checkpoints (learners advance the clock between
trials), and a progress line counts recorded trials of twelve. Heat
cues moved to a muted brick tone and captioned as symbolic, so no
aluminium change reads as orange iron rust; copper is a distinct
metallic band. Still pure presentation over recorded domain codes —
responsive and tier-independent. Gates: typecheck clean; **833 unit
tests**; build within budgets (dist 3572.8 KB, dist-single 1794.3 KB,
first-screen 227.7 KB gz). CI run 50652810585 passes (22m4s).

## 2026-12-20 — Exp4 educational flow completed: observation item, damaged-liner extension, panel inspection (PR #35)

The explanation sequence gains a pure-observation first item (the bare
sample in vinegar dulled slightly) separated from inferred oxide
dissolution and hydrogen, completing the observation → mechanism →
application flow ahead of passivation-vs-polymer, amphoteric attack,
hydrogen interpretation, liner-remains, copper-not-rust, the pH caution
and the fictional-panel choice. A scratched-liner (damaged) sample ships
as a clearly labelled model extension — distinct domain codes, bench
notes and def assumptions keep guide observations (lined/bare) separate;
attack localizes at the break and the film renders segmented. A
fictional panel-inspection strip reads each spot's recorded water-trial
evidence (intact / scratched / bare edge) as a transfer model with no
structural safety claim. Trial progress now counts 18 combinations.
New Chromium-scoped `exp4-journey` e2e drives prediction → vigorous bare
trial → cross-section → ten-item explanation → lined-shielded retry →
inspection evidence → notebook → teacher lesson (the lessons section
only renders inside the has-classes teacher branch, so the journey
creates a class first). Lesson plan and science-sources Topic 8 updated
for extension separation. Gates: typecheck clean; **833 unit tests**;
build within budgets (dist 3586.2 KB, dist-single 1801.0 KB,
first-screen 228.8 KB gz). CI run 50673872857 passes (21m53s).

## 2026-12-20 — Town connected to the core labs; shipyard protection challenge (PR #36)

The coastal town gains a lab log (under the Places list on desktop, plainly
visible under the phone cards): the three core labs — Corrosion Exposure,
Fruit Juice Objective, Poly Coat — linked directly with the catalogue's own
town-context lines, each marked from the recorded lab session (phase
"complete" in the saved checkpoint) or "not tested yet". Nothing is gated:
labs, missions and the challenge stay open regardless of ticks. At the
shipyard, Engineer Ama's card offers an optional town challenge
(`#/challenge/shipyard-anode`): a labelled fictional decision model with
short skippable Ama dialogue, a contextual problem (steel hull, copper
propeller fitting, shared seawater, rust already creeping), three
protection plans, a justification choice, and a modelled outcome diagram
(zinc block wasting in place of the steel; rust spreading under paint over
rust; steel rusting faster beside added copper). No rates, sizes or costs;
no stars or XP. Completion (plan + reason both fitting the model) records
separately from labs and missions; back in town the shipyard draws its zinc
block and Ama reports the protection — while the rust level, mission status
and restored count stay untouched, because protection never un-rusts steel.
Sourcing: science-sources Topics 1/4/5 orderings, qualitative only. New
domain, persistence and townState tests plus a Chromium-scoped
`town-challenge` journey. Gates: typecheck clean; **846 unit tests**; build
within budgets (dist 3620.7 KB, dist-single 1818.3 KB, first-screen 233.8 KB gz).
CI run 50701263814 passes (23m31s).

## 2026-12-20 — Pre-extension audit of the three required labs (Exp 3, 1, 4); availability honesty; review pack (PR #37)

Full review of the three required official labs as separate complete
investigations: source mapping (every variable, channel, prediction and
explanation item traces to the cKit guide or science-sources topic;
provenance test-pinned), conditions/controls (Exp1 four media × early/late
checkpoints; Exp3 strips/clips/leads/glass/Cu–Cu true zero; Exp4 3 surfaces
× 6 environments with the damaged extension labelled and separated),
terminology, domain transitions (prediction locked before run, observations
freeze at run, completion only via explanation, first-try evidence kept),
assessment (per-distractor misconception feedback in Exp1/Exp3; Exp4
choice-in both-strong grading), persistence (autosave, strict checkpoint
validation, damaged-restart), and independence from network/3D (no network
references in lab code; Exp1/Exp4 benches are always 2D SVG, Exp3's bench
falls back from probed-WebGL 3D to the identical 2D bench). Direct links,
unknown-id pages, student-profile sessions, and the town lab log all route
to the same domain. Two blockers fixed: (1) availability honesty — Exp1/Exp4
still claimed "specialist bench in design" though their benches shipped,
Exp2/5/6 claimed "planned" though completable, and the student hub hid
every bench-less lab behind "Upcoming" with no link at all; catalogue gains
a verified `lab-ready` status with truthful lines (ready set pinned to
Exp1/3/4 by test), landing keys its ready presentation on it, and the hub
now links every lab with its real availability. (2) Teacher-pipeline test
gap — service tests now drive Exp1 and Exp4 sessions end-to-end (first-try
correct; wrong prediction + reflection) alongside Exp3, and contracts
round-trip carries a poly-coat record. Educator/AMPP review pack prepared
at docs/educator-review-checklist.md with per-item observation/source
traceability; the review is *requested, not received* — no review is
claimed. Flagged placeholders in simulation.ts feed the mission bench only
(provenance test proves no lab reading is placeholder-sourced). Gates:
typecheck clean; **849 unit tests**; build within budgets (dist 3621.3 KB,
dist-single 1818.6 KB, first-screen 233.9 KB gz). Availability recorded:
Exp1/3/4 complete; Exp2/5/6 basic labs openable, specialist benches planned.
CI run 50707103631 passes (23m42s).

**Teacher workspace evidence, previews and printable lessons.** The result
schema gains two additive v1 fields — the learner's first prediction choice
and the explanation items missed on the first try — validated against the
experiment definition (known choice, known/unique item ids, consistency with
`explanationFirstTryAll`); older files still import and land in honest
"not recorded" buckets. The teacher dashboard now aggregates imported lab
evidence per experiment (completion, first-prediction grades and choices,
first-try explanation outcomes, per-item first-try misses, reflections) as
accessible tables with captions, next to the per-learner rows. Class setup
gains lab previews (question, prediction choices, setup/observation/
explanation counts, model assumptions, link to the real lab) and shows each
mission's quiz questions where assignments are chosen — quiz items travel
with their mission in the existing pack schema. Lesson plans now include
their standards alignment and print as a clean handout (objectives, steps,
safety, standards, model limitations, virtual-lab footer) via a print-only
portal that shows nothing else on paper. Empty-state copy covers "no results
imported yet"; pack/result duplicate, conflict, wrong-type, newer-version
and damaged states were already surfaced and remain. The sample dashboard
stays clearly labelled sample data. No database, login, email or remote
sync was added — the dashboard still shows imported files only. Gates:
typecheck clean; **854 unit tests**; build within budgets (dist 3648.9 KB,
dist-single 1832.5 KB, first-screen 236.8 KB gz). CI run 50715330693 passes.

**Teacher core gate for Exp1/Exp3/Exp4.** Lesson plans are now fully typed
(audience, pacing estimate, apparatus overview, virtual sequence,
observation/example data, misconceptions, discussion prompts,
quiz/assessment, supervised-lab safety note, standards, source trace),
each traced to its cKit guide pages and `docs/science-sources.md` section,
rendered in the teacher workspace and in the printable handout. Mission
quiz evidence joins lab evidence in result files as additive v1 fields
(`quizCompleted`, `quizFirstTryAll`, `quizFirstTryMisses`) derived from the
saved checkpoint (current v2 and legacy v1), validated on import, and
summarised with first-try miss patterns on the dashboard; older files
without the fields still import. A new Chromium e2e gate
(`e2e/teacher-core-gate.spec.ts`) proves the full exchange across three
fresh browser contexts — teacher exports a pack, a fresh offline student
imports it, completes the assigned mission quiz steps and all three core
labs on the forced 2D bench, exports results, and a fresh offline teacher
device verifies PIN lock/unlock (local mode separation, not security),
duplicate pack/result refusal, corrupted and newer-version rejection,
empty-state copy, printable handout isolation, and an accurate dashboard
(mission row, quiz summary/patterns, Exp1/Exp3/Exp4 evidence) with an axe
pass. Legacy classroom v1 files, mission checkpoint v1→v2 upgrades and the
separate `.rustcoast` backup migrations (v1/v2→v3) are preserved and
covered by existing suites; `docs/teacher-core-gate.md` records coverage
and limitations. Gates: typecheck clean; **862 unit tests**; build within
budgets (dist 3681.5 KB, dist-single 1848.7 KB, first-screen 244.9 KB gz).

**Experiment 2 (Mr. Copper and Miss Sulfate) official implementation.** The
workshop displacement lab is now a complete official lab (catalogue status
`lab-ready`, "Complete lab · specialist bench ready"), built after the
three-lab teacher core gate passed. Six virtual specimen trials in blue
copper sulfate (Mg, Al, Zn, Fe, Sn, Pb) reproduce the cKit guide's example
observations (teacher guide pp. 9–16): Mg rapid with bubbles and a reddish
copper deposit; Al delayed behind its oxide film, then depositing copper as
the blue fades; Zn dark/red deposit; Fe reddish copper deposit (explicitly
not rust); Sn slow, subtle and cloudy; Pb little visible change in the guide
interval. The domain emits one observation code per metal (`deriveDisplacement`
in `src/sim/experiment.ts`); prediction grading keeps the guide's three
outcome categories. A specialist bench (`DisplacementBench` +
`displacementView`) draws the six beakers from recorded evidence only —
deposit colour, bubbles, faded blue, cloudiness — and serves as the specimen
radio control during setup. The explanation/assessment grew from two items
to eight: displacement mechanism (specimen oxidised, copper ions reduced),
blue-fade evidence, aluminium passivation versus intrinsic activity, deposit
identity, the Sn/Pb near-copper boundary, the Mg→Al→Zn→Fe→Sn→Pb→Cu order
sequence, and an explicit limit item refusing to derive seawater anode
choices from this beaker order. Intrinsic activity, observed rate and
passivation are kept separate throughout; no times, rates, quantities or
preparation procedure are modelled anywhere. A typed lesson plan (no linked
mission — `missionId` is now optional) traces to pp. 9–16 and
`docs/science-sources.md` §9. Unit tests cover all six trials' derivations,
per-specimen prediction grading, the full Mg session to completion, and the
bench trait mapping; a new Chromium e2e journey (`e2e/exp2-journey.spec.ts`)
proves the Mg loop plus a Pb second trial with evidence retained. Gates:
typecheck clean; **871 unit tests**; build within budgets (dist 3729.5 KB,
dist-single 1872.8 KB, first-screen 249.4 KB gz).

**Experiment 2 bench upgrade: patterned copper visuals, oxide film, comparison strip, schematics.**
The displacement bench now draws deposits as patterned copper — diagonal
hatch for copper, cross-hatch for zinc's dark coat — with text chips and a
legend (patterns, not colour alone), and never as rust flecks: iron's reddish
coat is labelled and drawn as deposited copper. Aluminium carries its
striped oxide-film band (intact before its trial, breached in its recorded
delayed-start outcome with the blue faded). A comparison strip reads the
guide activity order from the definition's own sequence item
(Mg → Al → Zn → Fe → Sn → Pb, plus the Cu no-displacement reference) and tags
each metal with its recorded chips. Two optional, always-text-accompanied
static diagrams were added in the corrosion-diagram pattern: an oxide-film
cross-section schematic (solution | film | aluminium) and an electron-handover
diagram (oxidation = specimen dissolves; reduction = copper deposits). All
visuals remain driven by recorded domain codes — no hardcoded outcomes, no
fake progress; predictions, evidence recording, the eight-item quiz and the
teacher result flow (now unit-tested for Exp2: correct prediction, one
first-try miss recorded) are unchanged. E2E: journey asserts chips, legend,
comparison strip and the redox toggle; labframe gains Al/Zn/Sn visual tests
(film states, dark deposit, cloudy-with-no-deposit). The schematics await
educator review (issue #38, requested not received) before being treated as
reviewed teaching material. Gates: typecheck clean; **876 unit tests**; build
within budgets (dist 3758.0 KB, dist-single 1887.2 KB, first-screen 250.2 KB gz).

**Experiment 6 official implementation: Silver Pennies electroplating lab.**
Exp6 is now a complete guide-verified lab (cKit teacher guide pp. 33–38) with
a specialist plating bench. The virtual setup is fixed — copper penny, zinc
electrode, electrolyte, external battery — and the learner chooses the circuit
arrangement (correct polarity: zinc anode (+) / penny cathode (−); reversed;
no power; incomplete circuit) plus a powered duration recorded in simulated
minutes. The domain derives two qualitative channels: whether a zinc coating
is expected on the penny (with explicit anode/cathode roles) and the penny's
recorded appearance (bright zinc coating with possible hydrogen bubbles;
duller after the prolonged virtual run; uncoated for every control). Duration
bands are labelled app comparison checkpoints — never guide times, rates or
measured thickness — and no electrolyte/battery recipe appears anywhere. The
eight-item explanation covers polarity, cathode reduction, anode oxidation,
external drive versus spontaneous galvanic action, the three controls,
zinc-not-silver identity, duration limits and hydrogen bubbles. The bench
draws only recorded evidence (hatched bright / speckled duller zinc over a
copper penny, polarity labels, possible-bubble cue) with an optional static
plating diagram; a stray-current extension is deliberately deferred. A typed
teacher lesson plan, catalogue `lab-ready`, deterministic
polarity/control/time domain tests, a teacher-result export test, a
Chromium-scoped journey and cross-browser labframe visual tests are included.
Educator review remains requested, not received (issue #38). Gates: typecheck
clean; **895 unit tests**; build within budgets (dist 3831.9 KB, dist-single
1924.3 KB, first-screen 255.8 KB gz).

**Exp6 close-up tactile bench upgrade.** The specialist bench is now a
close-up plating bench driven by the verified simulation state: learners place
the labelled positive and negative leads (accessible radio targets, a source
toggle, or tapping/keyboard-focusing an electrode) and the placement maps
deterministically onto the existing `circuitMode` variable — correct, reversed,
no-power and incomplete outcomes, appearance codes and assessment are unchanged.
Invalid placements (a lead left unconnected, both leads on one electrode,
source off) announce why they prevent the intended coating. The penny close-up
shows zinc coverage/finish texture derived only from the recorded band
(brief = patchy, standard/prolonged = broad bright/duller) over a visible
copper rim, with a companion zinc-sample close-up; the optional diagram is now
an atomic-level 2D schematic (Zn oxidation at the anode, Zn²⁺ in the electrolyte,
electrons in the wires only, deposition at the cathode). The bench reports
through the shared render-quality decision as the flat 2D equivalent, so
forced-2D/WebGL-unavailable rendering shows the identical outcome; e2e covers
keyboard/tap lead placement, invalid feedback, patchy/broad coverage, forced-2D
fallback and offline run + resume. Domain derivations were not touched.

**Experiment 5 official implementation: Quick Silver tarnish-reversal lab.**
Exp5 is now the sixth guide-verified lab (cKit teacher guide pp. 29–32) with a
specialist bench, completing the catalogue: all six experiments are
`lab-ready`. The virtual setup is fixed — tarnished silver item, aluminium
contact, warm electrolyte frame — and the learner chooses the arrangement
(contact; the guide's noncontact control; a clearly labelled dry validity
pair) plus virtual soak checkpoints recorded in simulated minutes. Two
qualitative domain channels derive whether the tarnish should lift and what
the silver looks like after: contact brightens the silver and can darken the
aluminium (tarnish compound reduced back to silver metal at the surface —
never abrasion, never bulk-silver removal, no battery), while the noncontact
and dry controls keep the tarnish for distinct reasons (broken electron path;
no electrolyte path). Time and finish stay qualitative — longer soaks change
no code, and no electrolyte recipe, quantity, temperature or smell prompt
appears anywhere; the safety framing steers valuable/antique/mixed objects to
professional assessment, not generic cleaning advice. Five explanation items
cover the touching path, tarnish reduction, aluminium oxidation, control
interpretation and responsible limits, with an optional atomic-level 2D
diagram (electrons through touching metals, ions in the electrolyte). A typed
teacher lesson plan, catalogue graduation, deterministic
arrangement/control/soak domain tests, a teacher-result export test, a
Chromium-scoped journey and cross-browser labframe visual tests are included.
Educator review remains requested, not received (issue #38).


**Exp5 bench refinement: limited tarnish mask, purposeful path animation,
explicit comparison.** The tarnish is now drawn as small dark speckled mask
patches on the spoon bowl (faint handle speckle): the base silver fill never
changes, and a recorded contact outcome only fades the mask to faint traces
and adds one soft sheen streak — limited reflectance/texture cues, never an
item swap. Aluminium darkening is a distinct animated overlay. Three haloed
electron dots pulse at the foil–silver seam only while the chosen arrangement
completes the touching path (CSS only, disabled under reduced motion; the
noncontact/dry states show a static broken-path mark) — animation marks path
state, never outcome progression, which still comes solely from recorded
domain codes. Once contact and noncontact trials are both recorded, the
bench states the controlled-comparison conclusion from those frozen trials.
The scene SVG carries a text-equivalent description of the drawn state, and
a new offline e2e flow runs the whole Exp5 contact trial offline and checks
the recorded trial survives an offline reload. Teacher-result export and
lesson coverage were already in place and remain green.


**Independent full review of all six shipped official labs (content +
integration).** A criterion-by-criterion audit (official ID/catalogue
honesty, apparatus/conditions/controls, qualitative/example labelling,
mechanism, prediction/explanation keys + feedback, sources, teacher lesson,
import/export, 2D/3D evidence, offline resume, `.rustcoast` restore) is
recorded in `docs/official-labs-review.md` with a PASS/FAIL/NOT TESTED
completion matrix. Verdict: **6/6 labs fully working** on functional
criteria — all six named distinctions verified in code and tests (classroom
activity order kept separate from the seawater galvanic series; copper
deposition never labelled rust; Exp3 teaches potential difference with
essentially no current and no current channel anywhere; aluminium oxide
film taught distinctly from the polymer liner; Exp6 deposits zinc, never
silver; Exp5 reduction distinguished from abrasion/bulk removal). Gates this
review: typecheck clean, 917 unit tests, build budgets OK, labframe e2e 24
passed, six journeys 8 passed (Exp3 on both 2D and 3D bench tiers), and
data/classroom/teacher-gate/offline/webgl-fallback/hub/notebook 25 passed —
plus direct forced-static vs interactive runs showing identical recorded
evidence (Exp5/Exp6) and a post-trial `.rustcoast` inspection confirming
profiles/progress/classes/results restore while device-local session
checkpoints stay out of backups by documented design (same-device resume
unaffected). **Educator gate remains FAIL (0/6 approved):** issue #38 has
zero comments and the review checklist stands at 68 unchecked / 0 checked —
no educator feedback has been received, and no lab is described as
educator-approved. No functional blockers were found, so no catalogue label
changes; NOT TESTED locally remains Firefox/WebKit (CI covers them), Edge,
real-device touch and real screen readers.


**Design-system polish pass: typography/spacing, affordances, careers, opt-in sound.**
Before/after screenshots (landing, town, hub, lab, teacher, data; desktop +
phone) drove small, targeted fixes rather than a redesign: landing hero
headline rebalanced (no one-word widow line at desktop widths); hub plate
scene capped so recent investigations enter the first viewport; lab stage
pills for future stages now read as locked (dashed, quiet fill, still real
buttons that explain what is needed) and all stage targets measure 44px;
Your-data actions grouped with a modelled file-picker button (real input
kept keyboard/screen-reader reachable with a :has() focus ring), error
messages now carry a distinct error tone, and the build version renders as
a readable date instead of a raw ISO timestamp. Career connections expanded
from the single marine-engineer card to five sourced roles (science-sources
§6: marine engineer, corrosion engineer, materials engineer, coatings
inspector, cathodic-protection technician) with three new fictional mentors
(Kofi, Kwabena, Abena alongside Kojo and Engineer Ama) — plain-language
descriptions of the real work, pathways paraphrased from the cited sources,
**no pay figures and no invented qualifications**. Cards are tied to context
(mission payoff, plus the matching lab's completion panel; Exp5 deliberately
has none rather than invent a conservation role) and are skippable: hiding a
card is remembered on the device (`src/ui/careerDismiss.ts`, unit-tested;
verified by keyboard-operable dismiss that persists across reload, with
focus moved sensibly). Sound is now opt-in: with no saved choice the game
starts muted (top-bar toggle labelled by state, saved choice still wins) —
cues remain local WebAudio synth over text that already carries the same
information, no music/voice/video. Keyboard/touch behaviour was exercised
directly (locked-stage Space activation speaks guidance; tap targets
measured ≥44px; focus rings captured). Gates: typecheck clean, 919 unit
tests (81 files), build budgets OK, e2e Chromium — landing/hub/data/
notebook/classroom/teacher-gate 23 passed, Exp2/Exp5 journeys + Exp5 bench
matrix 6 passed, shipyard 63 passed (incl. career-card axe and keyboard-only
journey). Educator review remains requested, not received (issue #38); the
new career wording is part of that pending review.

**PWA audit and hardening (this change).** Verified on the production build
served over a secure-context origin (localhost preview; Chromium
158.0.8127.0, headless) with a controllable proxy able to slow or sever
real network traffic — page-level throttling cannot reach service-worker
fetches. Results: precache is 28 unique entries / 1,960 KiB (all routes'
chunks, 3 self-hosted woff2 fonts, three.js chunks, icons), zero
third-party requests in every scenario; first-screen transfer ~499 KB.
Clean first visit now truthfully reports "ready to open offline" once the
worker activates (previously the controller-based signal said "not ready"
for the whole first visit). Slow-network visit shows a Preparing state,
then ready. A severed mid-precache install reports failure with a Try
again action (unregister + reload) rather than false success — the hook
now holds the registration object itself, because Chromium deletes a
failed first-install registration before a poll can notice. Airplane-mode
deep links plus hard reloads pass for town, student hub, labs 1/5/6,
teacher, data and mission; offline lab completion, teacher pack/results
exchange, backup/restore and the version-upgrade prompt pass in e2e
(offline/data/classroom/teacher-gate 13, landing/town/diorama/labframe
106, full Chromium PWA suite incl. update 193). Fixes shipped: truthful
readiness states in `useSwReadiness`; precache manifest deduped (icons were
listed twice); PNG 192/512 manifest icons added (SVG-only before);
`theme-color` meta; styled update banner (previously unstyled); and
chunk-load fallbacks — a lazy chunk that never arrives now degrades to
the 2D illustration / flat town map / a plain reload message instead of
blanking the app. IndexedDB (`rust-coast`) verified untouched by worker
upgrade and by the retry unregister+reload. Unit: 923 tests (82 files).

**Portable single-file (`file://`) verification (this change).** The
`dist-single/rust-coast.html` artifact (2,042,838 bytes ≈ 1.95 MB, under
the 5 MB budget) was copied alone to a fresh directory and opened directly
via `file://` in Chromium 158.0.8127.0 with all http(s) blocked: exactly
one request (the file itself), all 14 routes render, fonts/icons/science
content embedded, no workers/models/external chunks. Experiment 5 was
completed in both supported renderers (interactive presentation; static
presentation with WebGL unavailable + 2d tier, town flat-map fallback),
a `.rustcoast` backup was restored into a fresh context, and the full
teacher exchange ran across contexts (pack → student → results →
dashboard). Chromium `file://` keeps localStorage/IndexedDB per profile
(progress survives reloads); service workers are unavailable there, so
the landing now shows a truthful "portable copy" readiness line with a
pointer to progress backups instead of the misleading visit-once-online
copy. Firefox/Safari `file://` were not testable in this environment;
`docs/storage.md` now records the per-browser caveat, the rule never to
promise automatic persistence from the file, and exact teacher transfer
steps (app file vs `.rustcoast` data files kept distinct). Gates:
typecheck clean, unit + e2e batches recorded in the PR.

**Performance profile of the production build (this change).** Measured
against `npm run build` via localhost preview (Chromium 158 headless on a
2-core Xeon sandbox, SwiftShader software WebGL — see docs/performance.md
for the full table, methodology and caveats). Budgets all pass:
first-screen JS 264 KB gz / 500 KB, dist 3,992 KB and standalone
1,995 KB / 5 MB, precache 28 entries. Cold headline ≈ 0.26–0.31 s
localhost, SW active ≈ 0.65–0.96 s after load (7.2 s through a 125 KB/s
proxy); simulated-phone headline 2,241 ms (simulation, not hardware).
Town 3D runs at 7.5 fps in SwiftShader vs 60 for 2D/bench scenes —
relative evidence only; real-GPU rates unresolved. One measured fix:
the town diorama burned 100.3% of a core idle under reduced motion; it
now renders on demand there (0.8% after, pan still responsive), matching
the landing miniature. Bench3D already renders on demand; Materials3D
mid-scene cost was not measurable headless and was left alone. DPR caps
verified by probe (DSF 3 → ratio 2.0); no heap growth across repeated
scene transitions. Unit 924/82; diorama/town/webgl e2e 65 passed.
measured scene transitions. Unit 924/82; diorama/town/webgl e2e 65 passed.

Accessibility audit 2026-12-22 (docs/accessibility.md): axe sweep
(wcag2a/2aa/21a/21aa/22aa) over 14 routes × 1440/1024/768/360 plus
320px reflow, keyboard walks, target-size and live-region checks in
headless Chromium — no real phone/tablet or screen reader available,
so no full-conformance claim is made. Four real defects fixed with
regression tests (e2e/accessibility.spec.ts): Exp6 bench SVG carried
interactive electrodes inside role="img" (now role="group", names
include the visible Zn/Cu text); confirmation panels (Data restore/
clear, landing load, student/teacher imports) let Tab escape and
ignored Escape (shared confirmTrap handler, focus return verified);
standalone back/Places/Lab-log links were 20px tall (now ≥28px);
Exp3 bench overflowed at 320px (stage max-width + smaller min-height
on narrow screens). After: axe clean everywhere swept, no 320px
overflow, Escape returns focus to the opening control. Unit 924/82;
affected e2e 97 passed; single-file 9 passed; build budgets green.

Privacy/security/rights audit 2026-12-22 (docs/privacy-security-audit.md):
static review of all file-validation, import and storage code plus
dependency/licence inventory and built-output scans. The app makes no
network requests of its own (zero fetch/XHR/beacon in src; careers
links are click-only anchors), has no backend, telemetry or secrets,
and no student data is committed (demo dashboard uses fictional cast
nicknames; git history clean). Backups, class packs and results all
validate strictly (size caps, per-field checks, allowlists, duplicate
rejection, transactional restore); FNV-1a checksums are integrity
only, documented as such; teacher PIN is a 4-digit unsalted-SHA-256
convenience lock and the UI copy already says it is not account
security. Fixes: backup-restore handlers now refuse oversized files
before reading them into memory (classroom handlers already did) with
e2e regression tests; unused zustand dependency removed; CREDITS.md
completed (Dexie Apache-2.0 et al.) and a root MIT LICENSE added.
Flagged for confirmation, not silently changed: no licence notices
survive minification into built JS, Apache-2.0 vs the stated asset
rule, and 4 moderate build-time advisories (glob/minimatch via
workbox-build). Unit 924/82; affected e2e 21 passed; build green.

Independent educational product review 2026-12-22
(docs/educational-review.md): adversarial review against the contest
criteria, with every claim tagged verified behaviour, judgement or
untested assumption. Chemistry sourcing and misconception-level
feedback verified strong in source and in live walks (Exp1/2/5/6,
learner recorder, notebook, full teacher-pack/results chain in fresh
contexts). Findings: Exp6's preset selector duplicates and bypasses
its lead-wiring interaction; Exp1 couples prediction to vessel choice;
learner notebook provenance leaks "(proposal §6)" jargon; hub profile
drops on plain #/student navigation; assignment edits don't prompt
pack re-export. Blockers are gates, not code: no human educator
review exists (issue #38 unanswered — this review does not substitute
for it), no real-device classroom run, and the offline file-transfer
logistics are unproven. Recommendation: pilot-ready, not
educator-approved; educator playtest checklist included. One fix
applied: "1 result submission received" pluralisation (+unit test).
Cut candidates listed (Exp6 presets, further 3D, in-flow career
links) rather than polished.

Regression matrix 2026-12-22 (docs/regression-matrix.md +
docs/playtest-script.md): full gauntlet on the production build —
typecheck PASS, Vitest 925/82 PASS, build budgets PASS (precache 28,
dist 3994.7 KB, single-file 2,044,039 B), Playwright pwa-chromium
198/198 + single-chromium 9/9 + pwa-update 199 PASS, standalone axe
sweep 83 ok / 0 violations / 0 reflow failures, zero foreign network
requests asserted suite-wide. Per-lab matrix (prediction, trials/
controls, recording, assessment, reset/resume, quality tiers,
offline completion) PASS for Exp1-6 with two coverage gaps closed by
new tests: Exp2/Exp6 full offline completion and the learner
observation recorder e2e (first version exposed the async-save race
the offline spec already polls for; test fixed, product behaviour
verified). No product failures found; no test weakened. Written but
NOT performed: the human student+teacher playtest script — automated
passes are recorded as such, with browser/device/commit/artifact
pinned in the matrix; Firefox/WebKit, real devices and screen
readers remain not tested locally.
CI on the matrix PR exposed a pre-existing teacher-core-gate flake:
transient "Loading saved classes" placeholders in StudentScreen also
carried role=status, so an unscoped status assertion strict-matched
three live regions on a slow runner. Fixed properly, not by retry:
loading placeholders no longer use the status role (product), and the
gate assertion is scoped to the real status line with identical
expected text. Gate/student-hub/classroom re-run green.

Feature freeze 2026-12-22: no new features; release hardening only.
Reference audit before removal: missionDraft.ts (pre-guide design-only
shapes, imported only by its own test) and that test removed;
workbox-window direct devDependency removed (vite-plugin-pwa depends
on it itself; built chunk verified still emitted, precache unchanged
at 28 entries). Everything else checked and kept with reasons:
validate.ts (content-validation test support), style guide (dev-only,
excluded from builds and asserted by e2e), sim barrel index (imported
by mission UI), perf probe scripts. No TODO/FIXME/console/debugger in
src; internal PLACEHOLDER-flagged modelling values (dry-air rates
etc.) verified not user-visible as placeholder text — lab provenance
panels show only sourced/derived values. Reproducibility confirmed:
.nvmrc=24 + engines >=24 + CI npm ci. README rewritten to the actual
release: six shipped labs, 2D-first renderers with optional 3D tiers
and fallback, PWA preparation/update behaviour, file:// storage
caveats, file-format/PIN/checksum honesty, known limitations
(educator review outstanding in #38). Verification re-run: typecheck,
unit 922/81, build green (dist 3994.6 KB, single-file 2,043,983 B),
single-file + accessibility + data e2e 18 passed, secrets/asset scan
clean. Deployment status recorded only from viewed checks.

Submission preparation 2026-12-22 (docs/submission/): one-page
project summary, teacher guide (offline/PWA + USB setup, student/
teacher file workflow, lesson plans, assessment model, .rustcoast
backup), and an index/evidence doc confirming the kit gates that code
can prove — six of six official labs complete (requirement: three),
teacher module, offline function, full source/design record — with
measured cost/bandwidth (precache 1961.89 KiB/device once; 30-device
class ≈60 MB one-time; USB file 2,043,983 B) under stated assumptions.
Template .docx, team eligibility, participant agreements, AI
disclosure wording and team-repo delivery are owner-confirmation
items (checklist in the index); nothing was submitted externally and
no kit material is in this public repo (no PDFs tracked; citations
only). Bonus claims limited to what shipped (all six labs, shipyard
challenge, careers); Field Scan photo-ID explicitly not claimed (not
in this build); demo video not produced. Also fixed stale landing
copy ("Only the shipyard bench is built today") contradicted by the
six complete-lab cards, verified on the live deployment page.
Educator review (#38) still outstanding; human playtest not yet run.

## 2026-12-22 — V3.1 C01: baseline audit and freeze (no UI or schema changes)

Baseline: `main` at 3acbb7c (V3.1 docs) + 1fabe11 (build fix below).
Machine: macOS (Darwin 27.4), Node 26.3.1, npm 11.16.0, Playwright
Chromium 1259. Firefox and Edge auto-skipped by e2e/browsers.ts
(Firefox does not start on macOS 27; Edge not installed), so local e2e
evidence is Chromium only; CI (ubuntu-latest) remains the Firefox record.

### Commands and measured results

| Command | Result |
|---|---|
| `npm ci` | first try ETIMEDOUT (network); retried with longer fetch timeout, OK |
| `npm run typecheck` | **failed on main** (TS1261/TS2305, case clash) → fixed in 1fabe11 → pass |
| `npm test` | 81 files, 922 passed (before and after the fix); +1 audit file below |
| `npm run build` | **failed on main** (same clash) → pass after 1fabe11 |
| budgets (check-budgets.mjs) | dist/ 3994.5 KB / 5120 KB (includes the 2 MB portable copy); dist-single/rust-coast.html 1996.0 KB / 5120 KB; first-screen JS 264.3 KB gzip / 500 KB; PWA precache 28 entries, 1961.84 KiB |
| `npx playwright test` | 211 passed, 0 failed, 5.5 min (201 pwa-chromium, 9 single-chromium, 1 pwa-update) |

Historical figures in proposal §2.2 (557 unit / 142 e2e / ~875 KB / 165.6 KB
gzip) are superseded by the numbers above. The main index chunk is 898.6 KB
raw / 273.1 KB gzip (Vite warns >500 kB raw); within budget but it is the
first-screen cost to watch in C10.

**Build fix (1fabe11).** `src/ui/diorama/DioramaScene.tsx` and
`dioramaScene.ts` differed only by case + extension. On a case-insensitive
disk (macOS default) `import '…/DioramaScene'` resolved to the `.ts` file, so
main could not typecheck or build on the owner's Mac while Linux CI passed.
Renamed `dioramaScene(.test).ts` → `dioramaBuild(.test).ts`; no behaviour change.

### Exp1 incomplete-yet-complete: reproduced — rule defect, not legacy state

`src/sim/exp1CompletionAudit.test.ts` drives the real Exp1 def through the real
reducer. One container (water) at 15 simulated minutes, prediction, all
explanation items answered → `phase: 'complete'` and a non-null
`completionSummary`, with the 24 h channel `unavailable: too-early` and three
containers never set up. Worse: 0 simulated minutes (every observation
`unavailable`) also completes. Cause: `next()`/`answerExplain()` in
src/sim/experiment.ts complete a session after the first trial + explanation;
no experiment-specific coverage of conditions or checkpoints exists anywhere
(domain, LabFrame, classroom service — teacher `completed: summary !== null`).
Legacy restore cannot forge completion (fromSessionCheckpoint rejects
`complete` without `explainDone`), so stored data is a symptom, not the cause.
The same generic rule applies to all six labs; C04 must audit each.
The two `it.fails` tests state the correct expectation and will turn red when
C04 lands — remove `.fails` then.

Source gap for C04 (owner/educator to confirm against the guide; kit PDFs are
correctly not in the repo): the def records "early (≥15 min)" + "24 h" looks;
V3.1 asks for initial + 5 min + 15–20 min with 24 h optional. Neither initial
nor 5-minute looks exist in code today. Not changed here.

### Route → domain map (as built)

| Route | Screen | Domain / identity | Scope | Progress source |
|---|---|---|---|---|
| `#/` | LandingScreen | — | — | — |
| `#/explore` | TownScreen (2D iso + lazy 3D diorama) | 5 legacy structures: shipyard, bridge, pipeline, pier, market | always `explore` | legacy mission stars; "0 of 3 restored" |
| `#/mission/shipyard` | MissionScreen (legacy galvanic bench) | legacy mission `shipyard` | explore or `student:*` | Dexie `progress` (backed up) |
| `#/mission/bridge`, `/pipeline` | BeingBuiltScreen | "playable" but no mission → "This mission is being built" | — | dead end |
| `#/mission/pier`, `/market` | BeingBuiltScreen | "Coming soon" | — | dead end |
| `#/challenge/shipyard-anode` | ChallengeScreen | optional town decision | **unscoped** key `townChallenge:<id>` | meta (not backed up) |
| `#/experiment/<id>` | ExperimentScreen → LabFrame + specialist bench | six official IDs: corrosion-exposure, mr-copper-miss-sulfate, fruit-juice-objective, poly-coat, quick-silver, silver-pennies | explore or `student:*` | meta `experimentSession:<profile>:<id>` (**not backed up**) |
| `#/notebook/<missionId>` | NotebookScreen | legacy mission notebook only | explore or `student:*` | mission progress |
| `#/student[?profile&section]` | StudentScreen hub | catalogue of six + recent + evidence | `student:*` | sessions + progress |
| `#/teacher` | TeacherScreen | classes, lesson plans, result import | PIN-gated | `classes`, `results` |
| `#/data` | DataScreen | .rustcoast save/load, clear | device | all four data tables |

Town ↔ official labs: only a focus-revealed "lab log" linking Exp 3/1/4 in the
`explore` scope. Catalogue Exp3 `benchHref` still points at the legacy
`#/mission/shipyard` (second bench for the same investigation). Catalogue town
links disagree with the V3.1 registry for Exp1 ("shipyard and bridge", not
harbour) and Exp5 ("market", not restoration studio). No materials workshop,
restoration studio or plating facility exists in the town.

### Storage and exchange inventory

- Dexie `rust-coast` v1→v2→v3: tables profiles, progress, classes, results, meta.
  No task table; no field-observation table.
- `.rustcoast` (`rust-coast-backup`, schemaVersion 3, checksum; v1/v2 migrate):
  carries profiles/progress/classes/results only. **Official lab sessions and
  town challenges (meta) are excluded by design** — restoring on device B loses
  all six-lab evidence. Gap for C03/C09 (proposal §7.3 cross-device resume).
- Class pack `rust-coast-class-pack` v1 and results `rust-coast-student-results`
  v1 (teacher exchange does read lab sessions).
- Render tiers: `2d | lite3d | standard | high` (src/ui/render/quality.ts),
  default standard, context-loss fallback to 2D.

### Field Scan, Ama, tasks

- **Field Scan: not implemented** (no code, route or storage). Proposal §2.2
  says it is presented today; that statement is inaccurate for this baseline.
- **Ama: fixed town dialogue only** ("Engineer Ama", src/content/strings.ts +
  townState mentorLine keyed to legacy structures). No event-driven hint rules.
- **Task contract: none exists** (no task types, IDs or predicates). C16 starts
  from scratch on top of sessions/progress; nothing reusable beyond
  `completionSummary` (which is itself defective, see above).
- Stack note: zustand was removed (972c374); CLAUDE.md/AGENTS.md still list it.

### First-time student comprehension (V3.1 audit; screenshots in docs/audit/c01-screens/, 1440×900 and 390×844, no page errors)

- Goal/action: town says "Start at the shipyard" → legacy mission, not an
  official lab; stars and "0 of 3 restored" are a second progress system.
- Lab first screen stacks title, question, three tools and five phase chips
  above the apparatus; on 390 px the bench starts below the fold.
- **Default spoilers:** Exp2 setup shows a numbered "Guide activity order …
  most reactive first: 1 Mg, 2 Al, 3 Zn, 4 Fe, 5 Sn, 6 Pb" block and the
  specimen picker in that order before any prediction; the always-visible
  notebook aside lists `def.sources`, which for Exp2 spells out every metal's
  expected outcome (Exp1's panel names only checkpoint times, not outcomes).
- Exp1 requires "Try again" (a new attempt that resets apparatus) to compare
  the next liquid — the forced reset C04 must remove.
- Apparatus is card-like (selectable tiles with captions) rather than tactile.
- No answer-choice shuffling exists; choices render in authored order.
- Teammate proposals (Atomic Zoom, dance analogy, 40-question bank) are not in
  the repo (correct for a public repo) and so are unreviewed: gap until the
  owner supplies reviewed excerpts.
- `docs/submission/` claims "six of six official labs complete"; with the
  completion defect above that is not yet backed by a validator. Revisit after
  C04 before any submission.

### Test matrix (what exists vs what V3.1 needs)

| Area | Existing coverage | Missing (owner prompt) |
|---|---|---|
| Domain per-lab rules | 922 unit incl. derivations for all six | per-ID completion validator, multi-condition/checkpoint coverage (C04) |
| Canonical identity | router tests; separate mission/experiment routes | one resolver; same attempt from town/catalogue/assignment/Scan (C02) |
| Storage | v1→v3 backup + Dexie migrations, checksum, size cap | sessions in backup; legacy mission → official evidence policy (C03) |
| Class isolation | profile-keyed sessions; class pack/results v1 | town challenge scope; task scope (C02/C16) |
| Tasks | none | contract, idempotence, import, parity with validator (C16) |
| Spoilers / progressive reveal | none | default-view no-spoiler e2e per lab (C06/C07) |
| E2E journeys | 211 Chromium (six labs, teacher gate, offline, single-file) | first-time learner, hub objective, Firefox locally |

### Reversible integration plan (order unchanged from the playbook)

1. C02: typed location→official-ID registry in src/content; one resolver used by
   town, catalogue, student hub, teacher assignment; retarget Exp3 catalogue
   away from the legacy mission; scope town challenge by profile. Legacy
   routes stay reachable for history.
2. C03: add official sessions to `.rustcoast` (schema v4, v1–v3 still import);
   keep legacy shipyard records labelled, never promoted to Exp3 completion.
3. C04: per-ID validator next to the domain (attempted/completed/mastered),
   used by LabFrame, notebook, teacher service; Exp1 checkpoint set confirmed
   against the guide first; flip the audit tests.
4. C16: task projection over (2)+(3); no store replacement.
Each step is its own commit with tests; nothing in C01 changed UI or schema.

### Open questions for the owner

1. Exp1 required looks: confirm from the guide whether initial and 5-minute
   observations are required, and whether 24 h stays optional (affects C04).
2. Should restoring a `.rustcoast` on another device carry official lab
   sessions (recommended; needs schema v4)?
3. The uncommitted Firefox first-visit UpdatePrompt fix from branch
   `town-firefox-fix` is stashed (`git stash list`), not on main: keep, port or drop?

## 2026-12-22 — V3.1 C02: canonical investigation registry and one route resolver (commit c515519)

Done:
- `src/content/investigations.ts`: the six official IDs, the location
  registry (harbour → 1 … plating facility → 6) and the classification of
  old town structures (shipyard = legacy mission kept for history; bridge,
  pipeline, pier, market = scenery that points at an official ID only as
  context).
- `src/app/investigationRoute.ts`: one pure resolver. Every entry (landing,
  town lab log, student hub, teacher preview, challenge; assignment and
  Field Scan reserved) opens `#/experiment/<id>?profile=…&from=<origin>`,
  i.e. the same session key `experimentSession:<scope>:<id>`. Resume is the
  default; the `from` value only chooses the "Back to …" link.
- Exp3 catalogue no longer opens the legacy shipyard mission; it opens the
  official lab. Class students still reach an assigned shipyard mission
  from a new "Assigned by your teacher" list.
- Tests: registry/cross-reference tests, 12 resolver tests (same attempt
  from every origin, class/explore isolation, no story lock), new
  `e2e/canonical-routes.spec.ts` (start on landing, resume from town and hub
  at the same phase).

Evidence: typecheck 0; unit 938 + 2 expected-fail; build 0 (dist 3996.9 KB,
single 1997.2 KB, first-screen JS 264.5 KB gzip); e2e 212/212 Chromium.

Left for later: town challenge key still unscoped (C05/C08); class packs
can assign only legacy missions (C09); Exp3's completion panel still links
the legacy shipyard mission as its application challenge (needs content
review, C06); landing "Continue" resumes legacy missions only (C05).

## 2026-12-22 — V3.1 C03: official lab sessions in `.rustcoast` backups (file v4)

Done:
- Backup file version 4 (`BACKUP_FILE_VERSION`), migration chain
  1 → 2 → 3 → 4. `data.experimentSessions[]` carries each official lab
  attempt (predictions, observations, explanation answers, phase) per
  learner scope. DB schema unchanged (v3).
- Strict import: official IDs only; `explore` or a profile carried in the
  same file; no duplicates; each checkpoint must pass
  `fromSessionCheckpoint`, so a forged "complete" without evidence is
  rejected. Damaged device sessions are skipped on export. Legacy mission
  progress never becomes lab completion.
- Restore: a v4 file replaces the device's lab sessions; a v1–v3 file
  keeps them. The restore preview (landing and Your data) says which.
- Teacher class packs and student results formats unchanged (v1).
- Tests: `src/data/backupSessions.test.ts` (14: device A → B round trip,
  class isolation, idempotent restore, v3 keeps sessions, rejections,
  checksum). A mutation check (accept-all validator) made 5 fail.

Open questions:
1. C04 Exp1: the repo has the guide's example observations only for
   15–20 min and 24 h. The initial and 5-minute looks are required but have
   no sourced example text, so the bench cannot show sourced visuals for
   them yet. Need the guide's wording, or approval to record those looks
   as learner-entered observations only.
2. The personal `origin` remote has not been pushed since work moved to
   the team repo.

Answers (2026-12-22, owner): the official cKit is now available locally
(private, never committed). Personal `origin` is kept in sync with team
`main` from now on (pushed c097438). Exp1 source finding, cKit Exp. 1
procedure steps 5–7: "Make initial observations", then "after 5 minutes
and again after 15 or 20 minutes"; overnight is optional. The written
example observations still cover only 15–20 min and 24 h. Three photos are
labelled *Initial observations*, *After 10 minutes* and *After 20 minutes*
(no 5-minute photo). C04 must decide how the initial and 5-minute looks
are evidenced without inventing outcomes; the photo captions are the only
source for an initial-look appearance.

## 2026-12-22 — V3.1 A01: shared visual system (done in Claude Code)

The owner asked Claude Code to run the visual refinement itself. A01 is the
first visual prompt in the playbook order and only touches tokens and
presentation, not domain contracts, so it ran ahead of C04/C16 (which stay
next for science and tasks).

Done:
- V3.1 interface palette in `tokens.css`/`palette.ts`: crimson `#C8102E`
  (one primary action and the current objective), warm white `#F8F7F3`
  ground, charcoal `#202326` ink, steel `#A4ADB4`, ocean `#245C7A` links,
  warm sunk `#EFEDE6`. Semantic `--action` is crimson; new `--strong`
  (charcoal filled key), `--link`, `--hud*`, `--shadow-soft`. Every new text
  pair is AA-checked in `contrast.test.ts`.
- Not adopted: proposal oxide `#A4512D`. Measured CIEDE2000 between crimson
  and it is 1.4 in deuteranopia (crimson vs rust 3: 4.7), so it would be
  indistinguishable from the action colour. Material rust keeps the tested
  rust ramp. New test: crimson never appears in scenery or apparatus files
  (mutation-checked: a planted `var(--action)` in sky.css fails it).
- Buttons: filled `coast-btn`/`mission-btn` are charcoal; crimson only on
  `--primary` (one per screen: back up, start profile, notebook resume,
  challenge check, teacher unlock, fix go), `labframe-primary`,
  `landing-btn-primary`, `rc-btn--primary`. Outlines mark what can be
  touched; panels are borderless white surfaces with a soft shadow.
- Lab frame game HUD: a charcoal band holds the title, question and HUD
  tools, with a stage gauge along its bottom edge (done ✓, current warm
  white bar + `aria-current`, later dashed). An objective strip (crimson
  rule) shows what to do now and the live feedback. The evidence notebook is
  the only surface on notebook paper. Narrow screens: segmented
  Bench/Notebook switch, compact tools, the stage track keeps the current
  stage in view horizontally. Class names and DOM order kept for tests.
- Page ground warm white app-wide (decorative blobs removed); links ocean;
  render-quality picker is a 44 px segmented control; headings focused on
  navigation draw no ring (controls still do, including on the dark HUD).
- Dev style guide: new HUD/objective/button sample (design fixture only).

Not done (later prompts): landing still has the A02-era dossier framing
(roman numerals, "Plate I", rust-coloured headline word); the lab evidence
notebook still lists source/assumption sections openly (A07/A09 + C06 should
move them behind an on-demand reference); town/diorama untouched (A04/A05).

Evidence (local, macOS, Chromium): tsc clean; unit 85 files, 953 passed +
2 expected fail; build ok, dist 4011.2 KB / 5120, single 2004.4 KB / 5120,
first-screen JS 265.2 KB gzip / 500; e2e 213/213 (PWA, offline, file://
single, update). The first e2e run found real regressions, fixed before
commit: axe contrast on `labframe-tool` used outside the HUD (now light by
default, ghost style only inside `.labframe-hud`), and a town test pinned
to the old navy ink (now charcoal). Screens checked at 1440×900 and 390×844
with reduced motion; keyboard focus rings verified on the dark HUD.

Firefox first-visit update fix (8d4d812) merged to main after team CI run
51099507228 passed in Chromium, Firefox and Edge (623 e2e passed).

## 2026-12-22 — V3.1 C04: scientific completion rules for all six official labs

Completion is now derived from experiment-specific evidence, not from one
trial plus the explanation (the C01 finding). Requirements are content data
(`completion` on each definition in `src/content/experimentDefs.ts`, with
source and known gaps); `evaluateCompletion` in `src/sim/completion.ts` is
the single validator used by the lab frame, the town tick, teacher results
and backups. Status: not started / attempted / completed / mastered
(mastered = completed with every explanation item right first time).

Audit against the cKit procedures (read locally; no kit file committed):

| Exp | Required for completion | Optional | Gap recorded |
| --- | --- | --- | --- |
| 1 | Four liquids; each: learner note at initial and 5-minute looks, guide observation at 15–20 min | 24 h | No guide example for the initial/5-minute looks: learner notes with "I saw this / Not sure / I could not tell"; empty note allowed only for "could not tell"; the bench shows "no guide picture", never an invented reading |
| 2 | Mg, Al, Zn, Fe, Sn, Pb: reading + learner note | — | — |
| 3 | Cu with Mg, Al, Zn, Fe, Sn, Pb (clips on) + glass control (no reading) | — | Series/LED extensions not modelled |
| 4 | Six solutions (lined or bare) | — | Initial look not separately evidenced |
| 5 | Contact (soak ≥ 1 min) + note; noncontact control | dry pair | — |
| 6 | Correct wiring (≥ 1 min) + note | reversed, no power | — |

Done:
- Domain: checkpoint v5 (optional `apparatus` on trial checkpoints;
  `simulatedMinutes` and `certainty` on notes; v4 loads unchanged). Exp1
  steps through the guide looks with `advanceTime` (forward only); the free
  clock is refused for it. The explanation is asked once per investigation;
  further conditions are new attempts that keep it. Old checkpoints without
  apparatus never count, and a legacy saved `complete` that fails the rule
  reloads in `observe` with all evidence kept (no auto-awarded completion).
- Lab UI: observation checkpoint stepper with the no-reference notice,
  certainty choice on look notes, "Still needed to finish" list,
  "Test the next condition" / "Run another trial" / "Finish the
  investigation", completed vs mastered on the complete panel, notebook
  shows which note and how sure.
- Town lab ticks use the canonical rule (and survive a new attempt after
  finishing). Teacher result export: `completed` from the rule, additive
  `mastered`, first prediction reported while in progress.
- Tests: the C01 bug reproductions are now regression tests
  (`exp1CompletionAudit.test.ts`); new `completion.test.ts` (per-lab
  complete/missing/explanation/mastered, Exp1 looks, legacy demotion);
  backup round trip keeps completed vs in progress and demotes a legacy
  `complete`; town tick test; e2e journeys now finish every required
  condition through the real UI (`e2e/labRun.ts`); the teacher core gate
  exports a deliberately partial Exp1 and checks the dashboard says
  "started, not completed".

Evidence (local, macOS): tsc clean; unit 87 files / 1007 passed; build ok,
dist 4046.0 KB / 5120, single 2021.8 KB / 5120, first-screen JS 268.0 KB
gzip / 500; e2e 213/213 (pwa-chromium, single-chromium, pwa-update; Firefox
and Edge run in team CI). Browser check of the Exp1 checkpoint UI at 1366
and 500 px wide found one copy bug ("look look"), fixed and re-verified.

Next: C16 task contract, then A02.

## 2026-12-22 — V3.1 C16: unified evidence-derived task contract

Contract only. The Tasks view and hub objective are A19 (Arena) and
C05/C08. Audit of existing task state: official lab sessions (canonical
since C04), one application decision (the explore town's shipyard anode
challenge, device-local and not per profile), and no field observations
yet (Field Scan is not built). No new store replaces any of these.

Done:
- `src/content/tasks.ts`: stable typed IDs. Six `official:<experimentId>`
  tasks; three optional field assignments from proposal §3.4 (spot visible
  corrosion, find a protective coating, compare coated and uncoated), each
  with safety text and a tag predicate; and one optional application task
  (`application:shipyard-anode`, linked to Exp3).
- `src/tasks/projection.ts`: a pure projection that is recomputed every
  time and never stored.
  - Official status and the n/6 count come only from `evaluateCompletion`.
  - Field tasks need confirmed observations, in the learner's scope, carrying
    the required tags. Manual descriptions and curated examples count and
    keep their provenance label.
  - Application status follows the recorded decision.
  - Evidence refs are scoped (session key and trial checkpoints, observation
    id with provenance, challenge id).
  - The active objective is a sanitised preference (optional tasks can be
    skipped; official ones cannot), with fallback to the investigation under
    way, then the next not started.
- `src/tasks/fieldObservation.ts`: field observation record v1 contract and
  strict validator. Provenance is `field-photo`, `field-manual` or
  `curated-example`; a photo is optional, referenced by id, and only allowed
  on photo records.
- `src/tasks/view.ts`: typed `TaskListProps`/`TaskCardProps` for A19.
  - Official cards link through the one route resolver.
  - Field cards have no route until Field Scan exists (`href: null`, never
    a dead button).
  - The application card is reachable only in the explore town.
- `src/data/tasks.ts`: scoped loader and the `taskPreference:<scope>`
  record (suggestion only; not in backups). No Dexie schema change.
- No new scores, stars, coins, gates, camera or model requirement.

Tests (34 new):
- Validator parity for all six labs (empty, partial, complete, first-try
  miss).
- Partial Exp1 names the next liquid; a legacy `complete` is not credited.
- Field predicates, provenance labels, unconfirmed observations, scope
  isolation, and the same observation counted once.
- Application status; active objective, skip and fallback.
- Repeated save and double backup restore give the same projection;
  damaged session; preference isolation; preference not in backups.

Build-size investigation recorded in `docs/performance.md`. The entry chunk
is 275 KB gzip, dominated by react-dom and Dexie, with lazy-loading
opportunities for teacher/student screens, lesson plans and experiment
definitions. No recognition model or runtime is in the core bundle.

Also fixed a stale comment in `src/data/experimentSessions.ts`: sessions
have been in backups since C03.

Next: A02 (landing).

## 2026-12-22 — V3.1 A02: landing page as the entrance to the adventure

Visual refinement only. C02 routes, C03 backups, C04 completion and the C16
task contract are unchanged.

What changed:
- Removed the folio bar, Roman numerals, the "Plate I" framing and the
  decorative labels.
- The hero is now a horizon: a short headline ("The harbour is rusting. Find
  out why."), one line of plain copy, crimson **Start investigating** and an
  outlined **Choose an experiment**. The existing 3D island (with its 2D
  fallback) fills the right side and bleeds off the edge. On narrow screens
  the scene sits above the copy.
- **Start/Continue:**
  - Both open the expedition hub (`#/explore`), where the one resume action
    lives. The landing no longer deep-links into legacy town missions.
  - Continue shows when there is mission progress, or when the C16 task
    projection shows any official investigation has started. The projection
    is loaded lazily, so first-screen JS stays small.
- **Lower page:**
  - The six experiments are a plain numbered list, each linking straight to
    its official lab. The numbers are the official experiment IDs.
  - "How an investigation works" has five steps.
  - The teacher entry, Save/Load `.rustcoast`, offline status and the portable
    file are in one band, followed by the footer.
- Header nav: Experiments, For teachers, Your data.
- The 3D/2D toggle is a small pill. The scene caption is still available to
  screen readers.
- The landing page alone resets the browser's default 8 px body margin
  (`body:has(main.landing)`); other screens are unchanged.
- No new assets or dependencies.

Evidence:
- Start's bottom edge measured on the production preview:
  - 1440×900: 552
  - 1366×768: 532
  - 768×1024: 810
  - 390×844: 664
  - 360×740: 646

  No horizontal scroll at any size. A new e2e test checks the four reviewed
  sizes.
- axe (WCAG 2.1 AA) is clean at 1366 and 390.
- Tests: tsc clean; Vitest 1042/1042; Playwright 214/214 (pwa-chromium,
  single-chromium, pwa-update), including offline and file://.
- Budgets:
  - dist 3952.7 KB / 5120
  - single file 1975.2 KB / 5120
  - first-screen JS 254.8 KB gzip / 500 (was 268.0 before A02)

Open for review: the composition is ready for the owner's visual review.
A03 has not started.

## 2026-12-22 — V3.1 A03: unified student shell and navigation

Layout and navigation only. The C02 resolver, C03 backups, C04 completion,
the C16 task contract, teacher tools and storage are unchanged. No new
store, score or dependency.

What changed:
- **Global reset** (`src/styles/reset.css`): border-box sizing, a zero body
  margin (previously every screen except the bar kept the browser's 8 px),
  form controls inherit the interface font, `[hidden]` is honoured. Checked
  on the landing page, shell screens, labs and missions, teacher and print.
  The landing page's own body rule is removed.
- **Student shell** (`src/app/AppShell.tsx`, replaces `TopBar.tsx`): one
  charcoal HUD band, matching the lab HUD.
  - **Places:** Explore (town hub), Tasks and Notebook. Below 48rem they
    become a labelled bottom tab bar, with 44 px+ targets; the page reserves
    room so the bar never covers content.
  - **Field Scan:** has a slot behind `FIELD_SCAN_AVAILABLE` (false). There is
    no dead tab until A15/C08 builds it.
  - **Progress:** "N of 6" now comes from the C16 projection, which reads only
    the canonical C04 validator. The old count of restored legacy town
    missions is gone, so a solved town mission no longer looks like official
    progress.
  - **Objective:** one current objective with one resume action, from the
    same projection.
    - From 75rem it sits inline in the band, with a warm-white action (crimson
      fails 3:1 on charcoal).
    - Below 75rem it is a light row under the band, with a crimson action.
    - Its space is kept while it loads, so the town never shifts.
    - It is not shown on Tasks, which lists the objective itself.
  - **Secondary controls:** Your data and sound.
  - **Teacher workspace:** a plain band with no student HUD. It is entered
    from the landing page; the teacher link is no longer in the student nav.
  - **Labs:** unchanged — one "Back to…" link, no nested header.
- **Learner scope is part of the route:**
  - New `#/tasks?profile=…` route.
  - The Notebook page writes the chosen class learner into its hash, so the
    HUD, objective and Tasks link follow that learner.
  - The town stays the independent learner's.
- **Tasks** (`#/tasks`):
  - The six official investigations, each with its real status, next step and
    one action into the same canonical attempt.
  - New `tasks` origin, so "back" from a lab returns to Tasks.
  - Optional application decisions are listed separately.
  - Field tasks wait for Field Scan.
  - Plain ruled rows; A19 refines this interface.
- **Notebook** (`#/student`):
  - Retitled "Notebook". The duplicate town plate, the experiment catalogue
    (now in Tasks) and the decorative kickers are removed.
  - Saved predictions come first, on notebook paper, the only place that
    surface is used.
  - The legacy mission list is labelled honestly as "Town missions".
  - `?section=experiments` links forward to Tasks.
- **Town:** stops above the phone tab bar. At 1366×768 all five places still
  show without panning, because the objective is inline there.

Evidence:
- Unit and type checks:
  - tsc clean.
  - Vitest 1045/1045, including new router tests for the Tasks route, shell
    scope and the `tasks` lab return.
- Playwright 219/219 (pwa-chromium, single-chromium, pwa-update), including
  offline and file://. New and updated shell tests:
  - Official-only progress (a solved legacy mission stays 0 of 6).
  - Places and order, keyboard order, current place.
  - One objective with one action.
  - Phone tab bar geometry and 44 px targets.
  - Teacher band.
  - axe at 1366×768, 1024×768, 844×390 and 390×844, plus Tasks, Notebook,
    teacher and data pages.
  - Tasks lists six canonical labs with one current objective.
  - Class learner reaches labs through Tasks with its profile.
- Resume state checked by running one real Exp2 trial: the HUD and Tasks
  switch to "Resume investigation — Next: Aluminium". Choosing a setup alone
  does not count as evidence.
- Budgets:
  - dist 3999.1 KB / 5120
  - single file 1998.3 KB / 5120
  - first-screen JS 258.2 KB gzip / 500 (A02: 254.8; the shell is in the main
    chunk, and the task projection loads lazily)

Known, deliberately left for A04/A05:
- The town still shows its legacy welcome ("Start at the shipyard"), star
  signs and "Coming soon" pier/market. The town hub's own objective, hotspots
  and copy are A05.
- The Notebook's legacy layout (cards, class-pack section) is A14/A17
  territory.

Next: owner visual review of A03, then A04.

## 2026-12-22 — A03 CI fix: landing 3D waits for storage

A03's CI run (51170958223) failed one test on Chromium and Edge: the landing
axe check waits for Load saved progress, which stayed disabled past 5 s.
Long-task tracing found one 3.1 s main-thread task (the 3D miniature's build
and shader compile on software WebGL) blocking the IndexedDB check. The
scene now mounts after storage reports and the browser is idle
(`CoastDiorama` `ready` prop); the 2D illustration shows until then. Button
ready in 183 ms (was 4454 ms). Commit 4f8638f; CI 51181914592 passed all
three browsers (641 passed, 14 skipped).

## 2026-12-22 — V3.1 A04: Ghana-inspired coast world (town 3D + landing)

Graphics only. Simulation, persistence, C04 completion and the C16 task
contract are unchanged. No new dependency, texture, physics or post-processing.

What changed:
- **One shared world** in `src/ui/world/` (pure builder, no DOM):
  - `terrain.ts`: one height function for a fictional coast — harbour bay,
    lagoon crossed by the coast road, rocky headland, hills behind the town;
    flat pads for each place; seabed colours make the shallows turquoise.
  - `kit.ts`: primitives transformed on the CPU and merged per finish
    (matte, metal, glass, glow), vertex-coloured.
  - `places.ts`: the six official locations, each with its own architecture:
    - Harbour waterfront (Exp1, The Rusting Pier): timber pier on rusting
      steel piles, harbour office with lookout, pier-head crane and bollards.
    - Materials workshop (Exp2): saw-tooth north-light roof, roller doors,
      metal stock racks.
    - Shipyard (Exp3): steel hull on a slipway under a gantry crane, zinc
      anode, fitting shed.
    - Market (Exp4): open hall on steel columns, umbrellas, aluminium
      cookware stalls.
    - Restoration studio (Exp5): arcaded two-storey house with cupola.
    - Plating facility (Exp6): clad hall, process tanks, stack, transformer yard.
    - Scenery only: lagoon truss bridge, pipeline and loading jetty,
      lighthouse, shophouses with water tanks, compounds, water tower,
      painted canoes, breakwater.
  - `world.ts`: roads (ribbons that ramp onto the bridge), surf, instanced
    palms/trees/shrubs with per-plant tint, bobbing boats, anchors, stats.
  - `stage.ts`: staged sun/sky/rim lighting, sky gradient and haze, the fixed
    three-quarter perspective camera (30° lens), software-renderer detection.
- **Rust is on steel only** and follows each legacy structure's saved level;
  none on a restored structure. Rust colours are used nowhere else.
- **Town 3D view** (`DioramaScene`): same hotspots, pan, wheel/pinch zoom,
  zoom/reset buttons, context-loss fallback and reduced-motion on-demand
  rendering; perspective camera; narrow screens fit the town's width.
  The flat map stays the default.
- **Landing** (`CoastScene3D`): a round, museum-model cut of the same world
  (soil and water cross-section on its sides) replaces the separate toy island.
- On a software WebGL renderer both scenes drop shadows and use the light world.
- `dioramaBuild.ts` and its test are removed; `world.test.ts` replaces them.

Anchors for A05: the world exposes `locations` (all six official location
IDs) and `structures` (the five legacy town structures). A04 still pins the
legacy hotspots; A05 switches the town to the six location anchors. The pier
anchor and the harbour anchor are the same place (Exp1); the bridge and
pipeline are scenery. No new missions.

Measurements (before = A03 build, after = A04 build, 1366×768):

| | before | after |
|---|---|---|
| Town draw calls / frame | 261 | 34 |
| Landing draw calls / frame | 438 | 29 |
| Town triangles / frame (incl. shadow pass) | 16k | 192k |
| Landing triangles / frame | 20k | 96k |
| Frame median, Apple M1 GPU (town and landing) | 16.7 ms | 16.7 ms |
| Town ready after navigation, GPU | 0.6–0.7 s | 1.0 s |
| Software WebGL (SwiftShader) town / landing, back-to-back | 133 / 233 ms | 200 / 100 ms (light mode) |

SwiftShader timings varied a lot on this machine (the same A03 build
measured 33 ms and 133 ms in different runs); treat them as rough.
World build: about 50 ms; 20 meshes, 20 geometries, 9 materials, 592
plant instances. Chunks: DioramaScene 7.5 KB (was 20.0), CoastScene3D
2.3 KB (was 12.4), new shared `world` 42.7 KB raw / 15.5 KB gzip,
three.core 192 KB (was 202).

Evidence:
- `tsc -b` clean; Vitest 1048/1048 (new `world.test.ts`: anchors, dry-land
  sites, draw-call budget, rust by level, landing disc, dispose, build time).
- Playwright 219/219 locally (pwa-chromium, single-chromium, pwa-update),
  including offline, file:// and WebGL fallback; diorama budget now
  geometries ≤ 32, materials ≤ 12, meshes ≤ 40.
- Budgets: dist 4022.6 KB / 5120; single file 2009.8 KB / 5120; first-screen
  JS 258.4 KB gzip / 500.

Open questions for review:
- Should the town open in 3D by default? It still opens on the flat map.
- Phones in portrait keep the existing town list (3D needs a 500 px short
  side); the landing shows the 3D coast on phones.

Next: owner visual review of A04, then A05 (town hub on the six location anchors).

## V3.1 A05 — town hub on the six official locations (22 Dec 2026)

Done:
- Explore is now the town hub. It has one map (3D model or illustrated
  map), one selected place with its one action, and the same six places as
  a list. Places, in order: Harbour waterfront (The Rusting Pier, Exp1),
  Materials workshop (Exp2), Shipyard (Exp3), Market (Exp4), Restoration
  studio (Exp5) and Plating facility (Exp6).
- Every status, "Next" marker and link comes from the C16 projection
  (`src/town/hub.ts`). Links are `investigationHref(id, scope, 'town')`, so
  the town opens the same saved attempt as Tasks and the catalogue.
- Progress shows genuine 0–6. The optional shipyard decision sits with Exp3,
  is labelled optional and never changes the count.
- Removed: the welcome or orientation card, the Ama town line, star signs,
  coming-soon places, legacy mission links, the restore animation and the
  panning tile town. `?restored=` is dropped quietly. Legacy mission routes
  still work directly.
- Illustrated map (`src/ui/townmap`): an SVG drawn from the shared geography
  (`src/ui/world/geo.ts`, extracted from terrain, places and world with
  identical 3D output). Its pins sit at `LOCATION_ANCHORS`, the same spots
  as the 3D pins (unit test). It always fits all six places, with room for
  the pins (unit test at six sizes). Small maps show numbered pins, and the
  name only on the selected pin.
- Adaptive rendering (`src/town/renderMode.ts`, `src/app/town/deviceSignals.ts`):
  - 3D is the default only on a capable desktop or laptop: fine pointer, a
    hardware GPU, at least 4 GB and 4 cores, no data saver, not marked slow.
  - The light 3D mode is used on touch, modest or landscape-phone devices.
  - Portrait phones always get the illustrated map and are told to turn
    sideways for 3D.
  - The scene measures its own frame times. A median over 45 ms, when 3D was
    the device default, falls back to the map, announces it and marks the
    device slow.
  - The learner's own choice (localStorage `rust-coast:town-view`) wins
    wherever 3D is offered.
  - The selected place survives mode switches and rotation; the lab state is
    untouched.
- Layouts: side by side (map | panel) at ≥ 900 px or in landscape; stacked
  (map, selected place, list) on portrait phones. On landscape phones the
  view switch sits in the panel.

Measurements (Chromium, preview build, medians of 3):

| | Apple M1 GPU | SwiftShader (software WebGL) |
|---|---|---|
| Desktop 3D frame median / scene ready | 16.7 ms / 159 ms | 66.7 ms / 141 ms (light) |
| Landscape phone 3D (light) frame median | 16.7 ms | 33.4 ms |
| Desktop 3D, 4× CPU throttle | 16.7 ms | 116.6 ms |
| Pin click → panel updated, 3D | 53 ms | 1000 ms |
| Map: navigation → pins shown / pin click → panel | 77 ms / 28 ms | 70 ms / 35 ms |
| Portrait map, 4× CPU: pins shown / select / longest task | 170 / 71 / 94 ms | same |

Software WebGL reports WebGL but runs the 3D town at about 15 fps with
1 s input lag. That is why WebGL alone never makes 3D the default. Verified:
capable GPU desktop opens in 3D; slowed frames (about 63 ms) fall back to
the map and stay marked after reload; choosing 3D again clears the mark and
is kept; a touch tablet is offered 3D but opens on the map.

Evidence:
- `tsc -b` clean; Vitest 1052/1052 (new hub, renderMode and fitView tests;
  world anchor test). Removed obsolete town tests with their modules
  (pan, viewMode, firstVisit, usePan).
- Playwright 189/189 locally (pwa-chromium, single-chromium, pwa-update).
  `town.spec.ts` was rewritten for the hub: six pins and list, canonical
  links, objective, no stars or coming soon, keyboard, preference memory,
  storage blocked, portrait, landscape, rotation, axe at four sizes, reduced
  motion. Also updated: diorama, WebGL fallback, offline (hub works
  offline), accessibility (44 px targets at 360 px), canonical routes,
  shipyard and town challenge. Every test starts on the map unless it is
  tagged `[render-default]`.
- Budgets: dist 3947.4 KB / 5120; single file 1972.0 KB / 5120; first-screen
  JS 233.1 KB gzip / 500.

Open questions for review:
- The landing page still uses its own 3D miniature and fallback. Should the
  illustrated map also become the landing fallback?
- The illustrated map's hills are plain bands. Is more detail wanted?

Next: owner visual review of A05, then A06.

## A05 CI fix (23 Dec 2026)

A05 CI run 51203360716 passed 544 of 546; two Firefox-only checks failed
and the tests were corrected (the app behaved correctly): a 44 px pin
measures 43.99998 px under its transform, and after a 3D scene fails to
start, Firefox headless has no WebGL on reload, so only the map is offered.

## V3.1 A06 — six-investigation catalogue in Tasks (23 Dec 2026)

Done:
- Tasks shows the six official investigations as a catalogue, in kit order.
  Each card has the official title (the experiment number is the only
  numbering), the place (with The Rusting Pier for Exp1) and the inquiry
  question, kept visible even in progress. It also shows the real status
  with the next step when in progress, one start, resume or review link to
  the canonical attempt, and "See it on the town map", which opens the hub
  on that place.
- Each card has a small inline SVG picture of its place, cut from the
  illustrated town map's own drawing (`PlaceThumb`, reusing `MapArt`'s ground
  and place art). No image files; about 8 KB added to the bundle.
- Optional tasks (the shipyard decision) stay in their own Optional section
  and never change the 0–6 count.
- In a class scope a plain note says the class pack assigns no
  investigations, and all six are open. Class packs can only assign legacy
  missions until C09.
- Card facts come from `TaskCardProps.official` (`src/tasks/view.ts`), built
  from the registry, the experiment data and the C16 projection. Nothing new
  is stored.
- Mobile: picture beside the facts, then status and actions in a row
  beneath.

Evidence:
- `tsc -b` clean; Vitest 1056/1056 (new `src/tasks/view.test.ts`: order,
  places, questions, canonical hrefs in both scopes, in-progress keeps the
  question and adds the next step, done only by the canonical rule).
- Playwright 192/192 locally. New student-hub tests: catalogue facts and
  pictures, "See it on the town map" selects the place, and a real recorded
  Quick Silver trial shows in progress in Tasks and the town. Existing axe
  checks for Tasks at 1366 and 390 px pass.
- Budgets: dist 3955.5 KB; single file 1976.1 KB; first-screen JS 233.9 KB
  gzip.

Open question: the class-scope note is not covered by its own e2e test
(the teacher gate journey renders it); is its wording right until C09?

Next: owner review of A06, then A19 (task interface).

## V3.1 A19 — expedition task interface (23 Dec 2026)

Done:
- Tasks opens with "Your next step": the projection's active task (picture,
  title, question, next step) with the page's only crimson action, plus
  "Back to the town map" (explore only) and "Open your notebook" (scoped).
- "Make this my next step" on unfinished investigations and optional tasks,
  and "Skip for now" / "Bring it back" on optional tasks only. Both save the
  existing C16 preference (`taskPreference:<scope>`). It is never evidence,
  never a lock, and leaves the count unchanged. The choice is announced, kept
  after a reload, and followed by the town hub and the shell objective.
  Official investigations cannot be skipped.
- All six done: an "All six investigations are complete" card replaces the
  next step. Optional tasks stay listed separately and never change 6/6.
- Fixed: once all six were done, the shell offered "Spot visible corrosion"
  (a field task with no route before Field Scan) as the objective. The view
  now never offers a task with no route as the next step (unit test).
- Hub list rows show the short status word ("Done"), not the long mastered
  label that squeezed the row.
- Field assignments stay hidden until Field Scan exists (C08), so no
  dead controls are shown. Their safe task text is already in
  `content/tasks.ts`.

Evidence:
- Vitest 1057/1057; Playwright 196/196 locally. New student-hub tests: one
  crimson next step and return links, preference changes no evidence and is
  shared with the hub and shell, skip and bring back, keyboard operation.
- The complete state was checked with real canonical completions (the
  completion kit saved through the app's session store) in Tasks, the shell
  and the hub.
- Budgets: dist 3967.5 KB; single file 1982.1 KB; first-screen JS 234.9 KB
  gzip.

Next: C05 (integration verification of landing, shell, town and catalogue).

## A06 CI fix (23 Dec 2026)

A06 CI run 51208429836 passed 552 of 555; three failures, two real:
- The 3D scene's frame measurement waited for 70 frames. On CI's very slow
  software renderer (and so on a genuinely slow device) that took over
  30 s, so the slow-device fallback came far too late. It now ends after
  70 frames or 5 s, whichever is first (`MEASURE_MAX_MS`,
  `measuredMedian`). A simulated 400 ms-per-frame device falls back to the
  map in 6.8 s instead of over 28 s.
- Firefox headless lost WebGL at a second reload in the view-choice test;
  the test now accepts a map-only hub there (the choice is still asserted).
- Locally, axe once caught a pin mid-fade between selected and unselected
  colours (low contrast for 0.12 s). Pin selection colour now changes at
  once.

## V3.1 C05 — integrate landing, shell, town and catalogue (23 Dec 2026)

Audit of A01–A06 and A19 against the integration checklist:
- No mock data or duplicate stores. Hub, Tasks, shell objective and
  landing all read the C16 projection; every official link comes from
  `investigationHref`/`resolveInvestigation`, with the origin (town, tasks,
  landing, hub) setting the way back.
- Fixed: the old `#/mission/bridge`, `pipeline`, `pier` and `market`
  routes still opened "being built" and "opens later" dead ends. They never
  held records, so they now replace themselves with the town hub
  (`src/app/legacyRedirect.ts`): pier selects the harbour (The Rusting
  Pier), market selects the market (Poly Coat). `BeingBuiltScreen` and its
  strings are removed. The playable legacy shipyard mission and its history
  stay, because class packs still assign it and no equivalence is claimed.
- Verified by tests:
  - first-time entry from the landing to the hub, with no map or story gate
    (all six open);
  - hub objective and resume;
  - the direct official list in Tasks;
  - skipping and bringing back optional tasks;
  - in-progress status after a real recorded lab trial, on return to Tasks
    and the town;
  - deep links and back origins (canonical-routes);
  - the teacher entry and class isolation (teacher gate);
  - keyboard and axe on the hub, Tasks and Notebook;
  - PWA and file:// offline;
  - budgets.

Evidence: Vitest 1061/1061; Playwright 196/196 locally (town and diorama
specs also passed twice in a row after the fixes); budgets dist 3967.7 KB,
single 1982.2 KB, first-screen JS 235.0 KB gzip.

Known issues: none open. Field assignments remain hidden until Field Scan
(C08).

Next: A07 (reusable tactile lab bench).

## V3.1 A07: reusable tactile lab bench (23 Dec 2026)

Done:
- The shared lab frame now draws the apparatus through a single typed bench
  renderer contract. It lives in src/ui/labframe/benchContract.ts and
  benchRegistry.tsx.
  - A renderer gets the definition, the canonical session state, `dispatch`
    and a presentation (interactive or static). It holds no scientific state.
  - The variables a bench sets itself are data (`BENCH_OWNED_VARIABLES`), so
    the set-up panel never offers the same choice twice. The old if-chains
    in LabFrame were removed.
- Evidence drawer. On wide screens the notebook is a drawer next to the
  bench, with a Show/Hide button that reports how many checkpoints it holds.
  - It starts closed while empty, so the bench uses the full width.
  - A resumed attempt that already has evidence opens with the drawer open.
  - Phones keep the Bench/Notebook switch.
- Sources and model limits moved out of the notebook into one closed
  "About this investigation" section under the stage panel. No reference
  panel sits beside the apparatus by default.
- Exp3 display quality now sits below the apparatus.
- Phone header is more compact: the "Objective" kicker and town line are
  hidden, and the question is smaller, so the bench appears sooner.
- Domain state, completion and evidence are unchanged.

Not changed in A07: per-lab staging, which follows each lab's source in
A08–A13.

Evidence: Vitest 1063/1063; Playwright 196/196 locally (PWA, single-file
file:// and update projects); budgets dist 3971.6 KB, single 1984.2 KB,
first-screen JS 235.1 KB gzip.

Next: retire the pre-cKit shipyard mission (scope awaiting owner decision),
then A08 (Exp3 Fruit Juice Objective).

## Retire the pre-cKit shipyard mission (23 Dec 2026)

The owner approved a clean break because the project is still in development
and testing, with no real learners or teachers. The optional town shipyard
challenge (`#/challenge/shipyard-anode`) was kept, as asked.

Removed:
- The mission screens, the mission notebook page, the mission engine
  (`src/mission/`), mission content (missions, quiz, old town spec, mission
  dialogue) and the old scenery/UI used only by them (boat, dive, drop,
  rust masks, iso town, materials library, old lab bench shell).
- The rust-mask generator and its build step. Its CREDITS row was removed.
- The manual `scripts/perf` probes. They drove the old town and the
  mission and had been broken since C05. `docs/performance-gate.md` now
  records that a probe for the current hub and benches still needs to be
  written.
- `e2e/shipyard.spec.ts` and `e2e/notebook.spec.ts` (mission notebook).

Format changes (tested in `src/data/*.test.ts` and `src/classroom/*.test.ts`;
details in `docs/storage.md`):
- IndexedDB v4: the `progress` table is dropped. Classes swap `missionIds`
  for `experimentIds`, which are set to all six official investigations.
  Mission-era results are cleared.
- Backup file v5. Files v1–v4 still import: mission progress is dropped
  and classes get all six investigations.
- Class pack v2 and student results v2. Teachers assign official
  investigations. Results carry only lab summaries for the investigations
  the teacher assigned. Version 1 files are refused with an "older file"
  message.
- Old `#/mission/*` and `#/notebook/*` links redirect to Explore, with the
  matching place selected.

What learners and teachers see now:
- The Notebook page lists each lab's status, prediction, trials, notes and
  reflection, each with a link back into its lab. It also lists the
  investigations a class pack assigns.
- The teacher dashboard shows one row per student per assigned
  investigation (status and first prediction). Teachers choose which
  investigations to assign; all six are ticked by default.
- The Exp3 challenge link now points to the town shipyard challenge.

Evidence: tsc clean; Vitest 797/797 (the mission suites were deleted);
build budgets dist 3254.2 KB (was 3971.6), single 1621.1 KB (was 1984.2),
first-screen JS 220.0 KB gzip (was 235.1). Playwright 127/127 locally
(PWA incl. offline, single-file file:// and update projects; down from 196
because the mission specs were deleted).

Next: A08 (Exp3 Fruit Juice Objective).

## V3.1 A08: Experiment 3, Fruit Juice Objective (23 Dec 2026)

A presentation pass on the existing official Exp3 lab. The procedure,
domain state, readings, completion rule and assessment are unchanged.

- Apparatus first. The strip rack (eight strips, with element symbols), the
  meter clips and the lead arrangement now sit with the bench in
  `FruitCellControls`. They use the A07 contract: the three variables are
  bench-owned, so the set-up panel no longer repeats them and only holds
  the Continue action. They are native radios and a checkbox, so tap,
  keyboard and screen readers work, with no dragging.
- Clips off says "no reading", never 0 V. The meter still reads only after
  a trial runs, so no value is shown in advance.
- Lead tiles show the black and red clips on the sample and copper strips,
  so the sign rule is visible before the reveal.
- A short shipyard briefing (registry data, `investigations.ts`) shows
  once before the first trial. A unit test keeps briefings free of numbers
  and of the words anode, cathode and volt.
- The header line no longer gives away the ending ("from a voltage
  reading to a sacrificial anode" is now "two metals, one juice and a
  meter").
- Fruit-cell readings never depend on simulated time, so Exp3 no longer
  offers time steppers or a clock. `setupOffersSimulatedTime` and
  `TIME_FREE_EXPERIMENTS` in `benchContract.ts` now hold this rule in place
  of inline id checks. A test proves no Exp3 completion condition needs
  minutes.
- The shipyard sacrificial-anode challenge is still offered only on the
  completion panel, as an optional link.

Evidence: tsc clean; Vitest 800/800; Playwright 128/128 locally (new A08
test at desktop and phone sizes; PWA incl. offline, single-file file://,
update); budgets dist 3267.1 KB, single 1627.6 KB, first-screen JS
220.3 KB gzip. Screenshots were reviewed at 1366×768 and 390×844.

Next: A09 (Exp1 Corrosion Exposure).


## V3.1 A09: Experiment 1, Corrosion Exposure (23 Dec 2026)

Audit: the lab already matched most of the brief. The four official
containers are central and selectable on the bench. Observations follow
the audited cKit checkpoints (initial, 5-minute, 15–20-minute; 24 hours is
optional). The vessels show recorded evidence only. Completion comes only
from the C04 validator. The ACME corrosion cell diagram is a reviewed,
static and accessible explanation offered after the evidence.

Changed:
- A Rusting Pier briefing (registry data) shows once before the first
  trial. It has no numbers and does not name the liquids' outcomes.
- The vessels' early/later look switch appears only once a later look
  has been recorded. Before that only one look exists, so it switched
  nothing.

Open items (not built, on purpose):
- The optional short pier protection decision needs new reviewed content
  (scenario, choices, sources). I did not invent it. It is optional and
  is the first thing to cut under the deadline rule.
- An animated Atomic Zoom is deferred, as C06 allows. The reviewed static
  diagram stays.
- The official prediction asks about "the most change by 24 hours", while
  the 24-hour look is optional. The wording comes from the guide and is
  kept as it is. A reviewer should confirm.

Evidence: tsc clean; Vitest content/ui suites pass; Playwright labframe,
Exp1 journey and teacher core gate pass (28/28); budgets unchanged (first
screen 220.4 KB gzip).

Next: A10 (Exp4 Poly Coat).

## V3.1 A10: Experiment 4, Poly Coat (23 Dec 2026)

The official samples, six environments, readings and completion rule are
unchanged.

- No spoilers before discovery:
  - The can-wall cross-section appears only once a trial is recorded.
  - Its layer notes ("weak acids disturb it slowly…", "reacts vigorously,
    releasing hydrogen") now wait for the Explain stage. Before that, the
    figure carries only the recorded state line.
- The optional market application (fictional panel inspection) appears
  only once a water result exists, because it reads that evidence.
  - It no longer works as a second sample picker. The sample cards are the
    one place to choose a sample.
- Apparatus reads at a glance: all six environments sit in one row on wide
  screens, and the vessels are compact. The setup page is about half as
  long as before.
- A short market briefing (registry data) shows once before the first
  trial.

Evidence: Vitest 800/800; Playwright 128/128 locally (A10 checks added
to the Poly Coat test: nothing revealed in setup, notes only at Explain);
first-screen JS 220.5 KB gzip. Screenshots reviewed at 1366×768 and
390×844.

Next: C06 (integrate core labs and acceptance).

## V3.1 C06: integrate core labs and acceptance (23 Dec 2026)

A08–A10 are integrated against the existing domain. Procedure, evidence
and assessment are unchanged, and each lab's source references remain in
"About this investigation". The C06 checklist and where each item is
proved:

| Check | Evidence |
| --- | --- |
| C04 required checkpoints; older incomplete Exp1 sessions reload as attempted | `src/sim/completion.test.ts` (incl. "a pre-C04 session saved complete…"), `src/sim/exp1CompletionAudit.test.ts` |
| Multi-trial journeys for Exp3/1/4 | `e2e/exp3-journey`, `exp1-journey`, `exp4-journey` |
| Render-mode parity | Exp3 journey in the 2D and 3D tiers; Exp1/4 benches are one renderer for both |
| Resume across routes | `e2e/canonical-routes.spec.ts` |
| Teacher assignments and results | `e2e/teacher-core-gate.spec.ts` (class pack v2, offline) |
| Backup round trip with real lab evidence | new `e2e/core-labs-acceptance.spec.ts`: restore in a fresh browser, resume, Tasks and town pin in progress, 0 of 6 still |
| First start: briefing, one main action, no spoilers | new acceptance spec, all three core labs |
| Touch | new acceptance spec: each core lab set up by tapping only |
| Reduced motion | new acceptance spec: nothing animating after a vigorous Exp4 trial |
| Keyboard, axe | `e2e/labframe.spec.ts`, `e2e/accessibility.spec.ts` |
| PWA and portable offline | `e2e/offline.spec.ts`, `e2e/single-file.spec.ts` |

Not done (deferred, as C06 allows): Atomic Zoom animation (the reviewed
static diagram stays); the optional pier decision (see A09 open items).

Evidence: acceptance spec 6/6 in Chromium (18/18 over three repeats).
Firefox won't start locally, so CI covers it.

Next: A11 (Exp2 Mr. Copper and Miss Sulfate).

## V3.1 A11: Experiment 2, Mr. Copper and Miss Sulfate (23 Dec 2026)

Removed answer spoilers. CLAUDE.md says never to disclose the reference
activity order before the learner attempts the comparison.

- The "Guide activity order in copper sulfate", with numbered metals, was
  shown on the bench before any trial. It now appears only once all six
  specimens have been observed.
- The oxide-film and electron-handover explanations now wait for the
  Explain stage.
- The beakers and the "still needed" list were in activity order
  (Mg, Al, Zn, Fe, Sn, Pb), which gave the answer away. They are now
  alphabetical by name. The same applies to Exp3's strip rack and pair
  list, which were in guide-voltage order. A unit test proves neither list
  uses the reference order.
- The bench caption no longer names the solution: "Six metal specimens,
  each in the same blue solution".
- A mystery-blue-solution briefing with Engineer Ama (registry data) shows
  once before the first trial.

The official title still names copper sulfate, so the "mystery" is only
in the framing. The reveal of copper sulfate and copper deposition comes
through the reviewed observation text and explanation.

Open for C07: the reviewed ranking item ("put the six metals in activity
order") sits in the explanation, which can open after the first trial. A
learner can therefore rank after one observation, and the hint states
the order. Gating it behind all six observations changes the flow.

Not built: the optional dance analogy, and the reviewed question bank for
teacher practice. Both are optional. Neither has reviewed content in the
repository.

Evidence: Vitest 800/800; Playwright for labframe, Exp2/Exp3 journeys,
teacher gate and acceptance pass (37/37, plus the new A11 test).

Next: A12 (Exp6 Silver Pennies).

## V3.1 A12: Experiment 6, Silver Pennies (23 Dec 2026)

The apparatus, constraints, outcomes and assessment are unchanged.
Disclosure is now progressive:

- The plating diagram and its points ("zinc ions… deposit as zinc metal")
  are the explanation, so they now wait for the Explain stage. They
  showed during setup before.
- Before any trial, the close-up note no longer says what the coating
  will be. The "silver means zinc-coloured" note appears with a recorded
  coating.
- A plating facility briefing (registry data) shows once before the first
  trial.

The wiring labels ("correct polarity: zinc anode (+), penny cathode (−)")
are kept. They are the procedure the guide gives, not the result.

Evidence: Exp6 journey and Exp6/Exp5 bench tests pass (10/10).

Next: A13 (Exp5 Quick Silver).

## V3.1 A13: Experiment 5, Quick Silver (23 Dec 2026)

The arrangements, durations, outcomes and assessment are unchanged.
Disclosure is now progressive:

- The Quick Silver diagram and its points (tarnish reduced, aluminium
  oxidised, no scrubbing) are the explanation. They now wait for the
  Explain stage. They showed during setup before.
- Before a trial, the close-up note says only that the item starts
  tarnished. The reduction/oxidation sentence now waits for Explain. It
  appears only beside a lifted (brighter) result. Before, it also showed
  next to the noncontact and dry results, where it was wrong.
- A restoration studio briefing (registry data) shows once before the
  first trial.

The path feedback ("path complete / path broken") is kept. It describes
the arrangement the learner chose, not the result.

Evidence: see the C07 integration entry for the full-suite run.

Next: C07 (integrate and verify A11–A13).

## V3.1 C07: Integrate and verify Exp2, Exp6 and Exp5 (23 Dec 2026)

Integration of A11–A13 against the real domain, in priority order 2, 6, 5.
All six labs still share one registry, one evidence model, resume and
`evaluateCompletion`. No bench overrides the domain.

What changed:

- **Exp2 explanation waits for all six metals.** The explanation holds
  the ranking item, and its hint states the activity order. Before, it
  could open after one metal. Now an `explainAfterAllConditions` flag on
  the definition (data, Exp2 only) keeps Explain shut until every
  required metal has evidence. Learners see "Test every sample first.
  Then you can explain what you found." and "Test the next condition"
  becomes the main action. The rule lives in the sim (`explanationOpen`),
  so a locked explanation can't be answered by any path. A unit test
  proves Exp2 is the only lab with the flag.
- **Explanation content stays visible after the explanation.** A10–A13
  gated diagrams and notes on the `explain`/`complete` phases. A session
  that has answered but still needs conditions goes back to `observe`,
  so the Exp5 diagram, the Exp6 plating diagram and the Poly Coat layer
  notes disappeared again. One helper, `explanationShown` (explainDone or
  explain/complete), now gates all five places. It has a unit test. The
  Exp5 journey caught this.

Spoiler check (Exp2/6/5):

- Exp2: no reference order, expected deposit, redox figure or oxide
  schematic before discovery. Sources and limits are closed by default.
  Beakers use a neutral order (Al, Fe, Pb, Mg, Sn, Zn).
- Exp6: no coating claim and no plating diagram before a trial or the
  explanation. The polarity labels are the guide's procedure, not a result.
- Exp5: no mechanism note or diagram before the explanation. The
  reduction note appears only beside a lifted result.

Educator review needed (not changed, no reviewed alternative in the repo):

- The Exp2 ranking item requires the exact guide order Mg, Al, Zn, Fe,
  Sn, Pb. The bench shows tin and lead as ambiguous (both just above
  copper, little visible change), so a learner who ranks from their own
  observations may swap Sn and Pb. Should the item accept either order
  for those two, or keep the guide order as taught content?
- The Exp2 hint still states most of the order. It now shows only after
  all six observations, so it no longer leaks before the comparison.
- Optional dance analogy and teacher question bank: still not built (no
  reviewed content).

Evidence: Vitest 804/804; build ok (first screen 220.7 KB gzip); Playwright
for the Exp2/5/6 journeys, labframe, offline, teacher gate and acceptance
pass (47/47). Full local Playwright suite: 135/135.

Next: A14 (notebook).

## V3.1 A14: Notebook shows real discoveries (23 Dec 2026)

Each lab in the notebook is now a short record of what the learner
actually did. It is built only from the saved lab session
(`labNotebookEntry`, pure, unit-tested):

- the learner's first prediction, in the words they chose;
- **What you found**: one line per condition they ran (official condition
  label, time on the clock when there is one), what the bench showed,
  and their own notes with how sure they were;
- **Still to do**: the official conditions still missing evidence, plus
  "explain your results" when that step is left. The list uses the
  definition's order, so Exp2 never shows the reference order;
- their reflection; "Continue the lab" (or "Open the lab" once complete).

A note links to Your data for Save progress. "How this was recorded"
(closed by default) says bench results are virtual model output, the
words are the learner's own, and where the sources are.

Bench lines show only what the learner would see or read: meter reading,
appearance or outcome. Model expectations ("Tarnish change expected",
"Coating expected on the penny") and the anode/cathode roles are left
out. A unit test checks every lab. Pre-C04 trials without apparatus are
never attributed to a condition. There are no scores and no prefilled text.

Not built: Field Scan photos (Field Scan doesn't exist yet; A15) and
field records. Print gets a simple style (no paper background, no breaks
inside an entry).

Evidence: Vitest 808/808; build ok (first screen 222.1 KB gzip); the
student-hub spec, including axe on Notebook at desktop and phone sizes,
passes (13/13). Desktop and phone screenshots were checked.

Next: A15 (Field Scan).

## V3.1 A15: Field Scan, manual-first (23 Dec 2026)

Field Scan is now a real shell place (`#/field-scan`, lazy chunk). It is
Stage A of the Field Scan playbook: manual, with no model and no
automatic finding.

The flow:
1. Pick an optional field task (or "just a field note"). A Tasks link
   opens Field Scan on that task, in the same learner scope.
2. A safety note is always visible.
3. Choose how to look: describe it, add a photo, or (if you can't go out)
   use a curated example.
4. Tick what you saw yourself, describe it in your own words, and save to
   the notebook.
5. After saving: what it counts for, a link to the related official lab
   (it returns to Field Scan), start a new note, see tasks.

A saved note is one confirmed `FieldObservationRecord` (the C16 contract),
stored in `meta` under `fieldObservation:<scope>:<id>`, so no schema
change. Saving again replaces it (no duplicate progress). Learners are kept
apart, and a class profile must exist on this device. Notes can be deleted
(asks first; Escape keeps the note). Task evidence now reads these
records: a confirmed note can complete an optional field task, never the
six. Tasks rows show where the evidence came from ("Your description",
"Your observation, with a photo", "Curated example").

Privacy: a photo stays on screen only (object URL, released when it goes).
Nothing about it is stored: records always carry `photoId: null`, and an
e2e test reads IndexedDB to check. Nothing is inferred from a photo.

Works in both builds: the standalone `file://` test saves a note and
reloads it, and the PWA offline test opens the cached chunk and saves.
The first-screen JS is 223.7 KB gzip (Field Scan is not in it).

Needs educator review:
- The three curated examples (src/content/fieldExamples.ts) are text-only
  everyday descriptions written for this step, with no images, so no
  asset licence applies. Wording and fit to each task need review.

Left for C08 (by the playbook):
- Field notes are not yet in .rustcoast backups or teacher result files,
  so restoring a backup does not bring them back. The Notebook page
  doesn't list field notes yet. The photo-retention opt-in is not built;
  A15 doesn't require it.

Evidence: Vitest 815/815; build ok; field-scan spec 4/4 (axe at desktop
and phone sizes), single-file 10/10, offline Field Scan 1/1; town and
student-hub specs updated for the fourth tab. Full local Playwright suite: 141/141.

Next: A16 (Ama).

## V3.1 A16: Ama, the on-request guide (23 Dec 2026)

The lab's "Show hint" button is now **Ask Ama**, in every lab and in
Field Scan. Ama is a pure rules module (`src/app/ama/amaRules.ts`), not
a model or a chat. She speaks only when asked: one short line, with
"Another hint" up a ladder (look again, then a clue, then an explanation
and next step) and Close/Escape (focus goes back to the button). There
is no typing effect, no modal and no motion. The ladder restarts when the
situation changes (stage, attempt, question).

What she says comes only from text that is already reviewed or traced:
- setup: the lab's own apparatus check (what is still missing);
- predict: study prompts with no outcome (a test checks no prediction
  choice text appears);
- observe: the next official condition still needed, or "explain next" /
  "test every sample first", then the definition's stated model limit;
- explain: "look at your notebook", then that question's reviewed hint,
  then that question's reviewed feedback, but only after the learner has
  tried it;
- Field Scan: safety, how to look, and what a photo cannot tell (no
  diagnosis).
The study prompts in `strings.ama` make no scientific claim. Exp2 is
tested so Ama never states the activity order before the comparison.

Not built (later or optional): read-aloud, a mute preference, hint state
saved across reloads, teacher misconception summaries (needs C08/C12).
Ama in the town (fixed "Engineer Ama" lines) is unchanged.

Evidence: Vitest 824/824 (9 Ama rules tests); build ok (first screen
224.3 KB gzip); labframe and field-scan specs 34/34, including axe on the
lab HUD with the panel open; screenshots checked. Full local Playwright suite: 144/144.

Next: C08 (connect notebook, Field Scan and Ama to the shared domain:
field notes in backups and the notebook, photo opt-in, resume and
import checks).

## V3.1 C08: Field Scan, notebook, backups and the Exp2 ranking (23 Dec 2026)

**Field notes in the Notebook.** "Your field notes" lists each of this
learner's Field Scan notes: the task, where the evidence came from (own
description, own look with a photo, or curated example), the learner's
words and ticks, and a link to the related official lab. It says field
notes are optional and never change the investigation count, and links
to Field Scan.

**Backups (.rustcoast v6).** `data.fieldObservations[]` carries every
learner's notes as words and ticks only. A note is accepted only for
Explore or a profile in the same file, at most once per learner and id,
and only through the same contract the store uses. Restore **replaces**
the device's notes, so restoring the same file twice changes nothing.
v1–v5 files still restore and keep the device's notes. The restore
preview says how many notes will replace this device's. See
docs/storage.md.

**Record contract v2 (future-ready, nothing simulated).**
`FieldObservationRecord` version 2 has two typed, fully validated slots,
both locked to `null`:
- `photo`: a future, explicitly consented local photo (consent time,
  JPEG/WebP, ≤ 600 KB, ≤ 1600 px, metadata stripped, per-photo backup
  choice);
- `classification`: a future offline model result (model id and version,
  suggested label or abstention, confidence, uncertainty, and the
  learner's own response and label).
Gates `FIELD_PHOTO_ATTACHMENTS_ENABLED` and `FIELD_CLASSIFICATION_ENABLED`
are false. Until they change, any record with either slot is refused on
save and on import, so a hand-made file cannot inject a photo or a fake
"AI" result. A15's version 1 records upgrade on load. A15's photo
behaviour is unchanged: on screen only, never stored. No model, no
placeholder classification.

**Isolation and no duplicate rewards.** Notes are scoped per learner.
The task projection reads only the learner's own confirmed notes and
dedupes by id. Re-saving a note, restoring twice, or importing a file
cannot add evidence. Field tasks never change the six (checked in unit
and e2e tests).

**Exp2 ranking: evidence and reference kept apart.**
- On the bench, once all six metals are observed, "What you observed"
  shows the six results in the neutral bench order. The **cKit reference
  order** panel (now titled as the guide's, with a note that it does not
  come from the bench alone) appears only after the learner has tried the
  ranking question. Before, it appeared as soon as all six were observed,
  i.e. while the learner was answering the ranking question.
- The ranking item still uses the guide's reference order, with a new
  data field `equivalentGroups: [['sn','pb']]`. Tin and lead both show
  little visible change near the copper boundary (the guide's own Sn/Pb
  item calls this a rate observation, not a position), so either order of
  those two is accepted. Everything else, including aluminium second
  despite its delay, is still required. The correct-answer feedback states
  the cKit reference order and says the guide lists tin first. The hint
  is now a clue (fastest first; why aluminium starts late), not the order.
  This is also Ama's step 2.
- Correct-answer feedback was authored for every item but never shown.
  It now appears above the next question ("Your last answer: …"), which
  is how the reference order reaches the learner.
  Still needs educator review: the new hint and feedback wording.

**Owner decisions (23 Dec 2026, after C08).**
- Sn/Pb either order is the right policy for an observation-based
  question, because the guide itself says they are hard to tell apart in
  the experiment. Learners still see the cKit reference order after they
  answer.
- Teacher reports stay focused on the six official experiments. Field
  discoveries may later get their own, separate reporting section. Not
  planned yet.
- .rustcoast backups keep field observations and leave out photos and
  unvalidated AI predictions. Confirmed.

Evidence: see the C08 verification entry below.

**C08 verification (local).** `tsc -b` clean. Vitest 839/839 in 73
files. Build OK: dist 3338.4 KB, single 1663.0 KB, first-screen JS
225.7 KB gzip. Playwright `--list` finds 145 tests in all 24 spec files
(pwa-chromium 134, single-chromium 10, pwa-update 1). The full run had
one failure: core-labs-acceptance still expected backup v5. After
updating it to v6 with no field notes, pwa-chromium and pwa-update pass
135/135. Single-file passes 10/10 from file://, including the Field Scan
note. Firefox and Edge run in CI only.

## Field Scan v1 model — Phase 1 integration scaffolding (23 Dec 2026)

Built on C08 from the team's v1 handoff and the two v1 archives. **Learner-facing
inference stays switched off**: all eight release gates in
`src/fieldscan/contract.ts` are false and the shipped policy has
`releaseEnabled: false`. No weights, runtime, datasets or ZIPs are committed
(new `.gitignore` rules for `*.onnx`, `*.ort`, `*.wasm`, `*.zip`,
`fieldscan-pack/`). Full contract, evidence, measurements and blockers:
[docs/fieldscan-model-v1.md](../fieldscan-model-v1.md).

**What exists now (`src/fieldscan/`, imported by nothing in the app):**
- the exact allowlisted contract (FP16 model SHA-256 re-verified from the v1
  ZIP; onnxruntime-web 1.22.0 file hashes), and pack-manifest validation that
  cannot introduce a new model, runtime, file or path;
- the positive-only 0.98 policy: metal must be confirmed, otherwise it
  abstains, there is no negative class, and no score is shown or saved;
- a Pillow-exact BILINEAR resampler, safe image input (format from bytes,
  header size limits before decoding, EXIF upright, no colour conversion, no
  metadata kept), SHA-256 checks, a same-origin bounded pack loader that
  refuses while gated, an ONNX Runtime adapter that runs only verified bytes,
  and consent and stale-result rules (one job; a change of photo, task,
  learner, metal answer or consent drops the result);
- wording for the future UI in `strings.fieldScanModel` (needs educator
  review; not shown).

C08 is unchanged: field notes still save `photo: null, classification: null`;
backups stay v6; teacher files report only the six; official progress is
untouched.

**Guards.** The build now fails if any `.onnx`/`.wasm`/`.ort` file, a
`fieldscan-pack` folder or the model code (`corrosion_score`,
`InferenceSession`) appears in `dist/` or `dist-single/`. The PWA precache
ignores `fieldscan-pack/**`. A unit test fails if app code imports
`src/fieldscan`.

**Measured.**
- Optional pack: 13,185,249 bytes raw, over the 10 MB target (4,613,020
  gzip; 3,501,890 brotli).
- Resampler: byte-exact against Pillow on 5 synthetic cases.
- Browser preprocessing (new `e2e/fieldscan-pipeline.spec.ts`, every CI
  browser): exact (difference 0) in Chromium for PNG, JPEG and EXIF-rotated
  JPEG.
- Full browser path with the real model (developer script
  `scripts/fieldscan/parity-check.mjs`, Chromium desktop): within 1.49e-7
  of native ONNX Runtime; init 166 ms; inference about 6 ms; 0 requests
  during inference. Fixtures are procedural, not photos.

**Release blockers (all open).** Independent locked evaluation; agreed
positive-only release criteria; rights for the legacy training sources (so
the weights can't be redistributed); pack size against the target; the
training resize (Pillow BILINEAR) still to be confirmed; parity on real
photos and near-cutoff cases plus Firefox, Edge and Safari model runs;
physical low-end Android testing; an offline install/remove/cache path,
worker hosting and UI wiring (not built); a new saved-classification schema
(C08's `confidence` doesn't fit an uncalibrated score); transparent-PNG
handling; educator review; CI green; owner approval.

**Owner decisions needed.**
1. Does the 10 MB pack target mean transfer size (gzip 4.6 MB, under) or
   stored size (13.2 MB, over)? Or should we try a reduced-operator runtime?
2. Who confirms the training resize method, and who supplies the
   independent evaluation set?

**Verification (local).** `tsc -b` clean. Vitest 879/879 in 77 files (+40
Field Scan tests). Build OK: dist 3340.6 KB, single 1664.1 KB, first-screen
JS 226.0 KB gzip; both new pack guards report 0. Playwright found 150 tests in
all 25 spec files, and all 150 passed with no skips: pwa-chromium 139,
single-chromium 10 (manual Field Scan from file:// included), pwa-update 1.
Firefox and Edge run in CI.

## V3.1 A17 + C09 — teacher workspace, Your data, teacher parity (23 Dec 2026)

**Teacher (A17/C09).**
- The class table has a new **What to follow up** column. It keeps missing
  bench evidence ("Evidence missing: 2 of 8 checks done", "Bench work
  done; explanation not finished") apart from wrong answers ("Finished; 2
  explanation answers wrong at first", "Finished after some retries").
  Students with no file show "No results file yet".
- A count line reads "Results files from N of M students."
- A note says Field Scan notes are optional, stay on the student's device
  and never change the table.
- Each lab preview has a teacher-only **Answer key**, built from the
  reviewed item data. It includes the Exp2 reference order and says either
  Sn/Pb order is accepted. The prediction is explained as graded against
  the bench, not a fixed answer. Students never see it (PIN-gated
  workspace).
- **Results files** get an additive `evidence: { met, required }` count
  from the canonical C04 validator. The file stays version 2. Older files
  still import and show "Not finished (older file without an evidence
  count)". A completed lab whose count shows missing checks is refused. No
  field notes, photos or model output are in results files. Documented in
  docs/storage.md.

**Your data (A17).**
- Field notes count added to the summary.
- New **Which file is which?** guide covering the progress backup, class
  pack, results file and portable app file.
- New **This device** panel:
  - offline copy status, using the same service-worker readiness as the
    landing page;
  - Field Scan suggestions shown as "Not available in this version", with
    no install button for a model that doesn't exist;
  - the display-quality setting, using the lab's control.
- The backup text now mentions field notes. Save/load on the landing page
  is unchanged.

**C09 parity checks.**
- New unit test: a restore that fails part-way (a simulated
  QuotaExceededError on the field-note write) changes nothing on the
  device, and the same file restores cleanly afterwards.
- Existing coverage still passes: version, newer-file, duplicate and
  conflict handling for class packs and results; class/Explore isolation;
  v1–v6 backups; file:// with no network; the offline PWA.
- Not added: separate optional-activity results for teachers. Owner
  decision on 23 Dec: reports stay on the six.

**Verification (local).** `tsc -b` clean. Vitest 884/884 in 79 files.
Build OK (dist 3353.6 KB, single 1670.6 KB, first-screen JS 227.9 KB gzip,
pack guards 0). Playwright found 151 tests in 25 files and all 151 passed,
with no skips.

## V3.1 C10 — graphics quality and performance (23 Dec 2026)

**Changes.**
- **One display setting, used everywhere it should be.** "2D (flat)" in
  Your data (or a lab) now also starts the town and the start-page
  miniature as flat pictures, and "Lite 3D" turns on the town's light mode.
  A choice made on the town or the start page still wins, and the science
  is identical in every view (`deviceWideDefaults` in
  src/ui/render/quality.ts).
- **The start page starts flat on software WebGL**, as the town already
  did. Measured before the change: building the 3D miniature was one main
  thread task of about 750 ms on SwiftShader. It ran after idle, so it
  never delayed Load saved progress, but it froze the page. Visitors can
  still choose 3D, and the choice is remembered.

**Measured** (local `vite preview`, headless Chromium, renderer **SwiftShader
software WebGL**, CPU slowed with CDP throttling. This is emulation, not real
low-end hardware; there is no GPU or phone measurement in this entry):

| Scenario | "Load saved progress" visible | FCP | Start-page long tasks (longest) | Town | Lab bench | External requests / page errors |
|---|---:|---:|---|---|---|---|
| Desktop, no throttle | 186 ms | 180 ms | 0 (was 4, longest ~750 ms) | map (software GL) | 3D canvas | 0 / 0 |
| Desktop, 4x CPU | 311 ms | 264 ms | 1 (67 ms; was ~738 ms) | map | 3D canvas | 0 / 0 |
| Phone emulation 390x844, 6x CPU | 524 ms | 424 ms | 2 (98 ms; was ~757 ms) | map | 3D canvas | 0 / 0 |

**Budgets.**
- Core PWA 3354.3 KB and portable file 1671.0 KB, both under 5 MB.
- First-screen JS 228.0 KB gzip, under 500 KB.
- Lazy chunks: three.module 75.0 KB gzip, three.core 52.1 KB,
  ExperimentScreen 31.0 KB, Bench3D 5.3 KB, DioramaScene 3.0 KB.
- All of these are in the service-worker precache, so 3D works offline
  after the first visit. The portable copy is downloaded on request, not
  precached.
- The Field Scan pack stays out of the core outputs (guard reports 0); its
  separate measurement is in docs/fieldscan-model-v1.md.

**Already in place, re-checked.**
- Lab tiers cap the pixel ratio (2D/Lite at 1, Standard/High at 2), and
  High stays locked until a measured scene is within budget.
- The town and start page cap the pixel ratio at 2 with a fine pointer,
  1.5 on touch, and 1 on software GL. A slow first town measurement falls
  back to the map.
- Losing the WebGL context falls back to 2D with the same state
  (webgl-fallback spec). Reduced motion gives a still frame.
- Atomic Zoom ships as the reviewed static explanation (C06), so there is
  no animation cost.

**Not measured (honest gaps).** A hardware GPU, a physical low-end Android
or iPad, Firefox/Safari frame times, and battery and thermal effects. The
lab bench still defaults to Standard 3D on software GL; the learner can
pick 2D/Lite there or in Your data. **Owner decision (23 Dec): keep it; do not start the bench lower on software graphics.**

**Verification (local).** `tsc -b` clean. Vitest 885/885 in 79 files.
Build within budget (figures above). Playwright found 152 tests in 25 files
and all 152 passed, with no skips.

**CI.** Run 51337106694 (commit d40fa46, Chromium, Firefox and Edge) passed.

## V3.1 C13 — accessibility and end-to-end journey QA (23 Dec 2026)

C11 and C12 (model track) are skipped on the owner's instruction: the v1
model and its 0.98 threshold stay as they are, and inference stays off.

**New checks** (e2e/c13-qa.spec.ts, Chromium):
- **First-time learner, keyboard first, no coaching.** Tab to "Start
  investigating" → hub shows 0 of 6 and one objective with one action →
  Exp1. No guide result is on screen before the learner runs a trial.
  Pressing "Run trial" with no prediction says "Choose a prediction first."
  and runs nothing. Notes at each look → back to Tasks, still 0 of 6 →
  the "Spot visible corrosion" field task via the manual path, with the
  safety line shown first and no photo → the notebook shows both the lab
  note and the field note → back up, clear all data, restore: the same
  notes return, the backup holds no image data, and the Exp1 attempt
  resumes at the same look → Quick Silver finished from Tasks → 1 of 6.
  Reopening it from the town and reloading keeps 1 of 6, one pip. No page
  errors or console errors.
- **Every route at 1280×800 and 390×844 with reduced motion:** landing,
  hub, Tasks, Field Scan, Notebook, Your data, teacher and all six lab
  benches. Results: 0 axe WCAG 2.1 A/AA violations, no sideways scroll on
  the phone and no uncaught errors.

**Already covered and re-run** (no change needed):
- Same attempt from catalogue, town, Tasks and Field Scan:
  canonical-routes, field-scan.
- Ama in labs and Field Scan: labframe, field-scan.
- Teacher assign and import: classroom, teacher-core-gate.
- Old v2 .rustcoast restore through the UI: data. v1–v5 imports are
  covered by unit tests.
- Fresh offline after one visit: offline, all six areas.
- file:// for every route: single-file.
- Keyboard and focus traps: accessibility, town.
- 200% zoom and reflow: landing.
- Tap alternatives and touch sizes: accessibility, town.
- WebGL unavailable or lost: webgl-fallback.
- No remote calls: the helpers fixture fails any test that makes one.

**Findings.** No blockers. The one surprise was by design: "Run trial"
stays enabled before a prediction and explains itself instead of being
greyed out.

**Not tested (honest gaps).**
- A real screen reader (NVDA, VoiceOver). Semantics are checked by axe and
  by role-based selectors only.
- A real first-time learner. The journey is scripted, so it shows the
  path works, not that a 13-year-old finds it unaided.
- Physical touch devices.
- Safari/WebKit.
- Firefox and Edge locally (they don't start here); CI runs them.

**Verification (local).** `tsc -b` clean. Vitest 885/885. Build within
budget: dist 3354.3 KB, single 1671.0 KB, first-screen JS 228.0 KB gzip,
Field Scan pack guards 0. Playwright: 155/155 passed in 26 files, with no
skips.

## V3.1 C14 — release candidate verification (23 Dec 2026)

**Reviewed.**
- **Secrets:** a scan of the tracked tree for AWS, GitHub, OpenAI and
  Slack tokens and private keys found none. The owner's email is not
  in the tree.
- **Contest kit:** no PDF, DOCX, ZIP, model or WASM file is tracked.
  No kit file is in git; `docs/ckit-mission-crosswalk.md` is the
  project's own review ledger.
- **Licences:** CREDITS.md versions match package-lock for all nine
  production dependencies (MIT, OFL-1.1, and Apache-2.0 for Dexie).
  The PNG manifest icons were missing from CREDITS.md and are now
  listed as raster copies of `icon.svg`.
- **Lockfile:** `npm ci --dry-run` is consistent.
- **npm audit:** production has 0 advisories. Dev has 4 moderate, in
  glob and minimatch under vite-plugin-pwa → workbox-build, at build
  time only. The offered fix is a breaking downgrade, so none is
  applied. This is recorded as a limitation.
- **Artifacts:**
  - The `dist/rust-coast-portable.html` copy is byte-identical to
    `dist-single/rust-coast.html`.
  - Neither has runtime external loads. The http(s) strings in them are
    source-citation links the learner can click, SVG namespaces, React's
    error-doc URL and Dexie's "IndexedDB missing" message.
  - The update e2e test rebuilds `dist/` without the portable copy, so
    run `npm run build` again before inspecting or shipping artifacts.
- **Deployment:** Vercel reports a completed deployment for `88450cd`.
  The live portable file differs from the local build only in its
  build timestamp (14 bytes), and the live bundle has the A17, C10 and
  C13-era text.
- **Submission docs** (`docs/submission/`) were refreshed to the current
  build. They had predated V3.1 (completion "pending", town missions,
  2.0 MB file, Field Scan "not built"). Added: a limitations report,
  current sizes, test evidence and the model status. The kit's .docx
  template is still applied by the owner, outside git.

**Next:** A18 (final consistency pass), then C15. Submission to the
portal needs the owner (docs/submission/00 §6–7).

## V3.1 A18 — final consistency pass (23 Dec 2026)

I inspected the built app at 1366×768 and 390×844 with reduced motion
(landing, hub, Tasks, Field Scan, Notebook, Your data, teacher and all
six benches). The hub, labs and notebook already met the A18 list: one
objective with one action, the bench as focal point, and no answers on
screen before the learner predicts. Two layout problems were found and
fixed with small CSS changes. No behaviour changed.

- **Objective name cut off in the top bar.**
  - Problem: at 1200–1440 px the inline objective showed "Experiment 1:…"
    at 1366 px and "O… Ex…" at 1200 px.
  - Fix, in `src/app/shell.css`: the inline layout now starts at 84rem
    (1344 px), not 75rem. Below that, the objective uses the full-width
    row that smaller screens already had. When inline, the text wraps
    to two lines instead of being cut.
- **Lab stage track clipped on phones.**
  - Problem: on all six labs at 390 px and below, "Complete" was hidden
    off the edge of a scroller with no visible scrollbar.
  - Fix, in `src/ui/labframe/labframe.css`: on phones the five stages
    share the width, and "Run & observe" wraps. At 360 px and below the
    labels are slightly smaller, so every word stays whole down to
    320 px.

**Tests added** (e2e/c13-qa.spec.ts):
- the stage track has no sideways overflow on all six labs at 320 and
  390 px;
- the objective name is not clipped at 1200, 1280, 1366 and 1440 px.

**Seen but not changed** (by design, or a product decision):
- On the hub, the top-bar objective and the selected place card both
  offer "Start investigation". Tests lock this in as the shell's one
  action plus the place card.
- Tasks has a "Your next step" card above the list.

**Verification (local).** `tsc -b` clean. Vitest 885/885. Build within
budget: dist 3355.3 KB, single 1671.5 KB, first-screen JS 228.0 KB.
Playwright 157/157 passed.

## Field Scan v1 — experimental demo mode (23 Dec 2026)

The owner asked for a working, explicitly opted-in AI demonstration for the
hackathon after the C11 independent evaluation failed (2/32 corrosion photos
suggested at 0.98). The model and threshold are unchanged, and there was no
retraining. **The release gates stay false.** Full detail is in
docs/fieldscan-model-v1.md §6–7.

**Built.**
- `V1_DEMO_POLICY` and `decideDemoSuggestion`: the same 0.98 positive-only
  rule, gated on opt-in plus a verified pack instead of the release gates.
- `packStore.ts`: local import, verified by size and SHA-256 against the
  allowlist by content; atomic; its own IndexedDB database, so it is never
  in backups. It re-verifies on every engine start and supports status,
  removal and refusal of damaged packs.
- `demoEngine.ts`: a 7 KB lazy chunk that is imported only on "Ask".
- Your data: an Experimental AI demo panel with opt-in, add files, status
  and remove. "Clear local data" also removes the pack.
- Field Scan: a demo block under a photo with the metal question, Ask, one
  of two lines and "you can disagree". It is never saved and never
  changes a task or the six investigations.
- `scripts/fieldscan/make-demo-pack.mjs` builds the pack folder outside the
  repo. The owner's copy is in Downloads, as `rust_coast_fieldscan_v1_demo_pack`.
- The build guard was redefined: no pack files in the outputs, no engine
  in first-screen JS, and the engine chunk is limited to 30 KB.

**Verification (local).**
- `tsc -b` clean. Vitest 898/898 in 80 files.
- Build within budget: dist 3401.7 KB, single 1694.7 KB, first-screen JS
  231.8 KB gzip.
- Playwright without the pack: 157 passed and 2 skipped (real-pack tests).
- With `FIELDSCAN_DEMO_PACK`: `fieldscan-demo.spec.ts` 4/4, run twice.
- `file://` portable file with the real pack: import ok, first ask 349 ms,
  next 98 ms, 0 requests, 0 errors.

**Limits.**
- The pack is 13.19 MB, over the 10 MB production target.
- The real model was run only in Chromium.
- No physical device testing and no educator review of the wording.
- The weights' rights are unresolved, so the pack must not be published
  or committed.

**CI before this change.** Run 51346592893 (`9469a7f`, A18) passed: 447
passed and 22 skipped. The skips are the 19 known ones plus the 3
Chromium-only C13 tests on Firefox and Edge.

## V3.1 C15 — final regression and handoff (23 Dec 2026)

- CI passed on every commit this session. 9469a7f (A18): 447 passed and 22
  skipped by design.
- The full local suites were rerun after the Field Scan demo:
  - Vitest 898/898;
  - Playwright 157 passed and 2 skipped (the real-pack tests, which need
    the private pack);
  - with the pack, 4/4.
- The six canonical routes, task idempotence, field alternatives, the
  canonical 6/6 count, the teacher distinction and the legacy round trip
  are covered by the suites above (C13 journey, canonical-routes, data,
  classroom, teacher-core-gate).
- The owner checklist is in docs/release-handoff.md.
- Model status is stated separately: not released, with an opt-in demo
  only.

## Field Scan: camera, photo checks and the AI block (23 Dec 2026)

- Added an in-page camera, with tracks always stopped, and plain messages
  for a refused permission, no camera and unsupported browsers.
- Photos are checked from their bytes before they are shown. Added
  retake, choose another and remove; old URLs are released.
- Experimental AI block:
  - an "Experimental AI" label and a metal question for each photo;
  - explicit Ask, plus Stop;
  - a note when the demo is on but its files are missing;
  - after an answer, "Describe what you see" and an Ama ladder (look for
    yourself; it can be wrong, so say so).
- Field Scan restarts when the learner changes.
- Unchanged: photo and classification slots stay null, backup is still v6,
  and nothing changes the 6/6 count. Details are in
  docs/fieldscan-model-v1.md §8.
- **CI for 1850944** (C15) passed: 453 passed and 28 skipped. That is the
  22 known skips plus the 2 real-pack tests on each of 3 browsers.

## Field Scan — final experimental integration audit (23 Dec 2026)

**Done:**
- `scripts/fieldscan/ui-audit.mjs` drives the built PWA and the `file://`
  build with the real private pack. Nothing is mocked: the pack goes in
  through the Your data import, the images go in through the Field Scan
  photo input, and the real Ask button is used. 64 of 64 checks passed.
  - The interface showed the same decision as native ONNX at 0.98 for 12
    of 12 inputs, in both builds. The inputs were PNG, JPEG and EXIF-6
    JPEG files: the 3 fixtures plus 9 seeded textures from
    `make_audit_images.py`.
  - The app's own modules give the same score as native to within
    1.13 × 10⁻⁶.
  - No request left the device and no request carried a body. No answer,
    score or photo was saved: notes keep `photo: null` and
    `classification: null`, and the demo database holds only the 4 pack
    files.
  - The demo works offline after a reload. A pack with one flipped bit is
    refused. Removing the demo leaves 0 files.
  - On `file://` with the demo off, a manual note is saved and progress
    stays 0 of 6.
  - Latency: session start 139–149 ms, one model run about 5.5 ms, and
    from Ask to answer a median of 228 ms.
- New unit test `src/classroom/fieldScanIsolation.test.ts`: field notes
  never change 6/6 or the teacher results file, and a saved AI answer is
  refused.
- Updated AGENTS.md, CLAUDE.md, the submission docs and
  docs/release-handoff.md. They now state that C11 failed, that only a
  private opt-in demo exists, and that it is not validated recognition.
- Suites: typecheck passed; Vitest 901 of 901 in 81 files; build passed.
  Playwright found 171 tests in 28 files: 171 passed, 0 skipped, 0 failed
  (with the pack).

**Open or pending:**
- The "Possible corrosion" line was not reached by real inference. The
  highest non-private input scored 0.54.
- Real-model tests on Firefox, Edge and Safari have not been run.
- Physical Android and iPhone tests have not been done.
- C11's failed gate stands. The model is not released.

**Next:** the owner checklist in docs/release-handoff.md.

## Fix: empty scroll area below Explore (24 Dec 2026)

- **Cause:** the six-place list in the town hub's side panel contains
  visually hidden labels (`.sr-only`, `position: absolute`). `.th-panel`
  scrolls, but it was not a positioned element. The labels were therefore
  placed against the page, escaped the panel's scroll clip, and stretched
  the document down to where they would sit in the list. Side-by-side
  layouts got empty scroll below the town: 550 px at 844×390, 76 px at
  1024×768 and 8 px at 1280×800. Stacked phone layouts were not affected.
- **Fix:** `position: relative` on `.th-panel`
  (src/ui/townmap/townhub.css). There is no `overflow: hidden` on the
  page, and no change to layout, content or map switching.
- **Measured after the fix:**
  - Side-by-side layouts now exactly fill the screen: 1440×900, 1366×768,
    1280×800, 1024×768, 960×600, 844×390 and 932×430.
  - The exception is 740×360. There the town's 240 px minimum adds 48 px
    of real scroll.
  - Stacked layouts (768×1024, 390×844, 360×740) end at "See all tasks",
    plus the panel padding and the space the fixed phone tab bar covers.
- **Test:** new `e2e/explore-layout.spec.ts` runs at seven sizes. It fails
  without the fix (1024×768 and 844×390) and passes with it.
- **Verified:**
  - build within budget;
  - Vitest 901/901;
  - Playwright 89/89 for town, diorama, WebGL fallback, offline,
    accessibility, C13 QA, student hub, single file and the new spec.

## V3.2 Task 1: progression rules and route states (23 Dec 2026)

- Added `docs/progression-rules.md` and pure `src/town/route.ts`
  (`routeStates`, `appliedExperiments`): five derived states per stop, map-only
  soft lock, class-assigned override, Mastered = Completed + Applied where a lab
  has an application. Nothing is stored.
- `APPLICATION_FOR_EXPERIMENT` in `src/content/tasks.ts` (Exp3 only for now).
- `HubLocation` gains `routeState`, `isNext`, `lockedBy`; `hubModel` takes optional
  route options. No UI change yet (Task 3 renders it).
- Verified: typecheck, Vitest 915/915, build within budget.

## V3.2 Task 4: pure achievements, ranks and marks (23 Dec 2026)

- Added `src/tasks/progression.ts` (`marksFor`, `achievementsFor`, `rankFor`) with text in
  `src/content/achievements.ts` and `src/content/ranks.ts`. All derived from existing
  evidence on each call; nothing stored, no first-try `mastered`, no effect on 6/6.
- Harbour protector is never earned until Exp1 gets an application (Task 7).
- No UI yet. Verified: typecheck, Vitest 965/965, build within budget.

## V3.2 Task 5: expedition profile, rank in hub, achievement notice (23 Dec 2026)

- Hub: one quiet line "Rank: …" under the n/6 progress (`rankForCompleted`,
  same canonical count). No new header item on phones.
- Notebook: "Your expedition" block (`src/app/student/ExpeditionBlock.tsx`):
  rank, milestone and next rank, official progress, per-lab marks (Completed;
  Applied in town, or "No town decision for this lab"), and all eight
  achievements with how to earn each, as lists, state said in words.
- Notice: `AchievementNotice` in the shell (Explore, Tasks, Field Scan,
  Notebook only) compares the derived set and rank with the per-scope
  `announcedAchievements:<scope>` meta preference (`src/data/announcements.ts`,
  pure diff in `src/tasks/announce.ts`). First load records silently; the record
  only grows, so reload or restore never re-announces. Read-compare-write is one
  meta transaction. Labs and the shipyard challenge seed it silently when nothing
  is stored yet. Polite status line plus a static, dismissible toast (Escape or
  close; focus returns to the page heading). Not in backups or teacher results.
- Verified: typecheck, Vitest, build within budget, Playwright (town, student hub,
  C13 QA, accessibility, explore layout, data, classroom, town challenge, field
  scan, new `e2e/expedition.spec.ts`).

## Experiment 1 four-cup comparison and Break the ACME (23 Dec 2026, branch `v1`)

**Done:** the owner approved a preview that brings the `ampp_v2` Experiment 1
functionality into the lab. Learners mix four cups, predict once, move one
clock and compare the cups side by side. Saving records four ordinary trials
through the existing reducer, so the evidence rules, save format and teacher
results are unchanged. "Break the ACME" is optional practice after the
explanation. The one-cup bench is still available. Details, file list and undo
steps: `docs/exp1-four-cup-changelog.md`.

**Evidence (Node 22.23, Linux, system Chrome):** typecheck passed; Vitest 906
of 906; build and budgets passed; Playwright (Chromium) 169 passed, 3 skipped
(they need the private Field Scan pack), 0 failed. An earlier run of
`c13-qa.spec.ts` failed three tests on a console 404; the unchanged `main` code
failed the same way on that machine, and the later full run passed.

**Not run:** Firefox, Edge, Node 24, real phones.

**Open:** educator review of the Break the ACME wording (issue #38). `v1` starts
from `46dd3e0` and does not include `46e12f8` from `origin/main`.

**Next:** owner decides whether to merge `v1`.

## Experiment 1 four-cup comparison: final refinement and validation (24 Dec 2026, branch `v1`)

**Done (owner brief of 24 Dec; other five labs untouched):**
- Evidence: `saveComparison` saves a comparison whole or not at all. Before,
  a note cleared after going back to an earlier look was saved as a gap and
  the comparison was reset. Repeated saves are refused. New tests check the
  notebook entry, a `.rustcoast` round trip and teacher results for a saved
  comparison (`src/ui/labframe/compareEvidence.test.ts`).
- Visual: the stage track no longer sits on the HUD's rounded edge (first
  and last stages were cut; shared lab-frame CSS). The strip above the bench
  now reads the same state as the bench (`compareDoNow`), so it cannot keep
  "1 of 4 guide mixes ready" while the bench says 4 of 4, or say "The trial
  has run" before anything ran. On phones the side-by-side table no longer
  makes the page 686 px wide. Regression tests at 1280×900, 768×1024 and
  390×844 in `e2e/exp1-journey.spec.ts`.
- Comparison: numbered cups with contents in formula form, cup 1 marked
  "Control", a fair-test panel with the guide's quantities (cKit p. 4), the
  prediction shown on its own, "Guide example" and "Your note" labels on
  cups and table columns, a key for the drawings and a "Look closer" view per
  cup. No new values, colours or animations.
- Break the ACME: in the salty-peroxide case, "Take out the oxygen" and
  "Drying pack" no longer count as working (the wool stays under the liquid
  and peroxide gives off oxygen; cKit teacher notes p. 5). The activity now
  says its cases are made-up practice, not results or AMPP material, and
  not yet reviewed.
- `RC_PORT` (default 4173) sets the preview and Playwright port.
- Science review notes: `docs/science-sources.md` §7. Evidence rules:
  `docs/experiment-domain.md`.

**Open:** educator review (#38) of Break the ACME and of the open Exp1
questions in `docs/science-sources.md` §7 (cup 4 name, cup 4 drawing at
15–20 minutes, 24-hour prediction wording, no learner note at 15–20
minutes). `docs/progress.md` will conflict with `main` when merged (both
append here).

**Next:** owner review of `v1`; controller merges with `main`.

### Fix rounds 1 and 2 (24 Dec 2026, branch `v1`)

- Round 1 (independent review): no one-cup switch after mixing (a learner
  could predict after seeing results); water + peroxide + salt is no longer
  cup 4; the guide's rust drawn at 15–20 minutes (cups 2 and 4); prediction
  asks about the 15–20-minute look; neutral ingredient notes; undo after
  saving keeps notes; Load saved progress clears an unfinished comparison;
  focus moves into "Look closer". `origin/main` (80917b5) merged into `v1`;
  main's `completeExp1` driver now opens the one-cup bench first.
- Round 2 (owner rulings, 23 Dec): cup 4 shown as "Hydrogen peroxide +
  salt"; notes on past looks are read-only and say why; `*.md` is no longer
  ignored (a normal commit, no history rewrite).
- **Open (resolved in round 2A below):** the owner's ruling on a required
  learner note at 15–20 minutes was not built in round 2.

### Round 2A: 15–20-minute learner note, rules version 2 (24 Dec 2026, branch `v1`)

- **This is a rules-version change with grandfathering.** Exp1's completion
  rule is now version 2: every new trial needs a learner note at the
  15–20-minute look (cKit Exp. 1 student question 1, p. 7). New trial
  checkpoints carry an optional `rulesVersion: 2` stamp; trials saved before
  the change have no stamp and keep the version 1 rule. Completed and
  mastered work stays completed or mastered, an old in-progress
  investigation keeps its old trials, and nothing new is awarded. No stamp is
  ever written on load, migration, import or restore. Session checkpoint
  version 5 and `.rustcoast` file version 7 are unchanged; the other five
  labs set no rules version and are provably unaffected (tests).
- Both benches: a cup's 15–20-minute guide example (and the cup 4 cue)
  appears only after that cup's own note or "I could not tell"; the lab's
  Notebook tab and the student notebook hold it back the same way. The
  drawing stays. Past looks stay locked. The notebook lists the new note like the
  others; teacher results count it as one more requirement per liquid
  (16 instead of 12; old records show 16 of 16).
- Tests: `src/sim/rulesVersion.test.ts` (stamping, grandfathering, mastered,
  isolation from the other five labs), backup round trips including a v6
  file and class/explore isolation (`src/data/backupSessions.test.ts`),
  teacher results (`compareEvidence.test.ts`), and e2e on the four-cup and
  one-cup paths (`e2e/exp1-journey.spec.ts`, `e2e/labframe.spec.ts`).
- **Open (resolved in round 2B):** a note could still be edited after its
  guide example was visible.

### Round 2B: "Show the guide example" locks the note (24 Dec 2026, branch `v1`)

- Observe before reveal: at 15–20 minutes a note with text no longer shows
  the guide example. Each cup (four-cup) or trial (one-cup) has a "Show the
  guide example" step, available once the note is written or "I could not
  tell" is chosen. Pressing it locks the note as read-only with a line
  saying why, then shows the guide example and moves focus to it. The
  four-cup bench will not move on or save until every cup's example was
  shown, so the saved notes are the locked ones; the domain refuses a second
  15–20-minute note in the same trial.
- Unchanged: the drawing stays visible, the notebook gating, and the "I
  could not tell" fill-all (owner item; it now shows no example by itself).
- Tests: `compareModel.test.ts` (hidden while typed but not confirmed; note
  locked after the reveal; save needs every reveal), `rulesVersion.test.ts`
  (second note refused), e2e on both benches.

### Round 3: no route past the owed 15–20-minute note (24 Dec 2026, branch `v1`)

- Fixed: on the one-cup bench a learner could press Continue at 15–20
  minutes without the note, then Explain, and see the guide example (and
  the explanation choices) before writing the "before the reveal" note.
  The domain now owes the note (`pendingLookNote`): while a stamped trial
  has no revealed 15–20-minute note, `next` from run, the explanation
  (`explanationOpen`) and moving the clock past 15–20 minutes are refused.
  Moving within the 15–20 window is still allowed. Continue, the Explain
  slot and the "24-hour look (optional)" step say "Write your note for the
  15–20-minute look and press “Show the guide example” first."
- The explanation recap skips readings still held for a note, and Ama asks
  for the note instead of pointing at the explanation. The evidence drawer
  (Notebook tab) was already filtered.
- Four-cup bench: no route into Explain before every cup is revealed. The
  session stays at set up until `saveComparison`, which needs every reveal,
  and the stage navigation does not jump ahead.
- Teacher guide: Exp1 results saved before this update read "of 12"
  evidence checks and later ones "of 16"; completed and mastered mean the
  same in both.
- Unstamped trials and the other five experiments owe nothing (tests).
- Tests: `rulesVersion.test.ts` (Round 3 block), helpers in
  `experiment.test.ts`, `exp1CompletionAudit.test.ts`,
  `completion.test.ts` and `compareModel.test.ts` write the note where the
  path needs it; `amaRules.test.ts`; e2e one-cup regression in
  `e2e/exp1-journey.spec.ts`, and `e2e/teacher-core-gate.spec.ts` writes
  and reveals the note for its partial Exp1.

### Round 4: an old session past the look is not stuck (24 Dec 2026, branch `v1`)

- A session saved before round 3 could sit at 24 hours in the run stage
  with a stamped trial and no 15–20-minute note: round 3 then refused
  Continue, and the note could no longer be written. `pendingLookNote` now
  only owes a look whose window has not passed; `missedLookNote` names one
  that has. Continue reaches observe and "Try again"; the explanation stays
  closed for that trial, its guide example stays hidden, and it earns no
  credit (the condition still needs the note). A new trial can earn it.
  New trials cannot reach this state: the clock never passes an owed look,
  and Exp1 refuses `setSimulatedMinutes` (tests).
- Before the 15–20-minute look, Continue now says to move the clock there
  first; a missed note says the trial does not count and to start a new
  one (bench and Ama).
- Teacher guide wording: result files exported before the update read
  "of 12"; a record exported again now reads "of 16".


## V3.2 Task 7: Exp1 pier protection decision (24 Dec 2026, branch `v3.2-progression`)

Owner ruling 3. An optional application `application:pier-protection`
linked to Exp1 (the Rusting Pier at the harbour), mirroring the shipyard
decision for Exp3.

- **Content** (`src/content/challenges.ts`, `strings.pierChallenge`): steel
  pier legs in the sea, with a splash zone that is wet and dry in turn.
  Plans: paint or coat (after cleaning loose rust), galvanised legs, zinc
  blocks under the water, and a distractor (hose the legs with seawater).
  Reasons: keeps seawater and air off; zinc is more reactive and corrodes
  instead; harder and shinier (fits no plan). Accepted: coat with "keeps
  water off"; galvanise with either reason; zinc anodes with "zinc corrodes
  instead", with the outcome saying they cannot protect the splash zone.
  Every complete outcome adds that no plan is best for every pier and that
  real piers often pair a coat with anodes. No numbers. Sources are only
  those already cited (science-sources.md §7, Topics 3, 4, 4b and 5, the
  shipyard section); new subsection "Town challenge (pier)", marked needs
  educator review, and checklist rows 1.12–1.16.
- **Shared grading** (`src/town/challenge.ts`): one `gradeDecision` over a
  table (accepted plans with their reasons, a wrong-reason outcome, rejected
  plans) and one `validTownChallengeRecord` that looks the table up by id
  (unknown ids load as no record). The shipyard table moved into content
  unchanged; `gradeShipyardChallenge` and its exports remain, and
  `src/town/challenge.test.ts` is unchanged and passes.
- **Availability**: `opensAfterLinkedLab` on the task def (pier true,
  shipyard false: the shipyard has always been open, "never gated on labs").
  The projection marks the application `available` when the lab is
  officially done or a decision is recorded. While waiting, the harbour
  panel and Tasks do not offer it, it is never the suggested next step,
  and `#/challenge/pier-protection` says "Finish the lab first" with a link
  to the lab.
- **Records**: the same per-learner `townChallenge:<scope>:<id>` key and
  backup v7 `townChallenges[]` (the backup validator already accepted any
  id in `applicationTasks`). Round trip, scope isolation, re-import with no
  duplicate and refusal of shipyard ids in a pier record are tested.
- **Progression**: `APPLICATION_FOR_EXPERIMENT` now maps Exp1 to the pier,
  so Exp1 has the Applied in town mark and can read Mastered; Harbour
  protector is earned by a completed pier decision; the pier also counts
  for Protection specialist. 6/6, completion and teacher results unchanged.
- **Entry points**: Exp1's complete panel ("Try the pier decision"; each
  `challengeLink` now carries its own `openLabel`), the harbour place in the
  town once Exp1 is done, and the Tasks optional list. A lab opened from a
  challenge returns to the challenge linked to that lab.
- **Screen**: `ChallengeScreen` is one config-driven `DecisionChallenge`
  for both decisions, with the shipyard diagram unchanged and a new pier
  diagram (zones, coat, zinc coat, zinc blocks, faster rust).
- **Tests**: `src/town/pierChallenge.test.ts`, `src/content/challenges.test.ts`,
  additions to projection, progression, route, hub, data tasks, backup and
  route-return tests; `e2e/pier-decision.spec.ts` (added to `testMatch`),
  plus single-file and offline checks that the pier page opens.

### Task 7 fix round 1 (24 Dec 2026)

- Owner ruling "gate both": the shipyard decision now also opens only after
  its lab (Exp3) is completed (`opensAfterLinkedLab: true`). Saved decisions
  stay valid, visible and counted (unit tests for both). Shipyard wording
  updated: no more "open now, with or without the lab"; it has its own
  waiting text. E2E: the shipyard journey completes Exp3 through the real
  lab first (new `completeExp3` helper in `e2e/labRun.ts`); the single-file,
  offline and class-learner checks assert the waiting page; the Tasks skip
  test uses a field task.
- Pier content: the coat plan is now "Clean the legs back to bare steel,
  then paint them with a thick coat" (DNV gives unprepared coatings no
  credit; the shipyard rejects paint over rust); its diagram no longer draws
  old rust under the coat. Trade-off line: "Real structures in the sea can
  use a coat and anodes together" (DNV, offshore; still for educator
  review). Zinc anodes: "That part needs another kind of protection, such
  as a coat."
- Screen: waiting text comes from each decision's own words; a completed
  decision checked again with another pair shows "Your decision here is
  already done", so the page never contradicts Tasks or the town.
- New e2e: the latched-completion check, and a pier decision saved and
  reloaded under file:// after completing Exp1.


## V3.2 Task 8: visual town restoration, G06 (24 Dec 2026, branch `v3.2-progression`)

- **State** (`src/town/restoration.ts`, types and default in
  `src/town/townLook.ts`): `townVisualState(evidence)` returns the pier
  look (`corroded | painted | galvanised | anode`), `pierPlanUnknown`,
  `shipyardAnode`, `workshopSamples` (Exp2 officially complete) and
  `marketCoatingStall` (Exp4 officially complete). Recomputed from the
  learner's own `TaskEvidenceInput` on every town load; nothing stored,
  nothing written. `townVisualKey` lets the 3D town rebuild only when the
  look changes.
- **Latched decisions** (Task 7 concern 4): a record keeps the latest pair
  checked while `completed` latches, and it does not store which pair
  completed it. `completingPlan` uses the saved pair only if it still
  grades as complete, else the table's only accepted plan (the shipyard),
  else nothing. So a done pier decision whose latest check does not fit
  shows the rusty pier, and the harbour panel says to check a plan that
  fits to show it again. A wrong plan is never drawn. The challenge
  screen and record format are unchanged.
- **3D** (`places.ts`, `world.ts`): `buildCoastWorld({ town })`. Pier legs
  moved just outside the deck edges so they show from above; painted legs
  use the `ocean` token (matte), galvanised the `galvanized` token, zinc
  blocks `zinc-spark` at the waterline below the splash-zone rust.
  `restorationLevels` sets the pier's rust level to 0 for painted and
  galvanised legs through the existing `levels` hook (the crane's rust is
  no longer owned by the pier). The shipyard's always-drawn glint is now
  two zinc anodes, one per side, drawn only after the shipyard decision.
  Workshop display (table, blue tray, six grey sample strips, white
  board) and market stall (counter, white awning, coated and bare pans).
  All merge into the existing meshes: meshes, geometries and materials are
  unchanged per state (world test). `stats.restoration` counts pieces.
- **2D** (`MapArt.tsx`): the same variants; `data-pier`,
  `data-shipyard-anode`, `data-workshop-display`, `data-market-stall` on
  the drawing and `data-town-*` on the hub for tests. Catalogue
  thumbnails keep the default town.
- **Words**: `strings.townHub.townChange` per place in the selected panel
  (`HubLocation.townChange`), and `modelCaption` ("This town is a model.
  It does not show a real structure.") under the list. No animation added.
- **Backlog fixed**: `ribbonGeometry` wound faces downward, so the
  single-sided roads and surf were culled from above (now wound up; the
  route keeps DoubleSide as a safeguard). On the illustrated map a pin
  whose label would leave the map slides inside via `--pin-shift`, its
  stem still on the spot (390 px e2e). The panel's quiet "Review your
  decision" link was white on white (`--strong-ink`); now ink.
- **Cleanup**: `isWater`, `groundAt`, `shorePoints` and the barrel
  re-exports in `terrain.ts`, `places.ts` and `world.ts` had no callers
  (git grep) and were removed in their own commit.
- **Tests**: `src/town/restoration.test.ts` (each pier plan and reason,
  latched wrong checks, shipyard on/off and latched, Exp2, Exp4, scope
  isolation through saved records), hub town-change tests, world tests
  (meshes and rust per state, budget with everything on, tokens, ribbon
  winding), `e2e/town-restoration.spec.ts` (default town and caption; real
  Exp1 run, paint decision changes the map and panel, a later wrong check
  shows no plan, galvanise shows again, clearing local data reverts; 390 px
  edge pins).
- **Screenshots**: `.superpowers/sdd/2026-12-23-v3.2-progression/task-8-shots/`
  (private): each pier state in 3D and 2D at 1366×768, 390×844 and
  844×390, close-ups of the four places, comparison sheets.
- **Review fixes** (24 Dec): owner ruling "keep the winning plan": a done pier or shipyard decision checked again with a pair that does not fit keeps its completing pair, attempts still go up, and the wrong outcome shows for that visit only (`nextChallengeRecord`; record format unchanged; the `pierPlanUnknown` fallback stays for older records). Also: plural "zinc blocks" strings, `townVisualKey` without `pierPlanUnknown`, and `loadTaskView` shared by Tasks and the town hub.

## V3.2 Task 11: G11 unified progression integration test (24 Dec 2026, branch `v3.2-progression`)

- **File**: `src/tasks/progression.integration.test.ts`, 11 sequential
  steps on one fake-indexeddb device (`src/test/setup.ts`). Test only; no
  app code changed.
- **Real write paths**: `ensureExploreProfile`; class pack text →
  `parseClassPack` → `importClassPack` → `createClassProfile` (class
  assigns Exp3 and Exp4 only); lab sessions from the real reducer through
  `completeOfficially` (`src/test/completionKit.ts`, with `missFirst` for
  wrong-then-right answers and `skipExplanation` for an in-progress lab)
  saved with `saveExperimentSession`; field notes in the exact shape
  `FieldScanScreen.save` builds (confirmed, `relatedExperimentId` = the
  field task's first related lab from `src/content/tasks.ts`, so Exp1 or
  Exp4; `photo: null`, `classification: null`; manual, photo-based and
  curated; words carry a unique marker) saved with `saveFieldObservation`; decisions as `ChallengeScreen.onCheck` makes
  them (`loadTownChallenge` → `nextChallengeRecord` →
  `saveTownChallenge`); `importResultData` for the teacher;
  `syncAnnouncements` (seeded at step 1, as a first hub visit); `exportBackup` / `parseBackup` / `backupPreview` /
  `restoreBackup` / `clearAllData`.
- **Read paths**: `loadTaskView` + `loadAssignedExperimentIds` +
  `townVisualState` + `hubModel` (as `TownScreen`), `routeStates`,
  `marksFor` / `achievementsFor` / `rankFor` (as `ExpeditionBlock`),
  `buildStudentResultText` (fixed time; `crypto.randomUUID` stubbed so the
  whole text compares), and `experimentEvidenceSummaries` over the class's
  result rows (teacher dashboard input).
- **Journey**: (1) both learners empty; route `available, locked…` for
  explore, class override opens Exp3 and Exp4; both decisions closed.
  (2) Explore Exp1 with a wrong first `exposure-protect-choice`: four
  trial attempts all stamped `rulesVersion: 2`; status `completed`;
  Junior Investigator; exactly Corrosion detective, Keen observer,
  Protection specialist and Scientific thinker; pier opens, shipyard still closed; pier still rusty.
  (3) Exp2, Exp3 (wrong first answer) done, Exp4 in progress: 3/6,
  Materials Explorer, workshop display on, market stall off; plus Metal
  master and Circuit explorer. (4) Three field notes linked to Exp1, Exp4
  and Exp4, plus a repeated save: three records, three field tasks done,
  Field researcher added, Exp4 still in progress, official side
  unchanged. (5) Pier: seawater rinse
  (in progress), galvanise + "zinc corrodes instead" (Mastered, Harbour
  protector, galvanised legs), then paint + wrong reason: record keeps
  galvanise, attempts 3, whole picture identical to before the re-check.
  (6) Shipyard right first time, then copper plate: keeps zinc anode,
  `firstTryComplete` true, attempts 2; Exp3 Mastered; still 3/6.
  (7) Class learner: Exp3 with a wrong first answer (teacher file lists it
  in `firstTryMisses`), a field note with the same id as one of
  explore's, linked to Exp4, which the class is assigned (a leak would add
  Exp4 to the teacher file), a wrong then right shipyard check: Mastered,
  anodes on, exactly Circuit explorer, Field researcher and Protection
  specialist, explore untouched, teacher file unchanged by the note and
  decision. (8) Teacher imports the file; importing the class pack and the
  file again gives `alreadyPresent` and `duplicate`, still 2 profiles, 1
  class, 1 result; announcements tell explore all eight achievements and
  Materials Explorer, the class learner three and Junior Investigator,
  once; backup v7 exported with 5 sessions, 4
  notes, 3 decisions, 1 result and only the known data tables. (9) Clear:
  no evidence, no class profile, no announcement record. (10) Restore:
  identical pictures for both learners, teacher text, dashboard, evidence
  keys and counts. (11) Before each of two more imports, a stray note and
  a further decision check in both scopes (pier zinc anodes, class
  shipyard attempt 3); each import replaces them: identical pictures, no
  duplicates, no merge; a new export is byte-identical; re-syncing announcements
  announces nothing and writes no evidence.
- **Every step** (`audit`): each learner loaded twice gives equal results
  and no evidence key changes; official count equals the done official
  tasks, the Completed marks and the projection with all field and
  application evidence removed; rank equals `rankForCompleted`; hub and
  `routeStates` agree; Mastered only where a decision exists and is done;
  the learner not touched by the step is exactly as before; the teacher
  file has only its existing keys and no V3.2 words or ids, and its text
  changes only when the class learner's labs change.
- **Mutation checks** (local, reverted): `nextChallengeRecord`'s
  keep-winning rule off → steps 5, 6, 8, 10 and 11 fail; a lab-linked
  field note marking its lab as started → step 7 fails; restore merging
  field notes instead of replacing → step 11 fails.
- **Audit result**: no bug found. Note: the backup's lab content text
  contains ordinary words such as "ranking", so the no-progression check
  on the backup looks at keys and ids, not prose.

## V3.2 Task 12: G12 final journey and QA (24 Dec 2026, branch `v3.2-progression`)

- **New specs**: `e2e/expedition-journey.spec.ts` (pwa project, added to
  its `testMatch`), `e2e/expedition-journey-single.spec.ts` (single
  project, added to its `testMatch`), shared steps in
  `e2e/expeditionJourney.ts` (reuses `completeExp1` and the helpers'
  `isAllowedRequest` / `TOWN_VIEW_KEY`).
- **Journey** (Chromium-scoped like the other Exp1 runs): landing → Start
  investigating → stop 1 next, 2–6 locked → Exp1 in the real lab → career
  card (Corrosion engineer) → hub: notice (Corrosion detective, Junior
  Investigator), stop 2 open and next, no leg walked yet (a leg is walked
  when the stop it leads into is done) → Notebook via the notice link:
  Completed, not yet applied → pier decision by keyboard (galvanise +
  zinc more reactive) → Harbour protector, harbour Mastered, galvanised
  legs → Field Scan note from Tasks → Notebook: 6 of 8 achievements (keen
  observer, corrosion detective, protection specialist, field researcher,
  scientific thinker, harbour protector), both Exp1 marks, the lab entry
  and the field note → Save progress (landing) → new browser context →
  Load saved progress → identical snapshot (rank, progress, route, pier,
  marks, achievements, Exp1 status, field notes), no notice replayed, the
  decision page shows the saved plan. Axe on every screen it visits. The
  file:// variant runs the same steps with both contexts offline.
- **Checks**: offline reload after the first visit, reduced motion and the
  2D map load the journey's saved file through Load saved progress (serial
  with the journey; they skip without it). Teacher override (a class made
  in the teacher workspace with only Exp4), ungated direct links and a
  keyboard-only path (with Your data backup and a keyboard Load saved
  progress on a fresh device) need no completed lab and run on every
  browser.
- **QA**: typecheck exit 0; Vitest 967 / 89 files; build within budgets
  (dist 4109.2 KB, single 2084.5 KB, first-screen JS 243.5 KB gzip);
  full Playwright 217 passed, 3 skipped (private demo pack), 5.6 min,
  Chromium only locally (Firefox won't start on this macOS, Edge not
  installed); canonical build re-run after `pwa-update`.
- **Result**: no app bug found. Note for the owner: the Notebook's lab
  status line still reads "Completed, every answer right first time"
  (A14, pre-V3.2). It is not a mark, route state, rank or achievement,
  so it was left as it is.

## Field Scan rust checker: restricted preview (25 Dec 2026, branch `fieldscan-release`)

Owner brief of 25 Dec 2026 (decisions recorded in
[fieldscan-release.md](../fieldscan-release.md) §1). Not merged; not pushed.

- **Model.** The supplied development candidate `refit-robust-dev-20261225`
  (SHA-256 `9f54c738…c3563`, input `image` float32 [1,3,160,160] RGB 0–1,
  output `corrosion_score`, threshold 0.55 locked, not a probability) is the
  only entry in `ALLOWLISTED_MODELS`. `FIELD_SCAN_V1_FP16` stays as a record
  with its 0.98 (`decision.threshold`); downloader, store and engine refuse
  it. The choice rests on development validation only
  (`locked_validation_predictions.csv`): v1 @ 0.98 found 40/72 rust,
  candidate @ 0.55 found 72/72 with 0/16 clean and 2/120 other flagged, on
  the set its head and threshold were selected on (optimistic). Historical
  VDOT regression: 40/40 against 22/40.
- **Assets.** Eight files copied byte for byte from
  `~/Downloads/fieldscan_DEVELOPMENT_optional_assets/` (no script there was
  run) to `public/fieldscan/refit-robust-dev-20261225/`; every SHA-256
  matched `model_manifest.json` and the runtime metadata; 13,515,765 bytes.
  `.gitignore` keeps `*.onnx`, `*.wasm` and `fieldscan-pack/` with two
  negations for that folder only.
- **Download and store** (`packLoader.ts`, `packStore.ts`). Same-origin,
  versioned folder, only after the tap; bounded streaming reads with
  progress; size and SHA-256 per file; the manifest also parsed against the
  contract; storage estimate first; one transaction into the 23 Dec
  database `rust-coast-fieldscan-demo` (preview switch under meta key
  `preview`, install record, files); re-hashed on every start, damaged
  stores marked. Problems: offline-file, not-same-origin, network,
  interrupted, verify-failed, cancelled, crypto-unavailable, storage-full,
  storage-failed.
- **Inference.** `checker.worker.ts` (ES module worker, inlined with
  `?worker&inline` so `dist-single/` stays one file) gets the verified bytes
  by transfer, imports the unmodified IIFE `ort.js` as a blob module with
  `export default ort;` appended in memory, 1 thread, WASM, no proxy, blob
  URLs for glue and WASM, and returns only an outcome. Fallback: page
  decodes when a worker has no `OffscreenCanvas`.
- **Outcomes** (`policy.ts`): ≥ 0.55 possible corrosion; < 0.55 no obvious
  corrosion; anything invalid (NaN, outside 0–1, wrong length, decode
  failure, upright side under 64 px, runtime failure) "couldn't check".
- **UI.** `RustChecker.tsx` under the photo in Field Scan (download with
  progress, polite announcements, Cancel, Try again, Installed, Check this
  photo, Remove; Describe and Ama after a result) and `CheckerPanel.tsx` in
  Your data (preview switch, status, Remove, sources). The v1 import panel,
  the v1 demo suggestion block, `demoEngine.ts` and `messages.ts` were
  removed.
- **Release control.** `FIELD_SCAN_RELEASE`: packIntegrityVerified,
  packWithinLimit (computed), licensingRecorded, realPhotoBrowserParity
  (false), integrationE2ePassing, and ownerApproval (false).
- **Build.** Precache ignores `fieldscan/`; `check-budgets.mjs` measures
  core `dist/` without `dist/fieldscan/`, checks the package against the
  contract and the 15,000,000-byte limit, and fails on any package file in
  the core, the service worker or `dist-single/`.
- **Parity** (`checker-parity.mjs` + `parity_reference.py`, Python venv in
  the session scratchpad: Python 3.13.11, onnxruntime 1.32.0, numpy 2.5.5,
  Pillow 12.2.0): 7 images (3 committed procedural fixtures, 4 synthetic
  made in the scratchpad), decisions agree 7/7, max abs score diff
  2.69 × 10⁻⁵ (alpha PNG; six inputs byte-identical to Pillow). No real
  photograph: none local is CC0 or the team's own. All scored below 0.55.
- **Found, not fixed:** the app bar's sound button overflows by 30 px at
  768 px on Your data and Tasks (shell, unchanged by this work).
- **QA:** typecheck exit 0; Vitest 972 / 90 files; build within budgets
  (dist core 4139.6 KB, single 2099.7 KB, first-screen JS 244.8 KB gzip,
  package 13,515,765 / 15,000,000 bytes); Playwright full suite 222 passed
  on Chromium (pwa-chromium, single-chromium, pwa-update; Firefox would not
  start locally and Edge is not installed, so those run in CI only); the
  four Field Scan specs rerun after the last UI fix: 23 passed.
