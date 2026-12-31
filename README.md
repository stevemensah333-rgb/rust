# Rust Coast

Rust Coast is an offline-first browser game that teaches corrosion science through six virtual investigations set in a fictional West African coastal town. It is built for secondary-school learners and their teachers.

Learners explore the town, play the six investigations, record evidence in a notebook and complete optional real-world observation tasks. Teachers can create classes, assign investigations and exchange class and results files without an online account.

**Submission:** [Future development roadmap](docs/submission/03-roadmap.md) · [Project summary](docs/submission/01-project-summary.md) · [Teacher guide](docs/submission/02-teacher-guide.md) · [Submission evidence](docs/submission/00-index-and-evidence.md)

## What is in the app

- **Six corrosion investigations.** Each has its own procedure and evidence-based completion rule. The games cover corrosion exposure, metal displacement, electrochemical cells, aluminium protection, silver tarnish and electroplating.
- **One expedition.** The town, task list and labs use the same saved learner evidence. Ranks, achievements and town changes are calculated from that evidence; they do not replace the six official completion rules.
- **Experiment 1 comparison.** Learners compare four conditions side by side and record their own observations.
- **Notebook and Field Scan.** The notebook holds predictions, observations, explanations and field notes. Field Scan supports written observations, an optional on-screen photo and curated examples. Photos are not saved in field notes.
- **Ama.** A fixed-rule guide that gives short hints when asked. Ama is not an AI chatbot.
- **Teacher workspace.** Teachers can create classes, assign labs, prepare class packs, review results and use lesson plans.
- **Careers.** Each completed game can introduce a related corrosion career.

## Field Scan image checker

The optional rust checker is an educational prototype, not a validated corrosion inspection tool. It is off by default, downloaded only when requested and works offline after installation. Its output is limited to three cautious messages. It does not give a score, determine structural safety, save photos or affect lab completion. It remains a restricted preview; it has not passed real-photo browser parity or owner release approval. See [Field Scan release status](docs/fieldscan-release.md).

## Offline use and saved work

The build creates two versions:

1. **PWA:** the app in `dist/`. Open it once while online; it can then run offline.
2. **Portable HTML:** `dist-single/rust-coast.html`. Copy it to a USB drive and open it in Chrome or Edge. Some browsers do not retain storage for local files, so use backups to move learner progress.

Learner work is stored locally in the browser. The app has no account, server, analytics or student-data telemetry. `.rustcoast` backups, class packs and results files let people move work between devices.

## Run locally

Requires Node.js 24 or newer.

```bash
npm ci
npm run dev
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The build produces both the PWA and portable HTML file and checks the size budgets. GitHub Actions runs type checking, unit tests, builds and Playwright browser tests.

## Project structure

- `src/game/` — the six playable lab games and ending.
- `src/sim/` — experiment state, scientific rules and completion checks.
- `src/content/` — experiment content, sources, careers and lesson plans.
- `src/tasks/`, `src/town/` — evidence-derived tasks, progression and town state.
- `src/data/`, `src/classroom/` — local storage, backups and teacher file exchange.
- `src/app/`, `src/ui/` — screens and visual components.
- `src/fieldscan/` — optional rust-checker runtime and release controls.
- `e2e/` — browser-level journeys and offline tests.

## Known limits

- The rust checker is a restricted educational preview, not validated public corrosion recognition.
- No educator or AMPP reviewer has approved the learning content yet.
- No classroom trial with learners, physical-device testing or real screen-reader testing has been completed.
- Some simulation values are marked as placeholders in the source and are not presented as measured results.

## Credits and licence

The application code is MIT-licensed. Third-party assets, model/runtime notices and attribution are listed in [CREDITS.md](CREDITS.md).
