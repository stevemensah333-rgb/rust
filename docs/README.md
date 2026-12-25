# Rust Coast documentation

Start with the project [README](../README.md). Development rules for every
contributor and coding agent are in [AGENTS.md](../AGENTS.md).

## Current documents

| Document | What it is |
|---|---|
| [product-spec.md](product-spec.md) | The canonical product specification: labs, science rules, tasks and progression, Field Scan model gates, Ama, design language, budgets, owner decisions |
| [architecture.md](architecture.md) | How the code is organised: modules, data flow, persistence and scopes, build outputs, testing layers |
| [progress.md](progress.md) | Current status and milestone record |
| [progression-rules.md](progression-rules.md) | V3.2 route states, soft lock, marks |
| [superpowers/plans/2026-12-23-v3.2-progression.md](superpowers/plans/2026-12-23-v3.2-progression.md) | The active V3.2 plan (Tasks 7, 8, 11 and 12 open) |
| [storage.md](storage.md) | IndexedDB, `.rustcoast` backups, class packs, results files, migrations, `file://` storage |
| [experiment-domain.md](experiment-domain.md) | The lab session domain and completion rules |
| [science-sources.md](science-sources.md) | Every scientific value and its source (read by a unit test) |
| [fieldscan-release.md](fieldscan-release.md) | Field Scan rust checker: what ships, evidence, contract, release control, tests, limits |
| [fieldscan-model-v1.md](fieldscan-model-v1.md) | Field Scan v1 (superseded): contract, C11 evaluation, experimental demo |

## Reviews and evidence

| Document | What it is |
|---|---|
| [educator-review-checklist.md](educator-review-checklist.md) | Review request pack for issue #38 (no review received yet) |
| [official-labs-review.md](official-labs-review.md) | Content and integration review of the six labs |
| [educational-review.md](educational-review.md) | AI-assisted product review (not educator approval) |
| [accessibility.md](accessibility.md) | Accessibility audit |
| [privacy-security-audit.md](privacy-security-audit.md) | Privacy, security and rights audit |
| [performance.md](performance.md) | Performance measurements |
| [regression-matrix.md](regression-matrix.md) | Production regression record |
| [playtest-script.md](playtest-script.md) | Human playtest script (not yet run with real users) |
| [release-handoff.md](release-handoff.md) | Owner release checklist |

## Contest submission

The submission is everything on `main` of the official team repository at
**4 January 2027, 23:59 UTC**, when the repository becomes read-only.
Judges build it from a fresh copy with `npm ci` then `npm run build`; both
must succeed, the app must be in `dist/` with an `index.html`, and there
must be no `start` script.

Prepared content is in [submission/](submission/):

| File | Contents |
|---|---|
| [submission/00-index-and-evidence.md](submission/00-index-and-evidence.md) | Requirements check, reproducible build, evidence, owner checklist |
| [submission/01-project-summary.md](submission/01-project-summary.md) | One-page summary content |
| [submission/02-teacher-guide.md](submission/02-teacher-guide.md) | Teacher guide content |
| [submission/03-roadmap.md](submission/03-roadmap.md) | Future development in three tiers |

Written deliverables go in this folder, made from the contest kit's
templates (the templates themselves stay out of git):

| Deliverable | Save it as |
| --- | --- |
| One-page summary | `one-page-summary.pdf` |
| Teacher's guide | `teachers-guide.pdf` |
| Design documentation | `design-documentation.pdf` |
| Demo video | A link in [`demo-video.md`](demo-video.md) |

Upload the finished video somewhere judges can watch it without signing in,
such as an unlisted YouTube video, and put the link in `demo-video.md`.
Don't add the video file itself: GitHub rejects files over 100 MB.

## Archive

[archive/](archive/) holds historical documents, kept for the record and
not maintained. Where they conflict with the current documents, the
current documents win.

- [archive/development-history.md](archive/development-history.md): the
  full development log to 24 December 2026.
- [archive/Rust_Coast_V2_Project_Proposal.md](archive/Rust_Coast_V2_Project_Proposal.md),
  [archive/Rust_Coast_V3_Refinement_Playbook.md](archive/Rust_Coast_V3_Refinement_Playbook.md),
  [archive/Rust_Coast_Field_Scan_and_Ama_Playbook.md](archive/Rust_Coast_Field_Scan_and_Ama_Playbook.md):
  the V3.1 proposal and playbooks, merged into product-spec.md.
- [archive/superpowers/](archive/superpowers/): the completed December
  plans and the original 13 December design.
- [archive/hackathon-starter-README.md](archive/hackathon-starter-README.md):
  the contest starter repository's README.
- [archive/ckit-mission-crosswalk.md](archive/ckit-mission-crosswalk.md):
  the Bridge and Pipeline mission ledger (those missions were never built).
- [archive/teacher-core-gate.md](archive/teacher-core-gate.md) and
  [archive/performance-gate.md](archive/performance-gate.md): 19–20
  December gate records for the retired mission-era UI.
- [archive/audit/c01-screens/](archive/audit/c01-screens/): C01 baseline
  screenshots, 22 December 2026.
- [archive/simulation-model.md](archive/simulation-model.md): the
  long-term steel, coating and anode model, retired from the app on
  24 December 2026.
