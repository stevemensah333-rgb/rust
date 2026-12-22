# Performance profile — production build

Measured 2026-12-22 against `npm run build` output served by
`vite preview` on localhost (not any hosted preview). Ad-hoc Playwright/CDP
probes; numbers below are what the probes printed — nothing is estimated
from other hardware, and anything the environment could not measure is
listed as unresolved rather than guessed.

## Environment (the hardware behind every number)

- Sandbox host: **2-core Intel Xeon @ 2.60 GHz** (shared cloud vCPU),
  4 GB RAM. This is not a school laptop.
- Browser: **Chromium 158.0.8127.0**, headless.
- WebGL: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device …), SwiftShader
  driver)` — **software rasterisation**. Absolute 3D frame rates here say
  almost nothing about any real GPU; only same-environment comparisons
  (2D vs 3D, before/after, throttled vs not) are meaningful.
- No real low-spec laptop or Android device was available. The "phone"
  figures below are a simulation (Pixel-class viewport, 4× CPU throttle,
  Slow-4G-class network for page loads) and are **not** equivalent to
  hardware. Service-worker fetches ignore CDP throttling, so offline-ready
  preparation under a slow network was measured through a byte-dribbling
  proxy instead (125 KB/s per stream).

## Budgets (all pass)

| Budget | Limit | Measured | Verdict |
|---|---|---|---|
| First-screen JS (gzip) | 500 KB | **264 KB** (single `index` chunk, 877 KB raw) | pass (53%) |
| Whole PWA `dist/` | 5 MB | **3,992 KB** incl. the 1,995 KB portable copy; core PWA ≈ 1,997 KB | pass |
| Standalone `rust-coast.html` | 5 MB | **1,995 KB raw** (612 KB gzip) | pass |
| SW precache | — | 28 unique entries, 1,960 KiB | — |

Largest files: `index` JS 877 KB raw (264 KB gz), `three.module` 311 KB and
`three.core` 198 KB (lazy — not first-screen), MissionScreen 154 KB,
ExperimentScreen 118 KB (lazy), CSS 53 KB, fonts 74 KB total (3 woff2).
Three.js and the mission/experiment screens are code-split out of the
first screen; there are no texture/model assets to trim.

## Startup

Cold first visit (localhost, median of 3): headline visible **257–308 ms**,
DOMContentLoaded 74–83 ms, FCP/LCP ≈ 436–464 ms when the paint observer
delivered (intermittently absent on later runs — observer timing, not the
page), 9 resource requests, 487 KB transferred / 1,530 KB decoded,
JS heap ≈ 14 MB, 2 long tasks. Service worker **active 645–957 ms after
load** — that is the offline-ready preparation time on a fast connection.

Cached reload (SW-controlled): **0 KB transferred**, DOMContentLoaded
75–139 ms.

Simulated low-spec phone (412×915 @ DSF 2.625, 4× CPU throttle,
1.6 Mbps/150 ms page network): headline at **2,241 ms**, DCL 1,774 ms.
Offline-ready preparation through the 125 KB/s proxy: **7.2 s** from
navigation to an active worker.

Standalone file cold open (`file://`): headline ≈ 285 ms, heap ≈ 9.5 MB.

## Frame rates (rAF deltas, 1366×768, SwiftShader — relative only)

| Scene | FPS | Median frame | p95 | Notes |
|---|---|---|---|---|
| Town 3D idle | 7.5 | 133 ms | 167 ms | software rasteriser |
| Town 3D panning | 7.8 | 117 ms | 167 ms | scripted drag |
| Town 3D idle @4× CPU | 5.4 | 183 ms | 217 ms | simulation |
| Bench Exp5 interactive idle/trial | 60 | 16.7 ms | 16.8 ms | vsync-bound; SVG/DOM scene |
| Town flat map (2D) | 60 | 16.7 ms | 16.8 ms | vsync-bound |
| Bench Exp5 static (2D tier) | 60 | 16.7 ms | 16.7 ms | vsync-bound |

Real-GPU frame rates are **unresolved**: the town scene (≤120 meshes by
scene budget, 1024px shadows, DPR-capped) is small, but no measurement in
this environment can confirm 60 fps on a school laptop's integrated GPU.

## Idle CPU burn (CDP TaskDuration over 8 s idle windows)

| Scene | Before | After fix |
|---|---|---|
| Landing 3D diorama | 100.2% of one core | unchanged (continuous ambient loop by design; gated by IntersectionObserver, tab visibility and reduced-motion stills) |
| Town 3D diorama | 101.6% | unchanged for regular motion |
| **Town 3D, reduced motion** | **100.3%** | **0.8%** |
| Town flat map (2D) | 5.6% | — |
| Bench Exp5 interactive | 0.0% | — (already on-demand) |
| Exp1/Exp2 benches (setup phase) | 0.0–0.1% | — |

### The one optimization made

`DioramaScene` (town) rendered continuously even under
`prefers-reduced-motion`, unlike the landing miniature which already
renders a still frame. It now renders **on demand** under reduced motion:
a dirty flag set by resize, pan/pinch, wheel and the imperative
reset/zoom/focus API repaints one frame; ambient bobbing rests.
Measured: **100.3% → 0.8%** of one core idle, pan/zoom still responsive
(hotspot transforms update on interaction). Regular-motion rendering is
unchanged. `Bench3D` already rendered on demand (signature-based) and
`Materials3D`'s frozen path was not measurable here (its canvas never
mounted headless — 2D presentation served instead), so neither was
touched: no optimization without a measurement.

## Other checks

- **DPR caps verified by probe** (fresh mount per scale factor, town
  canvas): DSF 1 → buffer ratio 1.0; DSF 2 → 2.0; DSF 3 → **2.0 (capped)**.
  All scenes already cap via `effectivePixelRatio`/tier caps (coarse
  pointers 1.5 in the dioramas).
- **Memory across transitions**: 3 cycles of landing → town(3D) →
  mission → bench. JS heap moved 9–17 MB with GC fluctuation and **no
  monotonic growth**; event listeners and document count stable. No leak
  signal; disposal on unmount is already systematic in the scenes.
- **Hidden tabs**: loops are gated by `visibilitychange` +
  IntersectionObserver in the dioramas and benches; rAF self-pauses when
  hidden. The one `setInterval` (voltmeter, 600 ms, mission bench only
  while the circuit is closed) cleans up on unmount and is throttled by
  the browser when hidden. The landing SW-readiness poll (1 s) is the
  only always-on timer and costs one `getRegistration()` per second.
- **Particles/geometry**: benches use shared `Points` buffers and the
  scene-builder budgets (≤16 geometries / ≤48 materials / ≤120 meshes)
  are enforced by existing tests; nothing measured justified changes.

## Unresolved bottlenecks / not measured

- **Real-hardware FPS** (school laptop integrated GPU, Android GPU):
  unavailable in this environment; SwiftShader numbers above must not be
  quoted as device performance.
- **Continuous-loop battery cost on real hardware**: ambient 3D loops run
  at display rate by design; on a real GPU that is a modest but nonzero
  constant cost. A 30 fps ambient cap was considered and not adopted —
  it cannot be measured as a win here (already <30 fps in software) and
  would change the motion feel; revisit with a real device.
- **Materials3D mid-scene cost**: its canvas did not mount in the headless
  audit flow (2D presentation served), so its per-frame frozen rendering
  remains unmeasured.
- **First-screen JS is 53% of budget** (264/500 KB gz): headroom exists,
  but the single 877 KB-raw entry chunk is the parse cost on very slow
  CPUs (see the 2.2 s simulated-phone headline time).
