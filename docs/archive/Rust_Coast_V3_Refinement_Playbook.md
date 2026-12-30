> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../product-spec.md).

# Rust Coast V3.1 — game-first final refinement playbook
**22 December 2026 | 35 copy-ready prompts (19 Arena + 16 Codex/Claude) | Arena.ai + Codex/Claude Code**

Source of truth: [V3.1 proposal (existing filename)](Rust_Coast_V2_Project_Proposal.md), [AGENTS.md](../../AGENTS.md), [CLAUDE.md](../../CLAUDE.md). [Field Scan and Ama ML playbook](Rust_Coast_Field_Scan_and_Ama_Playbook.md) remains the detailed dataset/training guide.

## How to use

Do not rerun the initial 50+ build prompts or undo verified V3 work. V3.1 keeps all original prompt IDs; C16 and A19 are the only new prompts, inserted in dependency order. If C01–C04 are already underway/completed, use the audit and reconcile the new requirements rather than restarting. Start with C01, C02, C03, C04, C16 in Codex or Claude Code on current main. Arena prompts are bounded visual prototypes, not authority over chemistry, persistence or shipping. Give Arena the relevant existing source files, screenshots, typed props and proposal sections; if Arena cannot inspect the repository, paste those excerpts rather than asking it to guess. Coding agents own integration and tests. Each prompt is a separate task/session; supply the common prefix below each time. Use the order in this document (C11–C12 can run separately from core, only after data gates; avoid simultaneous edits to shared files). A18 is a polish pass, C15 final verification. If a gate fails fix it before continuing; freeze by Dec 31. No commits of untested application rewrites.

### Common prefix — use before EVERY prompt

```text
You are refining the existing Rust Coast repo, not starting a new project. Follow AGENTS.md, CLAUDE.md, docs/Rust_Coast_V2_Project_Proposal.md (V3.1 content) and docs/Rust_Coast_V3_Refinement_Playbook.md. Inspect the relevant existing files and state before edits. Preserve six official cKit procedures, stable IDs, simulations, sources, class scopes, .rustcoast and teacher exchange, both PWA and standalone file:// builds. Town, catalogue, Field Scan and teacher assignment must enter the same canonical official investigation and attempt; no duplicate mission/progress. Game-first: central expedition hub, one active objective, progressive disclosure and tactile apparatus instead of dossier views; Tasks is a projection of canonical evidence, with optional field/application activities and no independent points or official lab credit. Notebook grows from genuine discoveries; Ama is a deterministic continuous contextual companion; Field Scan manual-first and optional validated local model only. No answer spoilers before prediction/observation; keep safety, essential instructions, accessibility and scientific reference material accessible. No camera/photo/ML requirement. No remote runtime dependencies, cloud, new accounts, fabricated scientific values, false completion or mocked working controls. Keep complete accessible 2D mode, keyboard/touch, reduced motion, low bandwidth, local assets and credits. Core <5 MB, first-screen JS <500 KB gzip, optional model pack separate target <=10 MB. Do not introduce dependencies without explaining and seeking approval where required. Keep changes small and reversible. Report files changed, assumptions, test/preview evidence, unresolved issues, and exact next step. Do not claim tasks completed without verification.
```

**Arena addendum:** return scoped code/diff with component props and integration notes, preferably preview plus desktop/mobile screenshots; no invented data/state except clearly labeled isolated design fixtures that are never shipped. Do not rewrite the repository or claim commits/tests you cannot perform.

**Codex/Claude addendum:** inspect current main and available scripts, test before/after, preserve compatibility, record measured checks in docs/progress.md; commit verified changes to main with concise messages, no force-push or unrelated edits. If science unclear flag source gap; do not improvise. Do not treat Arena preview as verification.

## Ordered prompts

### 1. C01 — Baseline audit and freeze (Codex / Claude Code)

```text
Read all source-of-truth docs. Inventory actual main commit, routes, six experiment IDs, town legacy missions, renderer modes, current evidence/completion rules, Dexie/versioned exports, Field Scan/Ama and teacher flows. Reproduce the reported Corrosion Exposure incomplete-yet-complete attempt with a fixture; distinguish legacy state from rule error. Screenshot representative desktop/mobile screens. Run existing scripts and measure both build sizes; record current failures and actual commands in docs/progress.md. No UI rewrite or schema changes. Deliver a route-to-domain map, test matrix and reversible integration plan.

V3.1 refinement: Also audit first-time student comprehension: current goal/action visibility, permanent answer-key/reference panels, card-like apparatus, premature reference activity order; map actual task/field evidence data and check whether prior implementation already provides a reusable task contract. Record sources/gaps for teammate proposals; never publish attached raw documents.
```

### 2. C02 — Canonical investigation registry (Codex / Claude Code)

```text
Use existing official IDs, not newly invented IDs. Define typed location → official experiment/lesson/assessment references for harbor 1, materials workshop 2, shipyard 3, market 4, restoration studio 5, plating facility 6. Town, catalogue, teacher assignment and Field Scan use one route resolver and shared attempt scoped by learner/class. Preserve return origin, direct links and existing browser history. Test every entry route resolves the same attempt, resume, explicit new attempt, class-context isolation and direct access without story lock. No independent town game progress.

V3.1 refinement: Make hub and unified Tasks entry use that same canonical registry; navigation origin does not alter evidence or completion. Preserve direct catalogue/teacher access.
```

### 3. C03 — Legacy mission and storage migration (Codex / Claude Code)

```text
Inventory supported backup versions, Dexie tables, class packs and result exports before changing schema. Keep legacy mission records historically accessible; migrate only exact semantically equivalent verified evidence. Do not classify legacy shipyard completion as official fruit-cell completion without all required evidence. Use transactional migration, version validation and preview/confirm, preserve unknown or insufficient evidence with clear labels; never silently overwrite. Test supported old fixtures, corruption, checksums, rollback, current backups, teacher exchange and resume from different entry routes in both builds. Document migration decisions and irreversible changes, require owner approval if data would be lost.

V3.1 refinement: Retain field evidence provenance and existing supported task state where present; do not convert legacy stars or scores into achievements. C16 owns any minimal new task schema and migration; coordinate compatibility with it.
```

### 4. C04 — Scientifically correct completion rules (Codex / Claude Code)

```text
Audit all six cKit definitions and required conditions/checkpoints/assessment. Implement a deterministic validator for each ID near the domain, not renderer. Exp1 must record every required condition and time checkpoint, including late observations, plus assessment requirement; don't treat one sample or one early observation as done. Separate attempted, completed and mastery; allow all required trials within one attempt without forced resets. Preserve evidence across navigation and renderer changes; derive teacher and notebook metrics from validator. Tests for missing conditions/observation/assessment, edits, retry, legacy stale flags and complete cases for all six. Avoid inventing scientific values.

V3.1 refinement: Audit official Exp1 checkpoints against the guide: initial, 5 min, 15–20 min; 24 h extension is optional unless the reviewed digital curriculum explicitly requires it. Preserve previously supported evidence; document source mapping and test both required and optional cases, never silently change eligibility. Exp2 must allow no-clear-change evidence and require the actual six comparisons; grading must distinguish observed ranking uncertainty from reference order. Ensure no prediction screen exposes answer keys.
```

### 5. C16 — Unified evidence-derived task contract (Codex / Claude Code)

```text
Reuse existing canonical experiment registry, learner/class context, attempt, Field Scan observation and application records. Audit existing task state before creating types. Define minimum stable scoped task definitions/IDs (official investigations, optional visible-corrosion/coating/comparison field assignments, optional linked applications), evidence refs, provenance, reviewed deterministic predicates and active objective preference. Task status is a projection, not a second score engine; official 6/6 derives only from the canonical validator. Repeated save/import must be idempotent; no new lab, stars, coins, required camera, model, or achievement gates. Support manual descriptions and labeled curated alternatives; photo optional by consent. Add versioned migration and backup fixtures if needed, preserve legacy data without fabricated credit. Deliver typed route/task props for Arena, test active/skip/completion/resume, isolation, missing evidence, repeated save/import, legacy backup and existing official validator parity. No wholesale store replacement. This is the contract only; wire actual UI in C05/C08.
```

### 6. A01 — Shared visual system (Arena.ai)

```text
Prototype a coherent contemporary science field notebook system, crimson #C8102E, warm white #F8F7F3, charcoal #202326, steel #A4ADB4, natural blue #245C7A and oxide #A4512D. Use existing local fonts, semantic contrast and non-color cues. Create tokens and reusable buttons, navigation, labels, dialogs, scientific tables and evidence panels with focus/hover/disabled states. No huge headings, excessive borders, badges, numbered decoration or uniform red scenes. Produce React/TS component and CSS changes only, using existing dependency stack, preserve route/state props and local resources. Show mobile/desktop and reduced-motion samples.

V3.1 refinement: Design for an approachable educational game, not paper dossier framing. Reserve notebook paper textures for collected discoveries. Create a compact game HUD, objective strip, evidence drawer and restrained discovery feedback; display no fake score/currency. Exception (owner, 28 Dec 2026; Experiments 3 to 6 added 29 Dec): Experiments 1 to 6 may show points, stars and a game budget, earned from predictions, answers and decisions. They are saved per student and never change the 6/6 completion count. Prices are labelled "game budget". No lives, streaks, timers or leaderboards. Keep palette and readable age-appropriate interface.
```

### 7. A02 — Cinematic landing page (Arena.ai)

```text
Design a compact editorial website first fold: understated header, Rust Coast identity, one concise headline describing an interactive corrosion field notebook, a visually dominant coastal hero, clear Start/Continue button, secondary direct experiments and accessible local Load saved progress / Save progress when available. Teacher and Field Scan entry discoverable; one compact program gateway further down if needed. Use Bright Futures Framer as composition inspiration only, no copied template, assets or preschool style. Local lightweight still fallback, optional existing 3D lazy-load after content, no carousel or autoplay. Do not touch persistence; use actual existing callbacks. Show 1440×900 and 390×844, keyboard and zoom.

V3.1 refinement: Start/Continue enters the central expedition hub, not a menu of disparate features. Present the experience as a game and keep marketing copy short. Preserve accessible direct official experiment and teacher entry.
```

### 8. A03 — Student shell and navigation (Arena.ai)

```text
Create one responsive shell for Explore, Experiments, Field Scan and Notebook with contextual Ama affordance and secondary Your data/settings, teacher access via landing. Avoid nested site headers in lab. Use persistent route context, breadcrumbs/back only when helpful, concise status from real state, no separate landing for each feature. Mobile nav accessible with labelled targets and no obstructive panels. Connect passed handlers for actual routing; don't add parallel stores. Provide realistic resume, empty/error and keyboard states.

V3.1 refinement: Navigation becomes Explore (hub), Tasks (with direct six-experiment catalogue), Field Scan and Notebook. One active objective/resume control, compact official progress, contextual Ama; all views feel part of one expedition without forcing a map or story gate. Use existing domain-derived task projection.
```

### 9. A04 — Coastal diorama visual prototype (Arena.ai)

```text
Refine existing Three.js town composition without changing the simulation or introducing physics. Ghana-inspired fictional shoreline, readable harbor/shipyard, workshop, market, restoration studio, plating facility, credible coast, road, terrain, vegetation, simple water, weathering and staged ambient/directional lighting. Deliberate fixed three-quarter camera, depth, silhouette and relative scale; natural environment colors. Six location anchors from registry; bridge/pipeline/pier as scenery. Prefer grouped primitive meshes/instancing, minimal texture, no heavy postprocessing, local assets. Keep optional static/2D equivalent, reduced motion and context-loss fallback. Deliver modular scene with actual geometry/asset counts and no external dependencies.

V3.1 refinement: Compose the town as central game home, with room for objective/resume and compact real progress HUD without hiding map targets. The Rusting Pier is an Exp1 contextual landmark, not a new mission. Include optional field-task gateway without inventing extra locations.
```

### 10. A05 — Town hotspots and investigation entry (Arena.ai)

```text
Use the six canonical IDs and concise scientific questions. Provide an accessible list tied to map focus and six discoverable hotspots, selected location panel, real completion and resume, optional brief context before entering official lab. No independent shipyard/pipeline/bridge missions, no Coming Soon, no star/score, no forced prerequisite. Show 0/6 and partial/completed states from passed real state. Optional application decisions show plausible bounded visual feedback only when supported by evidence, not magical restoration. Direct catalogue access always available.

V3.1 refinement: Show a clear next action and one selected objective on the hub. Use contextual names such as The Rusting Pier alongside official lab titles. Task completion cues derive from canonical evidence; active field tasks open the same Scan workflow; no independent scores or fake achievements.
```

### 11. A06 — Experiment catalogue (Arena.ai)

```text
Design a compact six-investigation catalogue with official titles, location, inquiry question, genuine state (not started/in progress/complete), accessible resume/start and assignment context. Show all six without decorative numbering except official experiment number. Each card must resolve to same canonical ID and attempt as town/Field Scan. No second lab UI, duplicate completion or arbitrary progress. Mobile list version, empty teacher assignment, and no hidden mandatory story step. Use local artwork or reusable bench thumbnail, avoid giant asset loads.

V3.1 refinement: Provide the six official experiments as a direct accessible list within Tasks, distinct from optional field and application assignments. Keep official count derived exclusively from official validator.
```

### 12. A19 — Central expedition task interface (Arena.ai)

```text
Using C16 existing typed task props, prototype the Tasks view/drawer as part of the central town hub, with one active objective, resume, direct list of six official investigations, optional field assignments and short linked application decisions. Distinguish official 6/6 from optional discoveries and reflect genuine completed/partial/missing evidence. Show safe field task detail (observe visible corrosion, find coating, compare coated/uncoated); photo or manual/curated evidence acceptable, no unsafe locations or camera/model gate. Use concise action text, link to Field Scan or same canonical official attempt, return to hub and notebook. Avoid fake controls, stacked dossier panels, currency or second score. Render mobile/desktop, keyboard, empty, partial and complete; deliver component code and integration notes, no persistence rewrite.
```

### 13. C05 — Integrate landing, shell, town and catalogue (Codex / Claude Code)

```text
Review A01–A06 diffs, use only relevant components; reject new mock data/duplicate stores or unsupported dependencies. Wire actual canonical resolver, teacher entry, local progress actions, assignment scope and offline preparation. Remove old active mission routes or redirect only when safe, retain historical records and avoid claiming legacy equivalence. Ensure deep links, browser navigation and route origin behavior. Run route E2E, keyboard/axe, PWA and standalone offline, budget regression. Commit small tested slices, log known issues.

V3.1 refinement: Integrate A19 task view and C16 actual task projection alongside A01–A06. Verify first-time entry, hub objective/resume, official direct list, optional task skip, no map/story gate, task status after lab validation and on return. Do not ship fake progress from Arena fixtures.
```

### 14. A07 — Reusable tactile lab bench (Arena.ai)

```text
Prototype an apparatus-first workspace with official inquiry title, unobstructed bench, stage-specific controls and a collapsible evidence drawer. Stable camera with optional inspection; clear material textures, glass, labels, tool affordance, current condition; animations only reflect real domain state. Use controls for drag, tap and keyboard equivalents, accessible live readouts, explicit simulation time. Reuse across six official labs, no scientific state in visual components, no duplicated evidence or repeated source blocks. Source/methodology accessible in one section. Mobile layout prioritizes apparatus, not a dense form. Produce shared typed renderer contract against existing APIs.

V3.1 refinement: Progressive gameplay: one current objective (briefing/prepare/predict/observe/reveal/assess), one main action, minimal Ama text, clear apparatus and evidence on demand. No permanent source dossier or expected outcome/ranking before the learner attempts the investigation. Keep safety/instructions/accessible reference access, and allow return to incomplete observations. No rigid universal wizard; stage flow follows source.
```

### 15. A08 — Experiment 3 — Fruit Juice Objective (Arena.ai)

```text
Use the already implemented official procedure and actual apparatus, not a new shipyard simulation. Center fruit/electrolyte, electrodes, leads and meter with tactile connection controls, clear polarity, current condition and genuine readings (disconnected differs from zero). Support required combinations, compare evidence, prediction, record and explanation. Keep a clear accessible alternative to drag/connection. Present shipyard sacrificial-anode relationship as optional analogy after lab, not seawater data. Read §6 and current definitions; preserve every required step, no invented values, no physics dependency. Deliver components using shared state.

V3.1 refinement: Show a short shipyard question and stage-specific apparatus actions; reveal scientific explanation after collected observations. Do not pre-display expected values or correct combinations.
```

### 16. A09 — Experiment 1 — Corrosion Exposure (Arena.ai)

```text
Make the four actual cKit containers visually central, with distinct labeled conditions and readable samples, material changes and timeline. Controls should select/advance/record the required conditions and observation checkpoints without resetting all others. Evidence drawer compares conditions and clearly shows missing observations. Do not invent time acceleration results or qualitative/quantitative readings; use official domain output only. No completion flag from view navigation, only validator. Test visual states for unobserved, partial, later and complete trials, mobile layout and non-WebGL fallback.

V3.1 refinement: Use The Rusting Pier briefing with official four-condition comparison. Virtual preparation/labeling, prediction, initial and 5-minute and 15–20-minute observations per audited cKit requirements; optional 24h extension unless reviewed digital curriculum requires it. Don't fabricate temperatures. Optional lightweight Atomic Zoom after evidence: ACME, electrons through metal/ions in electrolyte, clear provenance and reviewed explanation; static accessible equivalent. Short linked pier protection decision is optional, same experiment record. Do not add actual chemical recipes or extra required cup.
```

### 17. A10 — Experiment 4 — Poly Coat (Arena.ai)

```text
Use the existing official six-trial protocol and exact material/condition definitions. Create a tactile surface preparation/coating inspection workspace with recognizable labeled samples and controls, clear before/after comparison and evidence for each required trial. Keep official sequence, record observations and optional market application. Never use decorative coating color to imply verified protection without domain evidence. Accessible non-drag controls and explicit simulation state; no new hardcoded chemistry or numerical values.

V3.1 refinement: Introduce a short market protection question; students manipulate virtual apparatus and discover results before the explanation. Keep optional application linked to same evidence and no new task credit for official work.
```

### 18. C06 — Integrate core labs and acceptance (Codex / Claude Code)

```text
Integrate shared bench and A08–A10 against existing domain. Validate official procedure, actual expected actions and evidence with §6/source material; compare before/after results. Add render-mode parity and full multi-trial E2E coverage, including older incomplete Exp1 fixtures, resume across routes, teacher assignments/results and backup round trip. Preserve source references and actual assessment; test PWA and standalone offline, keyboard, reduced motion and touch. Do not polish extra labs until 3,1,4 genuinely pass, or document blockers.

V3.1 refinement: Verify progressive reveal and no default spoilers, C04 required checkpoint audit, first-time learner begins without reading a dossier, and returns to hub with real evidence-derived task/progress. Defer Atomic Zoom animation if needed; retain reviewed explanation.
```

### 19. A11 — Experiment 2 — Mr. Copper and Miss Sulfate (Arena.ai)

```text
Refine existing bench using labeled official materials/solutions and domain-controlled visual observations. Show the relevant surface/solution changes at the correct steps, clear before/after comparisons and evidence capture for official conditions. Materials workshop context remains optional. Use existing content for scientific wording and units; never add inferred reaction rates or new chemistry. Shared bench and accessible alternative, mobile controls, no duplicated quiz/attempt.

V3.1 refinement: Reframe as mystery blue solution: Ama briefing, virtual sample preparation/labeling, prediction, actual observations (including no-clear-change), learner ranks by consistent observed criteria, then reveal copper sulfate, reference order and copper-deposition misconception; never show answers in initial side panel. Explain passivation and why tin/lead observations may be difficult to distinguish. Optional brief dance-story visual analogy after discovery, no scoring stereotypes or separate minigame. Reviewed question bank for short contextual checks/teacher practice, not compulsory 40-question test; shuffle stable answer IDs if appropriate.
```

### 20. A12 — Experiment 6 — Silver Pennies (Arena.ai)

```text
Refine the actual cKit apparatus/stages with recognizable samples, carefully differentiated surface appearance, source-accurate controls and observable states. Preserve all current official constraints, outcomes and assessment; no extra invented material or universal claims. Plating facility context can explain transfer while keeping official method intact. Use shared evidence controls and accessible labels, consistent camera and materials, real state only; no hardcoded answer.

V3.1 refinement: Stage controls and evidence disclosure progressively; do not reveal the expected plating result before prediction. Keep short scientific explanation after observation.
```

### 21. A13 — Experiment 5 — Quick Silver (Arena.ai)

```text
Create a visually clear conservation bench with official materials and steps, strong side-by-side sample comparison, state-driven appearance and simple stage-specific controls. Preserve source-reviewed process, safety language, observations and discussion; do not imply all tarnish is rust or all corrosion is removable. Restoration studio context is optional and same official ID. Include keyboard/mobile equivalents and shared evidence/assessment, no fake progress.

V3.1 refinement: Reveal the conservation mechanism after the learner observes the samples; no up-front answer dossier. Use brief contextual actions and linked optional application.
```

### 22. C07 — Integrate and verify remaining existing labs (Codex / Claude Code)

```text
Integrate A11–A13 in priority 2,6,5. Inspect real content and tests rather than trusting prototype mockups. Ensure all six use common registry, evidence, resume and completion; no visual override of domain. Check official sources and assessment, renderer equivalence, teacher plan, assignment and result. Verify each separately; if a lab fails release criteria mark honest status and do not regress already verified core. Record educator-reviewed uncertainties.

V3.1 refinement: Verify no initial answer spoilers, especially Exp2 reference order, expected deposit and source sidebar; assess ranking and explanation with observed uncertainty, not merely speed. Keep optional dance explanation and question bank bounded and source-reviewed.
```

### 23. A14 — Scientific notebook redesign (Arena.ai)

```text
Design a meaningful collection of discoveries: by experiment and field record, actual prediction, condition/time observations, comparison, conclusion, optional application, editable reflection, source methodology. Evidence should be automatically assembled from real recorded actions, not a fake handwritten worksheet or generic dashboard. Indicate missing items and partial attempts; allow reopening active lab and saving .rustcoast. Field Scan photos optional, with clear local retention/deletion. Empty, partial, full and class/independent contexts. Use a restrained notebook motif, good reading hierarchy and accessible tables/print.

V3.1 refinement: Notebook is the player's growing collection, not a prefilled textbook. Prioritize actual discoveries, optional photos, provenance (real/manual/curated/virtual), notebook entry details on demand and a return-to-task/experiment action. Missing evidence and partial attempts stay accessible without dominating the journal.
```

### 24. A15 — Field Scan integrated visual flow (Arena.ai)

```text
Prototype manual-first mobile and desktop observation UI, import image or optional camera, inspect/crop, enter description/context, compare curated examples, confirm/correct tentative finding, link relevant official investigation, save actual notebook observation. Make unknown/uncertain and manual/no pack states natural. No automatic inference or invented score; only show actual installed model result via existing integration. Explicit opt-in retained photo, bounded and deletable; default no raw backup/teacher photo, no network. Never diagnose safety or mechanism from image. Do not create separate lab.

V3.1 refinement: Field Scan is invoked by optional field assignments: visible corrosion, protective coating, compare protected/unprotected objects. Show clear objective and evidence requirement, safe accessible observations only, no restricted areas/unsafe touching, optional camera, manual description and labeled curated examples. Confirmation saves one linked notebook observation/task record; repeat save does not award extra progress and no official completion changes. No retention requirement.
```

### 25. A16 — Ama contextual companion (Arena.ai)

```text
Design a consistent original friendly but mature field mentor portrait/affordance, compact contextual hint panel for prediction, apparatus error, missing evidence, explanation and optional field observation, three escalating hint levels when requested. No fake chat typing, general chatbot or modal interruption; short reviewed text from actual deterministic rules. Keep dismissible, keyboard/screen-reader accessible, mobile non-obstructive, context persists appropriately across navigation, no spoilers by default. Show fallback when there is no context; no external API or model.

V3.1 refinement: Ama is a continuous expedition guide: initial objective, apparatus prompts, prediction, observation, reveal, explanation, task return and reflection. Speak in short age-appropriate lines. Never reveal outcomes before prediction, give graduated hints on request, no mandatory dialogue blocking lab access. Reviewed deterministic rules only.
```

### 26. C08 — Connect notebook, Field Scan and Ama to shared domain (Codex / Claude Code)

```text
Implement canonical evidence projection and typed Field Scan observation/link (optional attempt ID), no duplicated storage or completion. Integrate actual manual path with privacy controls, photo opt-in/size/metadata stripping/delete, no default photos in exports, actual model states only. Ama dispatches reviewed contextual hints from real domain events; validate no unprompted full answer or fabricated inference. Test notebook consistency on edits/resume and import, direct Scan-to-lab same attempt, learner correction and no auto-completion, class isolation, offline both builds. Preserve existing model playbook and separate pack.

V3.1 refinement: Integrate C16 and A19 with notebook/Scan/Ama. Evidence-linked tasks update automatically, repeat confirmations/imports do not duplicate progress, field task manual/curated alternative never changes 6/6, class/independent scope persists, task evidence refs survive safe backup roundtrip without mandatory photo retention. Validate real vs curated provenance, optional application outcomes, resume and no spoilers. Minimal optional achievement cues only from actual evidence; defer expanded achievements.
```

### 27. A17 — Teacher and Your data refinement (Arena.ai)

```text
Improve teacher workspace with professional compact class/assignment/result review, lesson plan preview, clear import/export and missing evidence versus wrong answers, accessible data tables/print. No live dashboard implication or invented metrics. Your data distinguishes .rustcoast progress backup, class packs, results and standalone app; save/load confirmation, recoverable errors, offline readiness, graphics quality and optional model install/remove. Preserve existing format callbacks and scope; no cloud sync or destructive auto-merge. Keep landing save/load visible.

V3.1 refinement: Teacher view may expose full reviewed sources/answer key and question bank intentionally; student view does not. Optional task records are separate from official grade/completion; label curated vs observed. Preserve privacy.
```

### 28. C09 — Teacher parity and portable progress (Codex / Claude Code)

```text
Integrate A17 with current schema and canonical validator. Test teacher assignment of any official ID, class pack import offline, student results export and teacher ingest, duplicate/version conflicts, incomplete vs incorrect, teacher plans/quiz, and class/anonymous separation. Validate .rustcoast old/current checksum/schema, preview, confirmation, roundtrip, corruption, transfer, storage quota and rollback. Test actual standalone file:// with no network, and offline cached PWA. No raw field photo in default exchange. Document supported versions and only claim verified behaviors.

V3.1 refinement: Test task data and notebook refs in .rustcoast compatibility including versions that lack tasks, no photo dependency, repeated import and teacher scope. Optional activity shows separate results only if supported/reviewed; never changes official completion/grades.
```

### 29. C10 — Graphics quality and performance (Codex / Claude Code)

```text
Measure current and refined assets, first-screen gzipped JS, full core builds, optional pack separate, GPU context loss, startup and responsiveness on available representative low-spec/mobile browser; distinguish measured hardware from emulation. Ensure lazy Three.js chunks/assets cached for offline use, no network/remote URLs, no excessive draw calls/pixel ratio. Add tier settings or automatic fallback with explicit user override and reduced motion; preserve same state on mode switch. Core <5 MB and first-screen JS <500 KB gzip; if exceeded reduce assets/scene complexity, not science. Record actual measurements.

V3.1 refinement: Measure hub, progressive bench and optional illustrative animations; replace Atomic Zoom with lightweight accessible static explanation if it threatens core budgets or timing.
```

### 30. C11 — Model dataset and training gate (separate track) (Codex / Claude Code)

```text
Follow Field Scan & Ama implementation playbook, especially dataset rights/provenance and grouped split. Audit actual existing data/weights/runtime before training anything; do not assume model exists from UI. Obtain owner approval for unresolved licences. Train reproducible lightweight visible rust/non-rust model with hard negatives and abstention, no leakage across original image/asset/site, reviewed held-out real examples, per-class metrics and known failures. Deliver model card, licence register, dataset manifest and reproducible scripts, no private raw datasets in git. Do not claim successful quality until held-out evaluation. Skip if rights or evidence insufficient.

V3.1 refinement: Model remains optional enhancement of the field task workflow; no dataset collection from students without explicit approved policy/rights and consent. Keep separate from core game priorities.
```

### 31. C12 — Optional browser model integration (Codex / Claude Code)

```text
Only after C11 independent gate passes: integrate genuine inference using verified local runtime/weights pack, opt-in install/remove, integrity/version, separate target <=10 MB incl JS/WASM/weights, offline once installed and no startup/precache dependency. Test actual browser artifact predictions against held-out samples and uncertainty thresholds, corrupted pack, unsupported device and manual fallback. Photos never leave device, no automatic diagnosis or progress. Portable HTML manual path remains fully functional; if size/device/rights/quality fail keep honest manual-only. Update model card and credits.

V3.1 refinement: Field task completion depends on learner-confirmed observation, not model label/confidence. Verify camera-less and pack-less paths with identical task eligibility.
```

### 32. C13 — Accessibility and end-to-end journey QA (Codex / Claude Code)

```text
Use actual deployed build and local production artifacts. Test landing → town → official lab → observe → notebook → apply; direct catalogue same attempt; Field Scan → same lab; Ama context; teacher assign/import; old .rustcoast restore; fresh offline after preparation and standalone file://. Test keyboard only, screen reader semantics, focus, color contrast, zoom/narrow viewport, reduced motion, touch alternative and WebGL unavailable. Verify no uncaught errors, false completion, dead-end town markers, fake controls or remote calls. Prioritize blockers; keep screenshot/test evidence and honest skipped checks.

V3.1 refinement: Add a first-time learner test without developer coaching: start from landing, find active task, understand and begin without manual, predict before answer reveal, complete verified evidence, return hub, record field task via manual/curated alternative and optional photo, notebook update, retry/restore. Check no duplicate progress or unexpected official credit, and explicit safety/consent.
```

### 33. C14 — Release candidate and final main verification (Codex / Claude Code)

```text
Review diffs for unintended regressions and secrets, assets and dataset licences, CREDITS, dependency lockfile, docs/progress, all source traceability. Run scripts from current package manifest (typecheck, tests, build, e2e where available), inspect both artifacts and budgets, verify offline in clean browser and representative hardware. Prepare clear limitation report, required competition documents using official templates, no raw kit in public git; feature freeze and no late rewrite. Commit only verified changes to main in reversible increments, no force push; check deployment matches intended commit, report commit SHA and remaining limitations. Submission itself requires correct official repo/portal and owner confirmation.

V3.1 refinement: Freeze major product decisions; prioritize duplicate removal, scientific reliability, coherent game UI, offline/teacher gates, then optional validated recognition. Cut optional animated Atomic Zoom, advanced achievements and graphics rather than delay release; publish only verified behavior.
```

### 34. A18 — Final consistency pass (after integration) (Arena.ai)

```text
Inspect actual integrated pages across desktop/mobile rather than starting from scratch. Refine spacing, hierarchy, labels, alignment, natural scene materials, control density and visual continuity only; preserve all functionality. Prioritize first fold visible start, six legible hotspots, bench central apparatus, authentic evidence notebook. Remove redundant numbering, boxes, repeated text and references while keeping source links, privacy and required scientific instruction. Ensure contrast, focus, motion, no clipped controls. Return small scoped diffs, before/after and tests for any affected interaction.

V3.1 refinement: Check game-first feel rather than merely tidier dossier: one objective, clear primary action, real laboratory focal point, connected game HUD, no permanent spoilers/reference wall, growing discovery notebook. Avoid unnecessary new mechanics.
```

### 35. C15 — Final regression and handoff (Codex / Claude Code)

```text
After A18 rerun affected plus full critical tests, offline and budgets; verify all six canonical routes still agree, real model only if validated, no incorrect completion. Freeze changes, document commit and test logs, remaining issues, artifact sizes and deployment verification. Produce owner-facing checklist: three mandatory labs, teacher module, actual offline, source docs, submission files, optional six/model/visual extras. Do not certify untested or simulated work. Push verified fixes to main; no unrelated changes.

V3.1 refinement: Verify task idempotence, field alternatives, canonical 6/6, progressive reveal, teacher distinction and legacy roundtrip. Report honest omitted optional enhancements and separate model status.
```

## Release gates

- Game-first usability: central hub, clear task and action, progressive reveal, no answer spoilers, connected discovery notebook, optional field assignments (manual/curated alternatives), reviewed contextual Ama. Verify task idempotence, provenance, class isolation and no independent official credit.
- Canonical identity: six stable official IDs; same learner/class attempt from town/catalogue/Field Scan/assignment; legacy record migration tested; no independent town practice or false completion.
- Core science: 3, 1, 4 verified full official procedures and teacher workflow before extras; 2, 6, 5 individually validated, never claim incomplete labs.
- UX: visible start/continue and local file entry, accessible map/list, apparatus-first bench, actual source/method section, useful notebook and contextual guide.
- Offline: real PWA cache preparation + no-network relaunch, portable file://, migration and exchange, actual size budgets/device checks; record failures. Model optional only, no impact on manual core.
- Delivery: small reversible commits to main, clear evidence and unresolved limitations; official competition submission separate from Git push.
