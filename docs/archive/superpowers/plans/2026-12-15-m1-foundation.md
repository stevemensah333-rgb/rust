> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../../../product-spec.md).

# Milestone 1: Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An empty but complete Rust Coast skeleton. One `npm run build` produces an offline PWA and a single-file HTML build. It has a versioned on-device data layer with backup and restore, typed empty content files, and an app shell with explore, student and teacher routes, all proven by unit and offline end-to-end tests.

**Architecture:** One Vite config with two modes. The default mode builds the PWA into `dist/`. `--mode single` builds an inlined `dist-single/rust-coast.html` with the service worker disabled. Routing uses the URL hash, because `file://` has no server to fall back to `index.html`. All storage goes through a small Dexie module (`src/data/`) that stamps `schemaVersion` on every record. Content and interface text live in `src/content/` as typed data.

**Tech Stack:** Vite, React, TypeScript (strict), Zustand, Dexie, Motion, vite-plugin-pwa (Workbox), vite-plugin-singlefile, Vitest + fake-indexeddb, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-rust-coast-design.md` (§11 and §12 mainly), with project rules in `CLAUDE.md`.

## Global Constraints

- Works fully offline. Never load anything from external URLs at runtime: no CDN fonts, scripts, images or analytics. All assets are bundled.
- `npm run build` must produce both outputs: the PWA in `dist/` and a single self-contained `dist-single/rust-coast.html` that works when opened from `file://`.
- No server, no accounts, no data leaving the device.
- Content is data: missions, dialogue, quiz questions, lesson-plan text and simulation values live in `src/content/`, never hard-coded in components. All interface text lives in one strings file (`src/content/strings.ts`) (spec §10).
- Simulation numbers carry a source. If there is no source, they are marked PLACEHOLDER (this milestone adds no values).
- Assets must be CC0, MIT or OFL, and every one gets an entry in `CREDITS.md`.
- Budgets: whole app under 5 MB; first-screen JS under 500 KB gzipped.
- Saved data, and every file the app writes, carries a schema version. Older files are migrated or rejected with a clear message, never silently broken (spec §11).
- Update prompt copy, verbatim: `A new version is ready. Reload to update.`
- Interface text: plain words, active verbs, sentence case, ~13-year-old reading level. Errors say what happened and how to fix it.
- Visible keyboard focus on every control; respect `prefers-reduced-motion` (no motion in this milestone).
- Node: `.nvmrc` = `24`; `package.json` `"engines": { "node": ">=24" }` (developed on 26.3.1).
- Work on branch `m1-foundation`. Small commits; end each commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Not in this milestone

Do not build these, even partly. They belong to later plans: visuals, fonts and the style guide; the simulation (`src/sim/`); missions and career cards; the teacher PIN, class packs, result files and their checksum; the explore-to-student progress carry-over; demo mode; sound; performance tuning under CPU throttling; content rules that only matter once content exists (dialogue line limits, quiz answer checks).

## Review Focus

1. **Restoring a bad backup file** (not JSON, the wrong kind of JSON, a damaged record, or a file from a newer version) must show a clear message and leave the data on the device exactly as it was. Pinned in Task 5 (`restore leaves data untouched when the file is rejected`).
2. **Single-file build where IndexedDB is unavailable** (some browsers on `file://`): the app must still render and show the "progress can't be saved" warning, not a blank page. The Your data screen disables backup and restore and says why. Pinned in Task 4 (`checkStorage returns unavailable when the database cannot open`), Task 5 (the disabled state) and Task 7 (`storage works or the warning shows`).
3. **Unknown or malformed hash** (`#/nope`, `#teacher`, `#/Student/`, empty): the app shows a real screen (explore for unknown routes) and never a blank page. Pinned in Task 3 (`parseRoute` table).
4. **Opening a deep link while offline** (`/#/teacher` as the first page load with no network): the page loads from the cache. Pinned in Task 7 (`deep link opens offline`).
5. **Any runtime request to another origin** (a stray font or CDN import): treated as a test failure in both builds. Pinned in Task 7 through the `trackForeignRequests` helper used in every e2e test.

---

## File Structure

```
.nvmrc, .gitignore, package.json, tsconfig*.json, index.html
vite.config.ts               both build modes, PWA config, BUILD_ID define
vitest.config.ts             node env, fake-indexeddb setup, src/**/*.test.ts only
playwright.config.ts         projects: pwa, pwa-update (depends on pwa), single-chromium, single-firefox
scripts/finish-single.mjs    rename dist-single/index.html → rust-coast.html; fail on any other file
scripts/check-budgets.mjs    fail the build if a budget is broken
public/icon.svg              app icon, drawn by us
CREDITS.md, README.md, docs/progress.md
src/main.tsx                 mount <App/>
src/app/App.tsx              shell: nav, route switch, storage warning, update prompt
src/app/router.ts            Route type, parseRoute, routeHref (pure)
src/app/useRoute.ts          hashchange hook
src/app/screens/*.tsx        ExploreScreen, StudentScreen, TeacherScreen, DataScreen
src/app/UpdatePrompt.tsx     uses virtual:pwa-register/react
src/app/StorageWarning.tsx
src/content/types.ts         content types
src/content/{missions,dialogue,quiz,lessonPlans,simulation}.ts   empty typed data
src/content/strings.ts       all interface text
src/content/validate.ts      validateContent()
src/data/schema.ts           record types, SCHEMA_VERSION
src/data/db.ts               Dexie class + singleton
src/data/records.ts          putRecord (stamps schemaVersion)
src/data/storage.ts          checkStorage, requestPersistentStorage
src/data/boot.ts             bootData
src/data/backup.ts           exportBackup, parseBackup, restoreBackup, backupFileName
e2e/helpers.ts, e2e/offline.spec.ts, e2e/data.spec.ts, e2e/update.spec.ts, e2e/single-file.spec.ts
```

---

### Task 1: Project scaffold and tooling

**Files:**
- Create: `package.json`, `.nvmrc`, `.gitignore`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `index.html`, `vite.config.ts`, `vitest.config.ts`, `src/main.tsx`, `src/app/App.tsx`, `src/test/setup.ts`, `src/app/smoke.test.ts`, `CREDITS.md`
- Existing (commit as-is): `CLAUDE.md`, `docs/`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `preview`, `test`, `test:e2e`, `typecheck`, used by every later task. `src/test/setup.ts` imports `fake-indexeddb/auto`.

- [ ] **Step 1: Create the branch on the unborn repo**

Run: `git checkout -b m1-foundation`
Expected: `Switched to a new branch 'm1-foundation'`

- [ ] **Step 2: Scaffold with Vite's `react-ts` template into the current folder**

Run: `npm create vite@latest . -- --template react-ts` (keep the existing files), then delete the template's demo assets (`src/assets/`, `public/vite.svg`, `src/App.css`, demo `index.css` content).
Dependencies: `npm i react react-dom zustand dexie motion` and `npm i -D vite-plugin-pwa workbox-window vite-plugin-singlefile vitest fake-indexeddb @playwright/test @types/node`, then `npx playwright install chromium firefox`.

- [ ] **Step 3: Configure strictness, Node version and scripts**

- `tsconfig.app.json`: `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`.
- `.nvmrc`: `24`. `package.json`: `"engines": { "node": ">=24" }`, `"private": true`.
- `.gitignore`: `node_modules`, `dist`, `dist-single`, `test-results`, `playwright-report`, `.DS_Store`.
- Scripts (Task 6 adds the single-file and budget steps to `build`):
  - `"dev": "vite"`, `"build": "tsc -b && vite build"`, `"preview": "vite preview --port 4173 --strictPort"`, `"test": "vitest run"`, `"test:e2e": "playwright test"`, `"typecheck": "tsc -b"`
- `vitest.config.ts`: `environment: 'node'`, `include: ['src/**/*.test.ts']`, `setupFiles: ['src/test/setup.ts']`.
- `index.html`: `<html lang="en">`, title `Rust Coast`, no external links.
- `CREDITS.md`: heading plus a table `| Asset | Source | Licence |`, with one row for `public/icon.svg` (added in Task 6): `Drawn for Rust Coast | — | MIT (project)`.

- [ ] **Step 4: Write a smoke test**

`src/app/smoke.test.ts`: `it('has IndexedDB in tests', () => expect(typeof indexedDB).toBe('object'))`. This proves the fake-indexeddb setup is wired up.

- [ ] **Step 5: Verify tooling**

Run: `npm run typecheck && npm test && npm run build`
Expected: no type errors; `1 passed`; `dist/index.html` exists.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold Vite React TS project with Vitest and Playwright"
```

---

### Task 2: Content types, empty content files and strings

**Files:**
- Create: `src/content/types.ts`, `src/content/missions.ts`, `src/content/dialogue.ts`, `src/content/quiz.ts`, `src/content/lessonPlans.ts`, `src/content/simulation.ts`, `src/content/strings.ts`, `src/content/validate.ts`
- Test: `src/content/validate.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  - `type MetalId = 'Mg' | 'Al' | 'Zn' | 'Sn' | 'Pb' | 'Cu' | 'Fe'` (six kit metals plus iron/steel, spec §6)
  - `type StructureId = 'shipyard' | 'bridge' | 'pipeline' | 'pier' | 'market'`
  - `type Expression = 'neutral' | 'happy' | 'worried' | 'surprised' | 'thinking'`
  - `interface SourcedValue { value: number; unit: string; source: string; placeholder: boolean }`. `source` is a citation (e.g. "ASTM G82, Table X"), or `"PLACEHOLDER: <reason>"` when `placeholder` is true.
  - `interface Mission { id: string; structure: StructureId; title: string; priority: 'core' | 'stretch'; ckitTopic: string; briefSceneId: string; successSceneId: string; failureSceneId: string }`
  - `interface DialogueLine { text: string; expression: Expression }`; `interface DialogueScene { id: string; characterId: string; lines: DialogueLine[] }`
  - `interface QuizQuestion { id: string; missionId: string | null; prompt: string; choices: { id: string; text: string }[]; correctChoiceId: string; hint: string | null }`
  - `interface LessonPlan { id: string; missionId: string; title: string; objectives: string[]; steps: string[]; safetyNotes: string[]; standards: string[]; modelLeavesOut: string[] }`
  - `type EnvironmentFactor = 'moisture' | 'chloride' | 'oxygen' | 'temperature'`
  - `interface SimulationValues { potentialsV: Partial<Record<MetalId, SourcedValue>>; environmentFactors: Partial<Record<EnvironmentFactor, SourcedValue>> }`
- Produces (data): `missions: Mission[]`, `dialogue: DialogueScene[]`, `quiz: QuizQuestion[]`, `lessonPlans: LessonPlan[]` (all `[]`), and `simulation: SimulationValues` (`{ potentialsV: {}, environmentFactors: {} }`). `simulation.ts` starts with a header comment: every value needs a source, PLACEHOLDER values must say so.
- Produces: `strings` (a `const` object; later tasks add keys to it) and `validateContent(c: ContentBundle): string[]`, which returns problems as sentences (empty means valid). `ContentBundle = { missions; dialogue; quiz; lessonPlans; simulation }`.

- [ ] **Step 1: Write the failing tests**

`src/content/validate.test.ts`. Each test builds a small bundle inline:
```ts
it('accepts the shipped content', () => expect(validateContent(shipped)).toEqual([]))
it('flags duplicate ids within a collection', ...)            // two missions id 'm1' → ['Duplicate mission id "m1"']
it('flags a mission pointing at a missing scene', ...)         // briefSceneId 'nope' → message contains 'nope'
it('flags a quiz or lesson plan pointing at a missing mission', ...)
it('flags a simulation value without a source', ...)           // source '' → message contains 'Cu'
it('flags a placeholder value whose source does not start with "PLACEHOLDER"', ...)
```

- [ ] **Step 2: Run them to confirm they fail**

Run: `npx vitest run src/content`
Expected: FAIL, `validateContent` is not defined.

- [ ] **Step 3: Write the types, the empty data files, `strings.ts` and `validateContent`**

`strings.ts` starts with these keys (copy is final for this milestone):
```ts
appName: 'Rust Coast',
nav: { explore: 'Explore', student: 'Student', teacher: 'Teacher', data: 'Your data' },
explore: { title: 'Explore the town', body: 'The town is being built. Check back soon.' },
student: { title: 'Student', body: 'Load a class pack from your teacher to start.' },
teacher: { title: 'Teacher', body: 'Teacher tools are coming soon.' },
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/content && npm run typecheck`
Expected: 6 passed; no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/content
git commit -m "feat: add typed empty content files, strings and content validator"
```

---

### Task 3: Hash router and app shell

**Files:**
- Create: `src/app/router.ts`, `src/app/useRoute.ts`, `src/app/screens/ExploreScreen.tsx`, `src/app/screens/StudentScreen.tsx`, `src/app/screens/TeacherScreen.tsx`, `src/app/screens/DataScreen.tsx` (title only for now, filled in Task 5)
- Modify: `src/app/App.tsx`, `src/content/strings.ts` (add `data: { title: 'Your data' }`)
- Test: `src/app/router.test.ts`

**Interfaces:**
- Consumes: `strings` (Task 2).
- Produces: `type Route = 'explore' | 'student' | 'teacher' | 'data'`; `parseRoute(hash: string): Route`; `routeHref(route: Route): string` (`'#/'`, `'#/student'`, `'#/teacher'`, `'#/data'`); `useRoute(): Route`. Each screen renders an `<h1 tabIndex={-1}>` with its `strings.*.title`. `App` moves focus to the `h1` when the route changes, but not on first load.

- [ ] **Step 1: Write the failing test**

```ts
it.each([
  ['', 'explore'], ['#', 'explore'], ['#/', 'explore'],
  ['#/student', 'student'], ['#/teacher', 'teacher'], ['#/data', 'data'],
  ['#teacher', 'teacher'], ['#/Student/', 'student'], ['#/student?x=1', 'student'],
  ['#/nope', 'explore'], ['#//', 'explore'],
])('parseRoute(%j) → %s', (hash, route) => expect(parseRoute(hash)).toBe(route))
it('routeHref round-trips through parseRoute', () => {
  for (const r of ['explore', 'student', 'teacher', 'data'] as const) expect(parseRoute(routeHref(r))).toBe(r)
})
```

- [ ] **Step 2: Run to confirm failure**

Run: `npx vitest run src/app/router.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement the router, hook, screens and shell**

`parseRoute` strips `#`, the query and leading/trailing `/`, then lowercases and matches. Anything unknown becomes `'explore'`. `App` renders a `<nav>` of four links (`routeHref`, with `aria-current="page"` on the active one) and the screen for `useRoute()`. Add a global `:focus-visible` outline in `src/index.css` (3px solid `#1E6FA8`, offset 2px). The only placeholder text is from `strings`.

- [ ] **Step 4: Run tests and check by hand**

Run: `npx vitest run src/app && npm run dev`, then open `http://localhost:5173/#/teacher`.
Expected: tests pass; the "Teacher" heading shows; Tab moves through the nav with a visible outline.

- [ ] **Step 5: Commit**

```bash
git add src/app src/content/strings.ts src/index.css
git commit -m "feat: add hash router and app shell with placeholder screens"
```

---

### Task 4: Dexie data layer with schema versions and storage checks

**Files:**
- Create: `src/data/schema.ts`, `src/data/db.ts`, `src/data/records.ts`, `src/data/storage.ts`, `src/data/boot.ts`, `src/app/StorageWarning.tsx`
- Modify: `src/app/App.tsx`, `src/content/strings.ts`
- Test: `src/data/records.test.ts`, `src/data/storage.test.ts`, `src/data/boot.test.ts`

**Interfaces:**
- Produces (`schema.ts`):
  - `const SCHEMA_VERSION = 1`
  - `interface Versioned { schemaVersion: number }`
  - `interface Profile extends Versioned { id: string; nickname: string; classId: string | null; createdAt: number }`. The explore profile has `id: 'explore'`, `nickname: 'Explorer'`, `classId: null`.
  - `interface MissionProgress extends Versioned { id: string /* `${profileId}:${missionId}` */; profileId: string; missionId: string; status: 'not-started' | 'in-progress' | 'solved'; stars: 0 | 1 | 2 | 3; checkpoint: unknown; predictions: { questionId: string; correct: boolean }[]; updatedAt: number }`
  - `interface ClassRecord extends Versioned { id: string; name: string; nicknames: string[]; createdAt: number }`
  - `interface ResultRecord extends Versioned { id: string; classId: string; nickname: string; importedAt: number; payload: unknown }`
  - `interface MetaRecord extends Versioned { key: string; value: unknown }`
  - `type DataTableName = 'profiles' | 'progress' | 'classes' | 'results'` and `type RecordOf<T extends DataTableName>`
- Produces (`db.ts`): `class RustCoastDb extends Dexie` (name `'rust-coast'`, `version(1).stores({ profiles: 'id, classId', progress: 'id, profileId, missionId', classes: 'id', results: 'id, classId, nickname', meta: 'key' })`) and `export const db: RustCoastDb`.
- Produces: `putRecord<T extends DataTableName>(table: T, record: Omit<RecordOf<T>, 'schemaVersion'>, database?: RustCoastDb): Promise<void>`. It always writes `schemaVersion: SCHEMA_VERSION`. Other modules write to data tables only through this.
- Produces: `ensureExploreProfile(database?): Promise<Profile>` (in `records.ts`; creates it once, leaves an existing one alone).
- Produces (`storage.ts`): `checkStorage(database?): Promise<'ok' | 'unavailable'>` opens the DB, then writes, reads and deletes a `meta` record `{ key: 'probe', value: null, schemaVersion: SCHEMA_VERSION }`. Every record, including `meta`, carries `schemaVersion`. Any throw gives `'unavailable'`. Also `requestPersistentStorage(nav?: Pick<Navigator, 'storage'>): Promise<'granted' | 'denied' | 'unsupported'>`.
- Produces (`storage.ts`): `shouldSuggestInstall(env: { userAgent: string; maxTouchPoints: number; standalone: boolean }): boolean`. It returns true on iPhone and iPad when the app isn't installed (spec §11: Safari can clear storage after about a week). iPadOS reports a Mac user agent, so treat `Macintosh` with `maxTouchPoints > 1` as an iPad.
- Produces (`boot.ts`): `bootData(database?, nav?): Promise<{ storage: 'ok' | 'unavailable'; persistence: 'granted' | 'denied' | 'unsupported' | 'skipped' }>`. When storage is unavailable, it skips the profile and the persistence request (`'skipped'`).
- UI: `App` calls `bootData()` once and sets `data-storage="pending|ok|unavailable"` on its root element. If the result is `unavailable`, it renders `<StorageWarning/>` with `role="alert"`.
- Strings: `storage.unavailable: "This browser can't save your progress, so it will be lost when you close this page. Open Rust Coast in Chrome or Edge to keep it."`

- [ ] **Step 1: Write the failing tests**

`beforeEach(async () => { await db.delete(); await db.open() })`.
```ts
// records.test.ts
it('stamps schemaVersion on every table', ...)              // putRecord on each of the 4 tables → stored row has schemaVersion 1
it('overwrites a caller-supplied schemaVersion', ...)       // cast a record carrying schemaVersion 99 → stored 1
it('ensureExploreProfile creates the profile once', ...)    // call twice → profiles.count() === 1, id 'explore'
it('ensureExploreProfile keeps an existing nickname', ...)
// storage.test.ts
it('checkStorage returns ok with a working database', ...)
it('checkStorage returns unavailable when the database cannot open', ...) // { open: () => Promise.reject(new Error('blocked')) } as unknown as RustCoastDb
it('checkStorage leaves no probe record behind', ...)
it('requestPersistentStorage reports granted / denied / unsupported', ...) // fake nav.storage.persist → true / false; nav {} → 'unsupported'; persist that throws → 'denied'
it.each([
  ['iPad UA, not installed', { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', maxTouchPoints: 5, standalone: false }, true],
  ['iPadOS desktop UA with touch', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5, standalone: false }, true],
  ['real Mac', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 0, standalone: false }, false],
  ['installed iPad', { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', maxTouchPoints: 5, standalone: true }, false],
  ['Windows Chrome', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130', maxTouchPoints: 0, standalone: false }, false],
])('shouldSuggestInstall: %s', (_, env, expected) => expect(shouldSuggestInstall(env)).toBe(expected))
// boot.test.ts
it('boots: ok storage creates the explore profile and asks for persistence', ...)
it('boots: unavailable storage skips everything else', ...)  // persistence === 'skipped'
```

- [ ] **Step 2: Run to confirm failure**

Run: `npx vitest run src/data`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement `schema.ts`, `db.ts`, `records.ts`, `storage.ts`, `boot.ts`, then wire `App` and `StorageWarning`**

- [ ] **Step 4: Run tests**

Run: `npx vitest run && npm run typecheck`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/data src/app src/content/strings.ts
git commit -m "feat: add versioned Dexie data layer, storage check and persistence request"
```

---

### Task 5: Backup and restore

**Files:**
- Create: `src/data/backup.ts`
- Modify: `src/app/screens/DataScreen.tsx`, `src/content/strings.ts`
- Test: `src/data/backup.test.ts`

**Interfaces:**
- Consumes: `db`, `RustCoastDb`, record types, `SCHEMA_VERSION`, `shouldSuggestInstall`, and the `'pending' | 'ok' | 'unavailable'` storage state that `App` holds (Task 4). `App.tsx` is modified to pass that state to `DataScreen` as `storage`.
- Produces:
  - `const BACKUP_FORMAT = 'rust-coast-backup'`
  - `interface BackupFile { format: typeof BACKUP_FORMAT; schemaVersion: number; exportedAt: string /* ISO */; data: { profiles: Profile[]; progress: MissionProgress[]; classes: ClassRecord[]; results: ResultRecord[] } }`. `meta` is never backed up.
  - `exportBackup(database?, now?: Date): Promise<string>` returns pretty-printed JSON.
  - `parseBackup(text: string): { ok: true; backup: BackupFile } | { ok: false; error: string }` is pure. It runs `migrateBackup` for versions below `SCHEMA_VERSION` (an empty step table at v1, so the hook exists for v2).
  - `restoreBackup(backup: BackupFile, database?): Promise<void>` replaces all four tables in one `rw` transaction.
  - `backupFileName(now: Date): string` gives `rust-coast-backup-YYYY-MM-DD.json` (local date).
- Error strings (in `strings.backup`):
  - `notBackup: "This file isn't a Rust Coast backup. Pick the file you saved with \"Back up my data\"."` (bad JSON, wrong `format`, `schemaVersion` missing or < 1)
  - `newer: "This backup comes from a newer version of Rust Coast. Update the app, then try again."`
  - `damaged: "This backup is damaged, so it can't be restored. Your data on this device hasn't changed."` (a table missing or not an array; a record without a string `id` or numeric `schemaVersion`)
- Other copy: `unavailable: "Backup and restore need saved data, and this browser can't save. Open Rust Coast in Chrome or Edge."`, `installTip: 'On an iPad, Safari can delete your progress if you don\'t open Rust Coast for about a week. To keep it, tap Share, then "Add to Home Screen".'`, `title: 'Your data'`, `backUp: 'Back up my data'`, `restore: 'Restore from a file'`, `confirm: 'This replaces all progress on this device with the backup. Continue?'`, `confirmYes: 'Replace my data'`, `cancel: 'Cancel'`, `restored: 'Your data is restored.'`, `intro: 'Your progress is saved only on this device. Back it up to a file to keep it safe.'`

- [ ] **Step 1: Write the failing tests**

```ts
it('round-trips every table through export, parse and restore', ...) // seed 1 row per table → export → wipe → parse+restore → identical rows
it('leaves meta out of the backup', ...)
it('rejects non-JSON, wrong format and missing version with notBackup', ...)
it('rejects a newer schemaVersion with newer', ...)               // SCHEMA_VERSION + 1
it('rejects a record without schemaVersion with damaged', ...)
it('restore replaces existing data rather than merging', ...)      // pre-existing extra profile is gone afterwards
it('restore leaves data untouched when the file is rejected', ...) // seed rows; restoreBackup(cast backup whose progress row has no id) rejects; every seeded row is still there (transaction rolled back)
it('backupFileName uses the local date', () => expect(backupFileName(new Date(2026, 11, 5))).toBe('rust-coast-backup-2026-12-05.json'))
```

- [ ] **Step 2: Run to confirm failure**

Run: `npx vitest run src/data/backup.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `backup.ts`**

- [ ] **Step 4: Build the Your data screen**

The `DataScreen` "Back up my data" button downloads through a `Blob` and an `<a download={backupFileName(new Date())}>` (this works on `file://`). "Restore from a file" is a `<label>`-wrapped `<input type="file" accept=".json,application/json">`. After parsing, show an in-page confirm step (not `window.confirm`) with `confirm`/`confirmYes`/`cancel`. Results and errors go in a `role="status"` region. When the app's storage state is `unavailable`, both buttons are `disabled` and `strings.backup.unavailable` shows in their place; pass the storage state down from `App` as a prop. When `shouldSuggestInstall({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints, standalone: matchMedia('(display-mode: standalone)').matches })` is true, show `strings.backup.installTip`. The screen also shows `Version: {__BUILD_ID__}` (the define is added in Task 6; declare it in `src/vite-env.d.ts` now as `declare const __BUILD_ID__: string` and define it in `vite.config.ts` as `JSON.stringify(process.env.BUILD_ID ?? new Date().toISOString())`).

- [ ] **Step 5: Run tests**

Run: `npx vitest run && npm run typecheck`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/data src/app src/content/strings.ts src/vite-env.d.ts vite.config.ts
git commit -m "feat: add backup and restore of all on-device data"
```

---

### Task 6: Two builds, offline caching, update prompt and budgets

**Files:**
- Modify: `vite.config.ts`, `package.json`, `src/app/App.tsx`, `src/content/strings.ts`, `src/vite-env.d.ts` (add `/// <reference types="vite-plugin-pwa/react" />`)
- Create: `src/app/UpdatePrompt.tsx`, `scripts/finish-single.mjs`, `scripts/check-budgets.mjs`, `public/icon.svg`

**Interfaces:**
- Produces: `dist/` (with `sw.js` and `manifest.webmanifest`), and `dist-single/rust-coast.html` as the only file in that folder. `npm run build` is the full pipeline. `BUILD_ID` env var controls the build ID (used by the Task 7 update test).

- [ ] **Step 1: Configure `vite.config.ts` as `defineConfig(({ mode }) => …)` with `const single = mode === 'single'`**

- Both modes: `react()`, the `__BUILD_ID__` define, and `VitePWA({ disable: single, registerType: 'prompt', injectRegister: false, manifest, workbox })`. With `disable: true` the plugin writes no service worker and `virtual:pwa-register/react` becomes a no-op, so `UpdatePrompt` needs no build-specific code. The Task 7 single-file test checks this.
- `manifest`: `name: 'Rust Coast'`, `short_name: 'Rust Coast'`, `start_url: '.'`, `display: 'standalone'`, `theme_color: '#1E6FA8'`, `background_color: '#BFE6EE'`, `icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }]`.
- `workbox`: `globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,mp3,ogg,json}']`, `navigateFallback: 'index.html'`, `cleanupOutdatedCaches: true`.
- Single mode only: `base: './'`, `publicDir: false` (no manifest or icon files to copy), `build.outDir: 'dist-single'`, `build.emptyOutDir: true`, add `viteSingleFile()`.
- `public/icon.svg`: a simple square in harbour blue `#1E6FA8` with a white "RC". No external refs.

- [ ] **Step 2: Write `scripts/finish-single.mjs` and `scripts/check-budgets.mjs`**

- `finish-single.mjs` renames `dist-single/index.html` to `rust-coast.html`. It exits 1 if any other file is left, or if the HTML contains `<script src=`, `<link rel="stylesheet" href=` or `http://`/`https://` in a `src`/`href` attribute.
- `check-budgets.mjs` checks three things and prints each total. (a) The sum of all files in `dist/` is under 5 × 1024 × 1024 bytes. (b) `dist-single/rust-coast.html` is under 5 × 1024 × 1024 bytes. (c) The gzipped (`zlib.gzipSync`) total of every `.js` file named in `dist/index.html` (`<script src>` plus `modulepreload`) is under 500 × 1024 bytes. A failed budget exits 1 and names it.
- `package.json` `build` becomes: `tsc -b && vite build && vite build --mode single && node scripts/finish-single.mjs && node scripts/check-budgets.mjs`

- [ ] **Step 3: Add `UpdatePrompt`**

It uses `useRegisterSW()`. When `needRefresh[0]` is true, it renders a `role="status"` bar with `strings.update.ready` = `'A new version is ready. Reload to update.'` and a button `strings.update.reload` = `'Reload'` that calls `updateServiceWorker(true)`. Mount it in `App`.

- [ ] **Step 4: Run the full build**

Run: `npm run build && ls dist dist-single`
Expected: the budget lines print and pass; `dist/` contains `sw.js`, `manifest.webmanifest`, `index.html`; `dist-single/` contains only `rust-coast.html`.

- [ ] **Step 5: Smoke-check both outputs by hand**

Run `npm run preview` and open `http://localhost:4173`. In DevTools > Application you should see a service worker activated, and the Network tab should show no foreign origins. Then open `dist-single/rust-coast.html` from Finder in Chrome: the shell renders and the hash links work.

- [ ] **Step 6: Commit**

```bash
git add vite.config.ts package.json package-lock.json src scripts public CREDITS.md
git commit -m "feat: build PWA and single-file outputs with update prompt and budget checks"
```

---

### Task 7: End-to-end offline, single-file and update tests

**Files:**
- Create: `playwright.config.ts`, `e2e/helpers.ts`, `e2e/offline.spec.ts`, `e2e/data.spec.ts`, `e2e/update.spec.ts`, `e2e/single-file.spec.ts`

**Interfaces:**
- Consumes: the build outputs from Task 6, the `data-storage` attribute (Task 4), and the strings for headings and buttons (Tasks 2–6).
- Produces: `trackForeignRequests(page: Page, allowed: (url: URL) => boolean): string[]` returns a live array of URLs that fail `allowed`. PWA specs allow only `http://localhost:4173`; single-file specs allow only the `file:`, `data:`, `blob:` and `about:` protocols.
- `playwright.config.ts`: `workers: 1`, `fullyParallel: false`. `webServer: { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: false }`. Projects:
  - `pwa`: chromium, `baseURL: 'http://localhost:4173'`, `testMatch: /(offline|data)\.spec\.ts/`
  - `pwa-update`: chromium, same baseURL, `testMatch: /update\.spec\.ts/`, `dependencies: ['pwa']` (it rebuilds `dist/`, so it runs last)
  - `single-chromium` and `single-firefox`: `testMatch: /single-file\.spec\.ts/`, no baseURL
- Firefox runs only the single-file spec. Playwright's Firefox support for service workers is limited, so PWA offline testing on Firefox and Edge is a manual check in Task 8.

- [ ] **Step 1: Write the specs**

```ts
// offline.spec.ts
test('works offline after the first visit', async ({ page, context }) => {
  // goto '/'; heading 'Explore the town' visible; await navigator.serviceWorker.ready in page
  // context.setOffline(true); page.reload(); heading still visible; data-storage === 'ok'
  // foreign requests === []
})
test('deep link opens offline', ...)   // first visit + SW ready, then setOffline, then a NEW page goto '/#/teacher' → heading 'Teacher'
// data.spec.ts
test('backs up and restores through the Your data screen', ...)
// goto '/#/data'; waitForEvent('download') on 'Back up my data'; suggestedFilename matches /^rust-coast-backup-\d{4}-\d{2}-\d{2}\.json$/
// setInputFiles with the saved path → click 'Replace my data' → status 'Your data is restored.'
// page.reload(); page.evaluate opens IndexedDB 'rust-coast' and reads profiles → still contains id 'explore' (restored data survives a reload)
// setInputFiles with a buffer '{"nope":1}' → status contains "isn't a Rust Coast backup"
// update.spec.ts
test('shows the update prompt after a new build', async ({ page }) => {
  // goto '/'; SW ready
  // execSync('npx vite build', { env: { ...process.env, BUILD_ID: `e2e-${Date.now()}` } })
  // page.reload(); expect getByText('A new version is ready. Reload to update.') visible (timeout 30s)
  // click 'Reload' → prompt disappears
})
// single-file.spec.ts
const url = pathToFileURL(path.resolve('dist-single/rust-coast.html')).href
test('opens from file:// and every route renders', ...)  // url, url#/student, url#/teacher, url#/data → matching headings; foreign requests === []
test('storage works or the warning shows', ...)           // wait until data-storage !== 'pending'; 'unavailable' ⇔ the alert is visible
test('registers no service worker', ...)                  // evaluate: !navigator.serviceWorker || (await navigator.serviceWorker.getRegistrations()).length === 0
test('dist-single holds only rust-coast.html', () => expect(fs.readdirSync('dist-single')).toEqual(['rust-coast.html']))
```

- [ ] **Step 2: Run against the built app**

Run: `npm run build && npm run test:e2e`
Expected: every project passes. If something fails, use superpowers:systematic-debugging before changing anything. Do not loosen an assertion to make a test pass.

- [ ] **Step 3: Commit**

```bash
git add playwright.config.ts e2e
git commit -m "test: add offline, update, backup and single-file end-to-end tests"
```

---

### Task 8: README, progress notes and final verification

**Files:**
- Create: `README.md`, `docs/progress.md`

- [ ] **Step 1: Write `README.md`**

It covers what Rust Coast is (two sentences), the Node requirement (`24 or newer, see .nvmrc`), and every way to run the app:
1. `npm install` then `npm run dev` (development)
2. `npm run build` then `npm run preview` (the PWA, served locally at http://localhost:4173)
3. Open `dist-single/rust-coast.html` straight from disk, a USB stick or a shared drive
4. The hosted PWA on Vercel: install it from the browser menu to keep it offline

It also lists `npm test` and `npm run test:e2e` (build first), and says where data lives: on the device only, with "Your data" for backup.

- [ ] **Step 2: Do the manual checks and record them**

- Firefox (automated in Task 7) and Edge (manual): open `dist-single/rust-coast.html` and note whether storage is `ok` or the warning shows. Edge isn't installed on the development Mac. Run the Edge check on a machine that has it, or record it as not yet checked.
- Desktop Firefox and Edge: load the PWA, go offline, reload, and note the result. Playwright only automates offline checks in Chromium.

- [ ] **Step 3: Run the full verification and keep the output**

Run: `npm run typecheck && npm test && npm run build && npm run test:e2e`
Expected: everything passes. The budget totals print.

- [ ] **Step 4: Write `docs/progress.md`**

Cover what's done (M1 items), the evidence (test counts and budget numbers from Step 3, plus the manual browser notes), what's next (style guide, then the shipyard mission per spec §13), and open questions. Two are already known. First, whether `file://` storage works in Firefox and Edge (from Step 2), and whether Edge has been checked at all. Second, whether asking for persistent storage at startup is acceptable: Firefox shows a permission prompt for it, which sits awkwardly with spec §4's "no setup" first open.

- [ ] **Step 5: Commit**

```bash
git add README.md docs/progress.md
git commit -m "docs: add README and milestone 1 progress notes"
```
