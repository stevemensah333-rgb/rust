# AGENTS.md: Rust Coast development instructions

The binding instructions for every coding agent and contributor working in
this repository: Codex, Claude Code and people alike. CLAUDE.md adds only
Claude-specific notes and defers to this file.

## Read first

- [docs/product-spec.md](docs/product-spec.md): the canonical product
  specification (what Rust Coast must do, the science rules, the six labs,
  Field Scan model gates, design language, budgets and owner decisions).
- [docs/architecture.md](docs/architecture.md): how the code is organised,
  data flow, persistence and scopes, build outputs, testing layers.
- [docs/progress.md](docs/progress.md): current status, open items and
  the milestone record. The full history is in
  [docs/archive/development-history.md](docs/archive/development-history.md).
- Latest plan: [docs/superpowers/plans/2026-12-23-v3.2-progression.md](docs/superpowers/plans/2026-12-23-v3.2-progression.md)
  (all 12 tasks built) with
  [docs/progression-rules.md](docs/progression-rules.md).
- Supporting references: [docs/storage.md](docs/storage.md),
  [docs/experiment-domain.md](docs/experiment-domain.md),
  [docs/science-sources.md](docs/science-sources.md),
  [docs/fieldscan-model-v1.md](docs/fieldscan-model-v1.md).
- Older proposals, playbooks and plans are in `docs/archive/` for history
  only. Where they conflict with product-spec.md, product-spec.md wins.

## Decisions

- If a task conflicts with the product specification, or needs a material
  product decision it does not cover, **stop and ask the owner. Do not
  guess.**
- Major product decisions are frozen for the 4 January 2027 deadline. Do
  not change completion criteria, scientific behaviour or file formats
  without owner approval.
- Inspect the existing implementation before changing it. Preserve
  completed, verified work; do not restart earlier prompts or rebuild the
  project.
- Priorities: science, teacher functionality, accessibility and offline
  operation come before graphics. No fake controls, mock state or
  placeholder features presented as working.

## Current status (24 December 2026)

- Six official labs are built and playable. Official completion comes only
  from the per-experiment evidence rules in `src/content/experimentDefs.ts`
  via `evaluateCompletion` (`src/sim/completion.ts`). Exp1 uses completion
  rules version 2 for new trials; older trials keep version 1.
- The task contract (`src/tasks`) and the student shell (Explore, Tasks,
  Field Scan, Notebook; `src/app/AppShell.tsx`) are built. Tasks is a
  projection of canonical evidence.
- Manual Field Scan is built: description, optional on-screen-only photo
  (camera or file) and curated alternative. Notes save
  `photo: null, classification: null`, never change 6/6 and are not in
  teacher results.
- Ama is the deterministic on-request guide (`src/app/ama`), not an LLM.
- Zustand was removed (commit 972c374) and is not part of the stack.
- **Field Scan model v1 is NOT released.** The C11 independent evaluation
  failed (2/32 corrosion photos suggested at the locked 0.98; all release
  criteria fail) and every gate in `src/fieldscan/contract.ts` stays false.
  Only a private, opt-in experimental demonstration exists: a person
  imports the private 13.19 MB pack (over the 10 MB target) in Your data;
  it is verified by SHA-256, stored in its own IndexedDB, and never
  shipped, committed, backed up or exported. It is not public validated
  recognition. **Do not retrain, replace or retune the model or its 0.98
  threshold.** Evidence: docs/fieldscan-model-v1.md §6–9.
- V3.2 progression is built (Tasks 1–12): route soft lock, marks, ranks,
  achievements, careers audit, landing, the Exp1 pier decision, visual
  town restoration, the G11 integration test and the G12 journey
  end-to-end tests with full QA (docs/regression-matrix.md).

## Non-negotiables

### Offline and privacy
- Works fully offline. Never load anything from third-party URLs at run
  time: no CDN fonts, scripts, images, analytics or cloud AI. Core assets
  are bundled.
- No server, no accounts, no backend, no telemetry, no data leaving the
  device. No student data transmission.
- The optional Field Scan model/runtime pack is an explicit same-origin or
  local install, verified for offline use, never a startup or precache
  dependency, and never able to block the labs.
- Student photos stay on the device: opt-in retention only, compressed,
  bounded and deletable, excluded from default backups and teacher
  exports. Field Scan suggests visible patterns; it never diagnoses
  mechanisms or structural safety, and never fakes a prediction. A model
  may reach learners only after the gates in product-spec.md §9.2 pass;
  otherwise ship manual only.

### Builds and budgets
- `npm run build` must produce both outputs: the PWA in `dist/` and a
  single self-contained `dist-single/rust-coast.html` that works when
  opened from `file://`.
- Complete core: PWA and standalone each under 5 MB. First-screen JS under
  500 KB gzipped. The optional Field Scan pack is measured separately,
  target ≤ 10 MB including JS, WASM and weights, and is never needed for
  the core. Manual Field Scan and Ama must work in the standalone HTML.
  Do not relax a budget silently.

### Data and files
- Preserve local IndexedDB persistence (Dexie) and autosave.
- Preserve `.rustcoast` backup and restore, including every supported
  older file version. Validate imports before restoring; show a preview;
  never silently overwrite or merge. Expose Save progress / Load saved
  progress on the landing page and in Your data.
- Keep backups, teacher class packs and student result exports distinct.
- Version and test storage, exports, migrations and class/independent
  learner isolation. Migrate only verified equivalent evidence; never
  auto-award old or unverified work.

### Science and content
- Content is data: official experiments, contextual scenarios, dialogue,
  quiz questions, lesson-plan text and simulation values live in
  `src/content/` as typed data, never hard-coded in components.
- The simulation engine (`src/sim/`) is plain TypeScript with no React or
  DOM imports. Every chemistry rule has a Vitest test.
- Never invent scientific values. Every number in the simulation data needs
  a source comment. If no source exists, use a clearly marked PLACEHOLDER
  and tell the owner. Never present model output as real measurement.
- Only the six official labs, through the canonical validator, change the
  6/6 count. No parallel scores, currencies, stars, XP or stored unlock
  flags.
- Ama is deterministic, source-reviewed and offline, not an LLM. No AI
  grading of open text.

### Rights and repository hygiene
- Assets must be CC0, MIT or OFL, and every one gets an entry in
  CREDITS.md.
- Audit dataset provenance, permission and model-weight redistribution
  rights. Ask for explicit approval for any other licence, including
  CC BY. No raw datasets, model weights or unapproved model assets in git.
- Never commit secrets, raw contest-kit files, raw team documents, private
  team information, `.claude/`, `.superpowers/`, or the Field Scan pack.

### Design and accessibility
- Palette, type and shape rules: product-spec.md §12. Rust colours only for
  iron or steel rust. Crimson never in scenery or apparatus.
- The primary route is a real landing page. Three.js/WebGL is optional; a
  complete accessible 2D mode is mandatory and the scientific domain does
  not depend on rendering.
- Every drag action has a tap and keyboard alternative. Visible focus.
  Respect `prefers-reduced-motion`. Use accessible HTML controls and cues
  beyond colour.
- Interface text: plain words, active verbs, sentence case, about a
  13-year-old reading level.

## Stack

Vite, React 19, TypeScript (strict), Dexie, Three.js (optional 3D,
used directly), vite-plugin-pwa, vite-plugin-singlefile, Vitest, Playwright
(with axe). Node 24 or newer (`.nvmrc`). Do not add a dependency without
explaining why and getting approval where needed. Keep this stack unless a
change is explicitly justified and approved.

## Working style

1. Check the existing code, current status, the specification and the
   relevant tests before changing anything.
2. Make a narrow, reviewable change. Add or update tests. Write down
   assumptions.
3. Before saying a task is done, run `npm run typecheck`, `npm test` and
   `npm run build`, and for user-facing changes `npm run test:e2e`. For
   anything touching offline behaviour, check it offline (PWA after the
   first visit, and the single file from `file://`). Check save and restore
   when affected. Show the evidence. Report skipped or failing checks
   honestly.
4. For rendering changes, check budgets, accessibility and real-device
   performance.
5. When a milestone finishes, update `docs/progress.md` with what's done,
   what's next and any open questions. Keep it short; long logs go to
   `docs/archive/development-history.md`.
6. Do not claim completion from an Arena preview, screenshots, a
   successful compile or an earlier test run.

Prototype UI in Arena first (Arena.ai is the primary prototyping tool),
then integrate and verify the real code. Arena prototypes stay inside
bounded components, keep the real domain
contracts, and use no mock state or fake controls. Coding agents own
integration, migrations, validation, rollback and commits.

## Git and delivery

- Small, reversible, verified commits. Stage explicit paths; never
  `git add -A`.
- Push targets: verified changes go to `main` on the official team
  repository, remote `team` (github.com/ampp-hackathon-2027/team-002). Its
  `main` at 4 January 2027 23:59 UTC is the submission. Then push the same
  `main` to the personal mirror, remote `origin`
  (github.com/stevemensah333-rgb/rust), so the two stay in sync.
- No force-push. Do not overwrite unrelated or concurrent work. Do not
  deploy an untested rewrite.
