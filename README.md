# Rust Coast

Rust Coast is a game for 13–18 year olds about corrosion, built for AMPP's digital cKit. Students restore a corroding coastal town by running experiments that mirror the physical kit, and teachers run lessons alongside it.

It runs fully offline. Nothing is loaded from the internet, there are no accounts, and all data stays on the device.

## Requirements

Node.js 24 or newer (see `.nvmrc`; developed on 26.3.1). npm comes with Node.

```bash
npm install
```

## Ways to run it

1. **Development:** `npm run dev`, then open the address it prints (usually http://localhost:5173).
2. **The installable web app, served locally:** `npm run build`, then `npm run preview`, then open http://localhost:4173. After the first visit it works with no connection.
3. **One file, no server:** `npm run build` also writes `dist-single/rust-coast.html`. Copy it anywhere (a USB stick, a shared drive) and open it in Chrome or Edge. Some browsers won't save progress from a file. If so, the app shows a warning.
4. **Hosted (not set up yet):** once the repo is connected to Vercel, every push deploys the web app in `dist/`. Open the site once while online, then use the browser's install option to keep it as an app that works offline.

`npm run build` produces both outputs and fails if the app breaks its size budgets (whole app under 5 MB, first-screen JavaScript under 500 KB gzipped).

## Tests

- `npm test`: unit tests (Vitest).
- `npm run test:e2e`: end-to-end tests (Playwright). Run `npm run build` first. These tests load the built app, go offline and reload, open deep links offline, check the update prompt, back up and restore data, and open the single file from `file://`. The first time, install the browsers with `npx playwright install chromium firefox`.
- CI (GitHub Actions, Ubuntu) runs type check, unit tests, build and the e2e suite in Chromium, Firefox and Edge on every push.
- The offline, data and single-file tests run in every browser that works on the machine: Chromium always, Firefox (`npx playwright install firefox`) if it starts, and Microsoft Edge if it's installed. Any browser that's skipped is named at the start of the run, with the reason.
- `npm run typecheck`: TypeScript checks.

## Your data

Progress is stored only in this browser (IndexedDB). Open **Your data** in the app to back it up to a file or restore it from one. On iPad, install the app to the home screen, or Safari may clear progress after about a week without use.

## Project layout

- `src/content/`: all content as typed data (missions, dialogue, quiz, lesson plans, simulation values, interface text).
- `src/data/`: on-device storage, backup and restore.
- `src/app/`: the app shell and screens.
- `docs/`: design spec, plans and progress notes.
