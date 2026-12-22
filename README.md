# Rust Coast

Rust Coast is a game for 13–18 year olds about corrosion, built for
AMPP's digital cKit. Students restore a corroding West African harbour
town by running experiments that mirror the physical kit, and teachers
run lessons alongside it. It runs fully offline after the first load:
nothing is fetched from the internet, there are no accounts and no
telemetry, and all data stays on the device (or in files the user
deliberately exports and imports).

**Release status:** V3.1 refinement in progress (22 December 2026).
All six official cKit labs are **built and playable** (below), but none
is yet claimed complete: the C01 audit found that the shared completion
rule marks a lab complete after one trial plus the explanation
(reproduced for Exp1 in `src/sim/exp1CompletionAudit.test.ts`). Each lab
is claimed complete only after its per-experiment validator (C04)
passes. Field Scan and the unified task list are planned, not
implemented; Ama is currently fixed town dialogue, not a contextual
tutor. The app is **not yet educator/AMPP-approved** — that review
was requested in issue #38 and is still outstanding, and the app says
so nowhere it would mislead: catalogue status lines describe build
completeness only. See "Known limitations".

## The six built labs (completion validation pending, C04)

| # | Lab | Question it investigates |
|---|---|---|
| 1 | Corrosion Exposure | What conditions affect the corrosion of iron or steel? |
| 2 | Mr. Copper and Miss Sulfate | Why do different metals react differently with copper ions? |
| 3 | Fruit Juice Objective | How can two metals and a liquid form a cell with a potential difference? |
| 4 | Poly Coat | Why can a protective layer change how aluminium behaves? |
| 5 | Quick Silver | Can an electrochemical reaction reverse the dark tarnish on silver? |
| 6 | Silver Pennies | How can an external source deposit a metal coating onto another metal? |

Every lab runs the same evidence loop — set up → predict (committed
before any result) → run trial(s), including controls where the
science needs them → record observations → explain with
misconception-targeted feedback — and autosaves locally so a session
survives reloads and works offline.

## Requirements

Node.js 24 or newer (pinned in `.nvmrc`; CI uses the same file).
npm comes with Node.

```bash
npm ci        # reproducible install from package-lock.json
```

## Ways to run it

1. **Development:** `npm run dev`, then open the address it prints
   (usually http://localhost:5173).
2. **The installable web app (PWA), served locally:** `npm run build`,
   then `npm run preview`, then open http://localhost:4173. The first
   visit downloads and precaches the whole app (28 entries); the
   landing page shows preparation progress ("Preparing your offline
   copy…") until it is ready, then "This copy is ready to open
   offline." After that it works with no connection, and the browser
   offers an update prompt when a new build appears.
3. **One file, no server:** `npm run build` also writes
   `dist-single/rust-coast.html` (about 2.0 MB, everything embedded —
   fonts included). Copy it anywhere (USB stick, shared drive) and
   open it in Chrome or Edge. This portable build has no service
   worker by design; see the storage caveat under "Your data".
4. **Hosted:** the repository is connected to Vercel — every pull
   request gets a preview deployment, and merging to `main` deploys
   the production build from `dist/`. Open the site once while online
   so the offline copy prepares, then use the browser's install
   option to keep it as an app.

`npm run build` produces both outputs and fails if the app breaks its
size budgets (whole `dist/` under 5 MB — currently ≈3.99 MB including
the portable copy; first-screen JavaScript under 500 KB gzipped —
currently ≈264 KB).

## Tests

- `npm test`: unit tests (Vitest, 922 tests).
- `npm run typecheck`: TypeScript checks.
- `npm run test:e2e`: end-to-end tests (Playwright) against the built
  app. Run `npm run build` first; install browsers once with
  `npx playwright install chromium firefox`. The suite runs every lab
  journey, offline-after-first-visit behaviour, deep links offline,
  the data backup/restore roundtrip, teacher pack/results exchange in
  fresh contexts, the update prompt (separate `pwa-update` project),
  and the single file from `file://`. Every test also asserts the app
  made no requests to any other site.
- CI (GitHub Actions) runs typecheck, unit tests, build and the full
  e2e suite in Chromium and Firefox on every push/PR (≈20 min).
  Microsoft Edge runs locally if installed; any browser that cannot
  start is named in the log. WebKit is not in the matrix.
- Manual perf probes: `npm run perf:town`, `npm run perf:shipyard`.

## Renderer notes

The labs are **2D-first**: every bench is an SVG/HTML scene whose
science (observations, potentials, outcomes) is identical in both
render tiers. Optional 3D tiers exist for the Exp3 galvanic bench,
the town diorama and the landing miniature; they need WebGL and fall
back automatically to the identical 2D bench when WebGL is missing or
lost (evidence is kept either way). A display-quality setting picks
the tier; reduced-motion users get on-demand rendering. 2D is the
classroom-safe default on weak hardware.

## Your data

Progress lives in IndexedDB (database `rust-coast`) on the device —
profiles, progress, classes and imported results; device-local
session checkpoints are never included in backups. File formats:

- **`.rustcoast` backups** (Your data screen): whole-device export,
  schema v3 with an FNV-1a integrity checksum. Checksums detect
  corruption and accidental edits — they are **not** signatures and
  prove nothing about who made a file. v1/v2 backups still import
  (migrated in-app). Restores are previewed and confirmed before
  anything is replaced.
- **Class packs / student results** (teacher ↔ student exchange):
  small validated JSON files, checksum-protected the same way,
  with duplicate/conflict handling and review-before-import.
- **Teacher PIN:** a 4-digit *convenience* lock that keeps students
  out of teacher tools on a shared device. It is not account security
  and does not protect data from anyone who can use the device.
- **Storage caveats:** browsers may refuse persistent storage for
  `file://` pages (Chrome usually allows it; the app probes storage
  at boot and warns when it is unavailable). The portable file is
  therefore best treated as transport, with `.rustcoast` export/import
  as the reliable way to move progress. On iPhone/iPad, install the
  app to the home screen — Safari otherwise clears site storage
  after about a week without use. The app asks the browser to keep
  storage where supported and never blocks a save on the answer.

## Known limitations

- **Educator/AMPP review outstanding** (issue #38; request pack in
  `docs/educator-review-checklist.md`). No educator has reviewed the
  labs yet; nothing may be described as educator-approved.
- Some simulation quantities have no published measured value (e.g.
  dry-air corrosion rates by metal). Those are flagged as placeholders
  in `src/content/simulation.ts` and catalogued in
  `docs/science-sources.md` — never presented as measurements.
- 3D tiers need WebGL; frame rates quoted in `docs/performance.md`
  were measured in software rendering and are relative evidence only.
- Automated checks (axe, e2e) are not a classroom playtest. The human
  playtest script is `docs/playtest-script.md`; the automated
  regression record is `docs/regression-matrix.md`.

## Project layout

- `src/content/`: all content as typed data (missions, dialogue,
  quiz, the six experiment definitions, lesson plans, simulation
  values with sources, interface text).
- `src/sim/`: the pure-TypeScript simulation engine (no React/DOM) —
  potentials, galvanic couples, environments, coatings, session state
  machine and checkpoints.
- `src/data/`: IndexedDB storage, schema/migrations, backup/restore.
- `src/classroom/`: class-pack/result file contracts, import/export
  service, evidence aggregation, teacher PIN.
- `src/ui/labframe/`, `src/ui/labbench/`, `src/ui/town/`,
  `src/ui/diorama/`: benches and scenes (2D-first, optional 3D).
- `src/app/`: app shell, router, screens (landing, town, student hub,
  teacher workspace, notebook, data) and the service-worker
  update prompt.
- `scripts/`: build pipeline (budgets, single-file finishing) and
  manual perf probes.
- `docs/`: audits and records — progress, science sources, storage
  design, performance, accessibility, privacy/security, educational
  review, regression matrix.

Licences and asset provenance: see `CREDITS.md`; project code is MIT
(`LICENSE`). Fonts are bundled locally from the `@fontsource`
packages — nothing is fetched at runtime.
