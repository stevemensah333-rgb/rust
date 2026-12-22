# Rust Coast — project rules

The current development source of truth is [Rust Coast V3 Project Proposal](docs/Rust_Coast_V2_Project_Proposal.md). The previous design in docs/superpowers/specs/2026-12-13-rust-coast-design.md remains a historical reference; where these conflict, follow V3. If a task conflicts with the current specification or requires a material product decision it does not cover, stop and ask; don't guess.

See [Field Scan & Ama implementation playbook](docs/Rust_Coast_Field_Scan_and_Ama_Playbook.md) for the approved offline intelligence expansion and model gates.

## V3 architecture and visual refinement rules

- One official investigation per stable cKit experiment ID, not separate town and lab practices. Town, direct catalogue, assignment and Field Scan recommendations open the same canonical attempt in the active learner/class scope. Resume by default; explicit new attempt only. No independent town stars, scores, completion or duplicate quiz/bench.
- Location registry: harbor → 1 Corrosion Exposure; materials workshop → 2 Mr. Copper and Miss Sulfate; shipyard → 3 Fruit Juice Objective; market → 4 Poly Coat; restoration studio → 5 Quick Silver; plating facility → 6 Silver Pennies. Bridge/pipeline/pier can be contextual scenery, never dead-end Coming Soon missions. Optional application decisions belong to the same experiment and remain separate from completion. Fruit cell is an analogy, not ship/seawater measurements.
- Preserve historical mission records; migrate only verified equivalent evidence. Derive completion from every required condition/checkpoint and configured assessment, not visited screens or old flags. Audit the observed premature Exp1 completion. Distinguish attempted/completed/mastered; teacher and notebook use the same canonical evidence. Version and test storage, exports, migrations and class/independent learner isolation.
- Student shell: Explore, Experiments, Field Scan, Notebook; Your data/settings secondary, teacher direct entry. Ama context follows the learner, not a competing destination. Field Scan suggestions link to official IDs and never auto-complete experiments. Notebook is evidence and reflections, not parallel scores.
- AMPP-inspired red and warm white, natural coastal colors, scientific semantics; proposed palette in proposal §4, no unlicensed official branding. Compact cinematic landing with visible primary action, less decoration; detailed coastal diorama with accessible list; tactile apparatus-first labs with contextual controls and collapsible evidence; meaningful notebook. Framer inspiration is composition only, not a template rebuild or copied design/assets.
- Prototype in Arena within bounded components; preserve actual domain contracts, use no new mock state or fake controls; code agents own integration, migrations, validation, rollback and commits. Read the [V3 refinement playbook](docs/Rust_Coast_V3_Refinement_Playbook.md). Do not repeat the initial 50+ prompts or restart the project.

## Non-negotiables
- Works fully offline. Never load anything from third-party URLs at runtime: no CDN fonts, scripts, images, analytics or cloud AI. Core assets are bundled. Optional Field Scan local model/runtime pack is an explicit same-origin install, verified for offline use; no startup dependency.
- `npm run build` must produce both outputs: the PWA in dist/ and a single self-contained dist-single/rust-coast.html that works when opened from file://.
- No server, no accounts, no data leaving the device. Preserve existing local IndexedDB persistence and .rustcoast backup/restore, including existing supported file versions; expose local Save progress / Load saved progress from the landing page and Your data. Keep teacher class packs and result exports distinct.
- Content is data: official experiments, contextual scenarios, dialogue, quiz questions, lesson-plan text and simulation values live in src/content/ (typed data files), never hard-coded in components.
- Simulation engine (src/sim/) is plain TypeScript with no React or DOM imports. Every chemistry rule has a Vitest test.
- Never invent scientific values. Every number in the simulation data file needs a source comment. If no source is available, use a clearly marked PLACEHOLDER and tell me.
- Assets must be CC0, MIT or OFL, and every one gets an entry in CREDITS.md. Audit dataset provenance, permission, model-weight redistribution/attribution and seek explicit approval for incompatible licences (including CC BY where applicable); no raw datasets or unapproved model assets in public git.
- Budgets: complete core/PWA and standalone under 5 MB; first-screen JS under 500 KB gzipped. Optional local Field Scan pack separately measured, target <=10 MB including JS/WASM/weights; never necessary for core. Manual Field Scan and Ama must work in standalone HTML.
- Ama is a deterministic source-reviewed offline tutor, not an LLM. Field Scan uses actual trained, independently validated local vision only when installed; no fake predictions, no engineering diagnosis. If ML fails rights/validation/size/device gates, ship manual-only. Local photos opt-in, compressed/bounded and deletable, excluded from default backups and teacher exports; preserve legacy .rustcoast compatibility.

## Design rules
- Palette, type and shape rules are in section 4 of the V3 proposal. Rust colours are used only for iron/steel rust. The primary route is a real landing page. Three.js/WebGL is conditional on the measured spike; the complete accessible 2D mode and scientific domain are mandatory.
- Every drag action has a tap and keyboard alternative. Visible focus. Respect prefers-reduced-motion.
- Interface text: plain words, active verbs, sentence case, ~13-year-old reading level.

## Stack
Vite, React, TypeScript (strict), Zustand, Dexie, Motion, vite-plugin-pwa, vite-plugin-singlefile, Vitest, Playwright.

## Working style
- Before saying a task is done: run tests, run the build, and for anything touching offline behaviour, check it offline. Show me the evidence.
- Arena-first prototyping; integrate and verify actual code against the existing project before pushing. Owner requests verified changes to main in small, reversible commits; no force-push. Don't commit secrets or raw private contest-kit files.
- When you finish a milestone, update docs/progress.md with what's done, what's next and any open questions.