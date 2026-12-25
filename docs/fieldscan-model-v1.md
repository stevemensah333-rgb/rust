# Field Scan v1 model — contract, evidence and release status

> **Superseded on 25 Dec 2026.** The owner chose the development candidate
> `refit-robust-dev-20261225` over v1; v1 no longer runs. What ships and why:
> [fieldscan-release.md](fieldscan-release.md). This file is kept unchanged as
> the v1 record.

**Status (23 Dec 2026): experimental. Not released.** The C11 independent
evaluation **failed** (§6). Every release gate in `src/fieldscan/contract.ts`
is `false`. An **opt-in experimental demo** (§7) can run the exact v1 model
from files the person imports on their own device; it is a hackathon
demonstration, not validated recognition. The weights and
the runtime are not in this repository and are not shipped. Field Scan
works fully without a model: the learner's own description, an optional
on-screen-only photo, or a curated example complete a field task.

Sources: the team's v1 handoff, *Rust_Coast_Field_Scan_v1_Integration_Handoff.md*
(23 Dec 2026), and the files in `rust_coast_fieldscan_v1_experimental.zip`
and `rust_coast_fieldscan_v1_threshold_evidence.zip`. The archives and handoff
are kept privately and are not committed.

## 1. Exact candidate

| Property | Value |
|---|---|
| Model id / version | `fieldscan-v1-fp16` / `1.0.0-experimental` |
| File | `fieldscan_v1_weight_fp16.onnx` |
| SHA-256 | `8caffd42c3b39d8ae05e122c97675053c7e17f360f329ccdde3bf4e0fca2ab19` (re-verified here from the v1 ZIP) |
| Size | 1,905,880 bytes |
| Input | `image`, float32, `[1, 3, 160, 160]` |
| Preprocessing | EXIF orientation → RGB → Pillow BILINEAR resize to 160 × 160 → planar CHW → ÷ 255. ImageNet normalisation is inside the graph. |
| Output | `corrosion_score`: an uncalibrated sigmoid score, **not a probability** |
| Runtime | onnxruntime-web 1.22.0 (MIT), WASM backend, 1 thread, no proxy worker |

Not used: the FP32 and INT8 v1 files (INT8 was rejected by the team for a
17-point drop on bridge validation), and the separate `fieldscan_v2_*`
archive. The handoff selects v1 FP16.

## 2. Decision policy (positive-only, experimental)

`src/fieldscan/policy.ts`, `V1_POSITIVE_ONLY_POLICY`:

- The learner must say the object is known to be metal. If the answer is
  "no" or "unsure", the model does not run.
- A finite raw score of at least **0.98** gives one line: "Possible
  corrosion — look for surface changes." Any other score, or a score that
  is invalid or out of range, abstains: "I can't tell reliably from this
  image. Use your own observation."
- There is no negative class. v1 never says "no corrosion", "clean" or
  "safe". The score is never shown, never turned into a percentage and
  never saved.
- If the model, version, hash or output name doesn't match the allowlist,
  the result is "unavailable" and the learner keeps the manual path.
- A suggestion is ephemeral. It never becomes part of a field note
  (`photo` and `classification` stay `null`, as C08 locked them). It
  never changes a task, never changes the six investigations and never
  goes into backups or teacher files.

The 0.98 cut was chosen on **reused** evidence (handoff §1), not on an
untouched holdout:

| Set | Corroded metal suggested | Clean metal wrongly suggested | Non-metal wrongly suggested |
|---|---:|---:|---:|
| External 233 (RealCDW + Ostrava crops) | 59/96 (61.5%) | 0/9 | 4/128 (3.1%; Wilson 95% upper bound 7.8%) |
| v1 field regression | 23/44 (52.3%) | 0/7 | 0/13 |
| Internal validation | 85/156 (54.5%) | 0/20 | none sampled |
| Legacy regression | 65/232 (28.0%) | 0/91 | none sampled |

The clean-metal samples are far too few. With 0 of 9 false suggestions,
the 95% upper bound is still 29.9%. No threshold met the general release
targets: external balanced accuracy ≥ 90%, corrosion and clean recall
≥ 90%, and non-metal false corrosion ≤ 5%.

## 3. What was built (Phase 1 scaffolding, `src/fieldscan/`)

Nothing in the app imports these modules. A unit test checks this, and
the build check fails if model code or pack files appear in `dist/` or
`dist-single/`.

| Module | Job |
|---|---|
| `contract.ts` | Exact allowlisted model and runtime (hashes, sizes, I/O, preprocessing); the eight release gates; pack-manifest validation (no new model, runtime, file or path can be introduced) |
| `policy.ts` | Pure positive-only decision; refuses mismatched runs and invalid policies |
| `preprocess.ts` | Pillow-exact BILINEAR resampler (fixed-point, antialiased), RGBA→RGB, planar CHW, ÷255 |
| `imageInput.ts` | Sniffs JPEG/PNG/WebP from the bytes and reads the size from the header before decoding. Limits: 12 MB, 24 MP, 8192 px per side. Decodes upright (EXIF), without colour-profile conversion, then frees the bitmap |
| `integrity.ts` | SHA-256 and size check |
| `packLoader.ts` | Same-origin http(s) only (no CDN, no redirects, no file://), bounded reads, allowlisted hashes. Refuses to run while the gates are closed |
| `ortEngine.ts` | Imports the runtime from the verified bytes (blob URLs; the WASM also as a verified blob URL), one thread, checks the I/O names and input length, disposes tensors and the session |
| `session.ts` | Consent and blocker rules (photo, metal = yes, local-processing consent, download consent if not installed); one job at a time; a result is dropped if the photo, task, learner, metal answer or consent changed |
| `pipeline.ts` | Photo bytes → model input → gated suggestion; any failure abstains and is never a failed task |
| `messages.ts` | The single learner-facing line for each outcome (text in `src/content/strings.ts`, `fieldScanModel`) |

## 4. Measurements (23 Dec 2026, this machine)

**Pack size** (`scripts/fieldscan/parity-check.mjs`; each file is checked
against the allowlist):

| File | Bytes | gzip -9 | brotli 11 |
|---|---:|---:|---:|
| `ort.wasm.min.mjs` | 48,259 | 15,598 | 14,066 |
| `ort-wasm-simd-threaded.mjs` | 20,856 | 8,392 | 7,543 |
| `ort-wasm-simd-threaded.wasm` | 11,210,254 | 2,864,351 | 1,838,155 |
| `fieldscan_v1_weight_fp16.onnx` | 1,905,880 | 1,724,679 | 1,642,126 |
| **Total** | **13,185,249** | **4,613,020** | **3,501,890** |

The raw total is over the ≤ 10 MB target, and that is also the size the
pack takes on the device once stored. The compressed transfer is under
10 MB. Which of the two the target measures is an owner decision. The
other route is a smaller runtime, for example a reduced-operator ONNX
Runtime build, which has not been tried. The core build is unaffected.

**Preprocessing parity:**
- **Unit test:** `preprocess.test.ts` checks the TypeScript resampler
  against Pillow 12.2.0 on 5 seeded synthetic arrays (shrinking, enlarging,
  identity, wide and tall). All 5 match byte for byte.
- **Browser test:** `e2e/fieldscan-pipeline.spec.ts` runs the real decode
  path in each CI browser on procedural fixtures (PNG, JPEG, and a JPEG
  with EXIF Orientation 6). Locally in Chromium, the difference from
  Pillow was 0 for all three, EXIF included. Firefox and Edge are allowed
  a difference of up to 4 (mean ≤ 0.5) for their JPEG decoders; CI reports
  the actual values.

**Model parity in a browser** (`parity-check.mjs`, headless Chromium,
desktop Apple silicon; not a phone):
- The app's own loader, engine and pipeline matched onnxruntime-node fed
  the Pillow tensors to within **1.49e-7** (max absolute score
  difference) on the 3 procedural fixtures.
- Pack load and verify took 56 ms, session init 166 ms, and inference
  about 6 ms (median).
- There were 0 network requests during inference; the server was
  stopped first.
- The procedural fixtures score about 0.04. They are not corrosion
  evidence; this checks numbers only.

To repeat (paths outside the repo):

```
python3 -I scripts/fieldscan/make_fixtures.py          # regenerates fixtures + Pillow references
node scripts/fieldscan/parity-check.mjs --model <fieldscan_v1_weight_fp16.onnx> \
  --ort <node_modules with onnxruntime-web@1.22.0 and onnxruntime-node@1.22.0> --out <scratch dir>
```

## 5. Release blockers (all open)

1. **Independent locked evaluation — run and failed (C11, §6).** At 0.98 it
   suggested corrosion for only 2 of 32 corrosion photos. A new evaluation
   would need a new untouched set; the C11 holdout is now revealed.
2. **Agreed criteria for a positive-only feature.** This is a different
   product claim from the general targets. Educator and owner must agree
   the criteria before evaluation, not after.
3. **Rights.** The original-image provenance for the legacy v0 steel and
   Roboflow sources isn't cleared, so the weights can't be redistributed
   publicly. VDOT is CC0. The external evaluation sets (RealCDW, Ostrava)
   are CC BY 4.0 and are not redistributed here.
4. **Pack size.** 13.19 MB raw against the 10 MB target (see §4). Needs an
   owner decision on what is measured, or a smaller runtime.
5. **Training resize not confirmed.** The browser copies Pillow BILINEAR,
   inferred from the contract's wording. This needs confirming from the
   training code. A different resizer would break parity.
6. **Real-photo parity.** So far only procedural fixtures have been used.
   Still needed: real JPEG/PNG photos, near-cutoff cases (scores around
   0.97–0.99), and model runs in Firefox, Edge and Safari.
7. **Physical low-end Android.** Memory, and cold and warm latency.
8. **Offline install path: built for the demo only (§7).** It uses a local
   import, a separate IndexedDB database, re-verification on every start,
   removal, and refusal of damaged packs. Browser eviction and app-update
   behaviour on real devices are untested.
9. **Worker hosting not built.** The demo runs inference on the main thread
   (about 0.1 s per photo after start). The adapter is ready for a worker.
10. **Saved-classification schema.** C08's `confidence` field suits a
    calibrated probability, not this score. A future version needs
    explicit score semantics (or null), allowlisted labels and model
    versions, and a separate consent review. It stays locked to `null`.
11. **Transparency.** For transparent PNG pixels, the browser canvas
    loses the colour values that Pillow's `convert('RGB')` keeps. Camera
    photos are opaque. Fix or refuse transparent input before release.
12. **Educator review** of the wording (`strings.fieldScanModel`) and of
    task safety.
13. **CI green on team main** with no regression to evidence, progress or
    backups, then **explicit owner approval**.

## 6. C11 independent evaluation (recovered summary, 23 Dec 2026)

Source: `C11_recovered_report.md` and `C11_recovered_metrics.json`. These
were transcribed from the saved Colab notebook outputs, cells 68–69. The
original per-image files are lost, so this is not a full reproducibility
package. The model and the 0.98 cut were frozen before scoring.

| Stratum | N | Possible corrosion at 0.98 | At 0.50 |
|---|---:|---:|---:|
| Rios corrosion photos | 32 | 2 (6.25%, 95% Wilson 1.7–20.1%) | 24 |
| Rios grouped representatives (subset) | 17 | 2 (11.8%, 3.3–34.3%) | 10 |
| Concrete400 non-metal | 99 | 0 (0–3.7%) | 54 |
| CR7-DET manufacturing defects (diagnostic) | 109 | 0 | 0 |
| Commons visually clean metal | 7 | 0 (0–35.4%) | 3 |

All six original release criteria fail, and so does the proposed 50%
positive-only sensitivity. Zero false suggestions on small sets does not
prove zero false positives. Independence is provisional (historical
source IDs are incomplete), and there was one AI-assisted reviewer; an
educator or second reviewer is outstanding.

**Owner decision after C11:** no retraining, no new threshold and no
substitute model. Instead, a private, explicitly opted-in experimental
demonstration for the hackathon (§7). The release gates stay false.

## 7. Experimental demo mode (opt-in, local files only)

**What it is.** A demonstration of on-device inference with the exact v1
FP16 model. Same contract, same preprocessing and the same 0.98
positive-only rule (`V1_DEMO_POLICY`, `decideDemoSuggestion` in
`policy.ts`). It shares the score rule with the closed release path. It
does **not** open the release gates; `releaseEnabled` stays `false`.

**How a person sets it up** (Your data → This device → Experimental AI demo):
1. Tick "Turn on the experimental AI demo on this device". This stores
   only the choice.
2. Choose the four pack files, plus `manifest.json` if you have it. They
   are made with
   `node scripts/fieldscan/make-demo-pack.mjs --model … --ort <onnxruntime-web 1.22.0 dist> --out <folder outside the repo>`.
3. Each file is identified by its **bytes**, not its name: size first,
   then SHA-256 against the allowlist in `contract.ts`. Anything else
   (wrong, changed, missing, extra or a wrong manifest) is refused with a
   plain message, and **nothing is stored**. A good pack already on the
   device is kept.
4. The pack is written in one transaction to its own IndexedDB database,
   `rust-coast-fieldscan-demo`. It is never part of the app database, so
   it is never in `.rustcoast` backups, class packs or results files.

**How it is used** (Field Scan → "I will add a photo too"):
- The demo block shows only when the demo is turned on and a pack is
  stored.
- The learner answers "Do you know this object is made of metal?". The
  model never runs for "No" or "I am not sure".
- They press "Ask for a suggestion". Only then is the engine module
  loaded (a 7 KB lazy chunk). The pack is hashed again (a damaged pack
  is refused), and ORT 1.22.0 starts on WASM with one thread, from
  verified blob URLs.
- The answer is one of two lines: "Possible corrosion — look for
  surface changes." or "I can't tell reliably from this image. Use your
  own observation." It never shows a score or percentage, and never says
  clean or safe. A warning quotes the C11 result (2 of 32).
- Changing the photo, task, learner scope or metal answer cancels a
  running check and drops the answer. Leaving the page frees the engine.
- The suggestion is **never saved**. Notes still store `photo: null,
  classification: null`. Nothing changes a task or the six
  investigations.

**Remove.** "Remove the demo files" deletes the pack. "Clear local data"
also deletes it and turns the demo off.

**Measured** (23 Dec 2026, this Mac, headless Chromium, `scene-480x360.png`
fixture; scores of procedural images mean nothing about corrosion):
- Pack: 13,185,249 bytes, about 13.19 MB. This is **over the 10 MB
  target** for a production pack, which remains a recorded limitation.
- Core budgets are unchanged in kind. The pack is outside them:
  `dist/` 3401.7 KB, portable file 1694.7 KB, first-screen JS 231.8 KB
  gzip.
- The build guard checks three things: no `.onnx`, `.wasm` or `.ort`
  files in the outputs; no engine code in first-screen JS; and the
  engine chunk under 30 KB, so no runtime can be bundled.
- Portable file from `file://`: import ok. The first ask took 349 ms,
  including re-hashing the pack and starting the engine; the second took
  98 ms. There were 0 network requests and 0 errors.
- PWA: works offline after the first visit (the engine chunk is
  precached, and the pack is in IndexedDB).

**Tests.**
- `src/fieldscan/demo.test.ts`: demo decisions; import by content;
  refusals; atomic failure; damaged, partial and other-version packs;
  removal.
- `e2e/fieldscan-demo.spec.ts`: off by default and refusals (always run).
  The real-pack journey covers import, the metal check, a real local
  suggestion, nothing saved, no pack in the backup, offline reuse,
  refusing a damaged pack with manual notes still working, removal, and
  clear-all.
- The real-pack tests run only with `FIELDSCAN_DEMO_PACK=<pack folder>`.
  CI has no weights, so they are **skipped there**.

**Not done for the demo.**
- Physical low-end Android, Firefox, Edge and Safari with the real pack
  (only Chromium was run).
- Educator review of the wording.
- Rights clearance for the weights. The pack must not be published or
  committed.

## 8. Field Scan photo input and the AI block (23 Dec 2026)

**Photo input** (Field Scan → "I will add a photo too"):
- **Take a photo:** an in-page camera that prefers the back camera. The
  picture is drawn to a canvas and kept as an in-memory JPEG, with no
  location or other metadata. Every camera track is stopped on capture,
  on "Close the camera", on Escape, on errors and when leaving the page.
- **Camera problems:**
  - permission refused: "The camera was not allowed…";
  - no camera: "No camera was found…";
  - other failure: "The camera could not start…";
  - unsupported browser: the button is replaced by "This browser cannot
    open the camera here…".
  Each message points to choosing a photo or simply describing.
- **Choose a photo:** a file picker for JPEG, PNG or WebP; on phones it
  also offers the camera. The file is checked from its own bytes (format,
  size and pixels) before it is shown. A bad file shows a message and
  never replaces the photo on screen. A picture that fails to draw is
  removed with the same message.
- **Retake, choose another, remove.** Older photo URLs are released. If
  photos change quickly, only the newest is kept.
- **Manual description** stays the default path and needs no photo.

**AI block** (only when Experimental AI is on):
- It is labelled "Experimental AI" and quotes the C11 result.
- It asks "Do you know this object is made of metal?" again for each new
  photo.
- Inference runs only when the learner presses "Ask for a suggestion".
  There is a Stop button, and a stopped check shows nothing.
- If the demo is on but its files are missing, a short note links to
  Your data.
- After an answer, "Describe what you see" moves focus to the learner's
  own description. "Ask Ama about this" opens a reviewed ladder:
  1. look for yourself (colour, texture, where);
  2. the suggestion can be wrong, so say so in your own words;
  3. what a photo cannot show.
- A new photo, task or metal answer drops the answer and Ama's line. A
  different learner (`?profile=`) gets a fresh screen, so no photo,
  answer or draft carries over.

**Unchanged:**
- Notes save `photo: null` and `classification: null`; backup v6 is
  unchanged.
- Task credit comes from the learner's saved note (description, or a
  curated example), never from the AI answer.
- The six investigations and the 6/6 count never change.

**Tests:**
- `e2e/field-scan-camera.spec.ts` runs in every browser, with the camera
  stubbed by a canvas stream. It covers capture, retake, Escape, leaving
  the page (tracks stopped), refused, none, unsupported, bad files,
  quick photo changes and URL release, files missing, learner change, and
  axe at 390 px.
- `e2e/fieldscan-demo.spec.ts` (real pack) covers the Ama ladder,
  "Describe what you see" focus, and a new photo dropping the answer.
- `amaRules.test.ts` checks the new Ama ladder.

**Not tested:**
- A real phone camera. The stub proves the code paths, not device
  hardware.
- iOS Safari.

## 9. Final integration audit (23 Dec 2026)

**What this proves and what it does not.** The audit shows that the real
v1 model runs correctly inside the real app. It says nothing new about
whether the model recognises corrosion. That question was answered by C11
(§6), and the answer was no: the model is not ready for release. The
build contains a **private experimental demonstration**: a person who has
the private files can import them on their own device. It is **not public,
validated corrosion recognition**. Every release gate stays `false`.

**Method.** `scripts/fieldscan/ui-audit.mjs` drives the *built* app in
Chromium 160 with nothing mocked:
- the real pack is imported through the real Your data panel;
- the real image files go through the real Field Scan photo input;
- the real "Yes, it is metal" and "Ask for a suggestion" controls are
  used.

For each input it checks two things:
1. **The line on screen.** It must equal the decision that the locked 0.98
   policy gives for the native `onnxruntime-node` score of the Pillow
   reference tensor.
2. **The browser score.** The app's own modules (`packStore`,
   `ortEngine`, `pipeline`, `preprocess`) read the pack back from the
   app's IndexedDB and compute a score. That score must match native.

The harness is served beside `dist/`, never inside it. The weights stay
outside the repository.

**Inputs.** 12 files, all procedural (no photographs). Of these:
- 3 are the committed fixtures, `e2e/fixtures/fieldscan`: PNG, JPEG, and a
  JPEG with EXIF orientation 6.
- 9 are seeded steel and rust textures from
  `scripts/fieldscan/make_audit_images.py`: PNG, JPEG and EXIF-6 JPEG
  copies of each.

**Results** (log kept outside the repository; 64 of 64 checks passed):

| Check | Result |
|---|---|
| Line on screen = native policy decision | 12/12 (PWA) and 12/12 (`file://`) |
| Browser score vs native | max \|Δ\| 1.13 × 10⁻⁶ (EXIF-6 JPEG); PNG 3 × 10⁻⁸ |
| EXIF orientation 6 | Turned upright before resizing; matches Pillow `exif_transpose` |
| Highest native score | 0.542, below 0.98. Every input abstained. |
| No score, %, "clean" or "safe" on screen | 12/12 |
| Requests that left the origin (PWA) | 0 of 65; no request had a body |
| Non-local requests (`file://`) | 0 of 49 |
| `rust-coast` database after a suggestion and a saved note | No AI answer, score or image. The note has `photo: null, classification: null` |
| Demo database | Exactly the 4 allowlisted runtime and model files, plus an opt-in and install record. No photo. The manifest is checked, not stored |
| Cache Storage, local/session storage | No pack file or photo; no keys |
| Offline reload (service worker), then ask | Same answer: 317 ms for the first ask in a new page, 236 ms after |
| One bit flipped in the stored model | Refused: "did not pass their check…"; the model does not run |
| Remove the demo files | 0 stored files left |
| `file://` with the demo off | No AI block; a manual note saves, shows in the Notebook, and progress stays 0 of 6 |

**Latency** (Apple Silicon laptop, Chromium 160, 1 WASM thread):
- import plus SHA-256 check of 13.2 MB: 91–120 ms;
- re-verify of the stored pack: 24 ms;
- session start: 139–149 ms;
- decode and resize: 5–17 ms;
- one model run: 5.2–6.0 ms median (first 5–15 ms);
- in the interface, from "Ask" to answer: median 228 ms, maximum 320 ms
  over 24 asks.

Each ask re-verifies the pack and starts a fresh session. This is
deliberate: nothing stays loaded after the learner leaves.

**Sizes:**
- Core app: `dist/` 3,414.7 KB, portable file 1,701.3 KB, first-screen
  JS 232.2 KB gzip. The core contains 0 pack files, and the demo engine
  chunk is 4.4 KB.
- Optional pack: 13,185,249 bytes raw, plus an 843-byte manifest
  (the four files are 4,613,122 bytes at gzip -9). This is over the 10 MB target, and it is
  kept separate from the core.

**Not reached or not tested:**
- **The "Possible corrosion" line was never produced by real inference
  in this audit.** None of the non-private inputs scored 0.98 or more;
  a 40-texture sweep peaked at 0.80. The audit did not tune inputs
  against the model, and it did not use anyone's personal photos.
  Unit tests (`policy.test.ts`, `demo.test.ts`) cover the positive branch
  with synthetic scores.
- **Other browsers.** Firefox, Edge and Safari were not run with the
  real pack. Firefox and Edge do not start locally. CI runs Firefox and
  Edge without the private pack, so those tests skip.
- **Physical devices.** Android and iPhone tests are **pending**: not
  done. The camera was tested only with a stubbed stream
  (`e2e/field-scan-camera.spec.ts`), which covers refused permission, no
  camera and unsupported browsers.

**Suites at this audit:**
- `npm run typecheck` passed.
- `npm test`: 901 of 901 passed, in 81 files. This includes the new
  `src/classroom/fieldScanIsolation.test.ts`, which shows:
  - field notes linked to all six labs, manual and photo, leave the
    official count and every official task unchanged;
  - the teacher results file is unchanged and carries no field data;
  - a record that tries to save an AI answer is refused.
- `npm run build` passed.
- Playwright, with `FIELDSCAN_DEMO_PACK` set: 171 tests found in 28
  files. 171 passed, 0 failed, 0 skipped.
