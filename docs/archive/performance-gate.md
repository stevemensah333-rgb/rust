> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../product-spec.md).

# Performance & portability gate — 2026-12-19

Decision: **ADJUST** — proceed, with 2D/2.5D as the guaranteed path and
lazy direct-Three.js 3D as an opt-in presentation layer. No remaining
product work depends on 3D. Promotion of 3D beyond opt-in requires one
real-device run of the perf harness (below).

## Hardware I lack (explicit)

This measurement was made in a sandbox with **no browser binary and no
physical device** (Playwright's Chromium cannot be downloaded there, and
there is no attached hardware). Real-browser evidence comes from CI
(Playwright Chromium/Firefox on GitHub runners, software GL). Frame-rate,
cold-load and memory numbers on a low-spec physical device (the actual
target: classroom Chromebooks) are therefore **not measured here**;
the manual `scripts/perf/` probes written for that targeted the pre-cKit
town and shipyard mission and were retired with them on 2026-12-23; a
probe for the current hub and lab benches is still to be written. Software-GL FPS in CI would not be a meaningful
proxy for low-spec GPU performance, so none is claimed.

## Measured here (build artifacts, `npm run build`)

| Budget | Limit | Measured | Verdict |
| --- | --- | --- | --- |
| `dist/` total (PWA + portable copy) | < 5 MB | 3185.5 KB (62%) | PASS |
| PWA app proper (precache) | — | 22 entries, 1568 KiB | info |
| Portable single file (`dist-single/rust-coast.html`) | < 5 MB | 1600.4 KB raw, ~508 KB gz | PASS |
| First-screen JS (entry chunk, gzipped) | < 500 KB | 197.2 KB (39%) | PASS |

Chunk breakdown (raw / gzipped), largest first:

- entry `index` chunk: 640.8 KB / **197.2 KB gz** — the whole first screen.
- Three.js (lazy, only on first 3D activation): `three.module` 311.2 KB /
  73.5 KB gz + `three.core` 197.5 KB / 54.6 KB gz ≈ **128 KB gz total**,
  never on the first screen.
- Mission screen (lazy): 156.7 KB / 53.3 KB gz. Town diorama scene (lazy):
  18.4 KB. Landing 3D scene (lazy): 12.1 KB.
- Fonts: three self-hosted woff2 files, 74 KB total (bundled, works offline).

The budgets are enforced by `scripts/check-budgets.mjs` inside every
`npm run build`, so a breach fails the build and CI.

## Direct Three.js vs React Three Fiber

The app uses **direct Three.js 0.180.0 with React 19.3.1** (three has no
React coupling; every scene is an imperative builder behind a lazy
`import('three')`, mounted/unmounted by its adapter). R3F v9 (the React 19
line) is a 2.4 MB-unpacked reconciler layer *on top of the same three*:
it would not reduce the 128 KB gz three payload, would add its runtime to
every 3D chunk, and buys nothing here — cameras are fixed, scenes are
custom builders, and disposal/render-on-demand are already explicit.
**Direct Three.js retained.** If a future scene needs declarative
composition, re-evaluate with measurements, not preference.

## Verified in real browsers (CI, this repo's e2e suite)

- **Portable `file://`**: `e2e/single-file.spec.ts` opens
  `dist-single/rust-coast.html` from `file://` in Chromium and Firefox —
  every route renders, the lazy mission chunk loads from the single file,
  no service worker is registered, and blocked storage shows the warning
  instead of breaking. The build also asserts self-containment
  (`scripts/finish-single.mjs` fails on any external script/style/URL).
- **Offline PWA**: `e2e/offline.spec.ts` — first visit caches the shell;
  offline reload, offline deep links, the offline mission (lazy chunk),
  bundled fonts offline, and data surviving reload all pass.
- **No required remote requests**: the shared e2e fixture fails any test
  that requests a cross-origin URL. The only absolute URLs in the app are
  citation text in content data, never fetched.
- **WebGL off / context lost**: `e2e/webgl-fallback.spec.ts` (new with
  this gate) — with `getContext('webgl*')` stubbed to null the town stays
  on the flat map with the fallback announced and the mission opening
  normally; with a real `WEBGL_lose_context.loseContext()` the town
  diorama now falls back to the flat map (listener added in this change;
  the bench and landing scenes already had it) and the saved profile
  record is byte-identical before/after. The decision logic itself is
  unit-tested (`presentationFor` matrix, renderer parity).

## Not measured — and what closes it

- **Interaction FPS** (targets: stable 30 on low-spec, 60 where capable),
  **cold/cached load times**, and **memory across scene switches** on
  physical hardware. Static audit in lieu: every 3D presenter disposes
  geometries/materials/textures and the renderer on unmount (bench also
  `forceContextLoss`), only one lazy scene is mounted at a time, the
  bench renders on demand, and town/bench 3D sit behind persisted quality
  tiers with 2D one tap away. To close the gap: write a manual probe for
  the current Explore hub and the official lab benches (the old
  `perf:town` / `perf:shipyard` probes were retired with the pre-cKit
  UI on 2026-12-23), run it on a target-class Chromebook and record FPS
  during town drag and bench interaction.

## Why ADJUST, not GO or STOP

- **GO would overclaim**: the FPS/memory/low-spec half of the gate has no
  measurement on representative hardware. Size and portability pass with
  headroom, but "3D is proven on a classroom device" is not yet true.
- **STOP is not warranted**: no budget is breached (39–62% of limits),
  fallbacks are browser-verified, evidence retention does not depend on
  WebGL at all, and the scientific core (mission bench, town map, dive
  diagram) is 2D/2.5D by construction. 3D failures degrade to an
  announced flat view, never to a broken lesson.
- **ADJUST concretely means**: (1) 2D/2.5D remains the default-safe path
  (town defaults to the flat map; mission bench is SVG; quality tiers
  persist with 2D/Lite one tap away); (2) 3D stays lazy and opt-in —
  Three.js (~128 KB gz) is fetched only when a student asks for it,
  except the PWA precache which caches it at install (1568 KiB install
  payload — watched, acceptable for offline-first use); (3) before any
  future "3D by default" promotion, attach probe results from
  target-class hardware to this gate.
