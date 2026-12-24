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

## V3.2 final journey and QA (G12, 24 Dec 2026)

Branch `v3.2-progression` from `435ee66`, journey specs in `7439143`.
Local run on an Apple M1 laptop (16 GB), Chromium 160.0.8195.19 headless
(Playwright 1.66.0). Firefox would not start on this macOS and Edge is
not installed, so both were skipped and named in the log. CI covers
Chromium, Firefox and Edge. Automated checks are not human playtests.

| Check | Result | Evidence |
|---|---|---|
| Typecheck (`tsc -b`) | PASS | exit 0 |
| Vitest | PASS | 967 tests / 89 files |
| Build + budgets | PASS | `dist/` 4109.2 KB, single file 2084.5 KB (both < 5120 KB); first-screen JS 243.5 KB gzip (< 500 KB); precache 33 entries, 1987.83 KiB |
| Full Playwright (`npx playwright test`) | PASS | 217 passed, 3 skipped (private Field Scan demo pack not present, as designed): `pwa-chromium` 202 + 3 skipped, `single-chromium` 14, `pwa-update` 1; 5.6 min |
| Single file from `file://` | PASS | `single-chromium` 14/14, including the whole journey offline |
| PWA offline after the first visit | PASS | `offline.spec.ts` and the journey's offline reload |

New: `e2e/expedition-journey.spec.ts` (pwa project),
`e2e/expedition-journey-single.spec.ts` (single project) and the shared
steps in `e2e/expeditionJourney.ts`. Everything goes through the real
UI. No evidence is seeded behind the app; only the flat-view preference is
set before load, as the other town tests do.

| Journey step or check | Result | Where |
|---|---|---|
| Landing → Start investigating → stop 1 next, stops 2–6 locked, Rank Coastal Observer, rusty pier, no notice | PASS | journey (PWA, `file://`) |
| Exp1 completed in the real lab (`completeExp1`); career card "Corrosion engineer" with its lab link; "Try the pier decision" offered | PASS | journey |
| Stop 2 opens and is next; 1 of 6; notice says Corrosion detective and Junior Investigator; Notebook shows Completed and "Not applied in town yet" | PASS | journey |
| Pier decision chosen by keyboard (Tab into each radio group, arrow keys, Enter): galvanised steel + zinc more reactive | PASS | journey |
| Town changes: harbour Mastered, Harbour protector announced, galvanised legs on the map and in words, model caption, still 1 of 6 | PASS | journey |
| Field Scan from Tasks: a described observation counts for "Spot visible corrosion" | PASS | journey |
| Notebook: rank, both Exp1 marks, 6 of 8 achievements (exact set), Exp1 lab entry with the learner's notes, the field note | PASS | journey |
| Save progress on the landing page → Load saved progress on a fresh browser context: same rank, progress, route, pier, marks, achievements, Exp1 status, field notes; nothing announced again; the decision page shows the saved plan | PASS | journey (PWA, and `file://` with both contexts offline) |
| Offline reload after the first visit, with the loaded expedition: unchanged; pier decision, Field Scan and Exp1 open offline | PASS | `pwa-chromium` |
| Reduced motion: no running animations on the hub, pier decision, Field Scan, Notebook, Tasks and landing; pins and notice do not move | PASS | `pwa-chromium` |
| 2D map: five legs drawn ahead (dashed); check and flag on stop 1, number on stop 2, locks on 3–6; galvanised pier; states in words; no sideways scroll at 390 px | PASS | `pwa-chromium` |
| Axe (WCAG 2.1 A/AA) on every journey screen: fresh hub, Exp1 complete panel, hub with notice, Notebook, pier outcome, changed town, Field Scan, landing with saved progress, restored hub, 2D map at 1366 and 390 px, class learner's town | PASS | journey and checks |
| Teacher assignment override: a class made in the real teacher workspace with only Exp4; the class learner's town shows stop 4 open, 2, 3, 5 and 6 locked; Exp4 opens; the explore learner's stop 4 stays locked | PASS | every CI browser (local run: Chromium only) |
| Direct links ungated: all six labs open by direct link (plain, `from=landing`, `from=tasks`); a Field Scan note links to Exp6; none of it is progress | PASS | every CI browser (local run: Chromium only) |
| Keyboard only: landing → locked stop → Go to stop 1 → Exp1 → back to town → Field Scan note → Notebook → Your data backup → fresh device Load saved progress (focus on the preview and the result) → same Notebook | PASS | every CI browser (local run: Chromium only) |

Not feasible from `file://`: offline after the first visit (the single
file has no service worker by design, so the file run is offline from the
start instead). The teacher override, direct-link, keyboard,
reduced-motion and 2D map checks run on the PWA build only.
`single-file.spec.ts` already opens every route from `file://`. The full
Exp1 runs are Chromium-scoped (Chromium and Edge), like the other Exp1
specs. The reduced-motion, offline and 2D map checks load the journey's
saved file and skip when the journey did not run.

No app bug found. The Notebook's lab entry used to say "Completed, every
answer right first time" (the pre-V3.2 lab status line, A14). On the
owner's word (24 Dec 2026) learners now see plain "Completed" or "Done"
in the Notebook, Tasks, the town panel and the lab; the first-try record
stays teacher-only.
