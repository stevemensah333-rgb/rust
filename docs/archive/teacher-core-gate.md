> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../product-spec.md).

# Teacher core gate (Exp1 / Exp3 / Exp4)

Passing evidence for the three core official labs: **Corrosion Exposure**
(Exp1), **Fruit Juice Objective** (Exp3) and **Poly Coat** (Exp4). This gate
must pass before any stretch-lab work proceeds.

## Automated pipeline test

`e2e/teacher-core-gate.spec.ts` (Chromium; the domain derivations are covered
on every browser by the unit/service suites) runs the whole exchange between
three fresh browser contexts:

1. **Teacher device A** — loads offline-capable build, goes offline, sets the
   local PIN (copy states it is not account security), creates a class with
   pseudonymous nicknames, assigns the shipyard mission, exports the class
   pack (`.rustcoast`, format `rust-coast-class-pack` v1).
2. **Student device B** — a fresh context that never held the class. Imports
   the exported pack file, starts the `Ama` class profile, completes the
   assigned mission prediction plus both explain/quiz questions (first quiz
   answer deliberately wrong, then right), reloads offline to prove resume,
   then completes Exp1, Exp3 and Exp4 on the forced **2D bench**
   (`labbench-2d` asserted; no `labbench-3d`, so no canvas/WebGL dependency)
   while the browser context is offline. Exports one results file and the
   test asserts its contents before import:
   - mission: prediction right (`Fe`), `quizCompleted: true`,
     `quizFirstTryAll: false`, `quizFirstTryMisses: ['shipyard-why-steel']`;
   - Exp1: prediction correct (`peroxideSalt`), 8 attempts, first-try clean;
   - Exp3: prediction correct (`sample`), 9 attempts, first-try miss
     `fruit-juice-why-difference`;
   - Exp4: prediction incorrect (`water`), 10 attempts, first-try clean,
     reflection kept.
3. **Teacher device C** — another fresh context, offline after precache.
   Sets a PIN, locks, proves a wrong PIN is rejected, unlocks. Imports the
   pack twice (second import reports “already present”), sees the honest
   “no results imported yet” empty state, opens a lesson plan and verifies
   the print handout (print portal is the only visible content under print
   media; app bar hidden), rejects a corrupted result file and a
   newer-version (`version: 2`) result file, imports the real results,
   proves a duplicate import is refused with no double-count, and asserts
   the dashboard: mission row `1 right of 1`, quiz summary
   `1 completed · 0 right first try · 1 needed a retry`, the quiz
   first-try-miss pattern, all three lab evidence summaries and
   per-learner rows (grades, choices, miss counts, reflection), plus an
   axe pass over the dashboard.

Supporting evidence already in the repo: `e2e/classroom.spec.ts` (same-device
pack/result exchange, sample dashboard labelling), `e2e/data.spec.ts`
(`.rustcoast` backup/restore including legacy v2 files),
`e2e/offline.spec.ts` (offline reloads and cached lazy chunks), and the
unit suites (`src/classroom/*.test.ts`, `src/content/lessonPlans.test.ts`,
`src/mission/progress.test.ts`, `src/data/backup.test.ts`,
`src/data/migrations.test.ts`).

## Lesson-plan coverage

Every core plan is a typed `LessonPlan` (`src/content/lessonPlans.ts`) with
objectives, audience (ages 13–18), pacing estimate, apparatus overview,
virtual sequence, steps, observation/example data, misconceptions,
discussion prompts, quiz/assessment, safety notes, a supervised-lab safety
note, standards, source trace and model limitations. The teacher workspace
renders all of it and prints it as a handout.

| Lab | Guide trace | Example observations (qualitative) | Assessment in the app |
| --- | --- | --- | --- |
| Exp1 Corrosion Exposure | cKit pp. 3–8; science-sources §7 | Early/late looks per liquid; peroxide + salt darkened/disintegrated, peroxide alone clean | Prediction + 8 explanation items |
| Exp3 Fruit Juice Objective | cKit pp. 17–22; science-sources §1 | Guide potentials vs Cu (Mg 1.800 V … Pb 0.280 V), glass no-reading, Cu–Cu true zero, reversed-lead sign | Prediction + 8 explanation items (incl. sequence) |
| Exp4 Poly Coat | cKit pp. 23–28; science-sources §8 | Bare/lined outcomes across six environments; damaged sample is a labelled extension, not a guide result | Prediction (strong acid **or** base) + 10 explanation items |

The assigned shipyard mission travels in the class pack with its prediction
and two explain/quiz questions (`shipyard-why-steel`,
`shipyard-electrons`); its first-try quiz outcome is exported with the
mission result.

## Legacy versions (preserved)

- **Classroom files stay v1.** New evidence fields are additive:
  `experiments` (with `predictionChoice` / `firstTryMisses`) and mission
  `quizCompleted` / `quizFirstTryAll` / `quizFirstTryMisses`. Older v1 files
  without them still parse and import; summaries show honest
  “not recorded” buckets instead of inventing detail. Newer-than-v1 files
  are rejected with an update message; malformed files are rejected as
  damaged; checksums catch accidental edits (they are not signatures).
- **Pack assignment is unchanged:** `missionIds` + hints in the pack;
  experiments remain open labs by design (no story/content gate), so there
  is no per-lab assignment bit to add.
- **`.rustcoast` backup/restore is separate** from classroom exchange:
  schema v1/v2 backups migrate to v3 in memory (`src/data/backup.ts`,
  covered by `backup.test.ts` and `e2e/data.spec.ts`).
- **Mission checkpoints:** v1 saves (no question-id list) upgrade through
  the frozen shipyard id list in `src/mission/progress.ts`; quiz evidence
  is derived through that same `fromCheckpoint` path.

## Documented limitations

- The local PIN only separates modes on a shared device. It is **not**
  security: anyone with device/storage access can bypass it, and the UI
  says so.
- The dashboard shows **imported files only** — the latest submission per
  student. There is no live sync, account, email or remote service.
- Mission quiz export records completion and first-try misses, not the
  chosen options or attempt counts. Lab reflections are the learner’s own
  unscored words.
- Fruit-juice voltages are guide examples for that cell; the shipyard
  mission keeps its own seawater values. Exp4’s damaged sample and panel
  strip are labelled model extensions, not guide observations or
  engineering advice.
- Human educator/AMPP review has been requested (issue #38 and
  `docs/educator-review-checklist.md`) but **not received**; no review is
  claimed by this gate.
