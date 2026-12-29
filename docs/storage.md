# Storage, backup and file formats

Documented from source (`src/data/`, `src/classroom/`), 2026-12-19; updated
2026-12-23 when the pre-cKit shipyard mission was retired. Nothing here is sent anywhere: storage is local to the device.

## On-device storage

- Backend: IndexedDB via Dexie, database `rust-coast` (`src/data/db.ts`).
- Tables: `profiles`, `classes`, `results`, plus a device-only `meta`
  table (the mission `progress` table was dropped in DB v4). Backups never copy `meta` wholesale; since backup file v4
  (C03, 2026-12-22) only the validated official experiment session records
  in it travel (see below).
- DB schema versions: **1 → 2** (classes gain `missionIds: []` and
  `hintsEnabled: true` defaults) **→ 3** (restamp only; added 2026-12-19
  with the backup checksum) **→ 4** (2026-12-23: shipyard mission retired;
  `progress` table dropped, classes swap `missionIds` for `experimentIds`
  set to all six official investigations, mission-era `results` cleared).
  `SCHEMA_VERSION = 4`.
- Every record carries `schemaVersion`; the only write path (`putRecord`)
  stamps the current version.
- Autosave: official lab sessions save to `meta` as the learner works
  (see "Experiment session records" below). After the first meaningful
  save (class created, non-explore profile created) the app asks once for
  persistent storage
  (`navigator.storage.persist()`), recorded in `meta`.
- If IndexedDB is unavailable (possible on `file://`), boot reports
  `unavailable`: the app shows an alert on every screen ("…will be lost
  when you close this page. Export anything you need before you leave…")
  and the Data screen explains that backup/restore need saved data. Nothing
  is silently half-saved.

## The three file types (all `.rustcoast`, all JSON content)

The extension is a filename convention; parsers check content, never the
extension, so older `.json` backups still load. The `format` field — not
the filename — distinguishes the types, and each importer rejects the
other types.

### 1. Backup — `rust-coast-backup-YYYY-MM-DD.rustcoast`

`{ format: "rust-coast-backup", schemaVersion, exportedAt, settings?, checksum?, data }`

- `data.profiles[]`: `{id, nickname, classId|null, createdAt, schemaVersion}`
- `data.progress[]` (v1–v4 files only): retired shipyard mission records.
  Accepted structurally and **dropped** on import.
- `data.classes[]`: `{id, name, nicknames[], experimentIds[], hintsEnabled,
  createdAt, schemaVersion}`. v1–v4 files carry `missionIds` instead (only
  the retired `shipyard` id is accepted); they migrate to all six official
  `experimentIds`.
- `data.results[]`: `{id, classId, nickname, importedAt, payload, schemaVersion}`;
  `payload` is opaque (may be absent).
- `settings` (v3+, optional): `{renderTier}` — the display-quality
  preference at export time. Applied on restore; absent in older files.
- `data.experimentSessions[]` (v4+, optional): `{profileId, experimentId,
  checkpoint}` — one per official lab attempt (predictions, observations,
  explanation answers, phase/progress). Only the six official experiment
  IDs, only `explore` or a profile carried in the same backup, no duplicate
  keys, and every checkpoint must pass the domain's strict
  `fromSessionCheckpoint` check (a forged `complete` without the required
  evidence is rejected). Damaged sessions on the device are skipped on
  export, never invented. Legacy mission progress is never converted into
  a session.
- `data.fieldObservations[]` (v6+, optional): Field Scan notes, each a
  version 2 `FieldObservationRecord` (words, ticks, provenance, task link;
  `photo` and `classification` always `null`). Only `explore` or a profile
  carried in the same backup, at most one per learner and id, and each must
  pass the same `validFieldObservation` the store uses. Notes inside a
  pre-v6 file are rejected. No photo bytes or model results are ever
  carried.
- `checksum` (v3+, required): FNV-1a (canonical key-sorted JSON, the
  classpath shared with classroom files) over
  `{schemaVersion, exportedAt, data, settings?}`. **v1/v2 files have no
  checksum** and rely on structural validation only.
- Supported `schemaVersion`: **1–6** (`BACKUP_FILE_VERSION = 6`). Migration
  chain 1 → 2 → 3 → 4 → 5 → 6; the 3 → 4 step only restamps, so a migrated
  v1–v3 file has **no** `experimentSessions`. The 4 → 5 step drops mission
  progress, empties mission-era results and gives classes all six
  `experimentIds`. The 5 → 6 step only restamps, so a migrated v1–v5 file
  has **no** `fieldObservations`. Newer files are rejected with an "update
  the app" message; an older app reading a v6 file rejects it the same way.
- Restoring field notes: a v6 file **replaces** every field note on the
  device (replace, never merge, so restoring twice cannot add evidence);
  a v1–v5 file carries none, so the device's notes are **kept**.
- Restoring sessions: a v4+ file **replaces** every experiment session on
  the device with the file's sessions (the preview says how many). A
  v1–v3 file carries none, so the device's sessions are **kept** (the
  preview says so) — restoring an old backup never wipes lab work.
- Size cap: **10,000,000 characters**, checked before parsing.
- Restore: the file is fully parsed, structurally validated field-by-field,
  checksum-verified (re-verified again inside `restoreBackup`), and only
  then — after an explicit confirmation — replaces all three tables in one
  transaction. Corrupted, tampered, oversized or incompatible files cannot
  alter current data; a failed write rolls the transaction back.

### 2. Class pack — `rust-coast-class-<id>.rustcoast` (teacher → class devices)

`{ format: "rust-coast-class-pack", version: 2, data, checksum }`

- `data`: `{id, name, nicknames[1..60], experimentIds[1..6, unique,
  official, catalogue order], hintsEnabled, createdAt}` — exact key set
  enforced.
- `checksum`: FNV-1a over canonical `data`. Size cap **100,000 chars**.
- Errors distinguish `wrongType` / `newer` / `older` / `damaged`. Version 1
  packs (shipyard mission assignments) are rejected as `older`: the teacher
  makes a new pack. This was a deliberate clean break during the dev phase
  (no real classes existed).

### 3. Student results — `rust-coast-results-YYYY-MM-DD.rustcoast`

`{ format: "rust-coast-student-results", version: 2, data, checksum }`

- `data`: `{resultId, classId, nickname, exportedAt, experiments[]}` where
  each entry is `{experimentId, completed, predictionGrade,
  explanationAttempts, explanationFirstTryAll?, reflection?,
  predictionChoice?, ...}` summarising one official lab attempt — only
  assigned investigations are exported. Version 1 (mission) files are
  rejected as `older`.
- `checksum` and size cap as class packs. Import checks class membership,
  nickname, assignment (results for unassigned investigations are
  rejected) and duplicates before writing.

## Migration chains

- IndexedDB: 1 → 2 (class defaults) → 3 (restamp) → 4 (mission retired).
- Backup files: 1 → 2 → 3 → 4 → 5. The 2 → 3 step stamps records and computes the
  checksum over the migrated content (legacy files gain one in memory; the
  files on disk are never modified — "preserve old files" is literal).
- Fixtures: `backup.test.ts` carries hand-built v1 and v2 files shaped
  exactly as the old exporters wrote them; `migrations.test.ts` builds real
  v1 and v2 Dexie databases and upgrades them with the current code.

## Unresolved limitations (honest list)

- `checkpoint` and result `payload` are opaque `unknown` by design; the
  backup parser validates everything around them but not inside them. A
  tampered-but-well-formed checkpoint inside a v1/v2 backup would restore
  (v3 checksums catch it). Experiment session checkpoints are the
  exception: they are strictly validated (see above).
- FNV-1a checksums detect accidental changes (truncation, bit rot, wrong
  file); they are **not** signatures — anyone can recompute one. The
  classroom contracts say the same in code.
- A v1/v2 backup's checksum is computed after migration, so integrity for
  legacy files is structural only; there is no way to retroactively prove
  a legacy file untampered.
- `settings` carries only `renderTier`. Reduced motion is a media query,
  not a stored preference, so there is nothing else to carry today.
- The 10M-char backup cap is generous for a classroom device; a backup
  approaching it would come from results payloads, whose producers should
  keep them small.

## Experiment session records (added 2026-12-19; in backups since v4)

Experiment sessions (the pure domain in `src/sim/experiment.ts`, see
`docs/experiment-domain.md`) persist in the existing device-only `meta`
table under `experimentSession:<profileId>:<experimentId>` keys, holding a
versioned checkpoint envelope (`{version, experimentId, state}`, v5
current; v5 adds only optional fields, so v4 records and v4-era backups
load unchanged). No dedicated table (the Dexie schema is v4 since the
mission retirement). Since backup file v4 (C03)
these records travel inside `.rustcoast` backups as
`data.experimentSessions` (validated as described above), so moving a
backup to a new device restores in-progress and finished lab work in the
same learner scope. Other `meta` records stay device-only. Clear local
data still wipes them (it clears `meta`). Loading validates the checkpoint strictly and
migrates older checkpoints (v1 fixture to v3) to v5; a damaged checkpoint loads as a
fresh session flagged damaged.

## The portable single file on `file://` (`rust-coast.html`)

`npm run build` also produces `dist-single/rust-coast.html` — the whole app
in one self-contained HTML file (2,042,838 bytes ≈ 1.95 MB at audit time;
budget 5 MB). Scripts, styles and the three `.woff2` fonts are inlined;
there are no external chunks, images, workers or runtime requests to fetch
(verified in Chromium: the only request issued is the file itself).
It is **not** a progress file: `rust-coast.html` is the app, `.rustcoast`
files are data. The importers reject each other's format, so the two can
never be confused by accident — but keep them apart when copying to USB.

### Storage behaviour on `file://` — read this before promising persistence

- **Verified (Chromium 158, headless, fresh profile):** `localStorage` and
  the `rust-coast` IndexedDB work from `file://`; a completed lab's
  checkpoint survives reloads within the same browser profile.
  Service workers cannot register from `file://` (`SecurityError`); the
  landing page shows a "portable copy" readiness line in that case instead
  of promising an install that will never happen.
- **Not verified here:** Firefox and Safari on `file://` (no binaries in
  the audit environment). Some browsers block or partition `file://`
  storage, and every browser keeps `file://` data per browser/profile —
  progress saved in Chrome does not appear in Firefox, another profile, or
  another device.
- **Rule for teachers:** never promise automatic persistence from the
  portable file. If a browser blocks IndexedDB on `file://`, the app boots
  to its "unavailable" alert and saves nothing — export/import (below) is
  the reliable path in every browser.

### Exact transfer steps (USB / shared drive / LMS upload)

1. **Teacher creates the class** (hosted site or portable file):
   *Teacher workspace* → set a 4-digit PIN → *Create a class* (name +
   student nicknames) → *Save class pack file* (`*-class-*.rustcoast`).
   Copy that file plus `rust-coast.html` to each student device.
2. **Student starts:** open `rust-coast.html` (double-click, or USB drive)
   → *Student* → *Import a class pack* → choose the pack file → pick your
   nickname → *Start as this student*. Work in the town and labs
   exactly as hosted; no connection is needed at any point.
3. **Student hands results back:** *Student* page → *Save results file*
   (`rust-coast-results-*.rustcoast`) → return the file to the teacher.
   Results carry an `experiments` summary of each assigned official lab
   attempt for the teacher
   dashboard; they do not carry the full lab checkpoints. Full lab
   sessions travel only in personal backups (v4+).
   Since C09 (2026-12-23) each lab record may carry an additive
   `evidence: { met, required }` count from the canonical C04 validator,
   so the teacher table can say "Evidence missing: 2 of 8 checks done"
   (bench work not done) apart from wrong explanation answers. The file
   stays version 2: older files without the field still import (shown as
   "Not finished (older file without an evidence count)"), and a count that
   contradicts `completed` (a completed lab with checks missing) is refused.
   Results files never carry field notes, photos or model output.
4. **Teacher imports:** *Teacher workspace* (unlock with the PIN) →
   *Import a student results file* → check the preview → *Import results*.
   The class dashboard updates per student.
5. **Moving your own progress** (any browser/device, incl. portable →
   hosted): *Your data* → *Back up my data*. On the destination: open
   Rust Coast → *Your data* → *Restore from a file* → choose the backup →
   review the preview → *Replace my data*. Restore **replaces** all data
   on that device/browser after confirmation — it is not a merge.

### Audit record (2026-12-22)

Artifact copied alone to a fresh directory and opened via `file://` in
Chromium 158.0.8127.0 with all http(s) blocked: all 14 routes render
(home, explore, student, teacher, data, shipyard mission/notebook/
challenge, experiments 1–6; the mission and mission notebook routes were
retired on 2026-12-23 and now redirect to Explore); Experiment 5 completed in both renderers
(interactive presentation with WebGL; static presentation + flat town map
with WebGL unavailable and the 2d render tier forced); `.rustcoast`
backup/restore across fresh contexts; full within-file teacher exchange
(pack → student device context → results → teacher dashboard); zero
non-file requests and zero page errors throughout. Firefox/Safari
`file://` remain **not tested** — hence the manual-transfer rule above.

## Expedition task preference (C16, 2026-12-22)

Task status is never stored: `src/data/tasks.ts` projects it on demand from
lab sessions (C04 validator), confirmed Field Scan notes (below) and the
explore town's application decision. The only new
record is a suggestion preference in `meta` under `taskPreference:<scope>`
(`{version: 1, activeTaskId, skipped}`; unknown ids dropped, official
tasks cannot be skipped). It is not evidence, is not carried in backups or
result exports, and is cleared with local data. No Dexie schema change.
## Experiment 1 voyage (28 Dec 2026; in backups since v7)

Game progress and the best score live in `meta` under `voyage:<profileId>`,
one record per learner, checked by `validVoyageRecord` on load and import.
Lab evidence is not stored here: it stays in the experiment session.
The record keeps the ship's log (up to 220 characters a look) and the protections
watched; records from before these existed load with both empty. The log is also
saved as the session's `reflection`.
Backups v7 carry `data.voyages[]`. A v7 file replaces the voyages on the
device; a v1–v6 file has none and leaves them as they are. Voyages are never
in class packs or teacher results.

## Experiment 2 foundry (28 Dec 2026; in backups since v8)

Kept like the voyage: `meta` under `foundry:<profileId>`, checked by
`validFoundryRecord`. Backups v8 carry `data.foundries[]`; a v1–v7 file has none
and leaves them as they are. The six trials, the rankings tried, the answers and
the log go to the ordinary experiment session.

## Field Scan notes (A15, 2026-12-23; in backups since v6, C08)

Field Scan writes one confirmed `FieldObservationRecord` per note to `meta`
under `fieldObservation:<scope>:<id>` (no Dexie schema change). Records are
version 2 (`src/tasks/fieldObservation.ts`); A15's version 1 records upgrade
on load (they never held a photo). A note counts only under its own key and
scope; saving the same id again replaces it. Task status projects from
confirmed notes in the learner's own scope; field tasks never change the six.

Two typed slots are reserved and locked to `null`:
- `photo` — a future, explicitly consented local photo attachment
  (JPEG/WebP, ≤ 600 KB, ≤ 1600 px, metadata stripped, consent time, per-photo
  backup choice). Off until `FIELD_PHOTO_ATTACHMENTS_ENABLED`; photo bytes
  would live in their own store, never in the record.
- `classification` — a future offline model result (model id and version,
  suggested label or abstention, confidence, uncertainty, and the learner's
  own response and label). Off until `FIELD_CLASSIFICATION_ENABLED`, which
  needs a trained, independently validated model pack. Until then any record
  carrying either slot is refused, on save and on import.

## Experiment 3 electrical bay (29 Dec 2026; in backups since v9)

Kept like the foundry: `meta` under `bay:<profileId>`, checked by
`validBayRecord`. Backups v9 carry `data.bays[]`; a v1–v8 file has none
and restoring one keeps this device's game. Rewards only, never lab evidence.

## Experiment 4 market (29 Dec 2026; in backups since v10)

Kept like the other games: `meta` under `market:<profileId>`, checked by
`validMarketRecord`. Backups v10 carry `data.markets[]`; a v1–v9 file has
none and restoring one keeps this device's game. Rewards only, never lab evidence.

## Experiment 5 studio (29 Dec 2026; in backups since v11)

Kept like the other games: `meta` under `studio:<profileId>`, checked by
`validStudioRecord`. Backups v11 carry `data.studios[]`; a v1–v10 file has
none and restoring one keeps this device's game. Rewards only, never lab evidence.

## Experiment 6 plating floor (29 Dec 2026; in backups since v12)

Kept like the other games: `meta` under `plating:<profileId>`, checked by
`validPlatingRecord`. Backups v12 carry `data.platings[]`; a v1–v11 file has
none and restoring one keeps this device's game. Rewards only, never lab evidence.
