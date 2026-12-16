# Shipyard performance check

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

Settings, as environment variables:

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
