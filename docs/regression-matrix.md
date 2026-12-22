# Final production regression matrix — 2026-12-22

Automated run of the full gauntlet against the production build.
**Automated passing checks are not human playtests** — the human
script is `docs/playtest-script.md` and remains unperformed by humans
(see "Not tested"). Nothing below was made to pass by weakening a
test; the two coverage gaps found (learner recorder e2e, per-lab
offline completion) were closed by adding tests (see "Changes").

## Tested artifact & environment

| Item | Value |
|---|---|
| Source commit | `40afc89` (main merge `b73af1a` for PR #54; this matrix's test additions commit on top) |
| Build | `npm run build` exit 0: masks check → `tsc -b` → PWA build → single-file build → budgets |
| Precached PWA | 28 entries, 1961.94 KiB |
| `dist/` total | 3994.7 KB / 5120 KB PASS |
| Single-file `dist-single/rust-coast.html` | 2,044,039 B (< 5 MB), 0 external refs (build-gated); sha256 prefix `de04c11e…` for the matrix build (rebuilds differ: `BUILD_ID` is a timestamp) |
| Browser | Chromium 158.0.8127.0 headless (Playwright `chromium-1259`), `http://localhost:4173` preview + `file://` for single-file |
| "Device" | Sandbox host: 2× Intel Xeon 2.60 GHz, 4 GB RAM, SwiftShader software WebGL. **Not a school device**; no real phone/tablet/GPU/screen reader exists here |
| Firefox/WebKit/Edge | Not installed locally → **not tested in this run** (CI runs Chromium+Firefox; WebKit/Edge are in no matrix) |

## Gauntlet results

| Check | Result | Evidence |
|---|---|---|
| Typecheck (`tsc -b`) | PASS | exit 0 |
| Vitest unit suite | PASS | 925 tests / 82 files |
| Production build + budgets | PASS | above |
| Playwright `pwa-chromium` (full) | PASS | 198/198 (then +3 new tests below, all pass) |
| Playwright `single-chromium` | PASS | 9/9 |
| Playwright `pwa-update` | PASS | 199 (198 + update-prompt test; spec rebuilds `dist/` in place, canonical rebuild re-run after) |
| Axe sweep (standalone script, 14 routes × 1440/1024/768/360 + states + 320px reflow) | PASS | 83 ok checks; 0 axe violations (wcag2a/2aa/21a/21aa/22aa); 0 reflow failures. Section-D raw flags are the known sr-only/label false positives documented in `docs/accessibility.md` |
| No required remote requests | PASS | Every e2e test runs under the `foreignRequests` fixture (helpers.ts) asserting zero non-preview network requests; single-file build fails on any external ref |

## Per-lab matrix (Exp1–6)

Dimensions: **P** prediction committed & locked before results ·
**T** required trials & controls · **R** recording (frozen evidence +
learner's own typed observations) · **A** assessment (explanation set
with misconception feedback) · **Reset/resume** (undo, confirmed
reset, reload resume) · **Quality** (2D/3D tiers & fallback) ·
**Offline** (complete start-to-finish with network off).

| Lab | P | T | R | A | Reset/resume | Quality | Offline |
|---|---|---|---|---|---|---|---|
| Exp1 Corrosion Exposure | PASS `exp1-journey` | PASS all 4 liquids × both checkpoints | PASS frozen notebook cells | PASS 8 items | PASS frame reset/resume (`labframe`) | PASS 2D bench (simulated time; no 3D tier by design) | PASS complete in teacher-core-gate (offline contexts) |
| Exp2 Mr. Copper & Miss Sulfate | PASS `exp2-journey` | PASS Mg rapid + Pb little-change; per-metal recordings | PASS + **new** recorder e2e (typed note survives reload) | PASS 8 items incl. ordering | PASS frame-level | PASS 2D SVG bench | PASS **new** full-completion offline test |
| Exp3 Fruit Juice Objective | PASS `exp3-journey` | PASS 6 pairs + glass control + Cu true-zero + disconnected + reversed-sign (`labframe` fruit-cell tests) | PASS meter readings frozen | PASS journey explanation | PASS mid-flow offline reload (`exp3-journey`) | PASS both tiers as separate journeys (forced 2D; 3D SwiftShader) + WebGL-loss fallback keeps evidence (`webgl-fallback`) | PASS gate journey + offline reload |
| Exp4 Poly Coat | PASS `exp4-journey` | PASS bare/lined × environments; vigorous strong-acid trial + lined retry | PASS | PASS 10 items | PASS frame-level | PASS 2D bench | PASS complete in teacher-core-gate |
| Exp5 Quick Silver | PASS `exp5-journey` | PASS contact brightens/darkens Al; noncontact control; dry-pair validity control (`labframe`) | PASS | PASS 5 items | PASS frame-level | PASS 2D bench | PASS run+resume+**now full completion** offline (`offline.spec`) |
| Exp6 Silver Pennies | PASS `exp6-journey` | PASS correct plates bright; reversed uncoated; no-power/incomplete in controls item | PASS | PASS 8 items | PASS frame-level | PASS 2D SVG bench (electrode keyboard ops in `accessibility`) | PASS **new** full-completion offline test |

Shared frame behaviours (undo, confirmed reset with cancel keeping
state, empty-state advance guard, keyboard-only operation, mobile
Bench/Notebook tabs) are proven once in `labframe.spec.ts` for the
frame every lab uses. **Mid-session quality-tier switching: NOT
TESTED** — by design the tier applies at next bench mount (documented
in DataScreen copy); both tiers are tested at mount (Exp3 journeys).

## Entry points, files, PWA

| Area | Result | Evidence |
|---|---|---|
| Landing entry points (open app, load progress, portable copy link, update prompt interplay) | PASS | `landing.spec.ts` (incl. oversized-load refusal added in security audit) |
| Town/student-hub entry & navigation | PASS | `town.spec.ts`, `student-hub.spec.ts`, `notebook.spec.ts`, `shipyard.spec.ts`, `town-challenge.spec.ts` |
| `.rustcoast` export→import roundtrip | PASS | `data.spec.ts` (backup→restore, tamper rejected), landing load flow |
| Legacy backups v1/v2 → v3 migration | PASS | Unit: v1 fixture migrates (classes gain missionIds/hints), v2→v3 stamps checksum; v3 export checksum verifies; tampered/stripped checksum rejected (`backup.test.ts`) |
| Malformed/incorrect files | PASS | Unit + e2e: wrong format, damaged rows, checksum mismatch, oversized refusal, corrupt/newer class & result files rejected in teacher gate |
| Teacher class pack import/export | PASS | `classroom.spec.ts`, `teacher-core-gate.spec.ts` (duplicate/conflict paths), student-hub import review |
| Teacher results import/export + dashboard | PASS | `teacher-core-gate.spec.ts` (fresh-context teacher, PIN lock/wrong-PIN/unlock, import, dashboard assertions) |
| Direct portable HTML launch | PASS | `single-file.spec.ts`: `file://` opens, all 14 routes, lazy mission chunk, storage warning path, no SW, only `rust-coast.html` in `dist-single`, Exp3 trial from `file://` |
| PWA cache & offline | PASS | `offline.spec.ts`: precache serves shell/deep-links/lazy chunks offline; data survives reload; bundled fonts offline |
| PWA update prompt | PASS | `update.spec.ts` under `pwa-update` (new `BUILD_ID` build → prompt → reload lands new build) |
| No remote network required | PASS | `foreignRequests` fixture across the whole e2e suite + single-file build gate |

## Changes made by this matrix run

Coverage gaps found and closed with new tests (no existing test
weakened; one assertion strengthened in place):

1. `e2e/offline.spec.ts` — Exp2 and Exp6 now also prove **full
   completion offline** (previously only Exp5 ran offline; Exp1/3/4
   complete offline inside teacher-core-gate). Exp5's offline test
   extended from trial+resume to full explanation completion.
2. `e2e/labframe.spec.ts` — new learner-recorder test: typed
   observation appears in evidence and survives reload. First version
   failed on the reload assertion; root cause was the async-save race
   (same pattern `offline.spec.ts` already polls for), fixed in the
   test by polling IndexedDB — **not** a product bug; recorded-note
   persistence itself verified passing.

CI then exposed a pre-existing flake in `teacher-core-gate` (strict-mode
violation on an unscoped `getByRole('status')`): the student screen
renders transient "Loading saved classes" placeholders that also
carried `role="status"`, so on a slow runner the assertion matched
three live regions at once. Fixed on both sides without weakening
anything: the placeholders no longer claim the status role (transient
loading text is not a status announcement — better screen-reader
output too), and the gate assertion is scoped to the screen's real
status line with the expected text unchanged. Gate + student-hub +
classroom specs re-run green locally; full CI re-run on the fix
commit. No other product failures were found by the gauntlet.

## Not tested (honest list)

- **Human playtest** — script written (`docs/playtest-script.md`),
  **not performed**. Automated proxies exist (teacher-core-gate,
  educational-review walkthrough) and are not substitutes.
- Real phones/tablets/Chromebooks, real GPUs (3D rates are
  SwiftShader-relative only), real screen readers — none available.
- Firefox/WebKit/Edge browser runs locally (CI: Chromium+Firefox).
- Mid-session quality-tier switch (applies at next mount, by design).
- Educator/AMPP review (issue #38 unanswered) — see
  `docs/educational-review.md` gates B1–B3.
