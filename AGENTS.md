# Rust Coast contributor instructions

Read [README.md](README.md) for the current application, [docs/product-spec.md](docs/product-spec.md) for product and science rules, and [docs/architecture.md](docs/architecture.md) for the code map. Submission documents are in [docs/submission/](docs/submission/).

## Working rules

- Inspect the current implementation before editing. Old prompts and plans may not describe the app.
- The project is feature-frozen for submission. Make only necessary fixes to science, accessibility, privacy, offline use, data integrity or the submission build.
- Do not change official experiment completion rules, scientific content, backup formats or teacher file contracts without owner approval.
- Never invent scientific results, measurements or safety advice. Follow docs/science-sources.md; keep placeholders clearly marked.
- Only the six official investigations affect the official completion count. Optional tasks, achievements, careers and AI suggestions must not change it.
- Preserve local-first operation. No analytics, student-data transmission, cloud inference or third-party runtime dependencies.
- Keep manual Field Scan available. The optional rust checker is a restricted educational preview, not validated inspection or safety software. Do not change its model, threshold or release control without owner approval.
- Preserve .rustcoast compatibility and migrations. Do not remove code solely because it is not used by the newest backup version.
- Keep both production outputs working: PWA and portable single-file build. Respect core size budgets.
- Retain tests that protect official lab journeys, scientific rules, backups, class isolation, teacher exchange, offline use, accessibility and Field Scan safeguards. Remove tests only when the covered behavior is removed and replacement coverage is clear.

## Before reporting completion

Run npm ci, npm run typecheck, npm test, npm run build and npm run test:e2e when possible. Report exact results and limitations. Check GitHub Actions for the pushed commit. Never claim a test passed unless it ran.

CLAUDE.md contains Claude-specific workflow notes and defers to this file.
