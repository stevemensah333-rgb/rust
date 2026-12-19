# Storage, backup and file formats

Documented from source (`src/data/`, `src/classroom/`, `src/mission/saver.ts`),
2026-12-19. Nothing here is sent anywhere: storage is local to the device.

## On-device storage

- Backend: IndexedDB via Dexie, database `rust-coast` (`src/data/db.ts`).
- Tables: `profiles`, `progress`, `classes`, `results`, plus a device-only
  `meta` table that is **never** included in backups.
- DB schema versions: **1 → 2** (classes gain `missionIds: []` and
  `hintsEnabled: true` defaults) **→ 3** (restamp only; no field changes,
  added 2026-12-19 with the backup checksum). `SCHEMA_VERSION = 3`.
- Every record carries `schemaVersion`; the only write path (`putRecord`)
  stamps the current version.
- Autosave: mission state saves through `createMissionSaver` — immediately
  for non-dial changes, throttled to 500 ms for dial-only changes, and
  **flushed on `pagehide` and unmount**, so reloads do not lose progress.
  After the first meaningful save (class created, non-explore profile
  created, mission solved) the app asks once for persistent storage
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
- `data.progress[]`: `{id, profileId, missionId, status, stars, checkpoint,
  predictions[{questionId, correct, answer?}], updatedAt, schemaVersion}`;
  `checkpoint` is opaque mission state (may be absent — JSON drops
  `undefined`, and the parser accepts that).
- `data.classes[]`: `{id, name, nicknames[], missionIds[], hintsEnabled,
  createdAt, schemaVersion}` (v1 files lack the middle two; migrated to
  `[]` / `true`).
- `data.results[]`: `{id, classId, nickname, importedAt, payload, schemaVersion}`;
  `payload` is opaque (may be absent).
- `settings` (v3+, optional): `{renderTier}` — the display-quality
  preference at export time. Applied on restore; absent in older files.
- `checksum` (v3+, required): FNV-1a (canonical key-sorted JSON, the
  classpath shared with classroom files) over
  `{schemaVersion, exportedAt, data, settings?}`. **v1/v2 files have no
  checksum** and rely on structural validation only.
- Supported `schemaVersion`: **1–3**. Newer files are rejected with an
  "update the app" message; an older app reading a v3 file rejects it the
  same way (graceful both directions).
- Size cap: **10,000,000 characters**, checked before parsing.
- Restore: the file is fully parsed, structurally validated field-by-field,
  checksum-verified (re-verified again inside `restoreBackup`), and only
  then — after an explicit confirmation — replaces all four tables in one
  transaction. Corrupted, tampered, oversized or incompatible files cannot
  alter current data; a failed write rolls the transaction back.

### 2. Class pack — `rust-coast-class-<id>.rustcoast` (teacher → class devices)

`{ format: "rust-coast-class-pack", version: 1, data, checksum }`

- `data`: `{id, name, nicknames[1..60], missionIds[1..n, unique, playable],
  hintsEnabled, createdAt}` — exact key set enforced.
- `checksum`: FNV-1a over canonical `data`. Size cap **100,000 chars**.
- Errors distinguish `wrongType` / `newer` / `damaged`.
- Unchanged by the v3 backup change: already checksummed and capped, so
  the format version stays 1.

### 3. Student results — `rust-coast-results-YYYY-MM-DD.rustcoast`

`{ format: "rust-coast-student-results", version: 1, data, checksum }`

- `data`: `{resultId, classId, nickname, exportedAt, missions[]}` where each
  mission is `{missionId, status, stars, predictions[{questionId, correct,
  answer?}]}` — exact key sets enforced, predictions limited to each
  mission's own question.
- `checksum` and size cap as class packs. Import checks class membership,
  nickname, assignment coverage and duplicates before writing.

## Migration chains

- IndexedDB: 1 → 2 (class defaults) → 3 (restamp).
- Backup files: 1 → 2 → 3. The 2 → 3 step stamps records and computes the
  checksum over the migrated content (legacy files gain one in memory; the
  files on disk are never modified — "preserve old files" is literal).
- Fixtures: `backup.test.ts` carries hand-built v1 and v2 files shaped
  exactly as the old exporters wrote them; `migrations.test.ts` builds real
  v1 and v2 Dexie databases and upgrades them with the current code.

## Unresolved limitations (honest list)

- `checkpoint` and result `payload` are opaque `unknown` by design; the
  backup parser validates everything around them but not inside them. A
  tampered-but-well-formed checkpoint inside a v1/v2 backup would restore
  (v3 checksums catch it). Mission loading tolerates unknown checkpoint
  shapes by restarting the step, but the backup layer cannot prove a
  checkpoint is sane.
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

## Experiment session records (device-local, added 2026-12-19)

Experiment sessions (the pure domain in `src/sim/experiment.ts`, see
`docs/experiment-domain.md`) persist in the existing device-only `meta`
table under `experimentSession:<profileId>:<experimentId>` keys, holding a
versioned checkpoint envelope (`{version, experimentId, state}`, v2
current). This is a deliberate deviation from the backup-carried tables:
sessions are working state, **not** part of `.rustcoast` backups, so the
Dexie schema stays at v3 and the backup format stays at v3. Consequences:
a backup restored on a new device restores mission progress but not
in-progress experiment sessions; on the same device sessions survive a
restore (`meta` is untouched by restore) and are wiped by Clear local
data (which clears `meta`). Loading validates the checkpoint strictly and
migrates v1 fixture checkpoints to v2; a damaged checkpoint loads as a
fresh session flagged damaged, mirroring mission loading.
