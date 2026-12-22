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
| Gamified browser prototype | ✅ Shipped | Town + six labs + notebook; live deployment (below) |
| At least three official cKit experiments | ⚠️ **Six built; completion not yet validated** (C04 per-lab validators pending; see docs/progress.md C01) | `docs/official-labs-review.md` matrix; `docs/regression-matrix.md` per-lab rows |
| Teacher module | ✅ Shipped | Classes, packs, results dashboard, lesson plans (`src/classroom/`, Teacher workspace) |
| Accessibility & feasibility quality gate | ✅ Automated-verified | `docs/accessibility.md` (axe-clean, keyboard, reflow, targets); real-AT testing outstanding |
| Submission documentation (summary + teacher guide, supplied templates) | ⚠️ **Content prepared; template application outstanding (owner)** | `01` + `02` in this folder |
| Source code / design materials via official team repo | ⚠️ Pushed to ampp-hackathon-2027/team-002 (22 Dec 2026); keep `main` building until the deadline | §6 steps; deadline 2027-01-04 23:59 UTC (confirm on portal) |
| Demo video (bonus, ≤3 min) | ❌ Not produced | Optional; owner may record from `docs/playtest-script.md` |
| Team eligibility (2–4 registered eligible AMPP student members) | ❓ **Owner to confirm** | §7 checklist — not verifiable from code |
| Offline function | ✅ Verified | PWA precache + `file://` single file; `offline.spec.ts`, `single-file.spec.ts` |

Verified build for this submission: source tree of main merge
`1373c5f` plus the landing-copy correction in this submission PR;
production build measured 2026-12-22 — precache 28 entries /
1961.89 KiB, `dist/` 3994.6 KB, single-file 2,043,983 B; live
deployment https://rust-sepia.vercel.app/ fetched the same day
showing all six labs as complete and the offline copy ready. Correction (C01 audit, 22 Dec 2026): that "complete" status came from a completion rule that fires after one trial plus the explanation, so it is not evidence of full official procedures; re-verify after C04.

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

**Cost/bandwidth (measured; assumptions explicit):** first load per
device 1,961.89 KiB once (PWA precache); 30-device class ≈ 60 MB
one-time aggregate (≈48 s at an effective 10 Mbps saturated link —
arithmetic from the measured size, not a promise about any school's
network); USB file 2,043,983 bytes copied once, zero bandwidth after;
ongoing lessons offline (0 bytes); £0 licence cost; static hosting
only. Dominant real cost is teacher minutes for file transfer
(estimate ≈10 min first setup — human-measured timing still
outstanding via `docs/playtest-script.md`).

**Limitations (also in the summary):** educator/AMPP review
outstanding (issue #38 — not educator-approved); no human classroom
playtest yet; assistive-technology and real-device testing
outstanding (automation + emulation only); teacher PIN is a
convenience lock, not security; FNV-1a checksums are integrity, not
authentication; a few unmeasured simulation quantities are flagged
placeholders internally and catalogued in `science-sources.md`;
Field Scan photo-identification was designed but is **not** in this
build and is not claimed.

**Test evidence (production build, 2026-12-22):** typecheck PASS;
Vitest 922/81 PASS; Playwright pwa-chromium 198/198, single-chromium
9/9, pwa-update PASS; axe sweep 0 violations / 0 reflow failures;
CI 617 passed on the freeze PR. Full tables: `docs/regression-matrix.md`.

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
      researched, designed and coded with AI assistance (Arena.ai
      agent environment) under student direction. The full repository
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
