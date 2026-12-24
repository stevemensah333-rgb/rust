> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../../../product-spec.md).

# Bridge and Pipeline Missions: Staged Completion Plan

> **Status: owner-approved 17 December 2026; pre-guide execution in progress.** Stage A's draft evidence ledger/baseline and Bridge/Pipeline flow skeleton are complete. Stage B now includes the behavior-preserving mission-view extraction, generic scenario field names, a Shipyard-only visual adapter seam, and isolated draft-only experiment/prediction types with tests. Layout capture, production reference validation, and mission-specific fix choices/visuals/content remain open; no procedure or science-dependent code is being inferred. This plan does not approve a cKit procedure, freeze a science value, or claim either mission is complete. The actual cKit teacher's guide and AMPP expert responses are not present in the repository. Keep both missions on the existing “being built” route until the relevant evidence gates below are met.

- **Planning date:** 17 December 2026
- **Working branch:** `arena/c14b7d81-rust` (stay on the active branch)
- **Parent plan:** `docs/superpowers/plans/2026-12-17-rust-coast-completion.md`, especially Tasks 1–4 and 7–8
- **Design source:** `docs/superpowers/specs/2026-12-13-rust-coast-design.md`, §§4–10 and 13
- **Scope:** complete the Bridge and Pipeline core missions and their directly required science/content/acceptance work. This plan does not replace or complete the teacher/student module, stretch missions, or submission package.

## 1. Outcome

Deliver two distinct, complete mission journeys that preserve Rust Coast's **town → bench → atom** direction and fit the actual cKit guide:

- **Bridge:** coatings, a visible scratch, and the difference between protection by a coating and damage at a break; the design story uses a 30-year horizon and a repair budget.
- **Pipeline:** cathodic protection for an underground fuel line; the design story uses a 50-year horizon and makes sacrificial-anode depletion visible. A battery/impressed-current option is included only if the guide and science review support the mapping.

For both journeys, students should be able to predict, investigate, observe, explain, choose a repair, see the result, and return to the restored or still-needing-work town. Each mission must save and resume, work offline, and offer accessible pointer/touch/keyboard paths. The exact experiment, language, values, safety notes, and question answers remain subject to the guide and expert gates.

The 30- and 50-year durations are **story/design-life choices**, not lifetimes established by a corrosion standard. Prices, budgets, dimensions, scratch size, and tuning values are game parameters unless separately sourced as scientific values.

## 2. Baseline and unresolved inputs

### Current implementation to build on

- The town, Bridge and Pipeline artwork, routes, rust states, and shipyard journey already exist. Bridge and Pipeline routes still lead to the mission placeholder; do not rebuild the town or the shipyard.
- `src/sim/` already has pure-TypeScript mechanics for coatings/scratches, sacrificial protection, impressed current, current demand, anode consumption, and time integration. Their existence does not validate a new mission's procedure or its particular parameters.
- Mission content is typed in `src/content/`. At present, `missions.ts` contains the shipyard only; `lessonPlans.ts` is empty; the career content contains only the marine-engineer card.
- Reuse needs a small architecture pass first: `MissionScreen.tsx` is a long step switch; `FixPanel`, `ResultCard`, and `Payoff` render a boat; `FixSelection` represents anode count plus a paint boolean; and mission prediction is currently a galvanic metal-pair question. The pipeline may need a different prediction and experiment, and neither mission should be forced into a fake Fe–Cu-style prediction just to fit the current type.
- `FixSpec` currently uses hull/partner-shaped fields. Generalize those names or introduce a narrowly scoped mission scenario builder only when the two new missions need it. Preserve the existing shipyard journey and saved checkpoints; version and migrate checkpoint data deliberately if its shape changes.

### Science and guide gates already identified

- `docs/simulation-model.md` explicitly says paint breakdown/current demand and scratch-focused steel loss are not yet consistent over time. The shipyard therefore offers no paint. The model must be reviewed and tested before a bridge fix combines paint and cathodic protection; do not hide the problem with an unsupported multiplier.
- The model's soil/fresh-water cathodic-protection current density is **`PLACEHOLDER` 0.1 A/m²**. DNV-RP-B401's cited design-current values are for seawater; its seabed-sediment value does not establish onshore soil demand. Do not silently reuse a seawater number for a buried pipeline.
- The model records aluminium-anode passivation in soil/fresh water and limits cathodic protection in dry air/splash conditions. Confirm which rules apply to each proposed scenario; do not offer a choice that the model says cannot work without explaining or correcting that rule from evidence.
- The current notes identify the teacher's guide and expert feedback as pending external inputs. The guide was expected on 18 December in the parent plan, but its arrival is not verified here. A date in the schedule is not evidence that it arrived.

## 3. Constraints that apply throughout

1. **The actual guide is the authority for kit procedures.** Never describe a proposed digital experiment as an official cKit procedure unless the guide says so. A digital analogy that goes beyond the guide must be labelled as an analogy, not quietly merged into the official procedure.
2. **Keep the engine pure TypeScript.** Chemistry stays in `src/sim/`, with no React or DOM imports. Put mission, dialogue, quiz, career, lesson-plan and simulation data in typed content files; keep interface strings in `strings.ts`.
3. **Evidence before science claims.** Every scientific number is either supported with its source/confidence or stays explicitly `PLACEHOLDER`. Tests pin reviewed rules; tests do not themselves make a rule true. Do not grade an unconfirmed galvanic pair or a result whose answer depends on an unresolved placeholder.
4. **Separate science from game/story tuning.** Mark budgets, credits, design horizons, sizes, counts, and visual thresholds as game/story choices where appropriate. Never present the budget as real currency or the simulation as a field-engineering design.
5. **Keep the existing product direction.** Town first, no login/backend, offline-first, local data, sparse code-drawn art, established palette and light direction, teen-readable copy, no stretch work before the three core missions are complete.
6. **Accessibility is part of the feature.** Every placement/action has tap and keyboard alternatives; keep visible focus, screen-reader labels/status announcements, reduced-motion behavior, contrast, and non-colour cues. Nothing essential depends on sound, motion, or a color distinction.
7. **No unsafe physical setups.** Follow the guide's handling notes for lead, batteries, liquids, and hand washing. Never suggest mains power. Any battery experiment uses only the kit's guide-approved method.
8. **No partial mission presented as finished.** Before the evidence gates, implement testable shared structure or isolated development fixtures, but leave the student-facing routes on the existing placeholder. Do not ship provisional procedure text or placeholder-dependent answer keys as settled content.

## 4. Stage A — Establish the evidence ledger and baseline (can start now)

### A1. Confirm the working baseline

- [x] On the active branch, record `git status` and run the repository's Node 24 checks: `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`. Typecheck, 50 files/557 unit tests, and both builds pass. The standard E2E command cannot launch the absent managed browser; the full 140-case suite passed with the documented temporary Chromium setup.
- [x] Record which browsers actually ran and any temporary-browser caveat in `docs/progress.md`; do not describe a substitute browser as managed Chromium or cross-browser verification.
- [x] Capture the baseline for shipyard saves/checkpoints, Explore profile progress, current size budgets, and the existing mission-exit behavior before shared-flow refactoring. The state/checkpoint and Explore/class persistence code was inspected before extraction; no flow, storage-schema, or route changes were made.

### A2. Create one crosswalk for the two missions

Create `docs/ckit-mission-crosswalk.md`, linked from the parent completion plan when that plan is next updated. Keep one row per claim or procedure and use these columns:

| Field | Record |
|---|---|
| Official source | Guide title/version, page/section, or “not in guide”; record the date the physical guide was inspected |
| Kit procedure | Materials, order, connections, liquid, timing, expected observation, and the guide's safety wording |
| Digital mapping | What the student does on the bench/town, what is simulated, and what is only an analogy |
| Learning claim | Prediction and explanation the student should be able to make; mark guide-supported vs expert/source-supported |
| Model input | Value, unit, environment, confidence/source, and whether it is measured, derived, story/game-only, or a placeholder |
| Review status | `PENDING`, `DRAFT`, `EXPERT REVIEW`, `APPROVED`, or `PLACEHOLDER`; include reviewer/date when permission allows |
| Change log | What changed in content, model, test, or lesson plan after review |

- [x] Make a draft row for each known Bridge/Pipeline procedure area, safety topic, scientific claim, question/answer gate, and model input; leave guide-dependent details explicitly pending rather than filling them by inference.
- [x] Keep candidate digital adaptations separate from official guide steps. The guide has not been inspected, so no procedure is attributed to it and no “not in guide” decision is recorded.
- [x] Add current unanswered questions from `docs/science-sources.md`; do not repeat research as if it were new evidence.

**Exit:** a reviewer can tell at a glance which material is official, which is a supported model claim, which is a story/game choice, and which remains unresolved.

## 5. Stage B — Kit-independent work before the guide arrives

This stage prepares structure and reviewable designs without inventing procedures or freezing science.

### B1. Write the two screen/interaction plans

- [x] For each mission, map the intended sequence against design §§4–10: brief → mission-appropriate prediction → investigation/run → observation (and atom view only where it explains the demonstrated mechanism) → explain → choose a repair → fast-forward → outcome/payoff. See `docs/superpowers/specs/2026-12-17-bridge-pipeline-screen-flows.md`.
- [x] Mark every guide-dependent step `PENDING GUIDE` and every science-dependent decision `PENDING SCIENCE`; no unreviewed answers were added to production content.
- [x] Show the different candidate purpose of each mission: Bridge coatings/scratch behavior; Pipeline protection/depletion, reusing shared controls without making their story logic identical.
- [ ] Capture and review a 1366×768 design plus a narrow/touch layout. Use the existing visual language; do not add a new asset source or redesign the town. Specific layouts remain pending until guide-supported controls are known.

### B2. Prepare the shared mission architecture

- [x] Extract the existing mission-step rendering into small step/shell components before adding another long mission. `MissionStepView` now owns presentation; reducers, simulation, persistence, and rendering remain separated, with no intended Shipyard flow change.
- [x] Draft an additive, discriminated content shape for experiment and prediction types. `src/content/missionDraft.ts` and its fixtures keep the existing pair prediction distinct from an ungraded non-pair outcome candidate; the draft is not wired into production `Mission`, reducer, or persistence. No metal pair, answer key, or science value was invented for Bridge/Pipeline.
- [x] Generalize the shared fix/result/payoff visuals behind a typed mission visual adapter and generic scenario names (`steelAreaM2`, optional `galvanicPartner`). Only the existing Shipyard/Boat adapter is registered; Bridge/Pipeline adapters and mission-specific copy await the evidence and layout gates. The shared budget/outcome presentation remains in place.
- [ ] Extend fix choices narrowly: Bridge may need a coating/scratch choice; Pipeline may need sacrificial protection and, only if supported, an impressed-current choice. Do not expose choices that the current content cannot accurately simulate.
- [ ] Add content validation for new references, question IDs, career links, lesson-plan links, placeholder source labels, and any non-pair prediction form. Existing `validateContent` checks remain green; no production Bridge/Pipeline references exist yet, so new references are deferred.
- [x] Preserve Explore and classroom-profile persistence. No content/checkpoint shape or persistence code changed, so no migration was needed.

### B3. Prepare tests and prototypes without exposing provisional missions

- [x] Add pure unit tests for the design-only typed flow/content shapes using generic fixtures, not unsourced production answers (`missionDraft.test.ts`, `MissionVisual.test.ts`).
- [x] Keep route and visual smoke-test coverage while the user-facing route remains the “being built” screen. Existing E2E assertions still cover both placeholders; the adapter test confirms no Boat visual is reused for Bridge/Pipeline.
- [x] Do not encode a guessed coating category, soil rate, cell voltage, anode life, scratch width, or answer key in production content just to make the scaffold runnable. The soil/fresh-water demand remains the existing `PLACEHOLDER` 0.1 A/m².

**Exit:** mission-specific layouts and additive types can be reviewed; the shipyard remains behaviorally and save-compatible; neither unfinished route presents provisional science to students.

## 6. Stage C — Guide intake and expert review

Start this stage when the physical kit/teacher guide and reviewer access are actually available.

### C1. Read and crosswalk the real guide

- [ ] Inspect the entire relevant guide procedure, including setup, material names, timing, expected observations, troubleshooting, and safety notes. Record exact page/section references in the crosswalk.
- [ ] Map kit items and actions to the digital mission one by one. Record where the app simplifies, omits, or extends the physical experiment.
- [ ] Confirm whether the kit actually demonstrates each proposed idea: scratched coating protection, zinc-versus-tin behavior, sacrificial anodes, and battery/impressed current. Do not infer that a topic listed in the public kit description is a particular classroom procedure.
- [ ] If the guide permits a measurement session, follow its procedure exactly. Record the electrolyte, electrode preparation, connections, meter/reference method, repeated readings, and uncertainty. Do not call a galvanic-series estimate a kit measurement.
- [ ] Transcribe the guide's actual battery/lead handling and wash-up requirements into the crosswalk and later lesson plans. No extra apparatus or unsafe electrical advice.

### C2. Send a focused review packet to experts

Send the expert the exact proposed scenario, crosswalk, and relevant model notes—not a vague request to “check the science.” Ask for a source or explicit confidence/limitation for each answer. Prioritize:

- [ ] Whether the coating/scratch rule and the selected paint-coating breakdown model apply to the Bridge's actual river-mouth/coastal exposure. DNV's offshore seawater CP coating categories do not by themselves establish an exposed bridge coating's lifetime.
- [ ] Whether the model's `lossUm` represents local scratch penetration or an area-average outcome for the proposed comparison, and how that affects a claim that one repair is better than another.
- [ ] Whether any Bridge environment can validly use cathodic protection. The current model disallows it in splash/dry-air environments; do not add anodes to the bridge unless both environment and expert/guide evidence support that use.
- [ ] For Pipeline, suitable anode materials in the relevant soil, passivation/soil-resistivity considerations, and a sourced current-demand value or defensible range. DNV seawater current density is not the answer for onshore soil.
- [ ] What the kit's battery demonstration represents, if present, and the limits of mapping it to a constant-current impressed-current system over a 50-year story horizon.
- [ ] Which statements can safely be taught as qualitative principles and which require a numeric caveat or must remain out of the graded question bank.

### C3. Record responses as evidence, not informal approval

- [ ] Record the response date, relevant expert role/credentials, question, answer, cited source or stated basis, confidence, limits, and the code/content/test changes in `docs/science-sources.md` and the crosswalk. Record a person's identity only as permitted.
- [ ] Update the simulation value's source/confidence and `placeholder` flag only when the response or a cited source supports the exact value and conditions. A general “looks reasonable” response does not convert a placeholder into a verified value.
- [ ] If experts disagree, document the disagreement and keep the value/rule unresolved. Do not select the convenient answer without recording why.

**Gate C:** guide procedures are accurately mapped, and every scientific statement used by either mission has a documented evidence status. If the guide or review has not arrived, continue only with Stage B work; do not claim this gate passed.

## 7. Stage D — Correct and pin the science model before either mission depends on it

Work test-first in `src/sim/`. Keep simulation tests independent of React and the browser.

### D1. Coating/scratch behavior for Bridge

- [ ] Before writing an expected-output test, agree on the quantity being compared: local penetration at a scratch, exposed-area loss, or a structure-level/area-weighted measure. `lossUm` is a depth measure; do not compare it as total mass loss without a defined conversion.
- [ ] Add failing tests for the guide/expert-reviewed cases: bare steel; intact and scratched paint; intact and scratched zinc; intact and scratched tin; relevant environment; with and without any protection the mission will actually offer.
- [ ] Test the known teaching contrast only under the reviewed conditions: a zinc edge can protect exposed steel; a tin coating can make steel at a defect more vulnerable when the galvanic couple/electrolyte supports that rule. Do not turn a qualitative rule into a universal numeric lifetime.
- [ ] Resolve the documented paint-breakdown/current-demand inconsistency before offering paint with anodes. Test matched scenarios across the run, including anode life and coating transition. The completion plan's candidate invariant is that adding paint to the same supported protection choice must not make the *defined bridge outcome* worse; have the reviewer confirm the metric and conditions first. If localized scratch penetration can legitimately be worse, model and explain that honestly rather than forcing a preferred result with an unsupported factor.
- [ ] Check whether the bridge environment is represented by the existing environment enum. Add a new environment only with evidence and tests; do not substitute seawater or splash data for coastal atmosphere without justification.
- [ ] Update `src/content/simulation.ts`, affected simulation modules/tests, `docs/science-sources.md`, and `docs/simulation-model.md` together. Keep every unresolved input marked `PLACEHOLDER`.

### D2. Cathodic-protection behavior for Pipeline

- [ ] Keep the soil/fresh-water demand visibly marked as a placeholder until a source or review establishes a value for the stated soil and system. Do not promote DNV seawater values, offshore sediment, or an assumed soil resistance into onshore soil evidence.
- [ ] Validate the model rules for the reviewed anode materials and environment. In particular, check magnesium suitability and aluminium passivation against the actual soil/cKit scenario; do not list an ineffective anode as a valid repair without a clear learning explanation.
- [ ] Test anode charge consumption and depletion timing with controlled inputs: no protection, under-sized anode that runs out early, sufficient protection for the story horizon, and boundary conditions. Assert qualitative behavior and unit conversions; do not treat a placeholder-derived exact year as real-world service life.
- [ ] If the guide/expert review supports impressed current, model the mission's source and limits accurately. The current engine treats impressed current as constant and non-depleting; do not claim the kit's AA battery itself lasts 50 years. Explain that an industrial system's power supply is not the classroom battery, and keep the distinction visible in student/teacher wording.
- [ ] Keep the pipeline scenario distinct from bridge coating controls. Underground soil, exposed bridge steel, and seawater are not interchangeable environments.
- [ ] Update model notes/source records/tests with each accepted change. If the soil current-demand value remains unresolved at the existing 28 December freeze target, retain `PLACEHOLDER` 0.1 A/m², document how the outcome depends on it, and avoid exact measured/predicted-life claims or graded answers that turn on that value. The pipeline can still teach the reviewed qualitative protection/depletion idea only if the resulting scenario remains honest and useful; otherwise pause its science-dependent step for an owner decision rather than masking the uncertainty.

**Exit:** all changed model rules have source-linked tests and documentation; unknowns remain unknown; the model makes no stronger claim than the evidence supports.

## 8. Stage E — Implement Bridge after its evidence gates

- [ ] Add the Bridge mission and its typed brief/success/failure scenes, coating-inspector character, source-backed career card, prediction, explanation questions, and later lesson-plan content. Keep each scene to three lines or fewer and use teen-readable, specific wording.
- [ ] Implement the crosswalk-approved experiment. If supported, let students inspect a coating, create a scratch using pointer/tap and keyboard controls, observe the relevant effect, and connect that observation to the repair choice. Do not show a voltmeter/wire or claim a guide procedure that does not exist.
- [ ] Implement the 30-year story run. State clearly that 30 years is this story's design horizon. Keep model limitations and unresolved values accessible and do not turn game tuning into a standards claim.
- [ ] Offer only evidence-supported repair choices. If a paint-plus-anode combination is not model-valid or not reviewed, do not offer it; if a coating-only solution is selected, do not make the student believe a separate CP system is part of it.
- [ ] Make the budget and “within budget” result understandable as game credits. Test that the selected repair is exactly the scenario `simulateSteel` evaluates, and that a viable within-budget path exists without tuning scientific values to force a preferred answer.
- [ ] Add unit/content tests for references, evidence labels, solvability, failure/success, budget boundary, scratch/coating rules, question/hint correctness, career sources, and saved content compatibility.
- [ ] Add the Bridge mission visual in fix/result/payoff and restore the Bridge town state only on successful completion. Keep the failure route curious and replayable; no star for time or clicks.

**Exit:** Bridge works end to end from town to payoff/failure, the guide mapping is visible in docs, all student-facing claims are reviewed or appropriately qualified, saves/resumes, works offline, and all Bridge acceptance tests pass.

## 9. Stage F — Implement Pipeline after its evidence gates

- [ ] Add the Pipeline mission and typed scenes, cathodic-protection technician character, source-backed career card, prediction, explanation questions, and guide-aligned lesson-plan content.
- [ ] Implement only the procedure/model mapping confirmed in the crosswalk. The proposed sacrificial-anode and battery/impressed-current routes are design candidates, not assumed guide steps.
- [ ] Use the 50-year story horizon as a game/design parameter, not a claim about a real fuel line. Make protection status and anode depletion visible, including what changes after depletion.
- [ ] If soil demand remains a placeholder, present the output as a simplified scenario whose result depends on that placeholder; do not label it measured or a real design recommendation. Do not include numeric depletion time in a graded answer unless supported and stable under the reviewed uncertainty.
- [ ] Keep no-fix, early-depletion, sufficient-protection, invalid/ineffective-choice, and over-budget cases distinct. Test that anodes are actually consumed by the scenario and that an impressed-current option is represented according to the documented non-depleting model limitation.
- [ ] Add unit/content tests for environment rules, depletion, protection on/off transitions, 50-year outcome, scenario/fix consistency, budget boundaries, content references, science status, and save compatibility.
- [ ] Add the Pipeline mission visual in fix/result/payoff and restore the Pipeline town state only after success. Ensure failure can be retried and the student can leave at every step.

**Exit:** Pipeline works end to end with visible protection/depletion and honest soil-model limitations; no seawater-to-soil substitution, unsafe wiring instruction, unsourced engineering recommendation, or placeholder-driven graded answer is presented as fact.

## 10. Stage G — Integration, accessibility, offline, and release verification

### Student journey and persistence

- [ ] Add `e2e/bridge.spec.ts` and `e2e/pipeline.spec.ts` (or clearly shared mission helpers) for direct town links and full success/failure paths.
- [ ] Cover pointer/touch, tap-tap placement, keyboard-only operation, visible focus, screen-reader labels/live announcements, wrong-answer hint/retry, reset, reload/resume, mission exit, reduced motion, and the town restore hand-off.
- [ ] Verify solved state only follows a successful outcome; failed runs do not falsely restore the structure; retry/reset do not erase unrelated shipyard/profile progress.
- [ ] Test both Explore and class-profile routes where applicable. Do not widen this mission plan into a redesign of the teacher/student workflow.

### Quality and compatibility

- [ ] Run `validateContent` and all focused simulation, mission-flow, checkpoint, and content tests after every relevant change.
- [ ] Run axe on every new Bridge and Pipeline step, result state, wrong-answer hint, and payoff; review desktop 1366×768 and narrow/touch layouts.
- [ ] Verify both missions in the installed/offline PWA and `dist-single/rust-coast.html`; include a direct mission deep link after the first offline visit and confirm no external requests are introduced.
- [ ] Run `npm run typecheck && npm test && npm run build && npm run test:e2e` on Node 24 after integration. Record the exact browser/version and any skipped/manual checks in `docs/progress.md`.
- [ ] Run 4× CPU-throttled checks for the actual mission simulations/animations if profiling shows a new hot path; add a pipeline performance check only if its visuals or long-run calculation warrant one. Keep PWA, single-file, and first-screen-JS budgets within `CLAUDE.md`.
- [ ] Have the science/model changes reviewed independently from the UI review. Record any unresolved issue; never relabel an unresolved question as a pass to meet a date.

**Exit:** repeatable test/build evidence exists for both PWA and single-file builds; accessibility, offline, persistence, science limitations, and supported browser coverage are recorded.

## 11. Decision gates and fallback policy

| Gate | Must be true before proceeding | If not true |
|---|---|---|
| **A — baseline/design** | Baseline recorded; mission screen plans and architecture reviewed; existing shipyard/saves preserved | Continue design/refactor/tests only; routes remain placeholders |
| **B — guide mapping** | Relevant official procedure and safety notes read and recorded, or the lack of a matching procedure explicitly documented | Do not call the digital sequence cKit-aligned; keep it unexposed or label the separate analogy clearly |
| **C — science** | Inputs, conditions, evidence status, and comparison metric reviewed; tests and docs match | Keep placeholders; remove dependent numeric claims/graded answers; seek owner decision if the story no longer teaches safely |
| **D — mission release** | End-to-end acceptance, accessibility, save/offline behavior, and source review pass | Keep that mission on “being built”; do not claim core completion |
| **E — final freeze** | `docs/science-sources.md`, `docs/simulation-model.md`, crosswalk, typed content, lesson plan, and tests agree | Reopen the affected gate; dates do not override evidence |

When expert replies are absent at the parent plan's target freeze date, retain the existing placeholder and label its effect in the model/teacher notes. Do not silently borrow a nearby value. If an output materially depends on the unresolved input, either (1) keep the result explicitly illustrative and non-graded, with a plain-language note, or (2) hold the dependent mission step for an owner decision. Never call the calculated lifespan a measured prediction.

## 12. Milestone sequence and target windows

These are targets inherited from the parent completion plan, conditional on the guide/expert/kit actually being available. If a dependency slips, move the affected gate; do not compress review or convert placeholders to facts.

| Window | Work | Evidence / gate |
|---|---|---|
| **17–18 Dec** | Baseline, crosswalk skeleton, screen plans, shared-flow design and kit-independent tests/refactor | Gate A; student routes remain placeholders |
| **When the guide arrives** (expected 18 Dec; verify) | Read actual guide; map Bridge/Pipeline materials, procedure, safety, and digital analogy | Gate B; crosswalk reviewed |
| **20–23 Dec target** | Review/fix coating and scratch behavior; finish Bridge after its science gate | Bridge model/content tests and full journey |
| **24–27 Dec target** | Resolve pipeline soil/protection inputs as far as evidence permits; implement Pipeline after its science gate | Pipeline depletion tests and full journey; unresolved input remains labelled |
| **28 Dec target** | Record expert answers and make the freeze decision; do not overstate any unanswered value | Gate C and updated evidence register |
| **29–31 Dec target** | Integrate, accessibility/offline/performance checks, content and lesson-plan sync | Gate D; progress log records actual evidence |
| **1–4 Jan 2027** | Final documentation/handoff only if terms and external dependencies are ready | Gate E; no claim of cKit alignment without the guide crosswalk |

## 13. Explicitly out of scope for this plan

- Pier, Market, photo-identification/field guide, AR, optional music, or a new 3D/game-engine approach.
- Rebuilding town orientation, shipyard, student/teacher/classroom workflow, or the general data-exchange design. Add only the lesson/career content directly required by these missions.
- A real-world bridge or pipeline engineering design, warranty, safety certification, or exact remaining-life prediction.
- New numerical values chosen merely to produce a desired winner, a “correct” repair, or a convenient story outcome.
