> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../../../product-spec.md).

# Rust Coast: Remaining Work and Completion Plan

> **Status: owner-approved on 17 December 2026; first-open UX decision recorded the same day.** Implementation follows this scope and sequence. Checkboxes reflect verified progress; external inputs and unresolved evidence remain explicitly open.

- **Planning date:** 17 December 2026
- **Target:** working core product by 31 December 2026; final submission package by 4 January 2027.
- **Working branch:** `arena/c14b7d81-rust` (active branch for this execution; stay on the current branch).
- **Sources of truth:** `CLAUDE.md`, `docs/superpowers/specs/2026-12-13-rust-coast-design.md`, `docs/progress.md`, `docs/science-sources.md`, `docs/simulation-model.md`, `docs/ckit-mission-crosswalk.md`, `docs/superpowers/specs/2026-12-17-bridge-pipeline-screen-flows.md`, and `docs/superpowers/plans/2026-12-17-bridge-pipeline-missions.md`.

## 1. Goal

Finish the three core missions and the teacher/student classroom loop described in the design, align the science and procedures with the cKit teacher's guide when it arrives, and prepare a usable, reviewable submission by 4 January. Keep the current product premise intact: **town → bench → atom**, offline-first, no accounts or backend, data on the device, and content/science in typed data rather than components.

This plan does **not** treat the town or shipyard as unfinished: the shipyard mission and the town's visual redesign are recorded as done. It does treat the rest of the contest brief—notably the bridge, pipeline, teacher module and submission materials—as still outstanding.

## 2. Repository status and remaining scope

### Done according to the current progress log

- Foundation, PWA and self-contained `dist-single/rust-coast.html` builds, IndexedDB storage, backup/restore, content validation and the CI workflow.
- Pure TypeScript corrosion engine and tests, plus the cited-data and model documentation.
- Style tokens, local fonts, accessibility palette checks, town, top bar, sound cues and full shipyard mission.
- Town and shipyard have offline, reduced-motion, keyboard/touch, accessibility and performance coverage.

### Still outstanding or explicitly open

- **Bridge and pipeline:** both town links currently lead to “being built” screens. The model supports several relevant mechanics, but mission content and complete student journeys do not exist.
- **Teacher/student classroom flow:** the screens are placeholders. Some database record types/tables exist, but there is no PIN mode, class pack workflow, student roster selection, classroom quiz/assessment flow, results exchange or dashboard.
- **Content:** `lessonPlans` is empty; the question bank currently has only the shipyard's two explanation questions; only the marine-engineer career card is present.
- **Science and cKit alignment:** the guide is expected on 18 December. The model still has documented placeholders and unresolved expert questions. In particular, the soil/fresh-water current-density placeholder affects the pipeline; the paint-breakdown interaction needs fixing before the bridge can expose paint with anodes.
- **Cross-cutting design items:** glossary, browser speech read-aloud, town ambient sound bed, mission-action sound effects and a designed mission-exit treatment remain incomplete or open in the docs. The owner has also settled on keeping first launch town-first while adding a small in-world first-visit orientation (Task 2A).
- **Validation and delivery:** Windows Edge and iPad Safari manual checks, a real Chromebook performance check, the teen playtest, teacher's guide, one-page summary, three-minute demo, and AMPP handoff are still outstanding. Hosting/repo transfer remains conditional on the participation/IP terms and access being ready.

## 3. Scope and priorities

### Required for the proposed core release

1. Shipyard remains working and its saved checkpoints remain compatible.
2. Bridge and pipeline are complete, teach the intended cKit concepts, and can be completed offline.
3. A small but end-to-end teacher/student workflow supports classes, assignments, student progress, assessment/results exchange and a useful teacher view.
4. Each core mission has aligned lesson-plan/safety content, quiz content and a sourced career card.
5. Both builds work; the app remains within size budgets and does not make runtime requests to other sites.
6. Accessibility, science review, real-device checks and the required written/demo deliverables have explicit evidence.

### Do not build before the core release

The spec's stretch work remains deferred: **pier, market, field guide, and optional music**. No AR, trained image classifier, accounts, server, online analytics or teacher-authored question editor. If the schedule slips, cut stretch/presentation work before science accuracy, offline operation, the teacher's basic class loop or safety content.

### First-open experience — owner decision recorded 17 December 2026

- Rust Coast remains **town-first**. The town renders immediately; do not add a separate title/splash screen, login screen or role-selection gate.
- First-time visitors get a small, non-modal, in-world orientation over the visible town. Prefer extending Engineer Ama's existing mentor surface rather than covering the world with a new full-screen step.
- The orientation briefly says what the student can do and points to the shipyard as a good first mission. It offers a clear way to start there and a way to dismiss it and explore freely. Exact wording/layout is settled in the screen design pass against spec §§4, 9 and 10.
- Dismissal is remembered locally so it does not recur on ordinary visits. If storage is unavailable, dismissal lasts for the current session; the prompt must never block town navigation.
- Keep teacher access in the existing app menu; do not make teachers choose a role before students can enter the town.
- [x] Amended design §4 to record the first-visit orientation while retaining the “opens straight into the town” requirement (17 December 2026).

### Assumptions to approve with this plan

- Prioritize the three core missions and a complete *basic* classroom workflow over stretch missions.
- If AMPP has not resolved a scientific value by the documented freeze date, keep it explicitly marked as a placeholder and explain its effect; do not invent a replacement to meet the schedule.
- The kit/teacher guide, expert access, Windows/iPad devices and student playtest participants are external dependencies. The schedule below is a target, not a claim that those resources are already arranged.
- The repository has `CLAUDE.md`; no `AGENTS.md` was present at planning time. `CLAUDE.md` is treated as the repo-specific working guidance.

## 4. Non-negotiable constraints

- No runtime external URLs, server, login, tracking or data leaving the device. File/QR exchange happens only when a user explicitly exports, scans or imports.
- All science numbers need a source in the content/model data, or a clear `PLACEHOLDER` marker and an explanation. Preserve the confidence labels in `docs/science-sources.md`.
- Keep the simulation engine plain TypeScript without React or DOM imports. Test every chemistry rule and update `docs/simulation-model.md` when behavior changes.
- Put mission/dialogue/quiz/lesson-plan words and physical/game values in typed content files; keep interface strings in `src/content/strings.ts`.
- Every drag has tap and keyboard alternatives; visible focus, screen-reader labels/live updates, reduced motion, and no color-only meaning remain required.
- Bundle permitted assets locally and credit each in `CREDITS.md`. Any new QR/compression dependency must have a compatible licence, be checked for bundle impact and never load remotely.
- Keep the PWA and single-file outputs under 5 MB each and first-screen JavaScript under 500 KB gzip.
- Preserve the established 2D browser approach. Do not add a game engine or 3D stack to imitate another game's look; use the existing SVG/Canvas rendering and shared mission components, and keep per-frame work out of React renders. Profile before optimizing.
- Before calling a milestone done: typecheck, unit tests, build, e2e, offline check, evidence recorded in `docs/progress.md`; make small, clear commits on this branch only.

## 5. Proposed milestones and tasks

### Task 0 — Preflight, preserve a known-good baseline, and line up external inputs

**Why first:** the progress log's earlier test evidence is from 16 December, so this checkout needs its own baseline before product work; the repo requires Node 24+.

- [x] Use Node 24.24.0 through `npx` and run `npm ci` from the committed lockfile. It installed 381 packages / audited 382; npm reported four moderate build-tool advisories and a deprecated `glob@11.1.0`. No manifest or lockfile changes were made.
- [x] Fresh `npm run typecheck`, `npm test` and `npm run build` on this checkout all pass: 45 files / 535 tests. Budget output: PWA 827.2 KB, single file 838.8 KB, first-screen JS 154.1 KB gzip (see `docs/progress.md`).
- [x] Exercise the 129-test Chromium E2E suite using an untracked temporary Chromium 158.0.8127.0 package and temporary config (no project files changed). A full run against the lockfile-restored dependency tree passed all 129 tests in 7.9 minutes. Earlier diagnostics had two intermittent town failures that passed focused reruns; the final full rerun was green. The update test also passed after cleaning the nested `npx` environment. See `docs/progress.md` for run details and caveats.
- [ ] Install/run the Playwright-managed browser build as a cross-check. The Playwright cache and system Chromium/Firefox/Edge are absent; the temporary Chromium is 158.0.8127.0 while Playwright 1.66 expects 160.0.8195.19. Firefox/Edge coverage remains unavailable here.
- [ ] Confirm the cKit/teacher guide arrival and arrange a 30-minute bench-measurement session for cell voltages if the kit permits it.
- [ ] Send `docs/simulation-model.md` and the open-placeholder/expert-question list in `docs/science-sources.md` to AMPP's corrosion experts. Request answers for the classroom voltages, aluminium grade, disputed Pb/Sn/Cu order, soil/fresh-water CP demand, and zinc scratch-protection distance.
- [ ] Arrange the five-to-six-student playtest for around 28 December, including appropriate permission/consent. Collect no full names or unnecessary personal data.
- [ ] Confirm the AMPP-assigned repository, participation/IP terms and whether the Vercel demo can be hosted. Keep the current repo/site private or unlisted until terms permit sharing.
- [ ] Confirm final-team eligibility with AMPP: the design notes the contest requires teams of 2–4, even though solo prototype work is allowed.
- [ ] Capture owner decisions for the documented open UX questions: mission exit link, whether the phone cards are sufficient, and any town-detail review from someone familiar with the Ghanaian coast. Avoid changing agreed visual language without approval.

**Preflight status from the baseline run:** typecheck, unit tests, build and the then-current 129-test Chromium E2E suite passed. The E2E run used the temporary Chromium substitute; an exact Playwright-managed browser run is still outstanding. Kit/expert/playtest/handoff/eligibility confirmations are pending, so Task 0 remains open. Task 2A was implemented separately as recorded below; no science or classroom feature is being claimed complete.

### Task 1 — cKit alignment and science freeze process

**Inputs:** the physical kit and its teacher's guide (expected 18 December); AMPP expert feedback; existing research in `docs/science-sources.md`.

- [ ] Make a crosswalk for each core mission: cKit procedure/materials → digital interaction → science rule → safety note → learning question. Record any mismatch between the old proposal and the actual guide.
- [ ] Update mission procedures, metal names, experiment timing and teacher copy from the official guide; do not present a proposed experiment as an official cKit procedure unless it is in the guide.
- [ ] Measure available electrode-pair voltages with the actual kit/electrolyte, or record the expert-provided expected ranges and method. Keep reference electrodes and uncertainty explicit.
- [ ] For each expert answer, record the source, confidence, date and resulting content/model change in `docs/science-sources.md`; update simulation data, tests and `docs/simulation-model.md` together.
- [ ] On 28 December, freeze reviewed values. Unanswered questions stay clearly marked as placeholders; update the teacher-facing “what this model leaves out” notes.
- [ ] Keep `validateContent` and source tests strict. No unconfirmed galvanic pair becomes a graded question just to fill the question bank.

**Exit:** a cKit crosswalk exists for shipyard, bridge and pipeline; every changed number has traceable evidence or is still labelled as a placeholder; the expert review status is documented.

### Task 2 — Shared mission foundation and model fix (proposed Milestone 5 foundation)

**First code task:** fix the paint/coating breakdown issue before offering paint plus anodes in a mission.

- [ ] Add failing pure-TypeScript tests for the intended coating-breakdown behavior, including equivalent scenarios with no protection, sacrificial protection, scratches and an intact coating. Pin the expected ordering and anode-life behavior from the DNV model and expert review; do not “fix” the output by introducing an unsupported multiplier.
- [ ] Correct the model so a matched paint-plus-anode option does not produce a worse bridge result than the same anode choice without paint, in the intended comparison. Cover boundaries and long-run integration; update the model note and cite the source.
- [ ] Refactor `src/app/mission/MissionScreen.tsx` into per-step components/shells before adding another long mission. Keep shared bench, dial, explain, fix, outcome and payoff behavior reusable; keep simulation and flow logic outside React where possible.
- [ ] Extend typed mission/fix content only as far as bridge and pipeline need. Preserve shipyard behavior and prior saves. If checkpoint shape or step semantics change, bump/migrate `CHECKPOINT_VERSION` deliberately and test existing v1/v2 checkpoint fixtures.
- [ ] Remove the `EXPLORE_PROFILE_ID` assumption from mission persistence behind a profile-aware interface, while keeping explore mode's existing ID and progress unchanged.
- [ ] Resolve the “Back to the town” stopgap UX or retain it by owner decision; ensure every mission step has a clear, keyboard-accessible way out.
- [ ] Triage the deferred M4 interaction issues that affect reuse: touch drag/scroll cleanup, long-press/held-Enter scene behavior, volatile voltmeter transition, and errors for failed backup/file reads. Fix only with focused regression tests.

**Exit:** existing shipyard journey, saves and test coverage remain green; the coating model has property/boundary coverage; mission code can add bridge/pipeline without duplicating the entire screen.

### Task 2A — Town-first first-visit orientation

**Decision:** preserve immediate entry into the town; add guidance *within* the town instead of a separate pre-town screen.

- [x] Update design §4 to state that first load renders the town immediately with a small, non-modal orientation from Engineer Ama. The town remains usable behind/around it; there is no splash/title, login or role gate.
- [x] Settle the screen design: reuse Ama's existing mentor surface at bottom-left on the full town and above the phone cards. Copy: “I’m Engineer Ama. Help protect this town: investigate its rusty places, then choose a repair. The shipyard is a good place to start.” Use a visible heading, standard link/button controls, no forced focus or focus trap, and no motion-dependent instructions.
- [x] Provide a primary action to start at the shipyard and a secondary “Explore on my own”/dismiss action. Both dismiss the orientation; the primary opens the shipyard and leaves a clear town on return, while teacher/menu access and the town's structure links remain available. The student is never forced through a tour.
- [x] Remember dismissal locally; if local storage is unavailable, fall back to session storage and then an in-memory flag. Do not show a warning for this preference or block town navigation.
- [x] Keep the town visible and the shipyard sign unobscured; do not move focus or trap it. Preserve the town's accessible name and Places list; support Tab/Enter/Space, touch, visible focus, and reduced motion. Desktop and phone axe checks pass.
- [x] Add e2e coverage for first and returning visits, both actions, persistence and storage fallbacks, direct mission links, teacher access, keyboard/touch use, reduced motion, and offline use. The first-visit CTA also enters the complete shipyard journey through payoff and back to the restored town.

**Exit (verified 17 December 2026):** new visitors enter the town immediately and can choose the shipyard or explore freely; returning users see the unobstructed town; teacher access is not gated by role selection. All orientation-specific browser tests and the full current E2E suite pass with the temporary Chromium caveat recorded in `docs/progress.md`. The rest of the completion plan remains open.

### Task 2B — Shipyard prediction selection-to-next follow-up

**Problem:** after choosing a metal on the mission prediction screen, the page-level **Next** control remained disabled until the student used a separate “Lock in my prediction” action. This duplicated the transition and contradicted the intended choice → continue flow.

- [x] On the mission prediction page, enable **Next** as soon as a metal is selected; pressing it records the prediction and advances to the run step. Keep it disabled before a choice is made.
- [x] Preserve the existing lock-and-reveal control for free-practice predictions at the bench. Do not change setup's steel–copper pair validation or its closed-circuit gate.
- [x] Update pointer and keyboard journeys and add a complete first-visit path from town orientation through shipyard payoff and return to the restored town. Assert the prediction button's disabled/enabled transition and the unchanged setup gate.
- [x] Verify typecheck, all unit tests, both production builds/budgets, focused latest E2E cases and the full browser suite. Record the temporary Chromium caveat in `docs/progress.md`.

**Exit (verified 17 December 2026):** a student selects a metal, sees **Next** become enabled, and uses it once to commit and advance. The bench's optional practice prediction remains separate, and Setup still requires a connected steel–copper pair. Latest focused browser checks passed 2/2; the full suite passed 140/140 before the final test-only assertion refinement, with the updated workflow also rechecked in the focused run.

### Task 3 — Bridge mission (proposed Milestone 5)

**Design target:** a peeling bridge coating, one repair budget, coatings/scratches, and a 30-year fast-forward, as specified in design §5. The actual classroom procedure follows Task 1's cKit crosswalk.

- [ ] Write a screen/interaction plan against design §§4, 6, 9 and 10 before UI work; capture Playwright screenshots at 1366×768 and a narrow/touch viewport for critique.
- [ ] Add bridge mission, brief/success/failure dialogue, a coatings-inspector character/career card, explanation questions and any assessment questions as typed content. Source career facts and science claims in `docs/science-sources.md`.
- [ ] Implement the coating experiment: bare/paint/zinc/tin as appropriate to the kit and source support; intact vs scratched surfaces; a scratch action with tap and keyboard alternatives; visible, understandable observations. Never imply tin protects a scratch when the model says it accelerates attack.
- [ ] Generalize the fix selection so the bridge can offer its intended coating choices and a clearly marked game budget. Keep unsupported physical values sourced or marked as placeholders. Test that the chosen fix is actually what `simulateSteel` evaluates.
- [ ] Run the bridge scenario to its 30-year story horizon, with a result that explains what failed/survived, why, and whether the fix was within budget. Do not award stars for clicks/time.
- [ ] Add unit/content tests for mission solvability, coating/scratch rules, budget boundaries, explanation grading and content references.
- [ ] Add end-to-end journeys for pointer/tap, keyboard-only, wrong-answer hint/retry, reset, reload/resume, reduced motion, focus, screen-reader announcements, offline use and restored town hand-off. Run axe checks on every bridge step.
- [ ] Add the bridge career card/recruitment scene and restored visual state in the town without changing the established town palette or making rust carry non-corrosion meaning.

**Exit:** bridge is playable from town through payoff, teaches the sourced paint/zinc/tin contrast, saves/resumes, works offline in both builds, and passes the mission acceptance tests.

### Task 4 — Pipeline mission (proposed Milestone 6)

**Design target:** underground fuel line with a 50-year life, sacrificial anodes or the cKit battery/impressed-current concept, and visible anode depletion, as in design §5.

- [ ] Prepare the screen plan and source review before coding. Confirm with AMPP what the physical cKit procedure actually demonstrates; never provide unsafe mains-power instructions.
- [ ] Extend mission content/fix choices to soil environment, suitable sacrificial-anode choices and the kit's battery/impressed-current option. Do not assume the bridge's coating controls apply underground.
- [ ] Reconcile the soil/fresh-water CP current-density placeholder with expert guidance. If no source arrives, retain the placeholder, explain its effect in the mission/model notes, and do not describe the calculated life as a measured prediction.
- [ ] Show protection and anode depletion over the run using engine outcomes; the student should be able to see when protection stops and how that affects the pipeline. Add tests for early depletion, sufficient protection, over-budget and no-fix cases.
- [ ] Add the cathodic-protection technician character/career card and a sourced explanation question set. Record any `PLACEHOLDER` story/game values distinctly from scientific values.
- [ ] Implement a complete mission journey with keyboard/tap alternatives, reset, save/resume, result/payoff and town restoration; add offline, reduced-motion, axe and responsive e2e coverage.
- [ ] Add pipeline measurements to performance checks if its visuals or long-run simulation create a new hot path.

**Exit:** pipeline is playable from town to restored/failing outcome, with anode depletion represented, no unsourced science claims, and the same offline/accessibility guarantees as shipyard.

### Task 5 — Teacher/student classroom workflow (proposed Milestone 7)

This is a required part of the contest brief, not a future stretch. Design the data interchange before building the screens. Existing `classes`/`results` tables are only a starting point; the teacher and student screens are placeholders.

#### 5.1 Data contracts and migration

- [ ] Define versioned typed formats for class packs, assignments, quiz results and submitted mission/prediction summaries. Use nicknames/initials only; no email/full name fields.
- [ ] Decide how class assignments and teacher settings are stored locally. Add a Dexie schema migration only where needed; bump backup/schema versions deliberately and preserve existing explore progress and backups.
- [ ] Validate imported data field-by-field, reject unsupported/newer/damaged formats without changing the DB, and apply imports transactionally. Add checksum/error messages for result files as the spec requires (checksum is for accidental damage, not security).
- [ ] Keep class-pack/result import/export purely local. Update Your data backup/restore to include any new persisted class/assignment/assessment records.

#### 5.2 Teacher mode and lesson packs

- [ ] Create the teacher mode behind a four-digit local PIN, with clear copy that it separates modes on a shared device but is not account security.
- [ ] Let the teacher create a class and roster of nicknames/initials, select core missions and question-bank items, order assignments, and choose hints on/off.
- [ ] Export a versioned, compressed `.rustcoast` class pack and provide a QR representation for a short pack. Add local QR generation/scanning only after checking licence, offline operation, camera permission timing and size budgets; file transfer remains the dependable fallback.
- [ ] Add import confirmation/validation and clear handling for duplicate, old, invalid or mismatched class packs.

#### 5.3 Student mode, assessment and result exchange

- [ ] Import a class pack from file or QR; pick a nickname from the roster; keep each student's progress isolated on a shared device.
- [ ] Ask once whether to carry existing explore progress into a class profile. Test both choices and protect existing explore progress.
- [ ] Show assigned missions/questions and hint policy. Build a quiz/assessment flow from the typed question bank; preserve the existing mission explanation questions and prediction records.
- [ ] Submit a compact, versioned results summary as both a file and QR. QR payload should contain only the small summary (target the spec's roughly 2–3 KB); the file may carry the full details.
- [ ] Test two students on one device, reload/resume, duplicate imports, mismatched class IDs, damaged payloads and all-or-nothing behavior.

#### 5.4 Teacher dashboard, projector and demo

- [ ] Import result files or scan result QR codes; show class completion by student and aggregate common wrong predictions/misconceptions. Provide an accessible table as the primary equivalent to any charts; charts never carry meaning by color alone.
- [ ] Add sample class/results for a clearly labelled Demo mode so judges can inspect the dashboard without real student records. Do not mix sample records into real classes.
- [ ] Add projector mode for a bench experiment: full-screen, large text, no scoring and no character scenes. Preserve keyboard operation and a reliable way back.
- [ ] Provide the in-app one-page teacher quick-start and a printable version.

#### 5.5 Classroom workflow acceptance

- [ ] Exercise the full loop: teacher creates a class and pack → student imports/selects nickname → plays assigned mission/quiz → exports results → teacher imports → dashboard displays completion and a misconception summary.
- [ ] Run this loop offline, in PWA and single-file builds, with files as the fallback if QR/camera is unavailable. Confirm no data leaves the device except through explicit user-controlled file/QR exchange.

**Exit:** an educator can run and review a lesson without an account/server; two students can share a device without mixing progress; class packs and results are versioned, recoverable and usable offline.

### Task 6 — Learning, accessibility and sound completion (cross-cutting)

- [ ] Add a typed glossary for technical terms students meet (for example anode, cathode, electrolyte, ion, hydroxide, sacrificial anode and impressed current). A term is tappable/clickable and keyboard accessible, gives a one-line definition, has a visible focus state, and does not hide essential text from screen readers.
- [ ] Add an optional read-aloud control using the browser's built-in speech synthesis only. Detect unsupported/unavailable voices gracefully; never fetch a voice or make progress depend on speech. Respect mute and avoid speaking over a scene without user action.
- [ ] Complete the spec's priority sound effects for physical actions and a quiet town ambient bed using the existing Web Audio approach or permitted bundled assets. Keep a single persistent mute control, no audio before user gesture, no essential information in sound, no autoplay surprises, and no music unless all core work is finished.
- [ ] Finish the missing career cards (coatings inspector and cathodic-protection technician) with sources and plain-language pathways suitable for Ghanaian/international students. Avoid unsupported claims about salaries, eligibility or local employers.
- [ ] Audit all new visible strings into `strings.ts` (or typed content where mission/lesson content belongs); keep plain, active, sentence-case wording at the spec's reading level.
- [ ] Review town/missions on coarse pointer, phone landscape/portrait, keyboard, screen reader, high zoom and reduced motion. Fix the documented drag/scroll and focus issues that reproduce; add regression tests.

**Exit:** glossary and read-aloud are optional aids, not dependencies; all core learning remains understandable without color, motion, sound or an online voice.

### Task 7 — Evidence, review and final QA

- [ ] After each milestone run focused unit/e2e tests; after all core work run `npm run typecheck && npm test && npm run build && npm run test:e2e` on Node 24.
- [ ] Run the browser suite in every available browser. CI already covers Chromium, Firefox and Edge on Linux; manually check Microsoft Edge on Windows and iPad Safari as required by `docs/progress.md`.
- [ ] Verify PWA install/offline after first visit, deep links while offline, update prompt, backup/restore, class pack/result transfer, mission lazy chunks while offline, and the town-first orientation's first-visit/returning-visit/storage-blocked behavior.
- [ ] Verify `dist-single/rust-coast.html` opens directly from `file://`, has no external script/style/asset URLs or service worker, and gives the storage warning if that browser cannot persist data.
- [ ] Run axe/WCAG 2.1 AA checks across every mission step, teacher/student/data screens, dashboard/menu states, and target sizes. Test actual keyboard-only flows and every touch/drag fallback.
- [ ] Run `npm run perf:shipyard`, `npm run perf:town` and an appropriate pipeline/teacher performance check at 4× CPU throttle. Recheck the town's first paint and the mission screens on a real low-end Chromebook if available.
- [ ] Confirm build budgets (<5 MB outputs, <500 KB gzip first-screen JS), no foreign network requests, all new assets credited, and no secrets/sample personal data in the repo.
- [ ] Run the teen playtest (target 28 December) with a short observation sheet: can students predict, operate the bench, describe what happened, explain why, and choose a fix? Record anonymous counts/quotes only with permission; use findings to correct blockers, not to claim unsupported efficacy.
- [ ] Request a code/science review at the end of bridge, pipeline, teacher module and final release. Recheck known build-time `npm audit` issues without `--force`; don't accept a breaking downgrade solely to silence them.

**Exit:** a fresh, repeatable test/build record; manual-device and student/expert findings; no known release-blocking defects; known science limitations listed plainly.

### Task 8 — Submission materials, deployment and handoff

- [ ] Write the teacher's guide from the real cKit guide: setup, mission-to-kit mapping, safe handling (including lead strip, battery and hand washing), lesson sequence, answer guidance, standards tags and per-mission model limitations. Do not invent official AMPP wording or safety procedures.
- [ ] Complete one printable lesson plan per core mission, with objectives, cKit steps, time, safety, assessment, standards and “what the model leaves out.” Keep the structured lesson-plan data and printable output in sync.
- [ ] Prepare the one-page project summary and a three-minute demo script/storyboard. The video must show student play, teacher workflow and offline use; all demo/sample data is labelled.
- [ ] Update README, `docs/progress.md`, `docs/science-sources.md`, `docs/simulation-model.md`, `CREDITS.md` and design/source documentation to reflect final features, actual tests, unresolved placeholders and known limitations.
- [ ] Run `npm run build` after e2e (the update test rebuilds `dist/`) and archive the final PWA/single-file artifacts as required by the submission process.
- [ ] Once the participation/IP terms and assigned repository are confirmed, prepare the handoff to AMPP's repo and verify the app builds there. Keep this distinct from work on the current Arena branch; do not make the prototype public prematurely.
- [ ] Configure/verify Vercel only if the owner confirms access and the agreement permits hosting. Test the deployed PWA offline; document how to use the single HTML file locally.

**Exit:** all deliverables named in design §1 exist, are mutually consistent, and can be demonstrated from a fresh build by 4 January.

## 6. Target schedule and gates

| Window | Target | Gate / evidence |
|---|---|---|
| **17 Dec** | Approve scope and town-first onboarding decision; Node 24/tooling preflight; baseline; send expert questions; arrange playtest and kit review | Baseline report, first-open UX recorded in design §4, and external-input owners |
| **18–19 Dec** | Inspect cKit/guide; update crosswalk and shipyard content; collect initial measurements/expert feedback | No mission procedure claimed as official without guide support |
| **20–23 Dec** | Model fix and shared mission refactor; bridge mission | Bridge science tests and complete journey green |
| **24–27 Dec** | Pipeline mission; teacher/student data contracts and class transfer foundation | Pipeline complete; class-pack/result schemas reviewed |
| **22–29 Dec** | Teacher/student workflows, dashboard, quiz/lesson-plan content; accessibility/glossary integrated as screens are added | End-to-end classroom loop works offline; playtest around 28 Dec |
| **28 Dec** | Expert response/freeze decision; teen playtest; correct high-impact misunderstandings | Science status and playtest findings documented |
| **29–31 Dec** | Final code freeze; all-browser/manual QA; perf, accessibility and offline verification; finish lesson plans/teacher guide draft | Working version by 31 Dec, as in design §13 |
| **1–4 Jan 2027** | One-page summary, 3-minute demo, final docs, package/AMPP handoff and submission | Reproducible release evidence and required deliverables complete |

This is aggressive for one developer plus AI, especially because the teacher module is largely unbuilt and external reviews are not under code control. The schedule assumes some content/recruitment/handoff coordination can happen while implementation proceeds. Do not represent incomplete classroom exchange or unverified science as complete to preserve the dates.

## 7. Explicit cut order if the schedule slips

Keep science honesty, safety, core learning, offline use, data integrity and the required teacher class loop. Reduce scope in this order, consistent with design §13:

1. Do not start the market or pier stretch missions.
2. Do not build the field guide/photo-identification bonus.
3. Do not add optional music or visual extras.
4. Defer nonessential polish/performance optimization if measured targets are already acceptable.
5. If a required teacher feature or a core mission cannot fit, stop and ask the owner to approve a revised submission scope; do not silently claim full completion.

## 8. Definition of complete

- [x] First launch renders the town immediately with a non-blocking, skippable first-visit orientation; there is no separate splash/title or role-selection gate. Returning users see the unobstructed town (verified 17 December 2026).
- [ ] Three core missions are playable end to end and aligned to the actual kit/teacher guide.
- [ ] Every simulation number is sourced or explicitly marked as a placeholder; expert feedback and unresolved questions are documented.
- [ ] A teacher can make a class/assignment, a student can play with isolated local progress and submit, and the teacher can review class completion/misconceptions offline.
- [ ] Lesson plans, safety notes, teacher guide, quick-start, demo, one-page summary and source/design docs are delivered.
- [ ] Keyboard, touch, screen-reader, reduced-motion, low-bandwidth/offline, PWA and single-file flows have recorded verification.
- [ ] `npm run typecheck`, `npm test`, `npm run build`, e2e and required manual checks pass or have explicitly approved exceptions with the reason recorded.
- [ ] Build budgets, no-remote-runtime rule and asset licences pass review.
- [ ] `docs/progress.md` records what shipped, evidence, known limits and next steps.
