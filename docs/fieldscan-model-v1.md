# Field Scan v1 model — contract, evidence and release status

**Status (23 Dec 2026): experimental. Inference is switched off for learners.**
Every release gate in `src/fieldscan/contract.ts` is `false`. The weights and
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

1. **Independent locked evaluation.** At least 300 untouched,
   independently reviewed images, at least 30 per class, grouped against
   leakage, with thresholds declared before scoring. The current evidence
   is reused.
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
8. **Offline install path not built.** Install, remove, status,
   eviction, partial or corrupt packs, app update. No Cache Storage is
   written today.
9. **Worker hosting and UI wiring not built.** Both wait for the gates.
   The adapter is ready to run inside a worker.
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
