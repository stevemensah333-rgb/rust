# Rust Coast — Digital cKit Challenge project summary

*A virtual corrosion laboratory inside a West African harbour town,
for learners aged 13–18. Submitted as a browser app that works fully
offline — no accounts, no server, no internet after first load.*

## Concept

One small port town is rusting away — harbour steel, a bridge, a
shipyard, market goods. Learners restore it by investigating: every
official cKit experiment is rebuilt as a virtual bench inside the
town, and every bench teaches the same scientific loop — **predict →
investigate → record → explain → protect**. Predictions are committed
before results appear; observations freeze into an evidence notebook;
wrong answers get mechanism feedback ("Electrons do not swim through
the solution — the specimen hands electrons to copper ions at its
surface"), never just "wrong". Environmental-engineer characters
(Ama, Kojo, Kofi, Kwabena, Abena) frame each investigation and link
to real corrosion careers.

## Scale — what actually shipped

- **All six official experiments built and playable** (requirement: three complete; per-lab completion validation pending, C04):
  1 Corrosion Exposure · 2 Mr. Copper and Miss Sulfate ·
  3 Fruit Juice Objective · 4 Poly Coat · 5 Quick Silver ·
  6 Silver Pennies — each with prediction, controlled trials,
  learner-recorded observations, and a misconception-targeted
  explanation set (5–10 items).
- **Teacher module:** local PIN, class creation, exportable class
  packs, student result files, dashboard showing completion,
  first-try prediction/explanation evidence and misconception
  patterns per student; six printable lesson plans.
- Town missions, an optional shipyard anode challenge, careers
  content, full offline use (PWA or one-file USB build), and
  `.rustcoast` progress backup/restore.

## Learning value

Mechanism before vocabulary: ACME corrosion-cell requirements,
passivation vs activity, beaker-order vs seawater galvanic series
(kept explicitly separate — a confusion real chart-readers make),
observation vs interpretation, and controls that break one link at a
time (noncontact, dry pair, glass, true-zero copper). Evidence is
formative and specific: first prediction, first-try explanation
status, missed-item ids and the learner's own reflection travel to
the teacher — described everywhere as evidence for reteaching, never
as a grade. Safety is structural: hazardous comparisons (peroxide +
salt, strong acid/base, silver-cleaning baths) exist **only** as
virtual observations; no concentrations, quantities or procedures
are given.

## Feasibility · Accessibility · Engagement · Creativity

- **Feasibility:** any modern browser; no install, no admin rights.
  2D-first benches keep full science parity on weak hardware (60 fps
  in software-rendering tests); optional 3D tiers fall back
  automatically. Teachers move two small files (≈300–450 bytes) by
  USB/LMS/shared drive — no live sync to depend on.
- **Accessibility:** built to WCAG 2.2 AA aims and verified by
  automated axe sweeps (0 violations, 4 viewports + 320 px reflow),
  full keyboard operation, focus-trapped confirmations, live-region
  announcements, ≥24 px targets, reduced-motion rendering, and text
  mirrors for every scene — including a complete radio-based
  alternative to dragging on the Exp6 bench. (Verified by automation;
  assistive-technology user testing is still outstanding.)
- **Engagement:** the town visibly repairs as missions complete;
  retry-safe predictions make being wrong useful evidence; hints and
  undo remove dead ends without removing decisions.
- **Creativity:** one coherent world where evidence carries over —
  notebook entries from a bench reappear in town decisions and in
  the teacher's dashboard; careers are modelled on real named roles
  listed in `src/content/careers.ts`.

## Cost (measured, assumptions stated)

| Item | Measured | Assumption |
|---|---|---|
| First load per device (PWA precache) | 1,961.89 KiB ≈ 2.01 MB, once | Each device downloads once; local/school connection |
| Class of 30 first-loading together | ≈ 60 MB aggregate one-time | 30 × 2.01 MB; at an effective 10 Mbps that's ≈ 48 s of saturated transfer — after that, zero |
| USB standalone | One 2,043,983-byte HTML file | Copied once per device or opened from a shared drive |
| Ongoing lessons | 0 bytes | Fully offline; updates only on redeploy |
| Licence/hosting cost | £0 in software | Static files; any static host/free tier suffices |

Teacher time is the real cost: ~10 minutes first setup including the
file transfer (estimate, not yet human-measured — see playtest
script). No consumables, reagents, disposal or supervision burden.

## Bonus features claimed (truthful list; no points assumed)

Experiments 2, 5 and 6 beyond the required three (all six official
labs built; claimed only once validated); the original shipyard anode-choice challenge; careers
exploration woven into missions. **Not claimed:** photo/AR corrosion
identification (designed as "Field Scan", *not* in this build) and a
demo video (not produced). Scoring is at the judges' discretion.

## Honest status

V3.1 refinement in progress: completion rules are being corrected (C04) and Field Scan, unified tasks and Ama as a contextual tutor are planned, not built. Educator/AMPP review was
requested (issue #38) and is **still outstanding** — this submission
must not be read as educator-approved, and no classroom playtest by
humans has taken place yet. Evidence: `docs/regression-matrix.md`,
`docs/privacy-security-audit.md`, `docs/accessibility.md`,
`docs/performance.md`, `docs/educational-review.md`.
