# Rust Coast — teacher guide

*Everything here works offline and on a shared classroom device. No
accounts, no cloud, no student data leaves the device except in files
you or your students deliberately carry across.*

## 1. Choose how your class runs the app

**Option A — installable web app (PWA).** Host the build on any
static host (the project deployment is at
https://rust-sepia.vercel.app/), or serve the built `dist/` folder
from a school server/USB-hosted preview. Learners open it **once
while online**: the landing page shows "Preparing your offline copy"
and then "This copy is ready to open offline." After that, lessons
run with no connection. On iPad/iPhone, use "Add to Home Screen" —
Safari otherwise clears non-installed site storage after about a
week without use.

**Option B — one USB file.** `rust-coast.html` (about 1.7 MB, with
everything embedded, fonts included; the landing page also offers it
as "Download the portable app file") opens from a USB stick or shared drive in
Chrome/Edge with no server and no connection. Caveat: some browsers
will not keep storage for `file://` pages. The app probes storage
and warns if it is unavailable; treat the USB build as transport and
use `.rustcoast` backups (Section 6) to move progress reliably.

Under the hood both options are the same app; the file build simply
has no service worker.

## 2. First setup (teacher device, ≈10 minutes)

1. Open **Teacher**. Set a 4-digit local PIN. Honest scope: this only
   keeps students out of teacher tools on a shared device — it is
   **not** account security and does not protect data from anyone who
   can use the device. The setup screen says so too.
2. **Create a class:** a name, student nicknames or initials (no real
   names needed; nicknames are what results files carry), the
   investigations you assign, and hints on or off. Learners can open
   all six labs either way.
3. **Save class pack file** and carry it to student devices by your
   normal method (USB, LMS, shared drive). ≈300 bytes.

## 3. Student workflow

1. The student opens the app → **Notebook** → *Import a class pack*.
   The app shows the class name, number of names and assignments, then
   asks before loading anything.
2. Choose their nickname/initials once. Their profile is separate
   from the anonymous "Explore" profile; progress autosaves on the
   device and resumes after reloads, offline included.
3. **Explore** (the town map) shows one current objective and one
   button to start or continue it. **Tasks** lists all six official
   investigations, the assigned ones first, plus optional field tasks.
   Every route opens the same saved attempt. In each lab: set up →
   predict → run → record what you saw in their own words → explain.
   A lab is complete only when every condition and checkpoint the
   official procedure needs has evidence. Earlier trials stay frozen
   for comparison.
4. **Field Scan** (optional): field tasks done by writing a
   description, or by choosing a labelled curated example if the
   learner cannot go out. Safety comes first: look only at safe,
   reachable things and never touch rusty or sharp edges. A photo is
   optional (in-page camera or a chosen file), stays on screen only and
   is never saved. Field notes never change the investigation count and
   are not in results files. An optional rust checker is a preview,
   off by default: it appears only after someone turns it on in Your
   data, then downloads (13.5 MB) when a learner taps Download. It
   gives one of three plain lines with no score, saves nothing, and is
   a classroom prototype, not an inspection or safety check.
5. When done, **Save results file** in the Notebook (a few hundred
   bytes) and hand it back by the same file route.

## 4. The six labs at a glance

| Lab | Core idea | Lesson time* |
|---|---|---|
| 1 Corrosion Exposure | ACME cell; conditions change corrosion | 45–60 min |
| 2 Mr. Copper and Miss Sulfate | Displacement; activity vs passivation | 45–60 min |
| 3 Fruit Juice Objective | Two-metal cells; pd vs copper; sacrificial anodes | 45–60 min |
| 4 Poly Coat | Aluminium oxide film vs polymer liner; environment matters | 45–60 min |
| 5 Quick Silver | Electrochemical tarnish reduction; controls break the path | 30–45 min |
| 6 Silver Pennies | Driven electroplating; polarity decides | 45–60 min |

\*Planning estimates from the lesson plans, not yet human-measured.
Printable lesson handouts (objectives, sequence, misconceptions,
discussion prompts, safety notes, model limits) live in the teacher
workspace per lab — print them before the lesson; students never
need the app open to follow along.

## 5. Assessment — what the dashboard shows

Importing a results file is previewed, checked, then merged. The same
file imported again is reported as a duplicate, and the dashboard keeps
each student's **latest** file per investigation. Per student and
investigation you see:

- status: not started, started or complete;
- how many evidence checks are done (for Experiment 1, result files
  exported before the 15–20-minute note update read "of 12" and later ones
  read "of 16"; a record exported again now reads "of 16", with notes from
  before the update counted as met; completed and mastered mean the same in
  both);
- first-try predictions and explanations;
- missed explanation items and the learner's optional reflection;
- a **What to follow up** column, which separates missing evidence
  from wrong answers.

Class patterns name the idea to revisit. Each lab preview has a
teachers-only answer key. This is formative evidence for reteaching,
never a grade. Field notes stay on the learner's device and are not
part of these reports.

## 6. Backups (.rustcoast)

- **Progress backup:** Your data → *Back up my data* downloads one
  `.rustcoast` file. It holds all profiles, classes, results, lab work
  and field notes (words only) on the device. Photos are never in it.
  Older `.rustcoast` files still load.
  Restore (same screen or landing "Load saved progress") previews
  counts and profile names, then asks before replacing anything.
  Files are integrity-checksummed (FNV-1a): that catches corruption
  and accidental edits — it is not proof of who created a file, so
  only load backups you trust the source of.
- **Do not confuse the three files:** the portable app HTML (runs
  the app), the `.rustcoast` backup (your progress), and class
  pack/results files (exchange between teacher and students).

## 7. Classroom practicalities & troubleshooting

- **Offline:** after first load everything works offline, including
  full lab completion and exports. Updates arrive as a prompt when a
  new build is deployed — accept when convenient.
- **Shared devices:** separate student profiles by nickname; the PIN
  re-locks teacher tools per tab/session. "Clear local data" (Your
  data) wipes the device clean between classes — it asks first.
- **"Storage unavailable" warning:** the browser won't keep data
  (common on `file://`). Lesson still runs; teach students to export
  `.rustcoast` at the end, or switch to the installed PWA.
- **Import rejected:** wrong/corrupt file, outdated version (update
  the app), or a result for a different class/nickname — the message
  says which. Nothing is partially imported.
- **Weak hardware:** benches work fully in 2D. The 3D views are
  optional and fall back automatically. One display setting in Your
  data (2D, Lite 3D, Standard, High) covers the labs, town and start
  page. Reduced motion is respected.
- **Safety:** all hazardous comparisons are virtual. The app gives
  no procedures, concentrations or quantities for any real
  demonstration; any physical analogue needs your institution's risk
  assessment and supervision (see lesson-plan safety notes).

## 8. Where to go deeper

Design and evidence pack: `docs/submission/00-index-and-evidence.md`
(requirements checklist, reproducible build, test evidence,
limitations). Human playtest script: `docs/playtest-script.md`.
