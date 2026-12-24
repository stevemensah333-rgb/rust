# Release handoff — owner checklist (C15, 23 Dec 2026)

Release candidate:
- `9469a7f` (C14 and A18): CI run 51346592893 passed, with 447 passed and
  22 skipped by design.
- `c01b3f9` adds the opt-in experimental Field Scan AI demo, which you
  asked for after C11.
- Both are on `main` in ampp-hackathon-2027/team-002 and
  stevemensah333-rgb/rust.

Feature freeze starts here: only verified fixes go in after this.

## What is verified (with evidence)

| Item | State | Evidence |
|---|---|---|
| Three mandatory labs (1, 3, 4) | ✅ Full official procedure, evidence-based completion | `e2e/exp1-journey`, `exp3-journey`, `exp4-journey`; `src/sim/completion.test.ts` |
| Extra labs (2, 5, 6) | ✅ Same standard | `e2e/exp2-journey`, `exp5-journey`, `exp6-journey`; offline completion of 2, 5 and 6 in `offline.spec.ts` |
| One attempt per lab from every route | ✅ | `canonical-routes.spec.ts`; C13 journey (Tasks, town, restore) |
| 6/6 counts official completion only | ✅ | C13 journey: field notes and reopening never add credit |
| Teacher module | ✅ Class pack → student → results → dashboard, follow-up column, answer keys, lesson plans | `classroom.spec.ts`, `teacher-core-gate.spec.ts` |
| Offline after one visit | ✅ | `offline.spec.ts` (every area, including lab completion) |
| Portable file from `file://` | ✅ | `single-file.spec.ts`; `dist-single/rust-coast.html` |
| Old `.rustcoast` files | ✅ v1–v5 import; v2 through the UI | `src/data/backup.test.ts`, `data.spec.ts` |
| Accessibility (automated) | ✅ 0 axe violations on every route and bench, desktop and phone, reduced motion | `c13-qa.spec.ts`, `accessibility.spec.ts` |
| Size budgets | ✅ Core 3355.3 KB, portable 1671.5 KB, first-screen JS 228.0 KB gzip (limits 5 MB, 5 MB, 500 KB) | `npm run build` |
| No remote calls | ✅ Every e2e test fails on any request to another site | `e2e/helpers.ts` |
| No kit files, secrets or model weights in git | ✅ | C14 audit in `docs/archive/development-history.md` |

## Not done or not claimed

- **Field Scan photo model is not released.** The C11 independent test
  failed: 2 of 32 corrosion photos were suggested at 0.98. Every release
  gate stays false. There is only an **opt-in experimental demo** that runs
  from files you import yourself in Your data. The weights are not shipped
  or committed, and their rights are unresolved. The pack is 13.19 MB,
  over the 10 MB target, and the real model was run on Chromium only.
  The final audit (§9) matched in-app inference to native ONNX Runtime
  and found no data sent or saved. Its inputs never reached the
  "Possible corrosion" line. Physical Android and iPhone tests are
  pending. Manual Field Scan is complete without it. See
  `docs/fieldscan-model-v1.md` §6–9.
- **Educator or AMPP review:** not done.
- **Classroom playtest with real learners:** not done
  (`docs/playtest-script.md`).
- **Screen reader (NVDA, VoiceOver) and physical low-end devices:** not
  tested. Testing is automated plus emulation only.
- **Safari/WebKit:** not tested.
- **Demo video:** not produced (optional bonus).
- **Optional extras cut:** animated Atomic Zoom (the reviewed static
  corrosion-cell diagram ships instead) and achievements.

## Your checklist before 4 January 2027

- [ ] Confirm team eligibility (2–4 registered AMPP student members).
- [ ] Read the participant agreement: public repo, public Vercel
      deployment, asset terms, and whether Dexie's Apache-2.0 licence is
      acceptable.
- [ ] Check the AI-use disclosure rule on the portal. There is a draft
      in `docs/submission/00-index-and-evidence.md` §7.
- [ ] Copy `docs/submission/01-project-summary.md` and
      `02-teacher-guide.md` into the kit's `05 Submission Templates.docx`.
      Keep the .docx and all kit files out of git.
- [ ] Open https://rust-sepia.vercel.app/ once online, then offline,
      and check that the six places and a lab work.
- [ ] Open `rust-coast.html` from a USB stick on a school machine.
- [ ] For the AI demo: in Your data, turn it on and add the files from
      `Downloads/rust_coast_fieldscan_v1_demo_pack`. Present it as an
      unvalidated experiment, as the app says. Do not upload or share
      that folder.
- [ ] Optional: run `docs/playtest-script.md` with one or two learners.
- [ ] Optional: record the ≤3 min demo video (`docs/demo-video.md`).
- [ ] Submit through the official portal and keep the confirmation.

## How to reproduce

```bash
npm ci
npm run typecheck && npm test && npm run build
npx playwright install chromium   # once
npm run test:e2e
npm run build   # again: the update test rebuilds dist/ without the portable copy
```
