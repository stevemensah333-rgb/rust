# Submission index & evidence — Rust Coast (Digital cKit Challenge)

This folder prepares the contest submission **inside the public
working repository**. It is not itself the delivery: delivery goes to
the official team repository (see §6) and must not happen without the
owner's explicit direction. Nothing confidential from the contest kit
is included here — the kit's PDFs and submission template `.docx`
stay outside this public repository by design (verified: no PDF is
tracked in git; documents cite guide page ranges only, never
reproduce handout material).

## 1. Package map

| File | Contents |
|---|---|
| `01-project-summary.md` | One-page summary (concept, scale, learning value, feasibility/accessibility/engagement/creativity/cost, truthful bonus claims). Content is structured to drop into the supplied template's summary fields. |
| `02-teacher-guide.md` | Classroom setup, offline/PWA + USB standalone use, student/teacher workflow, the six labs, assessment model, `.rustcoast` backup, troubleshooting, safety. |
| `00-index-and-evidence.md` (this file) | Requirements confirmation, reproducible build, attribution, measured cost/bandwidth, limitations, test evidence, owner checklist, delivery steps, outstanding items. |
| Repository `src/` + `docs/` | Full source and design record (see §3). |

The supplied template document itself (`05 Submission Templates.docx`
from the contest kit) is **not** in this repository. At delivery the
owner pastes/adjusts `01` and `02` into the authorized template —
template field names were not available to this preparation, so no
template formatting is claimed here.

## 2. Requirements confirmation (against the kit, via the project proposal §2.1)

| Requirement | Status | Evidence |
|---|---|---|
| Gamified browser prototype | ✅ Shipped | Town hub, Tasks, six labs, Field Scan, Notebook |
| At least three official cKit experiments | ✅ **All six, each with an evidence-based completion rule** | `src/content/experimentDefs.ts`, `src/sim/completion.ts`; one end-to-end journey per lab (`e2e/exp1…exp6-journey.spec.ts`); `docs/official-labs-review.md` |
| Teacher module | ✅ Shipped | Classes, class packs, results dashboard with follow-up column, answer keys, lesson plans (`src/classroom/`, teacher workspace) |
| Accessibility & feasibility quality gate | ✅ Automated checks pass | 0 axe WCAG 2.1 A/AA violations on every route and bench at desktop and phone sizes (`e2e/c13-qa.spec.ts`); keyboard, reflow and target checks. Real assistive-technology testing outstanding |
| Submission documentation (summary + teacher guide, supplied templates) | ⚠️ **Content prepared; template application outstanding (owner)** | `01` + `02` in this folder |
| Source code / design materials via official team repo | ✅ Pushed to ampp-hackathon-2027/team-002 `main`; keep it building until the deadline | §6 steps; deadline 2027-01-04 23:59 UTC (confirm on portal) |
| Demo video (bonus, ≤3 min) | ❌ Not produced | Optional; `docs/demo-video.md`, `docs/playtest-script.md` |
| Team eligibility (2–4 registered eligible AMPP student members) | ❓ **Owner to confirm** | §7 checklist — not verifiable from code |
| Offline function | ✅ Verified | PWA precache and the `file://` single file; `offline.spec.ts`, `single-file.spec.ts` |

**Release candidate (C14, 23 Dec 2026):**
- Source commit `88450cd`, plus the C14 documentation commit that adds
  this text.
- Production build:
  - PWA precache: 26 files, 1,706,310 bytes;
  - `dist/`: 3354.3 KB;
  - portable file: 1,711,101 bytes;
  - first-screen JS: 228.0 KB gzip;
  - no Field Scan model or runtime files in either output.
- Live deployment https://rust-sepia.vercel.app/ (Vercel status
  "Deployment has completed" for `88450cd`): its portable file differs
  from the local build only in the embedded build timestamp, 14 bytes.

## 3. Source & design docs (all in this repository)

- **Code:** `src/content` (typed content incl. experiment defs with
  sources), `src/sim` (pure simulation engine), `src/data`
  (IndexedDB, backup), `src/classroom` (file contracts, teacher
  service, PIN), `src/ui` (2D-first benches, optional 3D tiers),
  `src/app` (screens/router), `scripts` (build pipeline, budgets).
- **Design/evidence:** `docs/progress.md` (decision history),
  `docs/science-sources.md` (every value cited), `docs/storage.md`,
  `docs/simulation-model.md`, `docs/experiment-domain.md`,
  `docs/official-labs-review.md`, `docs/performance.md`,
  `docs/accessibility.md`, `docs/privacy-security-audit.md`,
  `docs/educational-review.md`, `docs/regression-matrix.md`,
  `docs/playtest-script.md`, proposal + field-scan playbook docs.

## 4. Reproducible build

```bash
npm ci            # Node ≥24 per .nvmrc/engines; lockfile-pinned
npm run typecheck
npm test          # Vitest unit suite
npm run build     # PWA + single-file + budget gate (fails if >5 MB etc.)
npm run preview   # serve dist/ on :4173
npx playwright install chromium firefox   # once, for e2e
npm run test:e2e  # full suite (Chromium/Firefox per availability)
```

CI (`.github/workflows/ci.yml`) runs exactly this sequence on every
push/PR. Outputs: `dist/` (PWA; includes `rust-coast-portable.html`
copy) and `dist-single/rust-coast.html` (the USB file).

## 5. Attribution, cost/bandwidth, limitations, test evidence

**Attribution:** `CREDITS.md` lists every asset/library with source
and licence (fonts OFL-1.1 via `@fontsource`, Phosphor/MIT, Three.js
MIT, React/Motion/Workbox MIT, Dexie **Apache-2.0**); project code is
MIT (`LICENSE`). Whether Apache-2.0 is acceptable under contest asset
rules is an owner-confirmation item (§7), flagged in
`docs/privacy-security-audit.md`.

**Cost/bandwidth (measured; assumptions explicit):**
- First load per device: 1,706,310 bytes once (PWA precache).
- A class of 30: about 51 MB in total, once. That is about 41 s at an
  effective 10 Mbps; this is arithmetic from the measured size, not a
  promise about any school's network.
- USB file: 1,711,101 bytes, copied once, with no bandwidth after.
- Lessons run offline (0 bytes), with £0 licence cost and static
  hosting only.
- The main real cost is teacher time for file transfer, estimated at
  about 10 minutes for first setup (not yet timed by a person).

**Limitations report:**
- **Review:** educator/AMPP review is outstanding (issue #38; not
  educator-approved), and no classroom playtest with real learners has
  happened.
- **Testing gaps:**
  - No real screen reader (NVDA, VoiceOver) or physical low-end device.
    Testing is automated plus emulation (`docs/progress.md` C10, C13).
  - Safari/WebKit is not tested. CI covers Chromium, Firefox and Edge.
- **Security limits:**
  - The teacher PIN is a convenience lock, not security.
  - FNV-1a checksums check integrity, not authorship.
- **Science:**
  - Exp1's 24-hour look is optional, as the official procedure allows.
  - Unmeasured simulation quantities are marked PLACEHOLDER in code and
    listed in `docs/science-sources.md`.
- **Field Scan photo recognition is not shipped.** A local v1 model
  exists, but inference is switched off. It fails the 10 MB size
  target (13.2 MB raw pack), the weights' redistribution rights are
  unresolved, and independent validation is incomplete
  (`docs/fieldscan-model-v1.md`). Manual Field Scan is complete without
  it.
- **Field notes** are not in teacher reports (owner decision).
- **Build-time dependencies:** npm audit reports 4 moderate advisories
  in glob and minimatch, under vite-plugin-pwa → workbox-build. They are
  never shipped; production dependencies have 0. The only fix offered
  is a breaking downgrade of vite-plugin-pwa, so it is not applied.

**Test evidence (23 Dec 2026):**
- Typecheck passed.
- Vitest: 885 tests in 79 files passed.
- Local Playwright: 155/155 passed (pwa-chromium, single-chromium and
  pwa-update).
- CI run 51337106694 (`d40fa46`, Chromium, Firefox and Edge): 435
  passed, 19 skipped by design (Chromium-only journeys and WebGL
  checks).
- Full tables: `docs/regression-matrix.md` and `docs/progress.md`.

## 6. Delivery steps (owner, before 2027-01-04 23:59 UTC)

1. Confirm §7 items (eligibility, agreements, AI disclosure, portal
   deadline, public-deployment rights).
2. Paste/adjust `01` + `02` into the authorized Submission Templates
   document; keep the kit files themselves out of any public repo.
3. Copy this repository (source + `docs/submission/`) to the official
   team repository at a recorded commit; re-run §4 there once.
4. Submit via the official portal/team-repo route; keep the
   confirmation. Do not deliver early-morning-of-deadline risky
   changes after freezing (proposal §10).

## 7. Owner-confirmation checklist (cannot be verified from code)

- [ ] Team of 2–4 registered, eligible AMPP student members confirmed
- [ ] Participant agreement reviewed: pre-existing-work, public-repo,
      public-deployment (Vercel) and asset-rights terms accepted
- [ ] AI-use/disclosure requirement checked on the portal; wording
      approved. Draft if disclosure is required: *"Rust Coast was
      researched, designed and coded with AI assistance (Arena.ai and
      Claude Code) under student direction. The full repository
      history records decisions and tests (docs/progress.md). No
      confidential contest material was provided to any external
      service, and the app itself contains no AI service and makes no
      network requests at runtime."* — adapt to the portal's exact
      requirement before use.
- [ ] Apache-2.0 (Dexie) acceptable under contest asset rules
- [ ] Official deadline confirmed on the portal (kit/proposal:
      2027-01-04 23:59 UTC)
- [ ] Official team-repository access tested with a trial push

## 8. Outstanding items

1. Owner confirmations above (§7) — **blocks delivery**.
2. Template application (`.docx`) and team-repo delivery (§6).
3. Optional demo video (≤3 min) — not produced.
4. Human educator review (issue #38) and classroom playtest
   (`docs/playtest-script.md`) — recommended before claiming
   readiness beyond "pilot-ready".
5. Real-device + assistive-technology testing passes.
6. Field Scan model: stays off unless its release gates are met
   (`docs/fieldscan-model-v1.md`); C11/C12 were skipped on the owner's
   instruction not to retrain or change it.
