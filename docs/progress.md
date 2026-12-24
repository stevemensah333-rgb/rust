# Progress

Current status and milestone record. The full, detailed development log
up to 24 December 2026 (every milestone's evidence, measurements and
review notes) is in
[archive/development-history.md](archive/development-history.md). Add a
short entry here at each milestone; put long evidence in the pull request
or the history file.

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
- PWA and portable single file, both within budget, with offline and
  `file://` end-to-end tests. Latest CI before the Exp1 merge: run
  51475048834 on 56fe6ed, success.

**Not released / not done:**
- Field Scan model v1: not released. C11 failed; all release gates false;
  only the private opt-in demo exists (docs/fieldscan-model-v1.md).
- V3.2 Tasks 11 (G11 integration test) and 12 (G12 journey QA):
  [plan](superpowers/plans/2026-12-23-v3.2-progression.md).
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
