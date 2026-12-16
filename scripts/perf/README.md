# Performance checks

Two scripts, both measured in Chromium at 1366×768 with the CPU throttled. `npm run perf:shipyard` runs only the shipyard script and `npm run perf:town` runs only the town script.

## Shipyard

Plays the whole shipyard mission in Chromium at 1366×768 and reports:

- frame rate while the time dial is swept (sky and rust redraw), during the drop dive, and during the 20-year fast-forward
- a screenshot of every screen
- axe results (WCAG 2.0 and 2.1, A and AA) on every screen, including Explore, Student, Teacher and Your data

It reports numbers; it doesn't pass or fail on frame rate. It does fail if a step can't be reached.

## Run it

```sh
npm run build
npm run perf:shipyard
```

Results go to `scripts/perf/out/` (ignored by git): numbered screenshots and `results.json`. A summary prints at the end.

## Town

Measures the Explore town and reports:

- frame rate during a 3 s continuous drag pan and a keyboard glide to the pipeline (Tab to it)
- frame rate during the restore from `#/?restored=shipyard` with a solved shipyard. The restore starts with the town's first paint, which has a few long frames on any load, so it is reported twice: every frame, and the frames after the first paint
- screenshots: the town, the town after the restore, a coming-soon message, phone landscape and phone portrait
- axe results (WCAG 2.0 and 2.1, A and AA) at 1366×768, 1024×768, 844×390 and 390×844, and with a coming-soon message showing

```sh
npm run build
npm run perf:town
```

Results go to `scripts/perf/out/` (`town-results.json` and the screenshots). It reports numbers and doesn't pass or fail on frame rate. It does fail if a step can't be reached.

## Settings

Environment variables, for both scripts:

- `PERF_PORT`: the port for the preview server the script starts. Default `4173`. It always starts its own server, so it never measures a different one that's already running. Use another port if 4173 is taken. The script passes `--bypass-lock` so it can run beside another preview on a different port; `--strictPort` and not reusing a server keep it from measuring the wrong one.
- `PERF_CPU_THROTTLE`: how much to slow the CPU. Default `4`, which imitates a slow laptop on a fast computer. Use `1` on a real Chromebook.
- `PERF_OUT`: where to write screenshots and results.

The script prints a throttle check first (a busy loop timed before and after). Chrome's 4× setting usually measures nearer 2.5× on that loop; if it shows about 1×, the throttle didn't apply.

## On a real Chromebook

Turn on Linux (Settings → Advanced → Developers), install Node 24 in the Linux terminal, clone the repo, then:

```sh
npm ci
npx playwright install --with-deps chromium
npm run build
PERF_CPU_THROTTLE=1 npm run perf:shipyard
```

This runs Playwright's Chromium inside the Linux container, which shares the Chromebook's CPU and GPU but isn't the Chrome that students use. Treat the numbers as close, not exact.
