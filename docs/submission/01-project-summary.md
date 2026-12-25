# Rust Coast — Digital cKit Challenge project summary

*A virtual corrosion laboratory in a West African harbour town, for
learners aged 13–18. A browser app that works fully offline: no
accounts, no server and no internet after the first load.*

## Concept

A small port town is rusting. Its six places (harbour, materials
workshop, shipyard, market, restoration studio and plating facility)
each hold one official cKit experiment. Learners pick a place on the
town map, or from the task list, and investigate at a virtual bench.
Every bench follows the same loop: **set up → predict → run → record
what you saw → explain**. The learner must commit a prediction before
any result appears. Observations go into a notebook in the learner's
own words. Wrong answers get feedback about the mechanism, for example
"Electrons do not swim through the solution", never just "wrong".
Ama, a corrosion engineer, gives short hints on request, and career
notes link each lab to real corrosion jobs.

## Scale — what ships

- **All six official experiments, each with its own completion rule.**
  1 Corrosion Exposure · 2 Mr. Copper and Miss Sulfate ·
  3 Fruit Juice Objective · 4 Poly Coat · 5 Quick Silver ·
  6 Silver Pennies. An experiment counts as complete only when every
  condition and checkpoint the official procedure requires has the
  learner's evidence and the explanation questions are answered
  (`src/content/experimentDefs.ts`, `src/sim/completion.ts`). One
  trial is never enough. The kit requires three experiments.
- **One attempt per experiment.** The town, the task list, the start
  page catalogue and Field Scan all open the same saved attempt. There
  are no separate town scores, stars or duplicate quizzes, and the
  hub's "x of 6" counts only official completions.
- **Teacher module:** a local PIN, classes with nicknames, assigned
  investigations and a hints setting, class pack files, student
  results files, and a dashboard. For each student it shows status,
  evidence checks done, first-try predictions and explanations, and
  a "what to follow up" column that separates missing evidence from
  wrong answers. Six printable lesson plans, and an answer key per lab.
- **Field Scan (manual):** optional field tasks such as "spot visible
  corrosion" or "compare coated and uncoated", done by writing a short
  description or by choosing a clearly labelled curated example. Safety
  comes first on screen. A photo is optional: the learner can take
  one with the in-page camera or choose a file. It stays on screen only
  and is never stored, backed up or exported. Field notes never change
  the six.
- **Notebook** of real evidence: predictions, what each condition
  showed, the learner's own notes, field notes, and what is left to do.
- **Offline everywhere:** installable PWA, plus one portable HTML file
  that runs from a USB stick. `.rustcoast` backup and restore works,
  including files from older versions of the app.

## Learning value

Mechanism comes before vocabulary. Learners meet the ACME corrosion
cell, activity and passivation, and the beaker order of metals versus
the seawater galvanic series (kept apart on purpose). They learn to
tell observation from interpretation, and they meet controls that
break one link at a time: noncontact, glass, reversed polarity. In
Exp2 the learner ranks the metals from what they saw before the
reference order is shown. Tin and lead may be in either order, as the
owner decided. Evidence is formative: the teacher sees first
predictions, first-try explanations and what is missing, never a
grade. Hazardous comparisons (peroxide and salt, silver-cleaning baths,
powered plating) exist only as virtual observations, with no
concentrations or procedures for real demonstrations.

## Feasibility · Accessibility · Engagement · Creativity

- **Feasibility:** any modern browser, with no install and no admin
  rights. The 2D benches keep the full science on weak hardware. The 3D
  views are optional, fall back automatically, and one display setting
  in Your data covers the labs, the town and the start page. Teachers
  move two small files (class pack and results) by USB, LMS or shared
  drive.
- **Accessibility:** automated axe checks (WCAG 2.1 A/AA) report 0
  violations on every route and on all six benches at desktop and
  phone sizes, including with reduced motion. Every control works by
  keyboard, every drag has a tap and keyboard alternative,
  confirmations trap focus, layout reflows at 200% zoom and 320 px, and
  touch targets are at least 24 px. Testing with assistive technology
  and real devices is still outstanding.
- **Engagement:** a game hub with one current objective and one
  action, an "x of 6" progress count tied to real evidence, and
  predictions where being wrong is useful.
- **Creativity:** one coherent town where the same evidence shows up
  in the bench, the notebook, the task list and the teacher's dashboard.

## Cost (measured, assumptions stated)

| Item | Measured (23 Dec 2026 build) | Assumption |
|---|---|---|
| First load per device (PWA precache) | 26 files, 1,706,310 bytes ≈ 1.7 MB, once | Each device downloads once |
| Class of 30 loading together | ≈ 51 MB in total, once | 30 × 1.7 MB. At an effective 10 Mbps that is about 41 s of full-speed transfer, then nothing |
| Portable file (USB) | One HTML file, 1,711,101 bytes | Copied once per device or opened from a shared drive |
| Ongoing lessons | 0 bytes | Fully offline; updates only when a new build is hosted |
| Licence and hosting | £0 in software | Static files; any static host works |

Teacher time is the real cost: about 10 minutes for first setup,
including the file transfer. That is an estimate; no one has timed it
yet. There are no consumables, reagents or disposal.

## Bonus features (truthful list; no points assumed)

- Experiments 2, 5 and 6 beyond the required three, each with its own
  completion rule and end-to-end test.
- An optional shipyard decision (choose an anode) tied to Exp3, which
  never counts towards completion.
- Career notes in every lab.
- Manual Field Scan field tasks.

**Not claimed:**
- Validated photo corrosion recognition.
  - Field Scan has an optional rust checker. It is an educational
    prototype that helps learners notice obvious rust, not an inspection
    or safety tool, and it is not independently validated.
  - Until the owner approves it, it is a preview a person turns on in
    Your data. It downloads (13.5 MB) only when asked and then works
    offline.
  - It shows only one of three lines: "Possible corrosion detected", "No
    obvious corrosion detected. Try another photo." or "We couldn't check
    this photo. Try another one." It never shows a score and never says
    something is free of corrosion.
  - It never saves anything and never changes progress
    (`docs/fieldscan-release.md`).
- A demo video (not produced).

## Honest status

The six labs, the teacher module, offline use and backups are built
and covered by automated tests (unit, end-to-end on Chromium, Firefox
and Edge in CI, offline and `file://`). Still outstanding:

- Educator or AMPP review. This submission must not be read as
  educator-approved.
- A classroom playtest with real learners.
- Testing with a real screen reader.
- Testing on physical low-end devices.

Evidence: `docs/progress.md`, `docs/archive/development-history.md`, `docs/regression-matrix.md`,
`docs/accessibility.md`, `docs/privacy-security-audit.md`,
`docs/performance.md`.
