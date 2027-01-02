# Rust Coast architecture

How the code fits together, 24 December 2026. What the product must do is
in [product-spec.md](product-spec.md); development rules are in
[AGENTS.md](../AGENTS.md). File formats are in [storage.md](storage.md) and
the lab domain in [experiment-domain.md](experiment-domain.md).

## Shape

A single-page React 19 app in strict TypeScript, built by Vite into two
outputs (a PWA and one portable HTML file). There is no server. All state
is on the device: IndexedDB (via Dexie) for data, `localStorage` and
`sessionStorage` only for small UI preferences.

Routing is by URL hash (`src/app/router.ts`), because the portable file
runs from `file://` where there is no server to answer other paths.

## Modules

| Folder | What it holds | Rules |
|---|---|---|
| `src/content/` | All content as typed data: the six experiment definitions and their completion rules (`experimentDefs.ts`), the official IDs and town places (`investigations.ts`, `experiments.ts`), simulation values with sources (`simulation.ts`), lesson plans, tasks, achievements, ranks, careers, curated field examples, dialogue and all interface text (`strings.ts`) | No content in components. Every number has a source or is a PLACEHOLDER; `validate.ts` and tests check this |
| `src/sim/` | The pure domain: the experiment session reducer (`experiment.ts`), the completion validator (`completion.ts`), and the model rules the labs use (sourced-value helpers, potentials and galvanic couples, environment rates). The long-term steel, coating and anode model was retired on 24 Dec 2026 (notes in `docs/archive/simulation-model.md`) | Plain TypeScript. No React, DOM or Dexie; `boundary.test.ts` enforces it. Every chemistry rule has a Vitest test |
| `src/tasks/` | The task projection (`projection.ts`), field observation records, marks, ranks and achievements (`progression.ts`), the "newly earned" diff (`announce.ts`) | Pure functions of evidence; nothing stored |
| `src/town/` | The hub model (`hub.ts`), route states and the soft lock (`route.ts`), the shared application decision grader and record validator (`challenge.ts`; decision tables in `src/content/challenges.ts`), the town's look from evidence (`restoration.ts`, with its light types in `townLook.ts`), render-mode and viewport choices | Pure; reads the projection and evidence; never writes |
| `src/data/` | Dexie database (`db.ts`, `schema.ts`), boot and storage checks, lab session, field note, application and task-preference stores, `.rustcoast` backup export, parse, migrate and restore (`backup.ts`) | The only module that writes IndexedDB for learner data |
| `src/classroom/` | Class pack and results file contracts and checksums (`contracts.ts`), import and export service, evidence summaries and the teacher follow-up column, the teacher PIN | Results carry the six official labs only |
| `src/app/` | `App.tsx`, the router, the student shell (`AppShell.tsx`), screens (landing, town, tasks, Field Scan, notebook, teacher, Your data, experiment, challenge), Ama's rules (`ama/amaRules.ts`), the update prompt and storage warning | Screens call `src/data` and pure modules; no science here |
| `src/ui/` | Presentation: what the six games read from the lab model (`labframe/`), the 3D coast (`world/`), the 2D illustrated map (`townmap/`), Ama's panel, render quality tiers (`render/`), characters | Renders domain state; never decides science or completion |
| `src/game/` | The six experiment games, one folder each, and the summer ending: pure model and validator, evidence, KAPLAY scene, HTML controls | KAPLAY only draws. Evidence goes through the `src/sim` reducer; game records hold rewards and progress only |
| `src/fieldscan/` | The optional rust checker: contract and release control (`contract.ts`), the three-outcome rule (`policy.ts`), image input and Pillow-exact preprocessing, integrity checks, downloader (`packLoader.ts`) and separate store (`packStore.ts`), ONNX Runtime adapter, the Web Worker (`checker.worker.ts`) and its client (`checkerClient.ts`) | Only the Field Scan checker UI (`src/app/fieldscan/`) and Your data may import it, and the client, worker and engine only lazily (tested). `ownerApproval` is false: a preview a person turns on in Field Scan or Your data (docs/fieldscan-release.md) |
| `src/audio/` | Short sound cues and the mute setting | |
| `src/styles/` | Design tokens, palette, shared components, contrast and colour-vision checks | Contrast and "no crimson in scenery" are tested |
| `src/dev/` | The style guide, served only by the dev server | Never built |

## Data flow

```
 Landing / town place / Tasks catalogue / teacher assignment / Field Scan link
                                   │
                   official experiment ID + learner scope
                                   ▼
        The lab's game (src/game)  ── dispatches actions ──► src/sim reducer
                                   │                              │
                     autosave checkpoint                  evaluateCompletion
                                   ▼                              │
     IndexedDB meta: experimentSession:<scope>:<id>               │
     + field notes + application decisions                       │
                                   │                              │
                                   ▼                              ▼
               src/data/tasks.ts loads evidence for one scope ──► src/tasks projection
                                   │
     ┌───────────────┬─────────────┼───────────────┬──────────────────┐
     ▼               ▼             ▼               ▼                  ▼
  hub and route   Tasks view    Notebook      marks, ranks,      teacher results
  (src/town)                                  achievements       (six labs only)
```

- Every way into a lab resolves to the same experiment ID and the same
  saved attempt in the active scope. The `from` query parameter only sets
  the back link.
- The lab reducer is the only writer of lab evidence.
  `evaluateCompletion` is the only judge of completion; the lab, hub,
  tasks, notebook, teacher export and backups all call it.
- Tasks, route states, marks, ranks and achievements are recomputed from
  evidence on every read. The only stored progress-adjacent items are the
  active-task preference and the "achievements already announced" set,
  both UI preferences.
- Field Scan writes a confirmed note (no photo, no model result). It can
  complete a field task but never a lab.
- Ama reads the current lab or Field Scan context and returns one line; it
  writes nothing.

## Persistence and scopes

- **Database** `rust-coast` (Dexie, schema version 4): tables `profiles`,
  `classes`, `results` and `meta`.
- **Scopes.** `explore` is the independent learner. A class learner is a
  profile with an ID starting `student:`. Every per-learner record is keyed
  by scope, for example `experimentSession:<scope>:<experimentId>`,
  `fieldObservation:<scope>:<id>`, `townChallenge:<scope>:<challengeId>`,
  `taskPreference:<scope>`, `announcedAchievements:<scope>`. Scopes never
  read each other's evidence.
- **Checkpoints** are versioned envelopes, validated strictly on load; a
  saved "complete" that fails the current rule reloads as in progress with
  its evidence kept. Exp1 trials carry an optional completion
  `rulesVersion` stamp so a rule change applies only to new trials.
- **Backups** (`src/data/backup.ts`): file version 7; versions 1–6 migrate
  step by step on import. Restore validates, verifies the checksum, shows a
  preview, asks, then replaces in one transaction (rolled back on failure).
- **Classroom files** (`src/classroom/contracts.ts`): class pack and
  results, version 2; version 1 is refused as older.
- **Field Scan rust checker**: a separate database,
  `rust-coast-fieldscan-demo` (name kept from the 23 Dec demo): the
  preview switch, the install record and the eight verified package files,
  hashed again on every start. Never in backups, class packs, results or
  exports; Clear local data removes it. Check results and photos are never
  stored anywhere.
- The app asks once for persistent storage. If IndexedDB is unavailable
  (possible on `file://`), every screen warns that nothing will be saved.

## Rendering

- The games draw flat 2D scenes with KAPLAY; every control and text is HTML.
  The town also has a 2D (SVG/HTML) form. 3D uses Three.js directly (no React Three Fiber), loaded lazily.
- Tiers: `2d`, `lite3d`, `standard`, `high` (`src/ui/render/quality.ts`).
  Losing the WebGL context falls back
  to 2D with the same state.
- The landing page shows a pre-rendered WebP still of the 3D coast
  (`src/assets/landing/`, made by `scripts/render-hero.mjs`) until the live
  scene draws its first frame.

## Build outputs

`npm run build` runs:

1. `tsc -b` (type check);
2. `vite build` → `dist/`, the PWA (vite-plugin-pwa, prompt-to-update
   service worker, Workbox precache; `public/fieldscan/` is copied to
   `dist/fieldscan/` for on-request download and is never precached);
3. `vite build --mode single` → `dist-single/`, one HTML file with
   everything inlined (vite-plugin-singlefile, relative base, no service
   worker);
4. `scripts/finish-single.mjs` renames it `rust-coast.html` and fails on
   any external script, stylesheet or http(s) URL;
5. `scripts/copy-portable.mjs` copies it to `dist/rust-coast-portable.html`
   for the landing page's download link;
6. `scripts/check-budgets.mjs` fails the build on any budget breach: each
   core output under 5 MB (`dist/` measured without `dist/fieldscan/`),
   first-screen JS under 500 KB gzip, hero stills ≤ 200 KB; the rust
   checker package ≤ 15,000,000 bytes and byte-for-byte equal to its
   contract, with no package file elsewhere in `dist/`, in the service
   worker or in `dist-single/`; no engine in first-screen JS; the lazy
   checker chunk ≤ 60 KB.

Developer-only scripts, not part of the build: `scripts/render-hero.mjs`
(needs a GPU), `scripts/fieldscan/checker-parity.mjs` with
`parity_reference.py` (browser vs Python parity; needs a Python venv
outside the repo) and the historical v1 scripts in `scripts/fieldscan/`.

## Testing layers

| Layer | Tool | Where | What it proves |
|---|---|---|---|
| Domain and content | Vitest (Node, `fake-indexeddb`) | `src/**/*.test.ts` | Chemistry rules, completion, tasks, progression, content validity, sources (reads `docs/science-sources.md`), module boundaries |
| Storage and files | Vitest | `src/data/*.test.ts`, `src/classroom/*.test.ts` | Migrations, backup fixtures for every version, rollback, class isolation, checksums |
| Presentation logic | Vitest | `src/ui/**`, `src/app/**` | Bench view models, 2D/3D parity, routing, Ama rules |
| Journeys | Playwright against the built app | `e2e/*.spec.ts` | Every lab, offline after first visit, `file://` single file, backup and restore, teacher exchange in separate contexts, update prompt, accessibility (axe) |
| Network guard | Playwright fixture | `e2e/helpers.ts` | Any request to another site fails the test |
| Build gates | Node scripts | `scripts/` | Self-contained single file and budgets |
| CI | GitHub Actions | `.github/workflows/ci.yml` | Typecheck, unit, build and e2e in Chromium, Firefox and Edge on every push and pull request |

Playwright projects: `pwa-<browser>` (most specs), `single-<browser>`
(`single-file.spec.ts`), and `pwa-update` (runs last, rebuilds `dist/`).

## Known gaps

- No probe yet for frame rate and memory on real low-spec hardware for the
  current hub and benches (the 19 December probes targeted the retired
  mission UI).
- Firefox and Safari behaviour of the portable file on `file://` is not
  verified.
