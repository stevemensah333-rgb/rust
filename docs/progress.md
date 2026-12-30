# Progress

Current status and milestone record. The full, detailed development log
up to 24 December 2026 (every milestone's evidence, measurements and
review notes) is in
[archive/development-history.md](archive/development-history.md). Add a
short entry here at each milestone; put long evidence in the pull request
or the history file.

## Branch v3 (30 December 2026, not on `main`)

`main` joined with the six playable games. The games replace the lab bench,
so the 3D bench, Ama inside labs, undo, the career card after a lab and
Break the ACME are gone. Exp1's protection decision is in its game and
drives the harbour. Points and stars show beside ranks and achievements.
Backup file version 13 loads files from both lines of work. Open: the
owners' agreement to the rewards exception and KAPLAY (AGENTS.md), and
educator review of the games. The status below describes `main`.

## Current status (24 December 2026)

**Built and on team `main`:**
- Six official cKit labs, each complete only when its own evidence rule
  passes (`evaluateCompletion`). Exp1 has the four-cup comparison, a
  required 15–20-minute learner note on new trials (completion rules
  version 2; earlier work stays as it was) and the optional Break the ACME
  practice (merged 85ae17f).
- Expedition hub with the six places as an ordered route and a map-only
  soft lock; Tasks with the six-lab catalogue, three field tasks and two
  application decisions, each opening after its lab (shipyard for Exp3;
  the pier for Exp1, needing educator review); marks, six ranks and eight
  achievements, all derived from evidence. The town's look (pier plan,
  shipyard anodes, workshop display, market stall) follows the same
  evidence.
- Notebook with "Your expedition"; manual Field Scan; Ama on-request
  hints; career cards after Exp1, 2, 3, 4 and 6.
- Teacher workspace: classes, class packs and results files (version 2),
  follow-up column, printable lesson plans, 4-digit PIN.
- `.rustcoast` backup file version 7 (versions 1–6 import).
- V3.2 progression plan: Tasks 1–12 built, ending with the G12 journey
  end-to-end tests (`e2e/expedition-journey.spec.ts`, and from `file://`)
  and a full QA run ([regression matrix](regression-matrix.md#v32-final-journey-and-qa-g12-24-dec-2026)).
- PWA and portable single file, both within budget, with offline and
  `file://` end-to-end tests. Latest cross-browser CI: run 51668411983
  on 5e95bcf (V3.2 Task 12), success.
- Learners see plain "Completed" or "Done", never first-try praise; the
  first-try record stays teacher-only (owner, 24 Dec 2026).

**Not released / not done:**
- Field Scan rust checker: on main (9a70aea) as a
  restricted preview (owner decisions, 25 Dec 2026); `ownerApproval` is
  false; real-photo parity and physical-device tests are open
  (docs/fieldscan-release.md). v1 no longer runs.
- No educator or AMPP review (issue #38), no classroom trial, no physical
  device or screen reader testing.
- Contest templates: summary and teacher guide content is ready in
  `docs/submission/`; applying it to the kit templates, the design
  documentation PDF and the demo video are outstanding (owner).

**Open questions:** see [product-spec.md §19](product-spec.md#19-open-questions)
and [release-handoff.md](release-handoff.md).

## Milestones

| Date | Milestone |
|---|---|
| 15 Dec | M1 foundation (Vite/React/TS, PWA and single-file builds, budgets, CI); M2 simulation engine |
| 16 Dec | Style guide; shipyard mission (pre-cKit); first town and game shell |
| 17–18 Dec | Bridge/Pipeline preparation (never built); student, teacher and Your data UI; V2 landing page |
| 19 Dec | Three.js town diorama and 3D bench (opt-in); render tiers; performance gate ADJUST; backup v3 with checksum; pure experiment session domain; shared lab frame |
| 20 Dec | Exp3, Exp1 and Exp4 official labs; town linked to core labs; pre-extension audit; educator review requested (issue #38) |
| 20–22 Dec | Exp2, Exp6 and Exp5 official labs; audits (accessibility, privacy, educational, performance, regression); V3.1 proposal adopted |
| 22 Dec | V3.1 C01 baseline audit; C02 canonical registry; C03 sessions in backups (v4); A01 visual system; C04 per-lab completion rules; C16 task contract; A02 landing; A03 student shell; A04 coast world |
| 23 Dec | A05–A19 and C05–C15: hub, catalogue, tasks, tactile benches for all six labs, notebook, manual Field Scan, Ama, teacher parity, graphics, accessibility QA, release candidate; pre-cKit mission retired (backup v5, class files v2); field notes in backups (v6) |
| 23 Dec | Field Scan v1: scaffolding, C11 evaluation failed, opt-in private demo, camera and photo checks |
| 23–24 Dec | V3.2 Tasks 1–6 and 9–10: route states and soft lock, per-learner application records (backup v7), route rendering, achievements, ranks and marks, expedition profile, careers audit, cinematic landing, roadmap |
| 24 Dec | Explore empty-scroll fix; Exp1 four-cup comparison and rules version 2 merged (85ae17f); one-cup note gate follow-up merged (57cc0e6) |
| 24 Dec | Repository cleanup: README rewritten; product-spec.md, architecture.md; AGENTS.md canonical; historical plans and superseded documents moved to `docs/archive/`; long-term sim model retired to the archive; unused `motion` dependency and sky layer removed; dead strings, CSS and helpers removed |
| 24 Dec | V3.2 Task 7: optional Exp1 pier protection decision (coat, galvanise or zinc anodes, each with its reason; shared grader with the shipyard); opens after Exp1; Exp1 can reach Mastered and Harbour protector is earnable; backup stays v7; needs educator review |
| 24 Dec | V3.2 Task 7 fix round 1: owner ruling "gate both" (the shipyard now also opens after its lab; saved decisions stay); pier coat plan cleans back to bare steel; sourced trade-off wording; "already done" note |
| 24 Dec | V3.2 Task 8: visual town restoration (G06): pier, shipyard anodes, workshop display and market stall drawn from evidence in 3D and on the map, named in words, never stored; roads and surf now face up; edge pins stay on the map at 390 px |
| 24 Dec | V3.2 Task 11: G11 unified progression integration test (`src/tasks/progression.integration.test.ts`, 11 steps); no bugs found; checklist below |
| 24 Dec | V3.2 Task 12: G12 journey e2e (landing → Exp1 → pier decision → town → field note → Notebook → save → load on a fresh device), from `file://` too, plus class override, direct links, keyboard, axe, reduced motion, 2D map and offline checks; full QA: 967 unit tests, build in budget, Playwright 217 passed and 3 skipped (demo pack); no bugs found. **V3.2 Tasks 1–12 built** |
| 25 Dec | Field Scan rust checker (merged to main, 9a70aea): candidate `refit-robust-dev-20261225` at the locked 0.55 replaces v1; package committed (13,515,765 bytes, limit 15,000,000); download on request into its own store with hash checks; Web Worker inference; three outcomes, no numbers; restricted preview until the owner approves; Playwright 222 / 222 on Chromium locally; CI 51845728640 passed (972 unit, 629 e2e passed, 35 skipped, Chromium and Firefox in CI) |

## G11 checklist (V3.2 Task 11, 24 December 2026)

One fixture device, an explore learner and a class learner (real class
pack), driven through the app's own storage, reducer and helper functions
in `src/tasks/progression.integration.test.ts` (11 tests, all pass; full
suite 89 files, 967 tests). Detail:
[development history](archive/development-history.md#v32-task-11-g11-unified-progression-integration-test-24-dec-2026-branch-v32-progression).

| Check | Evidence (test step) |
|---|---|
| Same evidence gives the same projection, route, marks, achievements, rank and town look; reading writes nothing | every step (`audit`: each learner loaded twice, meta keys unchanged) |
| Exp1 new trials carry the rules version 2 stamp; wrong-then-right answers cost nothing | steps 2, 3, 7, 10 |
| Gate both: pier after Exp1, shipyard after Exp3, per learner | steps 1, 2, 3, 7 |
| Keep the winning plan: a wrong re-check after done keeps the pair, attempts go up, nothing visible changes | steps 5, 6 |
| Optional tasks (lab-linked field notes, decisions) never change 6/6, the official rows, the rank or the teacher file | steps 4–7 and every step (official count with optional evidence removed) |
| Explore and class learners isolated (same note id in both scopes, class teacher override) | every step; steps 1, 7 |
| Teacher results file text identical unless the class learner's labs change; only existing fields, no V3.2 data | every step; steps 7, 10, 11 |
| Teacher dashboard input and summaries identical after restore | steps 8, 10, 11 |
| Backup v7 carries sessions, notes and decisions only: no marks, ranks, achievements, announcements or preferences | step 8 |
| Clear → restore → re-import twice (replacing later stray work): identical pictures, no duplicate records, re-export byte-identical | steps 9–11 |
| Class pack and results file imported twice: no duplicate profile, class or result | step 8 |
| Announcements tell each learner exactly what they earned, once; restored work is not announced again; announcing never writes evidence | steps 1, 8, 11 |
