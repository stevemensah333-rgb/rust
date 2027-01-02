# Field Scan rust checker: release record

Status on 25 December 2026: **built as a restricted preview, not released.**
`ownerApproval` in `src/fieldscan/contract.ts` is `false`, and only the
owner changes it. Merged to `main` on 25 Dec 2026 (commit 9a70aea); CI run 51845728640
passed (Chromium and Firefox).

This document supersedes [fieldscan-model-v1.md](fieldscan-model-v1.md)
for what ships. That file stays as the record of v1 and of the C11 result.

## 1. Owner decisions (25 Dec 2026)

These supersede AGENTS.md and product-spec.md §9.2 where they differ.

1. **Purpose.** The checker is an educational prototype for learners aged
   13 to 18. It helps them notice *obvious* visible rust in a photo. It is
   not an inspection, safety or structural tool, and it is not
   professionally validated. No industrial accuracy gates, no training, no
   new research.
2. **Model shipped:** the supplied development candidate
   `refit-robust-dev-20261225`, not v1 (§2). v1 is preserved as a record
   and can no longer run. Only one model ships.
3. **Assets are committed** to the repository, byte for byte, under
   `public/fieldscan/refit-robust-dev-20261225/`.
4. **CC BY 4.0 sources are approved**, including for public release, with
   full attribution (§7).
5. **Optional package limit: 15,000,000 bytes** (was a 10 MB target). The
   5 MB core budgets and the 500 KB first-screen JS budget do not change.
6. **Release control:** evidence-backed technical checks plus
   `ownerApproval` (§6). While `ownerApproval` is false the checker is a
   restricted preview, shown only to a person who turns on the preview in
   Your data.

## 2. Why the candidate and not v1

The owner's rule was "keep v1 unless there is a compelling technical
reason". The reason comes only from the existing development validation
evidence (`locked_validation_predictions.csv`). C11 and the VDOT historical
test were not used for any choice.

| Model / threshold | Rust found (72) | Clean metal flagged (16) | Other photos flagged (120) |
|---|---|---|---|
| v1 @ 0.98 (locked) | 40 (56%) | 0 | 1 (1%) |
| v1 @ 0.80 | 65 (90%) | 1 (6%) | 18 (15%) |
| v1 @ 0.55 | 70 (97%) | 2 (12%) | 52 (43%) |
| candidate @ 0.55 | 72 (100%) | 0 | 2 (2%) |

Caveats, in substance as the owner gave them:

- The candidate's head and its 0.55 threshold were **selected on this same
  validation set**, so its numbers are optimistic. They are not an
  independent test.
- Historical VDOT regression (never tuned on): candidate 40/40 against
  v1 22/40 at 0.98.
- Same MobileNetV3-Small backbone, same 1,905,880-byte FP16 ONNX size, same
  preprocessing, same runtime as v1. Only the head differs.
- The supplier's own notes (evidence README) add: only 16 provisional clean
  validation images, weak non-metal labels, physical-scene identity
  unverified. Nothing here establishes independent field generalisation.

No other numbers are claimed.

## 3. What ships

| File (in `public/fieldscan/refit-robust-dev-20261225/`) | Bytes | SHA-256 |
|---|---|---|
| `model_manifest.json` | 1,351 | `7eccc7c0b094af54417b6702073958224dc6f8d5f51ab7d5847db9a21f742eee` |
| `ort.js` (ONNX Runtime Web 1.22.0, IIFE build) | 48,327 | `65e09376df69107e881b5c34d2d37aed333a366b6d941073ec518168e269b87d` |
| `ort-wasm-simd-threaded.mjs` | 20,856 | `30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8` |
| `ort-wasm-simd-threaded.wasm` | 11,210,254 | `71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4` |
| `model.onnx` | 1,905,880 | `9f54c738b3fa493a14f9cd1566bc28169e6198c4eb771ab81bd96f0dcd8c3563` |
| `licences/ONNX_Runtime_LICENSE.txt` | 1,073 | `2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c` |
| `licences/ONNX_Runtime_ThirdPartyNotices.txt` | 326,866 | `e9e90971a8e75a9a8ac0c6412e29c1202d079998389915aa485f46c816c3b4cc` |
| `licences/runtime_package_metadata.json` | 1,158 | `702c98d0fea3766a185a2c3bddb99727ce1550a56ffe3f6ca9887cc71e95cc7b` |
| **Total** | **13,515,765** | limit 15,000,000 |

Every hash was checked against `model_manifest.json` and the runtime
metadata before the commit, and again by `src/fieldscan/packFiles.test.ts`
and by `scripts/check-budgets.mjs` on `dist/` at every build.

The supplied manifest still reads `"status": "DEVELOPMENT ONLY - DO NOT
RELEASE"` and `"release_enabled": false`. It is kept byte for byte (its
hash is pinned), so the app does not read or rely on those two fields;
`ownerApproval` is the release switch.

## 4. Contract and preprocessing

`FIELD_SCAN_RUST_CHECKER` in `src/fieldscan/contract.ts`, the only entry in
`ALLOWLISTED_MODELS`:

- Input `image`, float32 `[1, 3, 160, 160]`, RGB, values 0 to 1. Output
  `corrosion_score`. **Threshold 0.55, locked; it is a model score cut,
  not a probability**, and it is never shown.
- Preprocessing: decode with EXIF orientation applied and no colour-profile
  conversion; drop alpha; resize to 160 × 160 exactly like Pillow's
  `Image.resize(..., BILINEAR)` (`src/fieldscan/preprocess.ts`); planar
  CHW; divide by 255; the graph applies ImageNet normalisation.
- Runtime: ONNX Runtime Web 1.22.0 from the verified bytes, WASM backend,
  1 thread, no proxy. The verified glue and WASM go in as blob URLs. The
  stored `ort.js` is the IIFE build (`var ort=(()=>{…})()`): its bytes are
  never changed; in memory the worker imports `text + "\nexport default
  ort;"` as a blob module and accepts `mod.default ?? mod`.
- v1 (`FIELD_SCAN_V1_FP16`, 0.98) stays in the file as a record. It is not
  allowlisted: the downloader, the store and the engine all refuse it.

## 5. Behaviour

- **Visibility.** `checkerAccess()`: `public` only when `ownerApproval` and
  every technical check are true; otherwise `preview` if the person turned
  on the preview on this device; otherwise `hidden`. The switch ("Use the
  rust checker on this device (preview)") is near the top of Field Scan,
  visible before any photo (owner request, 2 Jan 2027); Your data shows
  only the status, Remove and the sources. While hidden, Field Scan shows
  only that switch: no checker, no Download and no request.
- **Where.** In Field Scan, under a photo the learner took (in-page camera,
  rear camera preferred) or chose. The manual flow is unchanged and no
  metal / clean-metal step is asked.
- **Download.** Not installed: "Download the rust checker (13.5 MB)". Only
  after that tap: same-origin, versioned folder, `credentials:
  same-origin`, `redirect: error`, `cache: no-store`. Never at startup, in a
  lab or by the service worker (the precache ignores `fieldscan/`). Visible
  progress ("Downloading: x MB of 13.5 MB" and a `<progress>` bar), polite
  announcements at start, each quarter and the end, Cancel, Try again after
  a failure, "Installed", and "Remove the rust checker" (also in Your
  data). Each file is read with a size bound and checked for size and
  SHA-256; the manifest is also parsed and checked against the contract.
  All eight files are then written in one transaction to the separate
  IndexedDB `rust-coast-fieldscan-demo` (the 23 Dec demo's store, so old
  demo files are cleared by the same remove action). Plain messages cover
  no connection, an interrupted or short download, failed checks,
  insufficient storage (checked first with `navigator.storage.estimate()`,
  and again on a quota error) and save failures.
- **Every start re-verifies** all eight files. A mismatch marks the store
  damaged, refuses to run, and offers "Download it again".
- **Check.** "Check this photo" loads the client by dynamic import; the
  verified bytes go to a Web Worker (inlined, so the portable file stays one
  file) that runs decode, EXIF, resize and ONNX Runtime. Where a browser's
  workers cannot decode (no `OffscreenCanvas`), the page decodes and sends
  only the 160 × 160 input. Only an outcome comes back; the score never
  leaves the worker.
- **Three outcomes, no numbers** (`src/fieldscan/policy.ts`):
  - score ≥ 0.55: **"Possible corrosion detected"**, then "Look closely at
    the colour, the texture and where the change is, and write it down. The
    checker cannot tell you if the metal is safe."
  - score < 0.55: **"No obvious corrosion detected. Try another photo."**,
    then "This does not mean the metal has no rust. Try a closer or brighter
    photo, or describe what you see."
  - anything else (unsupported or corrupt file, decode failure, upright
    side under 64 px, output not one finite value in 0 to 1, runtime
    failure): **"We couldn't check this photo. Try another one."**
  The copy is in `src/content/strings.ts` (`fieldScanChecker`). A test bans
  digits, "clean", "no corrosion", "diagnosis", "probability" and
  "confidence", and allows "safe" only in the two "cannot tell / not a
  safety tool" phrases. After a result, "Describe what you see" and "Ask
  Ama about this" (the existing deterministic lines) are offered.
- **Portable file** (`file://`): with the preview on, Field Scan says "The
  rust checker cannot be downloaded in this offline file…" and the manual
  note works as before. `dist-single/` holds only `rust-coast.html`.

## 6. Release control

`FIELD_SCAN_RELEASE` replaces the eight v1 gates:

| Item | Value | Evidence |
|---|---|---|
| `technical.packIntegrityVerified` | true | `packFiles.test.ts`; `check-budgets.mjs` on every build |
| `technical.packWithinLimit` | true (computed) | `packBytes(contract) <= 15,000,000` |
| `technical.licensingRecorded` | true | CREDITS.md entries and `licences/`, checked by `packFiles.test.ts` |
| `technical.realPhotoBrowserParity` | **false** | No licence-clear real photograph was available locally; parity ran on procedural images only (§8) |
| `technical.integrationE2ePassing` | true | `e2e/fieldscan-checker*.spec.ts` inside the full Playwright run, 222 / 222 passed on Chromium (§8) |
| `ownerApproval` | **false** | Owner only |

**What flipping `ownerApproval` to true does:** if every technical item is
also true, `checkerAccess()` returns `public`: the checker appears under a
photo in Field Scan for every learner, still optional and still
download-on-request, with no preview tag, and the Your data switch is
replaced by the status and remove action. If any technical item is false
(today: `realPhotoBrowserParity`), flipping `ownerApproval` alone changes
nothing for learners: the checker stays a restricted preview. A unit test
fails if the source ever contains `ownerApproval: true` without the owner
also updating that test.

## 7. Attribution

Full entries are in [CREDITS.md](../CREDITS.md); the Your data panel's
"About the rust checker and its sources" names them for learners. Titles
and authors come from the supplier's source metadata
(`fieldscan_DEVELOPMENT_research_evidence/source_metadata/*.json`).

- VDOT: Eric Bianchi and Matthew Hebdon (2021), *Corrosion Condition State
  Semantic Segmentation Dataset*, Virginia Tech, DOI 10.7294/16624663.v2,
  CC0. The publisher asks users to also cite *Development of Open-source
  Collaborative Structural Inspection Datasets*.
- DefectAtlas-20 (Buettner, Fischer-Brandies, Pasold, Eisentraut), Zenodo
  21719370, CC BY 4.0.
- DOES - Dataset of European scrap classes (Schäfer and Faltings), Zenodo
  8219163, CC BY 4.0.
- Wood Species Dataset (Panagiotis Barmpoutis; the record lists one
  creator), Zenodo 2545611, CC BY 4.0.
- Beach microplastic images (Lorenzo-Navarro, Castrillón-Santana, Mesa
  Santana, Ortiz Campos), Zenodo 19367415, CC BY 4.0; non-augmented
  patches only.
- ONNX Runtime Web 1.22.0, Microsoft, MIT; licence, third-party notices and
  npm record ship in `licences/`.
- **Open:** the notice for the upstream ImageNet-pretrained
  MobileNetV3-Small weights must be confirmed before public release
  (owner item; not researched here).

## 8. Tests run (25 Dec 2026)

Machine: macOS (Darwin 27.4), Node 26.3.1. Local Playwright ran Chromium
only: Playwright's Firefox fails to start on this machine even outside the
sandbox ("Could not find profile folder"), and Microsoft Edge is not
installed. CI runs Chromium, Firefox and Edge.

- `npm run typecheck`: passed.
- `npm test`: 90 files, 972 tests passed. New or rewritten:
  `contract.test.ts`, `packFiles.test.ts`, `policy.test.ts`,
  `io.test.ts`, `store.test.ts` (contract and manifest; v1 refused; 0.5499
  / 0.55 boundaries; NaN, −0.1, 1.1, wrong length; progress, cancel,
  interrupted and short responses, bad hash, wrong size, quota before and
  during saving, corrupt and partial stores, old v1 files, removal;
  privacy; release control). The preprocessing and EXIF fixtures tests are
  unchanged and pass.
- `npm run build`: passed with every budget (§9).
- Playwright: full suite `npx playwright test` 222 passed, 0 failed, 0
  skipped (5.8 min; projects pwa-chromium, single-chromium, pwa-update).
  After the last UI fix, a rebuild and rerun of the four Field Scan specs
  (`fieldscan-checker`, `fieldscan-checker-single`, `field-scan`,
  `field-scan-camera`): 23 passed. Firefox and Edge were not run locally
  (see above); CI runs them.
- **Parity** (`scripts/fieldscan/checker-parity.mjs`; headless Chromium
  against Python 3.13.11, onnxruntime 1.32.0 CPU, numpy 2.5.5, Pillow
  12.2.0 in a venv outside the repository): 7 images, **decisions agree
  7/7, max absolute score difference 2.69 × 10⁻⁵**. Six inputs gave
  byte-identical 160 × 160 tensors to Pillow; the PNG with an alpha channel
  differed by at most 1 level (mean 0.09) from canvas alpha handling, which
  gave the 2.69 × 10⁻⁵. Images: the three committed procedural fixtures
  (PNG, JPEG, EXIF-6 JPEG) and four synthetic images made in the scratchpad
  for decoder coverage (4000 × 3000 JPEG, 1200 × 900 RGBA PNG, lossless
  WebP, 90 × 70 PNG); none was committed. **No real photograph was used**:
  none on this machine is CC0 or the team's own. All seven scored below
  0.55, so the "possible corrosion" branch was not exercised by a decoded
  image. That is why `realPhotoBrowserParity` stays false.

## 9. Budgets (this branch's build)

| Budget | Measured | Limit |
|---|---|---|
| Core `dist/` without `dist/fieldscan/` | 4,139.6 KB | 5,120 KB |
| Portable `dist-single/rust-coast.html` | 2,099.7 KB | 5,120 KB |
| First-screen JS (gzip) | 244.8 KB | 500 KB |
| Optional rust checker package | 13,515,765 bytes | 15,000,000 bytes |
| Checker client chunk (lazy, includes the inlined worker) | 15.5 KB | 60 KB (no runtime bundled) |

The pack is absent from the precache, from `dist-single/` and from the
first-screen JS; the build fails otherwise.

Known layout issue found by the new 768 px check, not caused by this work:
the app bar's sound button overflows by 30 px at 768 px wide on Your data
and Tasks (shell layout without an objective row). The checker panel and
Field Scan itself have no sideways scroll at 390, 768 or 1366 px.

## 10. Limitations

- Development validation only, chosen on the same set it is measured on;
  not an independent test; not professionally validated.
- No physical-device evidence. Emulation and headless browsers are not
  physical evidence.
- Real-photo browser parity not done (no licence-clear real photographs
  available locally).
- Firefox and Edge not run locally (CI runs them).
- The checker cannot see what a photo does not show, and it says nothing
  about safety, mechanism or structural condition.

## 11. Physical-device checklist (still to do)

- [ ] Low-end Android phone, Chrome: rear camera capture, download over
      mobile data, check a real rusty object and a clean painted one, time
      to first result, no freeze while checking.
- [ ] iPhone, Safari: camera capture, download, check (workers decode via
      `OffscreenCanvas` on Safari 16.4+; older Safari uses the page-decode
      fallback).
- [ ] Offline after install: airplane mode, reload, check a photo.
- [ ] Storage nearly full: the "not enough space" message appears and
      nothing half-installed is kept; Remove frees the space.
- [ ] Screen reader (VoiceOver or TalkBack): download announcements and the
      result are read once, in order.
