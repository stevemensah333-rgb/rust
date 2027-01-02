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

- **Field Scan rust checker is not released.** On main
  (merged 25 Dec 2026, commit 9a70aea) the owner-chosen candidate
  `refit-robust-dev-20261225` ships as an optional 13.5 MB download behind
  a preview switch; `ownerApproval` is false. v1 no longer runs. See the
  Field Scan section below and `docs/fieldscan-release.md`.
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
- [ ] Field Scan rust checker: follow "Field Scan rust checker
      (preview)" below, then decide on `ownerApproval`.
- [ ] Optional: run `docs/playtest-script.md` with one or two learners.
- [ ] Optional: record the ≤3 min demo video (`docs/demo-video.md`).
- [ ] Submit through the official portal and keep the confirmation.

## Field Scan rust checker (preview)

On main since 9a70aea (25 Dec 2026); details, evidence and limits in
`docs/fieldscan-release.md`.

**Try the preview**
1. `npm ci && npm run build && npm run preview`, then open
   http://localhost:4173/ (or the deployed site once the branch is
   merged). The portable file cannot download the checker.
2. Field Scan → "I will add a photo too" → take or choose a photo.
3. Under the photo, tick "Use the rust checker on this device (preview)".
   (The same switch is in Your data → This device → Rust checker.) Field
   Scan works fully without it.
4. Tap "Download the rust checker (13.5 MB)". Watch the progress; try
   Cancel, then "Try again". When it says "Installed", tap "Check this
   photo". You get one of three lines, never a number.
5. Offline test: after installing, switch the device to airplane mode,
   reload, add a photo and check it.
6. Remove: "Remove the rust checker" in Field Scan or in Your data.
   "Clear local data" also removes it and turns the preview off.

**What the owner must check before approving**
- [ ] The wording of the three outcomes and the Your data text
      (`src/content/strings.ts`, `fieldScanChecker`), ideally with an
      educator.
- [ ] The upstream ImageNet-pretrained MobileNetV3-Small weight notice
      (open licensing note from the supplier's report).
- [ ] A few real photos, CC0 or the team's own, including obvious rust:
      run `node scripts/fieldscan/checker-parity.mjs --python <venv
      python> --out <folder outside the repo> <photos…>` and confirm the
      decisions agree. Only then may `realPhotoBrowserParity` be set true.
- [ ] The physical-device checklist in `docs/fieldscan-release.md` §11.
- [ ] That the supplied manifest's "DEVELOPMENT ONLY" status text, kept
      byte for byte, is acceptable in a public release.

**What flipping `ownerApproval` does** (`src/fieldscan/contract.ts`,
`FIELD_SCAN_RELEASE`): when it and every technical check are true, the
checker shows under a photo in Field Scan for every learner, still
optional and downloaded only on request, without the preview tag; the
Your data switch is replaced by status and Remove. While any technical
check is false (today `realPhotoBrowserParity`), flipping `ownerApproval`
alone changes nothing for learners. Only the owner changes it; the unit
test in `src/fieldscan/contract.test.ts` must be updated in the same
reviewed change.

## How to reproduce

```bash
npm ci
npm run typecheck && npm test && npm run build
npx playwright install chromium   # once
npm run test:e2e
npm run build   # again: the update test rebuilds dist/ without the portable copy
```
