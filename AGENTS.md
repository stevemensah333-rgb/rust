# AGENTS.md — Rust Coast V3

Instructions for Codex and any other coding agent working in this repository.

## Read first

- [V3 Project Proposal (existing filename)](docs/Rust_Coast_V2_Project_Proposal.md) is the current product and technical source of truth.
- [CLAUDE.md](CLAUDE.md) contains the aligned project rules.
- [Field Scan & Ama implementation playbook](docs/Rust_Coast_Field_Scan_and_Ama_Playbook.md) defines the optional ML dataset/training/validation workflow, offline tutor, integration and additional prompts.
- Read [README.md](README.md) and [docs/progress.md](docs/progress.md) before implementing. The original December 13 design is a historical reference; V3 takes precedence on conflicting product decisions.
- Inspect the existing implementation before making changes. Ask the owner when a material product decision is not specified.

## Product priorities

- Rust Coast is an interactive field notebook for corrosion science, with a real website landing page, a coastal diorama, virtual experiments, and a teacher workspace.
- All six official cKit experiments are in scope. Complete and validate Experiments 3, 1 and 4 first, then 2, 6 and 5. Never count unfinished or unverified experiments as complete.
- Science, teacher functionality, accessibility and offline operation take priority over graphics. Never invent scientific values or misrepresent model data as real-world measurements.
- Use the proposal's design language. Three.js/WebGL 2 is conditional on an early measured performance spike; preserve a complete, accessible 2D equivalent. Keep rendering separate from simulation state.
- Use Arena.ai as the primary visual/interactive prototyping tool. Integrate its actual code carefully rather than replacing the working application wholesale. No fake controls or placeholder features presented as functional.

## V3 architecture and visual refinement rules

- One official investigation per stable cKit experiment ID, not separate town and lab practices. Town, direct catalogue, assignment and Field Scan recommendations open the same canonical attempt in the active learner/class scope. Resume by default; explicit new attempt only. No independent town stars, scores, completion or duplicate quiz/bench.
- Location registry: harbor → 1 Corrosion Exposure; materials workshop → 2 Mr. Copper and Miss Sulfate; shipyard → 3 Fruit Juice Objective; market → 4 Poly Coat; restoration studio → 5 Quick Silver; plating facility → 6 Silver Pennies. Bridge/pipeline/pier can be contextual scenery, never dead-end Coming Soon missions. Optional application decisions belong to the same experiment and remain separate from completion. Fruit cell is an analogy, not ship/seawater measurements.
- Preserve historical mission records; migrate only verified equivalent evidence. Derive completion from every required condition/checkpoint and configured assessment, not visited screens or old flags. Audit the observed premature Exp1 completion. Distinguish attempted/completed/mastered; teacher and notebook use the same canonical evidence. Version and test storage, exports, migrations and class/independent learner isolation.
- Student shell: Explore, Experiments, Field Scan, Notebook; Your data/settings secondary, teacher direct entry. Ama context follows the learner, not a competing destination. Field Scan suggestions link to official IDs and never auto-complete experiments. Notebook is evidence and reflections, not parallel scores.
- AMPP-inspired red and warm white, natural coastal colors, scientific semantics; proposed palette in proposal §4, no unlicensed official branding. Compact cinematic landing with visible primary action, less decoration; detailed coastal diorama with accessible list; tactile apparatus-first labs with contextual controls and collapsible evidence; meaningful notebook. Framer inspiration is composition only, not a template rebuild or copied design/assets.
- Prototype in Arena within bounded components; preserve actual domain contracts, use no new mock state or fake controls; code agents own integration, migrations, validation, rollback and commits. Read the [V3 refinement playbook](docs/Rust_Coast_V3_Refinement_Playbook.md). Do not repeat the initial 50+ prompts or restart the project.

## Non-negotiable engineering constraints

- No required runtime internet requests, external CDNs, accounts, backend, cloud AI inference, analytics or student data transmission. Ama uses deterministic reviewed TypeScript rules. Field Scan must work manually; optional actual on-device model inference only after data/rights/evaluation gates; no LLM, no fake predictions.
- Preserve the Vite/React/strict TypeScript stack, Zustand and Dexie unless a change is explicitly justified and approved.
- Preserve both production builds: PWA in `dist/` and a self-contained `dist-single/rust-coast.html`, operable offline from file://.
- Preserve local IndexedDB autosave, existing `.rustcoast` backup/restore and supported file versions. Expose Save progress and Load saved progress from the landing page and Your data. Validate imports before restoring; do not silently overwrite data. Teacher class packs and student result exports are distinct workflows.
- Complete core (PWA and standalone) under 5 MB; first-screen JavaScript under 500 KB gzip. Field Scan's optional model/runtime/WASM pack must be separately opt-in, same-origin/local, never startup/precache-required; target <=10 MB including runtime, actual measured proof. Preserve manual Field Scan and Ama in portable core. No model pack may block labs. Prefer procedural assets and small local resources.
- Typed curriculum, simulation values, dialogue, assessments and lesson plans live in `src/content/`, not UI components. The pure TypeScript simulation domain has no React/DOM dependency; test every chemistry rule with Vitest.
- Only properly licensed redistributable assets (CC0, MIT or OFL as required by project rules); update `CREDITS.md`. Dataset training and model-weight redistribution require provenance, licence audit, specific approval for incompatible licences (including CC BY where applicable), attribution and model card. No arbitrary scraping, unreviewed labels, raw datasets, secrets, raw contest-kit files, or private team information in the public repository.
- Field Scan suggests visible patterns, not definitive mechanisms or structural safety. Use reviewed real group-aware held-out evaluation, uncertainty/abstention, and test actual browser artifact. Student photos stay on-device, opt-in retention, bounded and deletable; no raw photos in default backups or teacher reports. Migrate supported .rustcoast files. If model gate fails, ship verified manual-only.
- Every drag interaction has tap and keyboard alternatives. Use visible focus, accessible HTML controls, readable text, non-color cues and reduced-motion support.

## Workflow and verification

1. Check existing code, current status, requirements and relevant tests.
2. Implement a narrow, reviewable vertical slice; add or update tests and document assumptions.
3. Run `npm run typecheck`, `npm test`, `npm run build` and, for user-facing changes, `npm run test:e2e`. Verify actual offline launch, portable build, and save/restore whenever affected. Report skipped or failing checks honestly.
4. Check asset/download budgets, accessibility and real-device performance for rendering changes.
5. Update `docs/progress.md` at each milestone with results, next steps and blockers.
6. Deliver verified changes to `main` in small reversible commits, as the owner requested. Do not force-push, overwrite unrelated work, or deploy an untested rewrite.

Do not claim completion based only on an Arena preview, screenshots, a successful compilation, or the previous version's test results. Follow the V3 acceptance criteria.
