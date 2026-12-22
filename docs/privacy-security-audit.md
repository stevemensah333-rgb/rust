# Privacy, security and rights audit — 2026-12-22

Scope: production source and dependencies of Rust Coast — the
`.rustcoast` backup, class-pack and student-result files (validation,
size limits, versioning, checksums, duplicates, restore confirmation),
learner-text escaping, storage-failure behaviour, telemetry/backend/
secret inventory, committed-data inventory, the teacher PIN, and
dependency necessity/licensing including every bundled asset against
`CREDITS.md` and the project rules.

Method: static inspection of `src/` (all validation, import and storage
code read in full), `npm audit`, licence-field inspection of every
direct dependency in `node_modules`, scans of the built `dist/`
output, and `git ls-files` / history scans for committed data. No
dynamic penetration testing was performed; the app's attack surface is
local (the files a user picks on their own device), so static review
of those paths is the meaningful test.

Privacy posture in one line: **the app makes no network requests of its
own, has no backend, no accounts and no telemetry; every byte of
learner data stays in the browser's local storage or in files the
user deliberately exports/imports on their own device.**

## Findings

### F1 (P2, fixed) — Backup restore read the whole file before the size check

Both backup-restore handlers (`DataScreen`, landing "load saved
progress") called `await file.text()` and only then let
`parseBackup` enforce `MAX_BACKUP_CHARS` (10,000,000). A
multi-gigabyte picked file would be read entirely into memory before
rejection — a hung or crashed tab from a harmless accident (wrong
file picked) on a low-spec school device. The classroom import
handlers (student pack, teacher pack/results) already pre-checked
`file.size` against their 100,000-char cap; the backup paths did not.

Fix: both handlers now refuse `file.size > MAX_BACKUP_CHARS` before
reading, showing the existing "too large" message; `parseBackup`
still re-checks the character count after parsing. Regression:
oversized-file tests in `e2e/data.spec.ts` and `e2e/landing.spec.ts`.

### F2 (P2, fixed) — Unused runtime dependency (`zustand`)

`zustand` was declared in `dependencies` but imported nowhere in
`src/`, `e2e/`, scripts or config (`npm ls zustand`: leaf package, no
dependents). Removed with `npm uninstall zustand`; build, typecheck,
unit tests and e2e unaffected.

### F3 (P2, fixed) — Licence records incomplete; no project LICENSE

`CREDITS.md` stated an allowed-licence rule of "CC0, MIT, OFL" yet
shipped **Dexie 4.4.7 (Apache-2.0)** unlisted, and omitted React,
ReactDOM, Motion and Workbox Window entirely. The repository also had
no `LICENSE` file, although CREDITS claimed MIT for project code.

Fix: `CREDITS.md` now lists every runtime library with source and
licence, states the corrected rule (CC0/MIT/OFL/Apache-2.0, the last
for Dexie alone), and a root `LICENSE` (MIT) was added. Whether the
project rule should *permit* Apache-2.0 for a contest submission is
listed under "Needs confirmation" below — the documentation now
matches reality either way.

### F4 (P2, needs confirmation) — No licence notices survive into built JS

Every built asset in `dist/assets/*.js` contains zero licence or
copyright notices (verified by scan; minification strips them). MIT
requires the permission notice to be included in copies of the
software, so redistribution of the PWA/single-file builds as-is relies
on `CREDITS.md`/`LICENSE` in the repository rather than in the
artefacts themselves, and the single-file artefact cannot carry sidecar
files by design.

Remediation options for the project owner/contest rules to choose
from: (a) a Rollup banner comment in `vite.config.ts` carrying the
short licence notices (survives minification and single-file
inlining); (b) shipping `LICENSE`/`CREDITS.md` beside release assets
where the format allows; (c) a documented decision that repository
credits suffice for this submission context. Not changed here:
enacting (a)/(b) is a release-process decision, not a silent fix.

### F5 (P3, report) — Build-time dependency advisories

`npm audit` reports 4 moderate vulnerabilities, all in the build-time
chain (`glob`, `minimatch` via `workbox-build` ← `vite-plugin-pwa`):
no critical/high, and none of the flagged code ships to users (the
runtime service-worker code is `workbox-window`, MIT, separately
listed). Recommended: bump `vite-plugin-pwa`/workbox on the normal
update cadence and re-audit; not churned in this change.

### F6 (P3, observation) — Re-exported results are separate rows

Each student export mints a fresh `resultId` (UUID suffix,
`service.ts`), so importing the *same file* twice is correctly
rejected as `duplicate`, but two different exports of updated progress
create two result rows. The teacher dashboard already deduplicates by
student, keeping the newest `exportedAt`, so the effect is storage
use only. No change recommended; noted so nobody "fixes" the
duplicate guard by content hash, which would lose legitimately newer
evidence.

## Verified sound (evidence)

**No telemetry, backend, or required external fetch.** Zero
`fetch`/`XMLHttpRequest`/`sendBeacon`/`WebSocket`/`EventSource` calls
in `src/`. The only external URLs in source are reference links in
`src/content/careers.ts`, rendered as ordinary anchors
(`target="_blank" rel="noopener noreferrer"`) that fire only when a
student clicks them; nothing is fetched, embedded or mirrored. The
service worker precaches same-origin assets only, and the single-file
build fails its build if any external reference appears
(`scripts/finish-single.mjs`). `index.html` has no external refs.

**No secrets.** No API keys, tokens or credentials anywhere in `src/`;
the only environment value consumed is `BUILD_ID` (a version stamp).
No `.env` file is tracked, and `git log --all` shows no `.rustcoast`,
backup or credential file was ever committed. The only email-shaped
strings in the tree are `teacher@example.com` in a validation test
and a `noreply@…` scaffold address in historical plan docs.

**No private student data committed.** Tracked data files are config
plus generated `src/assets/rust/masks.json`. The teacher demo dashboard
uses fictional cast nicknames (Ama/Kojo/Esi, "Harbour Year 9") from
`src/content/classroomDemo.ts`. Learner data is created only at
runtime in the user's own browser.

**Fonts, models, images.** Both fonts are self-hosted npm packages
(`@fontsource-variable/bricolage-grotesque`, `@fontsource/atkinson-
hyperlegible`, OFL-1.1) with local `@font-face` sources; a scan of
built CSS/HTML shows no `fonts.googleapis`, `fonts.gstatic` or CDN
references. Three.js scenes are procedural code — no model or texture
files exist. Icons are the one inline SVG file plus Phosphor (MIT).

**Learner-text escaping.** No `dangerouslySetInnerHTML`, `innerHTML`
assignments, `eval`, `new Function` or `document.write` anywhere in
`src/`. All learner-controlled text (nicknames, class names,
reflections, imported names) renders through React text nodes. The
print handout portal renders via React too (`aria-hidden` print-only
section) — no string-built HTML exists to inject into.

**`.rustcoast` backup validation** (`src/data/backup.ts`): 10M-char
cap checked before parse; format and schema-version gates (newer
versions refused with a clear message); per-row field checks for all
four tables (status/star enums, metal allowlist for answers,
class `missionIds` must be known playable missions and duplicate-free);
exact settings shape; v1→v2→v3 migration chain; transactional
all-or-nothing restore that re-verifies integrity before touching any
table. Restore previews show counts/names only, and replacement
requires the confirmation panel (focus-trapped, Escape cancels — see
docs/accessibility.md).

**Class-pack validation** (`src/classroom/contracts.ts`): 100k-char
cap pre-parse *and* pre-read in handlers (F1); exact key-set match;
class name ≤60 trimmed chars; 1–60 nicknames, each ≤32 chars, trimmed,
no `@`, duplicates rejected case-insensitively; `missionIds` allowlist
with duplicate rejection; FNV-1a checksum over the payload with
canonical key ordering.

**Result-file validation**: exact key-set, `resultId` length bounds,
known class, nickname must be on the class roster, missions must match
the class assignment exactly, per-mission prediction key strictness
with allowlisted question ids and metal answers, star/status
consistency, quiz-evidence cross-field rules, experiment records with
allowlisted ids and bounded reflection text (≤1000 chars), duplicate
missions/experiments rejected. Import re-validates payloads at read
time in the teacher dashboard (`isResultData` guards), so even a
hand-crafted backup payload cannot reach rendering unvalidated;
mission checkpoints likewise pass a strict `fromCheckpoint` guard
before use.

**Checksums are integrity, not authentication.** All three file
formats use FNV-1a (`classroomChecksum`): anyone can recompute it, so
it detects accidental corruption and casual edits, not forgery. The
code and `docs/storage.md` say exactly this ("not a security
signature"). The human-facing protections are the structural
validators above, the restore preview, and explicit confirmation —
a forged file can still be *well-formed*, which is acceptable for a
local file-exchange between a teacher's and students' own devices but
must not be represented as proof of who produced it.

**Duplicate handling.** Class-pack re-import: `alreadyPresent` for an
identical pack, `conflict` for same id/different content (never a
silent overwrite). Results: `duplicate` by `resultId`, plus
`unknownClass` / `nicknameMismatch` / `unassignedMission` rejections —
all inside one transaction.

**Storage failure.** Boot probes IndexedDB with a real write/read/
delete (`checkStorage`); when storage is unavailable the app says so
on the Data screen and landing panel and keeps backup export on
offer, per the standing rule that `file://` persistence cannot be
promised. Persistence (`navigator.storage.persist`) is requested
once, after the first meaningful save; denial is recorded and
tolerated, never blocking a save. The iOS install suggestion exists
because Safari evicts non-installed storage after ~7 days.

## The teacher PIN: convenience lock, not security

Implementation (`src/classroom/pin.ts`): a 4-digit PIN; stored value
is `SHA-256("rust-coast-local-pin:" + pin)` in the device-local Dexie
`meta` table; "unlocked" is a `sessionStorage` flag, so a new tab or
browser restart asks again. What this does and does not do:

- **Does:** stop a student idly opening teacher tools on a shared
  classroom device, and keep the teacher screens out of the way
  during normal use. The setup copy says so plainly: *"This four-digit
  PIN separates teacher tools on this shared device. It is not account
  security and does not protect the app from someone who can use this
  device."*
- **Does not:** protect anything from anyone with access to the
  device or its storage. The salt is a fixed public prefix (no
  per-install secret exists to have), the hash is fast, and the PIN
  space is 10,000 — the stored hash can be brute-forced in well under
  a second by anyone who can read the local database, no rate
  limiting on guesses would change that, and the underlying class/result
  data in IndexedDB is readable regardless of the lock. There is no
  server and no account, so there is nothing to authenticate *to*.
- **Guidance:** treat the PIN as a classroom-management convenience;
  never rely on it to keep any record confidential from a device
  user. No code change is recommended — strengthening it (slow KDF,
  attempt throttling) would imply a protection it cannot deliver on
  a shared device and is not worth the complexity. The honest UI copy
  is the control.

## Needs legal / contest confirmation

1. **Apache-2.0 (Dexie)** vs the project's stated asset-licence rule:
   confirm Apache-2.0 is acceptable for the submission, or record the
   exception (now documented in `CREDITS.md`). Apache-2.0 also asks
   the licence text to accompany redistribution — see F4.
2. **MIT notice inclusion in built artefacts (F4)**: choose banner,
   sidecar files, or a documented decision.
3. **OFL fonts**: embedding OFL fonts is expressly permitted; the
   reserved-font-name conditions don't bite since names are unchanged.
   Confirm the contest's asset rules accept OFL.
4. **Career reference links**: these point at third-party pages
   (BLS, NPL, etc.) as reading references; no content from them is
   reproduced. Confirm outbound reference links are acceptable;
   otherwise they are one-line removals in `src/content/careers.ts`.
5. **Build-time advisories (F5)**: confirm the submission accepts the
   current dev-dependency set, or schedule the `vite-plugin-pwa`
   bump before release.

## Regression checks run for this audit

Typecheck clean; unit 924/82; production build green (precache 28
entries, dist 3,994.7 KB / 5,120 KB); e2e `data`, `landing`,
`teacher-core-gate`, `student-hub`, `accessibility` — 21 passed,
including the two new oversized-backup tests from F1 (Data screen and
landing load paths). `npm audit`: 0 critical/high (4 moderate,
build-time only — F5).
