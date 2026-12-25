# Future development roadmap — Rust Coast

Three tiers. Only the first describes things that exist on this branch.
Nothing in tier 3 is part of the submitted prototype.

## 1. Implemented and tested

| Item | Evidence |
|---|---|
| Six official labs, each completed by evidence rules (not by visiting screens) | `src/content/experimentDefs.ts`, `src/sim/completion.ts`, `e2e/exp1…exp6-journey.spec.ts` |
| Town route with a map-only soft lock (a locked stop can still be opened; the catalogue, class labs and teacher links are never gated) | `src/town/route.ts`, `src/town/route.test.ts`, `e2e/town.spec.ts`, `docs/progression-rules.md` |
| Marks, achievements and ranks worked out from existing evidence. Nothing is stored, and none of it changes 6/6 | `src/tasks/progression.ts`, `progression.test.ts`, `e2e/expedition.spec.ts` |
| Manual Field Scan (description, optional photo, curated example) and the Notebook | `src/tasks/fieldObservation.ts`, `e2e/field-scan.spec.ts`, `src/classroom/fieldScanIsolation.test.ts` |
| Ama, a fixed-rule guide (not an LLM) | `src/app/ama/amaRules.ts`, `amaRules.test.ts` |
| Teacher class packs and results, kept separate from learner backups | `src/classroom/`, `e2e/classroom.spec.ts`, `e2e/teacher-core-gate.spec.ts`, `docs/submission/02-teacher-guide.md` |
| Offline PWA and a single `file://` HTML file | `e2e/offline.spec.ts`, `e2e/single-file.spec.ts`, `docs/submission/00-index-and-evidence.md` §2, §5 |
| `.rustcoast` backup file version 7 (per-learner town decisions); versions 1–6 still import | `src/data/backup.ts`, `backupTownChallenges.test.ts`, `docs/storage.md` |
| Careers shown after a lab is completed; they award nothing | `src/content/careers.ts`, `careers.test.ts`, `docs/archive/development-history.md` (V3.2 Task 6) |
| Landing page | `src/app/landing/`, `e2e/landing.spec.ts` |
| Experiment 1 four-cup comparison (new trials use completion rules version 2; older trials keep version 1) | `src/ui/labframe/FourCupLab.tsx`, `src/sim/rulesVersion.test.ts`, `e2e/exp1-journey.spec.ts` |
| Two optional town decisions, qualitative only: the pier (opens after Experiment 1) and the shipyard (opens after Experiment 3). Once done, a decision keeps the plan that completed it | `src/content/challenges.ts`, `src/town/pierChallenge.test.ts`, `e2e/pier-decision.spec.ts`, `e2e/town-challenge.spec.ts` |
| Town restoration worked out from each learner's evidence: the pier, shipyard, workshop and market change in 3D, on the 2D map and in words. Nothing is stored | `src/town/restoration.ts`, `restoration.test.ts`, `e2e/town-restoration.spec.ts` |
| Integration audit and full journey (G11, G12): backup, restore and re-import give the same progress; learners and classes stay separate; the whole expedition runs end to end, offline and from `file://` | `src/tasks/progression.integration.test.ts`, `e2e/expedition-journey.spec.ts`, `docs/regression-matrix.md` |

Limits: no classroom trial with real learners, no educator review (issue
#38), no real screen reader or low-end device test
(`docs/submission/00-index-and-evidence.md` §5).

## 2. Under development (not finished, not claimed)

Nothing is in progress. The pier decision's science wording is flagged
for educator review (`docs/science-sources.md`, issue #38).

## 3. Proposed (nothing here exists)

Every item stays offline-first: no accounts, no cloud service, no paid
infrastructure, no data leaving the device.

| Area | Proposal |
|---|---|
| Image recognition | The optional rust checker is an educational prototype and a restricted preview until the owner approves it (`docs/fieldscan-release.md`). Next: browser parity on licence-clear real photos, an educator review of its three lines, and real Android and iPhone tests. Independent validation on new rights-cleared photos would be needed before any stronger claim. Manual Field Scan stays the supported route. |
| Field investigations | More safe, observation-only field tasks; a printable observation sheet for use without a device. |
| Mechanisms | Short, reviewed visual explanations for more of the six labs, in the style of the optional Atomic Zoom idea. |
| Teacher tools | Class-wide summaries from the existing results files; printable answer keys and lesson plans for each lab. |
| Languages and accessibility | Move all text into translatable data files; translations only after review by a fluent teacher. Test with real screen readers and low-end phones. |
| New environments | More settings that reuse the same six labs (for example a pipeline or bridge scene). Same evidence rules, no new science without a source. |
| Assessment and careers | Review the question bank with educators. Add careers only when a source supports the role. Rewards stay derived from evidence. |

Order if time allows: get educator review, then test in a real
classroom, before any tier 3 work.
