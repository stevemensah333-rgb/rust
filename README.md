# Rust Coast

Rust Coast is a browser game about corrosion science for learners aged
about 13 to 18, built for AMPP's Digital cKit Challenge. A learner
investigates a fictional West African coastal town, runs virtual versions
of the six official cKit experiments, records evidence in a notebook, and
brings real-world observations in through Field Scan. Teachers run classes
from a local teacher workspace.

It works offline. There is no server, no account and no analytics. All
data stays on the device, apart from files a person chooses to save and
move themselves.

**Status (24 December 2026):** all six official labs are playable, and each
counts as complete only when its own evidence rule passes. Still in
progress: V3.2 Tasks 7, 8, 11 and 12 (a pier protection decision, town
restoration and the final progression checks). See
[Limitations](#limitations).

## The six official investigations

| # | Lab | Town place | Question |
|---|---|---|---|
| 1 | Corrosion Exposure (The Rusting Pier) | Harbour | What conditions affect the corrosion of iron or steel? |
| 2 | Mr. Copper and Miss Sulfate | Materials workshop | Why do different metals react differently with copper ions? |
| 3 | Fruit Juice Objective | Shipyard | How can two metals and a liquid form a cell with a potential difference? |
| 4 | Poly Coat | Market | Why can a protective layer change how aluminium behaves? |
| 5 | Quick Silver | Restoration studio | Can an electrochemical reaction reverse the dark tarnish on silver? |
| 6 | Silver Pennies | Plating facility | How can an external source deposit a metal coating onto another metal? |

Each lab opens as a playable game with points, stars and a small game
budget. In Exp1 the learner compares four cups side by side, writing their
own note at each look before the example is shown, then protects a ship's
hull; that choice also shows at the harbour. Each lab follows its cKit procedure: a short briefing, set up, predict
before any result, run the trials and controls, record observations, then
explain and answer a short check. A lab is complete only when the rule for
that experiment in `src/content/experimentDefs.ts` passes
(`evaluateCompletion` in `src/sim/completion.ts`). Visiting a screen never
completes anything, and no score does. After all six, a short summer ending
adds up the best games and shows ten jobs that use this science.

## What a learner does

- **Explore (the expedition hub).** The town map shows the six places as
  stops on one route, in official order, with one "next stop". The lock on
  later stops is on the map only: a locked stop can still be opened, and
  the Tasks list, landing page, teacher links and class assignments are
  never locked. The map is a 3D scene or a 2D illustrated map, with an
  accessible list. Rules: [docs/progression-rules.md](docs/progression-rules.md).
- **Tasks.** The six official investigations, three optional field tasks
  (find visible corrosion, find a protective coating, compare coated and
  uncoated objects) and one optional application decision (the shipyard
  anode, after Exp3). Task status is worked out from saved evidence each
  time. Only the six official labs change the "n of 6" count.
- **Marks, ranks and achievements.** Each lab has a "Completed" mark, plus
  "Applied in town" for Exp1 (its game's protection plan) and Exp3 (the shipyard). There are six
  ranks and eight achievements. All of them are worked out from existing
  evidence; none is stored, and none affects the six-lab count or teacher
  results. The best points and stars from the six games show beside them.
- **Notebook.** The learner's predictions, observations, explanations,
  reflections and field notes, with links back into each lab.
- **Field Scan.** The learner describes a real object, and can add a photo
  (from the camera or a file) that stays on screen only and is never saved.
  A clearly labelled curated example can stand in for a real observation.
  Notes save no photo and no AI result.
- **Ama.** In Field Scan, a guide who gives short hints only when the
  learner asks. Ama is a set of
  fixed rules written in TypeScript, not an AI chatbot.
- **Careers.** The start page and the summer ending show jobs that use the
  same science.

## Teachers

The teacher workspace (behind a 4-digit PIN) lets a teacher create a class
with nicknames, choose which labs to assign, and save a class pack file.
Learners load the pack, work offline, and save a results file for the
teacher to load. The dashboard shows each learner's status per assigned lab
and separates missing evidence from wrong answers. Lesson plans for all six
labs can be read and printed.

The PIN only keeps learners out of teacher tools on a shared device. It is
not account security. Results move only as files; there is no live sync.

## Offline use: two builds

`npm run build` makes both:

1. **The web app (PWA)** in `dist/`. Serve it from any static host. On the
   first visit it stores the whole app in the browser; after that it works
   with no connection, and it offers an update when a new build appears.
2. **One portable file**, `dist-single/rust-coast.html`. Everything is
   inside it, including fonts. Copy it to a USB stick or shared drive and
   open it in Chrome or Edge from `file://`. It has no service worker.
   Some browsers do not keep storage for `file://` pages, so treat it as a
   way to carry the app and use `.rustcoast` files to carry progress.

The build fails if either output is 5 MB or more, or if first-screen
JavaScript is 500 KB gzipped or more (`scripts/check-budgets.mjs`).

## Your data and files

Progress is saved as you go in IndexedDB on the device. Three kinds of
file move data between devices. All three use the `.rustcoast` extension,
and each importer refuses the other two kinds:

- **Backup** (Your data page, or Save progress / Load saved progress on the
  landing page): the whole device's learners, classes, results, lab
  attempts, field notes and application decisions. Current file version 7;
  versions 1 to 6 still load. Loading shows a preview and asks before
  replacing anything. Backups never carry photos or AI results.
- **Class pack** (teacher to learners) and **results file** (learner to
  teacher), both version 2.

Checksums catch damaged or edited files. They are not signatures. Full
details: [docs/storage.md](docs/storage.md).

## Install and run

Needs Node.js 24 or newer (`.nvmrc`; CI uses the same file).

```bash
npm ci              # install exactly what package-lock.json lists
npm run dev         # development server, usually http://localhost:5173
npm run build       # PWA in dist/ and the single file in dist-single/, then budget checks
npm run preview     # serve dist/ at http://localhost:4173
```

## Tests

```bash
npm run typecheck   # TypeScript
npm test            # unit tests (Vitest)
npx playwright install chromium firefox   # once
npm run build && npm run test:e2e         # end-to-end tests (Playwright) against the built app
```

The end-to-end suite covers every lab journey, offline use after the first
visit, the portable file from `file://`, backup and restore, the teacher
pack and results exchange in separate browser contexts, and the update
prompt. Every spec built on the shared helper (`e2e/helpers.ts`, used by all specs
except `fieldscan-pipeline.spec.ts`) fails if the app requests anything
from another site.

GitHub Actions (`.github/workflows/ci.yml`) runs typecheck, unit tests,
build and end-to-end tests in Chromium, Firefox and Edge on every push and
pull request.

## How it is built

React 19, strict TypeScript, Vite, Dexie (IndexedDB), Three.js
(optional 3D only), vite-plugin-pwa and vite-plugin-singlefile; Vitest and
Playwright with axe for tests. Fonts (Bricolage Grotesque, Atkinson
Hyperlegible) and icons (Phosphor) are bundled; nothing is loaded from the
internet at run time.

- `src/content/`: all content as typed data (experiments, sources, lesson
  plans, tasks, text).
- `src/sim/`: the simulation and lab domain, plain TypeScript with no React
  or DOM.
- `src/tasks/`, `src/town/`: tasks, marks, ranks and route states, worked
  out from evidence.
- `src/data/`, `src/classroom/`: storage, backups, and teacher files.
- `src/app/`, `src/ui/`: screens, benches and scenes.
- `src/fieldscan/`: the experimental, unreleased Field Scan model code.

More: [docs/architecture.md](docs/architecture.md) (how the code fits
together), [docs/product-spec.md](docs/product-spec.md) (what the product
must do), and [docs/README.md](docs/README.md) (all documentation).

## Limitations

- **Field Scan has no released AI.** An optional rust checker (an
  educational prototype, development validation only) is built as a
  restricted preview: a person turns it on in Your data and downloads its
  13.5 MB package on request; it gives one of three outcomes and never a
  score. `ownerApproval` in `src/fieldscan/contract.ts` is false. See
  [docs/fieldscan-release.md](docs/fieldscan-release.md); v1 (which failed
  its C11 evaluation) is in [docs/fieldscan-model-v1.md](docs/fieldscan-model-v1.md).
- **No educator review yet.** A review was requested in issue #38 with the
  pack in [docs/educator-review-checklist.md](docs/educator-review-checklist.md).
  No educator or AMPP reviewer has approved the labs or text.
- **No classroom trial.** The human playtest script
  ([docs/playtest-script.md](docs/playtest-script.md)) has not been run
  with real learners or teachers.
- **No physical device or screen reader testing.** Tests ran in desktop
  browsers and emulated phone sizes. No physical Android phone, iPhone,
  iPad or low-end laptop, and no real screen reader, has been tested.
- Some simulation values have no published source. They are marked
  PLACEHOLDER in `src/content/simulation.ts` and listed in
  [docs/science-sources.md](docs/science-sources.md); they are never shown
  as measurements.
- 3D frame rates have only been measured with software graphics.

## Licence and credits

Code is MIT (`LICENSE`). Assets and their licences are listed in
[CREDITS.md](CREDITS.md).
