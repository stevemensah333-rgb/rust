# Progress

## Milestone 1: Foundation (done 15 December 2026)

Branch `m1-foundation`. Plan: `docs/superpowers/plans/2026-12-15-m1-foundation.md`.

### What's done
- Vite + React + TypeScript (strict) project with Zustand, Dexie, Motion, vite-plugin-pwa, vite-plugin-singlefile, Vitest and Playwright.
- `npm run build` produces the PWA in `dist/` and a self-contained `dist-single/rust-coast.html`, then checks the size budgets. `npm run preview` serves the PWA.
- Offline caching through a service worker, with the "A new version is ready. Reload to update." prompt.
- A Dexie database with tables for profiles, progress, classes, results and meta. Every record carries `schemaVersion` (currently 1).
- A storage check at startup. If the browser can't save, the app warns the user. The app also asks for persistent storage.
- Backup and restore of all data as a JSON file on the Your data screen. Bad, damaged or newer files are rejected with a clear message and nothing changes. Restore is all-or-nothing. On iPad and iPhone the screen shows a tip to install the app.
- Empty typed content files in `src/content/` (missions, dialogue, quiz, lesson plans, simulation values), one strings file, and a content validator that requires a source for every simulation number.
- An app shell with hash routes for explore (the default), student, teacher and Your data. All screens are placeholders.
- README with the Node version and every way to run the app.

### Evidence (15 December 2026)
- `npm run typecheck`: clean.
- `npm test`: 7 files, 53 tests passed (including field-by-field checks that reject damaged backup records, and a check that the app accepts its own backups).
- `npm run build`: both outputs built. Budgets: `dist/` 344.1 KB of 5 MB; `rust-coast.html` 319.0 KB of 5 MB; first-screen JS 100.4 KB gzipped of 500 KB.
- `npm run test:e2e`: 9 passed (Chromium). Every test fails automatically if the app requests another site, from any page or the service worker. The tests cover:
  - working offline after the first visit
  - a deep link opening offline
  - backup download, then restore, surviving a reload
  - a bad file being rejected
  - the update prompt after a rebuild
  - the single file opening from `file://` with every route
  - the single file having working storage (Chromium: `ok`) and no service worker
  - blocked storage: the warning shows and backup and restore are disabled
- The offline test was checked to be real: with service workers blocked, the same offline reload fails.

### Not yet checked
- **Firefox:** Playwright's Firefox won't start on the development Mac (macOS 27, "Could not find profile folder"), and desktop Firefox isn't installed. The Firefox tests exist but are opt-in (`E2E_FIREFOX=1`). Firefox on `file://` and offline is not yet checked.
- **Edge:** not installed on the development Mac, so not yet checked.
- **iPad Safari:** not yet checked.

### What's next
1. Style guide (spec §9): palette, the bundled Bricolage Grotesque and Atkinson Hyperlegible fonts, shapes.
2. The shipyard mission end to end (spec §13 item 3), starting with the cited research pass for simulation values.

### Known small issues (from review, deferred)
- If the database never finishes opening, the app waits forever without a warning.
- A failed backup download or file read shows no message.
- A few visible words live outside `strings.ts` (the default nickname "Explorer", the app name in the manifest).
- `npm run test:e2e` rebuilds `dist/` during the update test; run `npm run build` again before deploying from a local folder.

### Open questions
- **Persistent storage at startup:** the app asks for it on first open. Chrome decides silently, but Firefox shows a permission prompt, which sits awkwardly with "opens straight into the town, no setup" (spec §4). Should the request move to the first real progress (first mission or first backup)?
- **Edge and Firefox:** who can run the `file://` storage check on a machine that has them?
- `npm audit` reports 4 moderate issues in dev dependencies. Review them before submission.
