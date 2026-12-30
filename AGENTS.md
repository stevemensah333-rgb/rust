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
  [docs/fieldscan-release.md](docs/fieldscan-release.md) (the shipped
  rust checker) and [docs/fieldscan-model-v1.md](docs/fieldscan-model-v1.md)
  (v1 history).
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

## Current status (25 December 2026)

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
- **Field Scan rust checker (owner decisions, 25 Dec 2026;
  merged to main on 25 Dec 2026, commit 9a70aea):** the supplied candidate
  `refit-robust-dev-20261225` (locked 0.55 score cut, not a probability)
  replaces v1, which stays in `src/fieldscan/contract.ts` as a record and
  can no longer run. Its 13.5 MB package is committed under
  `public/fieldscan/refit-robust-dev-20261225/` and downloads only when a
  learner taps Download in Field Scan; it is verified by SHA-256, stored
  in its own IndexedDB and never backed up or exported. It gives one of
  three outcomes with no number. **`ownerApproval` is false and only the
  owner changes it**: until then the checker is a restricted preview,
  hidden unless the person turns on the preview in Your data. It is an
  educational prototype, not inspection, safety or validated recognition.
  **Do not train, retune or replace the model or its 0.55 threshold.**
  Evidence and limits: docs/fieldscan-release.md (v1 history:
  docs/fieldscan-model-v1.md).
- V3.2 progression is built (Tasks 1–12): route soft lock, marks, ranks,
  achievements, careers audit, landing, visual
  town restoration, the G11 integration test and the G12 journey
  end-to-end tests with full QA (docs/regression-matrix.md).
- Branch `v3` (30 December 2026) joins `main` with the six playable games.
  Each lab opens as its game; the earlier lab bench ("Simple version") is
  removed. Exp1's protection decision is inside its game and drives the
  harbour; a pier decision saved earlier still counts.

### The six games and the summer ending
- KAPLAY only draws. Controls and text are HTML, and evidence goes through
  the experiment session reducer, so completion rules are unchanged.
- Exp1 voyage (`src/game/voyage`): four cups, with a learner note for each
  cup at 15–20 minutes before the example words (rules version 2).
- Exp2 foundry (`src/game/foundry`): never names copper sulfate before the
  learner finds the hidden metal.
- Exp3 electrical bay (`src/game/bay`): never shows the voltage order
  before the learner ranks the metals. The beacon's 5 V is a game rule.
- Exp4 market (`src/game/market`): dissolving the can is a virtual
  demonstration. Never give amounts, concentrations or pH numbers.
- Exp5 restoration studio (`src/game/studio`): never give a recipe,
  amounts, a temperature or a smell. Aluminium is the anode here; this is
  not cathodic protection.
- Exp6 plating floor (`src/game/plating`): never give a recipe, strengths
  or a thickness, and never say which way the leads go before the learner
  has tried. The bonus round never counts towards completion.
- The summer ending (`#/ending`, `src/game/ending`) opens only when all six
  labs are complete. It adds up the best games and shows ten jobs; it saves
  nothing and never locks a lab.

## Non-negotiables

### Offline and privacy
- Works fully offline. Never load anything from third-party URLs at run
  time: no CDN fonts, scripts, images, analytics or cloud AI. Core assets
  are bundled.
- No server, no accounts, no backend, no telemetry, no data leaving the
  device. No student data transmission.
- The optional Field Scan rust checker package is an explicit
  same-origin download on request, verified for offline use, never a
  startup or precache dependency, and never able to block the labs.
- Student photos stay on the device: opt-in retention only, compressed,
  bounded and deletable, excluded from default backups and teacher
  exports. Field Scan suggests visible patterns; it never diagnoses
  mechanisms or structural safety, and never fakes a prediction. The rust
  checker reaches all learners only through the release control in
  product-spec.md §9.2 (technical checks plus owner approval); until then
  it is a preview a person turns on in Your data.

### Builds and budgets
- `npm run build` must produce both outputs: the PWA in `dist/` and a
  single self-contained `dist-single/rust-coast.html` that works when
  opened from `file://`.
- Complete core: PWA and standalone each under 5 MB. First-screen JS under
  500 KB gzipped. The optional Field Scan package is measured separately,
  limit 15,000,000 bytes including JS, WASM, weights, manifest and
  licences (owner decision, 25 Dec 2026), and is never needed for the
  core. Manual Field Scan and Ama must work in the standalone HTML.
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
  6/6 count. No stored unlock flags. Rewards exception (28–30 December
  2026, for the owners to confirm before it reaches `main`): the six games
  may show points, stars and a game budget, earned from predictions,
  answers and decisions. They are saved per learner, shown beside ranks and
  achievements, and never change the 6/6 count, a rank or an achievement.
  Prices are labelled "game budget". No lives, streaks, timers or
  leaderboards.
- Ama is deterministic, source-reviewed and offline, not an LLM. No AI
  grading of open text.

### Rights and repository hygiene
- Assets must be CC0, MIT or OFL, and every one gets an entry in
  CREDITS.md.
- Audit dataset provenance, permission and model-weight redistribution
  rights. Ask for explicit approval for any other licence, including
  CC BY (approved on 25 Dec 2026 for the rust checker's sources only, see
  CREDITS.md). No raw datasets, model weights or unapproved model assets
  in git.
- Never commit secrets, raw contest-kit files, raw team documents, private
  team information, `.claude/`, `.superpowers/`, raw datasets, research
  evidence or any model other than the one owner-approved rust checker
  package in `public/fieldscan/refit-robust-dev-20261225/`.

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

Vite, React 19, TypeScript (strict), Dexie, KAPLAY (the six games and the
ending, drawing only), Three.js (optional 3D town, used directly), vite-plugin-pwa, vite-plugin-singlefile, Vitest, Playwright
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
