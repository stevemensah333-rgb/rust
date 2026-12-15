# Rust Coast — project rules

The design is in docs/superpowers/specs/2026-12-13-rust-coast-design.md. It is the source of truth. If a task conflicts with it or it doesn't cover something that would change what gets built, stop and ask; don't guess.

## Non-negotiables
- Works fully offline. Never load anything from external URLs at runtime: no CDN fonts, scripts, images or analytics. All assets are bundled.
- `npm run build` must produce both outputs: the PWA in dist/ and a single self-contained dist-single/rust-coast.html that works when opened from file://.
- No server, no accounts, no data leaving the device.
- Content is data: missions, dialogue, quiz questions, lesson-plan text and simulation values live in src/content/ (typed data files), never hard-coded in components.
- Simulation engine (src/sim/) is plain TypeScript with no React or DOM imports. Every chemistry rule has a Vitest test.
- Never invent scientific values. Every number in the simulation data file needs a source comment. If no source is available, use a clearly marked PLACEHOLDER and tell me.
- Assets must be CC0, MIT or OFL, and every one gets an entry in CREDITS.md.
- Budgets: whole app under 5 MB; first-screen JS under 500 KB gzipped.

## Design rules
- Palette, type and shape rules are in section 9 of the design. Rust colours are used only for corrosion.
- Every drag action has a tap and keyboard alternative. Visible focus. Respect prefers-reduced-motion.
- Interface text: plain words, active verbs, sentence case, ~13-year-old reading level.

## Stack
Vite, React, TypeScript (strict), Zustand, Dexie, Motion, vite-plugin-pwa, vite-plugin-singlefile, Vitest, Playwright.

## Working style
- Before saying a task is done: run tests, run the build, and for anything touching offline behaviour, check it offline. Show me the evidence.
- Small commits with clear messages. Don't commit secrets.
- When you finish a milestone, update docs/progress.md with what's done, what's next and any open questions.