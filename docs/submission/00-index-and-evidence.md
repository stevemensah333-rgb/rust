# Submission index and evidence

This folder contains written material prepared for the Digital cKit Challenge. Official contest templates and private kit files are not included in this repository. Transfer the summary and teacher guide into the required templates before submitting if the portal requires those formats.

## Submission documents

- 01-project-summary.md — project, learning value, features and limitations.
- 02-teacher-guide.md — classroom setup and use.
- 03-roadmap.md — future development.
- 00-index-and-evidence.md — requirements, evidence and owner checks.

## Requirements and evidence

| Area | Current implementation | Evidence |
|---|---|---|
| Browser prototype | Offline-first coastal corrosion game | src/app/ and src/game/ |
| Official experiments | Six playable investigations with evidence-based completion | src/content/experimentDefs.ts, src/sim/completion.ts and e2e/ |
| Teacher support | Classes, assignments, class packs, results and lesson plans | src/classroom/ and teacher screens |
| Engagement | Expedition route, ranks, achievements and town restoration | src/tasks/, src/town/ and src/game/ |
| Field learning | Manual Field Scan and optional restricted rust-checker preview | Field Scan screen and docs/fieldscan-release.md |
| Offline access | PWA and portable HTML build | e2e/offline.spec.ts and e2e/single-file.spec.ts |
| Data portability | Local backups and teacher exchange files | src/data/ and src/classroom/ |

## Reproduce the build

Use Node.js 24 or newer.

    npm ci
    npm run typecheck
    npm test
    npm run build
    npm run test:e2e

The build creates the PWA in dist/ and portable HTML in dist-single/. GitHub Actions is the authoritative record of the latest CI result. Do not copy old test counts or build measurements into submission material.

## Attribution and privacy

The application code is MIT-licensed. Third-party assets and model/runtime notices are listed in CREDITS.md. The app is designed for local storage and file-based exchange. The teacher PIN is not account security. See docs/privacy-security-audit.md.

## Limits to state honestly

- The optional Field Scan rust checker is a restricted educational preview, not validated corrosion recognition.
- Educator/AMPP review and a classroom trial have not been completed unless new evidence is added.
- Physical low-end device and real screen-reader testing remain outstanding unless separately documented.
- Some simulation values are placeholders, not measured experimental data.

## Owner checklist

- [ ] Confirm team eligibility and participant details in the official portal.
- [ ] Transfer written content into required official templates.
- [ ] Review the current deployment and test learner and teacher journeys.
- [ ] Check the latest successful GitHub Actions run and confirm the submission commit.
- [ ] Add a public demo-video link if a video is produced.
- [ ] Submit through the official portal and retain its confirmation.
