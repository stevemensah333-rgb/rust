# Independent content & integration review — all six official cKit labs

Full review of every shipped official lab (Dec 2026): official ID and catalogue
honesty, apparatus/conditions and controls, qualitative/example data labelling,
scientific mechanism, prediction/explanation keys and feedback, source
references, teacher lesson, teacher import/export, 2D vs 3D evidence, offline
run/resume, and local `.rustcoast` backup/restore. No new features were built
for this review; findings are recorded below with exact reasons. **A lab is
counted as working only if every functional criterion (A–L) passes.**
Educator review (M) is tracked as a separate release gate, not hidden inside
the functional verdict.

## Verdict counts

- **Fully working labs (functional criteria A–L all PASS): 6 / 6**
  (Exp3 counted via its shipped shipyard-bench route plus its functional
  in-frame lab; see Exp3 notes).
- **Educator-approved labs: 0 / 6.** The pre-release educator/AMPP check the
  proposal (§6) requires has been requested (issue #38) but **not received**:
  0 comments on #38 at review time, and all 68 boxes in
  `docs/educator-review-checklist.md` are unchecked (0 checked). No lab may be
  described as educator-approved. The app UI makes no such claim (verified:
  no educator-approval wording in catalogue/hub strings); pending status is
  stated in `docs/progress.md`, `docs/science-sources.md` §7–§11 and issue #38.
- **Functional blockers found: none.** No lab needed relabelling as upcoming:
  all six catalogue entries are functionally complete (`lab-ready`, Exp3
  `bench-ready` by design), and their status lines claim build completeness,
  not approval.
- **NOT TESTED locally:** Firefox/WebKit browser runs (binaries unavailable in
  the review sandbox; CI runs Chromium+Firefox — see Gates), real-device touch
  targets (DOM controls + axe suites pass), real screen-reader software
  (aria-live/roles + axe pass), Microsoft Edge (not installed locally or in CI;
  config skips it).

## Completion matrix

PASS = verified this review (code inspected + tests run). FAIL = verified
defect/gap. NOT TESTED = not exercised in this environment (reason given).

| Exp | A ID & catalogue honesty | B Apparatus, conditions & controls | C Data qualitative / example labelling | D Mechanism + named distinctions | E Prediction & explanation keys/feedback | F Sources | G Teacher lesson | H Import/export + `.rustcoast` restore | I 2D vs 3D evidence | J Offline run + resume | M Educator gate | **Verdict (working?)** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 Corrosion Exposure (`corrosion-exposure`) | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS* | PASS | PASS | **FAIL [R1]** | **PASS** |
| 2 Mr. Copper and Miss Sulfate (`mr-copper-miss-sulfate`) | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS* | PASS | PASS | **FAIL [R1]** | **PASS** |
| 3 Fruit Juice Objective (`fruit-juice-objective`) | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS* | PASS | PASS | **FAIL [R1]** | **PASS** |
| 4 Poly Coat (`poly-coat`) | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS* | PASS | PASS | **FAIL [R1]** | **PASS** |
| 5 Quick Silver (`quick-silver`) | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS* | PASS | PASS | **FAIL [R1]** | **PASS** |
| 6 Silver Pennies (`silver-pennies`) | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS* | PASS | PASS | **FAIL [R1]** | **PASS** |

Exact reasons for every non-clean cell:

- **[R1] Educator gate — FAIL (all six).** Review requested in issue #38
  (opened for Exp1/3/4; checklist since extended to 1–6 with rows 5.1–5.12
  and 6.x). At review time: issue open, **0 comments (no feedback received)**,
  checklist 68 unchecked / 0 checked. This is a known outstanding release
  gate, disclosed in-app-adjacent docs but not yet satisfiable from inside the
  sandbox — it needs a human educator. It does not make any lab
  non-functional, so it is reported separately rather than folded into the
  working count; equally, **no lab is counted as educator-approved**.
- **[R2] `.rustcoast` restore — PASS with a documented limitation (all).**
  Backup/restore verified end-to-end (Gates below): a downloaded
  `rust-coast-backup-YYYY-MM-DD.rustcoast` carries `profiles`, `progress`
  (missions), `classes`, `results` and render settings, checksum-verified,
  with old-version migration. In-progress **lab session checkpoints are not
  in the backup by design**: they live in the device-only `meta` table, which
  `exportBackup` never includes (verified directly: after a recorded Exp5
  trial the backup contains no `experimentSession` key and no lab codes).
  Same-device sessions are unaffected — `meta` survives restore untouched and
  offline reloads resume (storage.md "Experiment session records"). Completed
  results reach a teacher through the class-pack/results flow, and imported
  `results` rows *are* backed up. Recorded as a design deviation in
  `src/data/experimentSessions.ts` and `docs/storage.md`, not a defect.
- **[R3] NOT TESTED (environment limits, all labs):** Firefox/WebKit locally
  (CI covers Chromium+Firefox; local sandbox has Chromium only), Edge
  (nowhere installed), physical touch devices, and real assistive technology.
  Measured cKit cell voltages (science-sources gap #1) remain unmeasured —
  Exp3 uses the guide's illustrative values, labelled as such (see Exp3).

## Named distinction reviews (the six requested contrasts)

1. **Activity vs galvanic series — PASS.** Exp2 teaches the classroom
   copper-sulfate activity order Mg→Al→Zn→Fe→Sn→Pb→Cu (guide pp. 9–16) as a
   separate ranking from the seawater galvanic series (§1 of science-sources,
   used only by the shipyard mission). `deriveDisplacement` returns one
   guide code per specimen and states the orders differ; explanation item
   `displacement-not-seawater` explicitly refuses deriving boat anode choices
   from the beaker order, and `displacement-order`'s feedback restores Al to
   second place despite its film delay. Exp1 is an environment-exposure lab
   (ACME), not a galvanic ranking. No lab conflates the two series.
2. **Copper deposition vs rust — PASS.** Exp2 iron trial code is
   `fe-red-copper-deposit` with item `displacement-fe-not-rust` (deposited
   copper, explicitly not rust); Exp4 copper-sulfate trial has
   `polycoat-copper-not-rust` (the sample contains no iron). Benches draw
   patterned deposited copper (hatch/cross-hatch) over the specimen, never
   rust flecks, with text chips so colour is never the only carrier.
3. **Voltage vs current — PASS.** Exp3 has exactly two derived channels —
   potential difference and galvanic roles; no current channel exists in any
   official def. Item `fruit-juice-ocv-current` teaches that the meter
   senses essentially open-circuit voltage with essentially no current
   flowing. Exp6's assumptions state no current is modelled. Guide values
   (Mg 1.800, Al 0.920, Zn 0.820, Fe 0.550, Sn 0.400, Pb 0.280 V vs Cu,
   `fruitCellGuideV`) match the proposal table exactly and are labelled
   guide examples, not standard potentials or measurements (distinguish:
   true zero Cu–Cu, sign flip on lead reversal, `nonconductive` glass vs
   `disconnected` meter are four different states in the derivation).
4. **Oxide vs liner — PASS.** Exp4 teaches aluminium's natural oxide film
   (`polycoat-oxide-water`) as distinct from the applied polymer liner
   (`polycoat-oxide-vs-polymer`); lined/bare/damaged(evidence-labelled
   extension) sample states derive distinct codes across six environments,
   strong acid/base venting both states amphoterically. Exp2's Al item
   (`displacement-al-delay`) uses the same film concept for delayed start
   without moving Al down the activity order (passivation ≠ activity).
5. **Zinc coating vs silver — PASS.** Exp6 appearance codes are
   `silver-penny-*` colour/electrical-state words over a derivation whose
   only deposit at the penny cathode is zinc metal; item
   `silver-pennies-not-silver` attacks both "penny became silver" and
   "silver ions deposited" distractors; bulk penny stays copper on the
   bench (copper rim/face under zinc texture). Duration bands are labelled
   app checkpoints, not guide times or thickness.
6. **Tarnish reduction vs abrasion — PASS.** Exp5 derivation
   (`deriveTarnishReversal`/`deriveQuickSilverAppearance`): contact +
   electrolyte + soak lifts the silver-sulfide tarnish (reduction back to
   silver at the surface) while aluminium oxidises and can darken; the
   noncontact control and dry pair keep the tarnish for distinct reasons
   (broken electron path / no electrolyte path). Item
   `quick-silver-reduction` separates compound-reduced from abrasion,
   bulk-silver removal and new plating; bench captions repeat "chemistry,
   not scrubbing or bulk-silver removal"; no battery, no smell prompt, no
   cleaning recipe, professional-assessment limits item included.

## Per-lab verification notes

- **Exp1 Corrosion Exposure** (`corrosion-exposure`, lab-ready). Four
  identical steel-wool media (water / salt water / peroxide / peroxide+salt)
  with early (≥15 sim-min) and late (1440) checkpoint gating in
  `deriveSteelWool`; early/late tables reproduce the guide example pattern
  (science-sources §7). Peroxide+salt is virtual-only (no mixing procedure);
  bubbles are never labelled hydrogen. Prediction key `peroxideSalt`
  (guide 24 h most-changed); 8 explanation items (ACME labels/roles,
  observation-before-interpretation, electrolyte ions, bubbles-not-proof,
  protective choice, qualitative limits). Lesson
  `corrosion-exposure-acme-lesson`; teacher export unit test; journey PASS
  (all four liquids × both checkpoints, notebook comparison).
- **Exp2 Mr. Copper and Miss Sulfate** (`mr-copper-miss-sulfate`, lab-ready).
  Six specimens Mg/Al/Zn/Fe/Sn/Pb (Cu is the no-displacement reference, not
  selectable — matches proposal bench), one recorded code per metal
  (`mg-rapid-deposit-bubbles` … `pb-little-change`); prediction graded by
  `guideDisplacementOutcome` (Mg/Al/Zn/Fe deposit, Sn slow, Pb nothing);
  8 explanation items incl. sequence order Mg,Al,Zn,Fe,Sn,Pb (keys verified:
  sequence/multiple/single kinds all carry correct keys). Lesson
  `copper-displacement-lesson`; export unit test; journey PASS (Mg rapid +
  Pb little-change retry). *Observation (non-blocking):* the sequence item
  requires exact order whereas the proposal preferred a correct-vs-observed
  distinction; mitigated by category-graded prediction, seven other items,
  and hint/feedback explaining Al's film delay — flagged for educator verdict.
- **Exp3 Fruit Juice Objective** (`fruit-juice-objective`, bench-ready).
  Official entry is the shipyard galvanic bench (catalogue says so; hub e2e
  asserts honest status), and the in-frame lab also runs the full guide cell:
  six samples vs copper, clips, lead orientation, glass nonconductive
  control labelled as extension, Cu–Cu true zero labelled extension. Values
  are the guide's illustrative potentials (see distinction 3), presented as
  ranges with sourced provenance; prediction (sample is anode) is ungraded
  for glass/Cu by design — no anode exists there to name. 8 explanation
  items incl. electron-flow sequence and open-circuit-voltage item. Lesson
  `fruit-juice-shipyard-lesson`; export covered by unit test **and** e2e
  (student export → fresh-context teacher import). Both 2D-bench and
  3D-bench-tier full journeys PASS, plus mid-flow offline reload PASS.
  Counted working via the shipyard route; the in-frame lab is additionally
  functional, so `bench-ready` understates rather than overstates.
- **Exp4 Poly Coat** (`poly-coat`, lab-ready). Lined vs bare soda-can
  aluminium (damaged liner is a labelled model extension, kept separate from
  guide codes in UI/def) across six environments; `derivePolyCoat` codes
  reproduce the guide's representative observations (science-sources §8),
  qualitative only — no concentrations/quantities anywhere. Prediction key
  accepts strongAcid or strongBase (amphoteric); 10 explanation items incl.
  oxide-vs-liner, hydrogen, copper-not-rust, pH-not-everything, panel
  application framed as classroom model. Lesson `poly-coat-can-lesson`;
  export unit test; journey PASS (vigorous bare trial, cross-section,
  lined retry).
- **Exp5 Quick Silver** (`quick-silver`, lab-ready). Fixed tarnished silver
  item + aluminium contact + warm virtual electrolyte; learner chooses
  contact / guide noncontact control / labelled dry validity pair and soak
  checkpoints. Two qualitative channels (reversal expectation, per-arrangement
  appearance) + learner-recorded tarnish channel; prediction graded by
  channel value; 5 explanation items (path, reduction, aluminium oxidation,
  control reading, responsible limits). Bench draws recorded codes only
  (limited tarnish mask → faint traces + sheen; distinct foil darkening;
  pulsing seam dots mark path state only). Lesson
  `quick-silver-reversal-lesson`; export unit test; journey + offline-flow
  e2e PASS; forced-static evidence identical to interactive (this review).
- **Exp6 Silver Pennies** (`silver-pennies`, lab-ready). Fixed penny/zinc/
  electrolyte/battery apparatus; single `circuitMode` variable (tactile lead
  placement is presentation state mapped onto it); correct/reversed/no-power/
  incomplete controls each prevent or permit the intended zinc coating per
  the derivation; duration bands are labelled app checkpoints with the
  guide's qualitative prolonged-duller look, no thickness/current/rate.
  Prediction + 8 explanation items (polarity, cathode/anode roles, external
  drive vs spontaneous Exp3, controls-as-evidence multiple-select,
  not-silver, duration, hydrogen-may-occur). Lesson
  `silver-pennies-plating-lesson`; export unit test; journey PASS;
  forced-static evidence identical (this review).

Shared frame facts (all labs): same LabFrame loop (setup → prediction →
recorded trial → explanation → optional reflection → complete), undo/reset,
hints, evidence notebook, checkpoints saved to device-local meta on every
change and validated on load; observations are derived only by
`src/sim/experiment.ts` from apparatus + simulated minutes — benches draw
recorded codes and never compute outcomes, in either presentation tier.

## 2D vs 3D evidence comparison (direct runs this review)

- **Exp3:** full learner journeys pass on the 2D bench and on the 3D bench
  tier (separate e2e tests), producing the same guide readings, prediction
  grading and export; town/mission 3D→flat fallback keeps evidence
  (webgl-fallback suite PASS). The shipyard mission intentionally uses the
  seawater series values — a different, labelled dataset for a different
  context, not a presentation difference.
- **Exp5/Exp6 (direct forced-tier runs):** with WebGL2 stubbed unavailable
  (probe fails → `data-presentation="static"`) vs normal interactive, the
  recorded evidence is **identical**: Exp5 `quick-silver-lifted-bright`
  (tarnish lifted, aluminium darkened) and Exp6
  `silver-penny-standard-bright` (coating bright, coverage broad) in both
  tiers, including recorded-trial lists. Only the presentation attribute
  differs. All specialist benches are the same SVG components in both tiers
  fed by the same domain reducer, so evidence cannot diverge by renderer.

## `.rustcoast` restoration (direct runs this review)

- Backup download via Your data screen produces
  `rust-coast-backup-<date>.rustcoast` (profiles/progress/classes/results +
  settings, checksum); restore replaces device data after confirmation,
  migrates older versions, validates rows field-by-field, and rejects
  non-backup files (data e2e PASS, incl. changed-since-saved status).
- After a recorded Exp5 trial, the backup (verified by direct download this
  review) contains keys `profiles,progress,classes,results` and **no**
  session checkpoint ([R2] limitation). Same-device lab sessions survive
  restore (meta untouched) and offline reload (Exp3 mid-flow + Exp5 offline
  e2e PASS).
- Teacher flow: class pack creation, student result export (per-lab unit
  tests for all six defs in `src/classroom/service.test.ts`), fresh-context
  teacher import (Exp3 journey e2e; classroom + teacher-core-gate e2e PASS,
  incl. fully-offline pack→play→import→dashboard). Imported `results` rows
  are part of `.rustcoast` backups.

## Gates run for this review (local, Chromium)

- `npm run typecheck` — PASS (exit 0)
- `npm test` — PASS (**917 tests / 80 files**)
- `npm run build` — PASS (budgets: dist 3950.6 KB / 5120, single-file
  1983.7 KB / 5120, first-screen JS gzip 262.6 KB / 500)
- `e2e/labframe.spec.ts` (Chromium) — **24 passed**
- Journeys Exp1–Exp6 (Chromium) — **8 passed** (Exp3 ×3 incl. 3D tier +
  offline mid-flow)
- `data`, `classroom`, `teacher-core-gate`, `offline`, `webgl-fallback`,
  `student-hub`, `notebook` (Chromium) — **25 passed**
- Direct audit scripts: definition/quiz-key extraction for all six labs;
  forced-static vs interactive Exp5/Exp6 evidence comparison (identical);
  post-trial `.rustcoast` contents inspection ([R2]).
- CI (previous app-identical run 50921524868): Chromium+Firefox,
  590 passed / 14 skipped — Firefox NOT TESTED *locally* in this sandbox.

## Educator review record (actual feedback)

None received. Issue #38 (educator/AMPP review request) is open with
**zero comments**; `docs/educator-review-checklist.md` has 68 unchecked and
0 checked rows across Exp1–Exp6 + cross-lab items. This review does not
simulate, infer, or substitute educator feedback. The audit findings above
are recorded on issue #38 for the reviewer, and the checklist remains the
acceptance instrument for closing gate M per lab.
