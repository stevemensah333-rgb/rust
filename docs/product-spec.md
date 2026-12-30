# Rust Coast product specification

**Status:** canonical product specification, 24 December 2026.

This document replaces three earlier documents, now in `docs/archive/`:

- the [V3.1 project proposal](archive/Rust_Coast_V2_Project_Proposal.md)
  (V3.1 content under its old file name);
- the [V3.1 game-first refinement playbook](archive/Rust_Coast_V3_Refinement_Playbook.md)
  (prompts C01–C16 and A01–A19, all run by 23 December 2026);
- the [Field Scan and Ama playbook](archive/Rust_Coast_Field_Scan_and_Ama_Playbook.md)
  (dataset register, training, validation and prompts).

It also holds the product rules that used to be repeated in AGENTS.md and
CLAUDE.md, and the owner decisions recorded in `docs/progress.md` and the
V3.2 plan. Development rules (non-negotiables, stack, workflow) live in
[AGENTS.md](../AGENTS.md). How the code is organised is in
[architecture.md](architecture.md).

If a task conflicts with this specification, or needs a material product
decision it does not cover, stop and ask the owner. Do not guess.

The original 13 December design
([archive](archive/superpowers/specs/2026-12-13-rust-coast-design.md)) is
historical. Where it conflicts with this document, this document wins.

---


> **Branch `v3` (30 December 2026).** The six labs open as games, and the lab
> bench described below (2D and 3D benches, Ama inside labs, career cards
> after a lab, Break the ACME) is removed. Exp1's protection decision is in
> its game instead of the pier decision page. The science, evidence and
> completion rules are unchanged. See AGENTS.md, "The six games and the
> summer ending".

## 1. What Rust Coast is

An interactive field notebook for corrosion science. A learner becomes a
coastal investigator, works from a central expedition hub, runs the six
official cKit experiments, observes real corrosion, and builds a notebook
through play. The town and the experiments are one game, not two curricula.

| Part | One job |
|---|---|
| Landing | Set the scene; start or continue; direct experiment access; teacher entry; save and load progress files |
| Expedition hub (town) | The game's home: one active objective, the six places, progress, resume |
| Tasks | Official investigations, optional field tasks and optional application decisions; one evidence-derived record |
| Lab | Discover through apparatus-first play; one canonical state and evidence record per attempt |
| Field Scan | Bring real observations into the learning loop; manual first; an optional rust checker (educational prototype) only through the release control in §9.2 |
| Notebook | Predictions, observations, results, explanations, field notes and reflections |
| Ama | Short, on-request, contextual hints from fixed rules |
| Teacher | Assign, inspect and assess the same official investigations through local file exchange |

It is **not**: a dossier or textbook with pictures, a set of unrelated
minigames, a city builder, a corrosion diagnosis tool, or a cloud chatbot.

**Audience.** Secondary-school learners (about 13–18) and their teachers;
usable by curious independent learners. Learners predict, control
variables, observe, explain corrosion and protection, tell model output
from real measurement, and apply evidence to new situations.

**Platform.** Keep the existing React/TypeScript/Vite app, the offline PWA
and the portable single HTML file. Do not rebuild from scratch. 3D is a
presentation layer, never a prerequisite for learning.

## 2. Competition requirements

Source: the Digital cKit Challenge team contest kit (private; never
committed) and the contest's starter repository instructions (archived at
[archive/hackathon-starter-README.md](archive/hackathon-starter-README.md)).

| Requirement | Response | Gate |
|---|---|---|
| Gamified browser prototype | Expedition hub, labs, notebook, Field Scan | Required |
| At least three official cKit experiments | All six built; 3, 1, 4 were the required first three | Required |
| Teacher module | Lesson plans, dashboard, assessment, local class and results exchange | Required |
| Accessibility and feasibility | Offline, low-spec modes, keyboard and touch, readable science | Required quality gate |
| Submission documents | One-page summary, teacher guide, design documentation, using the kit templates | Required |
| Source code | On `main` of the official team repository at the deadline | Required |
| Demo video | Optional, at most three minutes, link in `docs/demo-video.md` | Bonus, only after core |
| Team eligibility | 2–4 registered, eligible AMPP student members | Owner to confirm |
| Deadline | 4 January 2027, 23:59 UTC (same time in Ghana); the repository becomes read-only | Confirm on the portal |

Build rules judges use: from a fresh clone, `npm ci` then `npm run build`
must both succeed. With no server, the app must be in `dist/` with an
`index.html`, and there must be no `start` script.

Judging priorities: educational value, engagement, feasibility,
accessibility, creativity, cost-effectiveness. Bonus credit is
discretionary and capped; corrosion identification by photo may earn up to
20 points. No points are assumed. Before public sharing or submission,
check the participant agreement and portal rules on pre-existing work, AI
use, disclosure, asset rights and public deployment.

## 3. Learning loop and entry routes

Core loop: enter the hub → accept or resume one clear objective → meet a
question through the town or a field observation → predict → use the
apparatus → observe and record the required evidence → discover, explain,
check → optionally apply the finding → return to the hub with a new
notebook entry.

- One primary objective at a time. Explanations appear at the moment of
  discovery. Equipment labels, safety and essential instructions stay
  available.
- Three equal ways into a lab: a town place, the direct catalogue or a
  teacher assignment, and a Field Scan suggestion. All resolve to the same
  stable official experiment ID and the same current attempt for the active
  learner or class scope.
- Resume by default; a new attempt only when the learner asks. The route
  of arrival only decides where "back" goes, never the attempt or its
  completion.
- No duplicate labs, assessments, stars or progress systems. Direct access
  is always available, with no story gate. Independent ("explore") and
  class learners stay separate.

## 4. World and location registry

A fictional, miniature West African coastal town informed by Ghana's
coast, not a real site. Six canonical places, in official order:

| Stop | Place | Official investigation (stable ID) | Context question |
|---|---|---|---|
| 1 | Harbour | Exp1 Corrosion Exposure (`corrosion-exposure`); contextual title The Rusting Pier | Why does steel deteriorate differently in different environments? |
| 2 | Materials workshop | Exp2 Mr. Copper and Miss Sulfate (`mr-copper-miss-sulfate`) | What happens when metals and solutions interact? |
| 3 | Shipyard | Exp3 Fruit Juice Objective (`fruit-juice-objective`) | How can an electrochemical cell help explain corrosion protection? |
| 4 | Market | Exp4 Poly Coat (`poly-coat`) | How do coatings and conditions influence corrosion? |
| 5 | Restoration studio | Exp5 Quick Silver (`quick-silver`) | How can surface tarnish be addressed? |
| 6 | Plating facility | Exp6 Silver Pennies (`silver-pennies`) | How can a metal surface be modified? |

- These are contextual links, not substitutes for the official procedure.
- The Rusting Pier is the story for Exp1, not a new mission or ID.
- Bridge, pipeline and pier may appear as scenery. They are never separate
  missions, "coming soon" destinations or progress tracks.
- The fruit cell is a teaching analogy. Its numbers are never ship or
  seawater measurements.
- Town feedback may show a sensible protection decision. It never
  magically reverses corrosion or implies a real structure is safe.
- The pre-cKit shipyard, bridge and pipeline missions were retired on
  23 December 2026 (owner approved a clean break: no real learners or
  teachers yet). Their routes redirect to the hub. The optional shipyard
  application decision was kept.

## 5. Expedition hub, tasks and progression

### 5.1 Hub

The student Start/Continue action opens the town as the game's home: the
map in the centre, one active objective with a resume action, official
progress ("2 of 6 investigations"), and quick access to Tasks, Field Scan
and the Notebook. A direct list of all six experiments and teacher
assignments is always reachable without the map. "Central" means shared
local experience, not a server.

### 5.2 Tasks

Tasks are a projection of canonical evidence, not a second score store.

| Category | Behaviour | Evidence and completion |
|---|---|---|
| Official investigations | One per experiment; shows the active attempt and the next required action | Only `evaluateCompletion` (the canonical lab validator). Only these change 6/6 |
| Field tasks (optional) | Observe visible corrosion; find a protective coating; compare coated and uncoated objects | A learner-confirmed field note, or a clearly labelled curated example. No camera or model needed |
| Application decisions (optional) | Use the lab's evidence to justify a fictional protection decision | Linked to the same experiment. Never certifies a real structure; never completes the lab |

Rules:
- Stable typed task IDs, learner/class scope, evidence references, and
  deterministic, idempotent predicates. Opening, saving or importing twice
  never adds progress.
- The active objective is a stored preference, not evidence.
- No lives, streaks, timers, leaderboards, currencies or locked
  experiments. Any optional task can be skipped; an assigned lab can start
  at once.
- Never auto-award old or unverified work.
- Field tasks: safely accessible objects only. No touching unsafe
  materials or structures, no trespassing, no unsupervised physical
  experiments. Distinguish the provenance of evidence: real observation,
  manual description, curated example, virtual lab.

### 5.3 Route, marks, ranks and achievements (V3.2)

Detailed rules: [progression-rules.md](progression-rules.md). Owner rulings
of 23 December 2026:

1. **Map-only soft lock.** On the town route a stop is Locked until the
   previous stop (official order 1→6) is completed. A locked pin stays
   visible, focusable and selectable; its panel says to finish the
   previous stop and offers a link to the same canonical attempt. Tasks,
   the catalogue, the landing list, teacher links, class-assigned labs and
   Field Scan links are never gated. A stop already in progress or
   completed is never shown Locked, and there is no cascade. In class
   scope every lab in the class's `experimentIds` is Available.
2. **Two marks, not three stars.** *Completed* (official validator) and
   *Applied in town* (only for labs with a linked application decision:
   Exp1 pier and Exp3 shipyard). Route state
   *Mastered* = Completed and, where the lab has an application, Applied.
   The canonical first-try `mastered` flag stays for teachers only and is
   never used for student marks, route state, ranks or achievements.
3. **Exp1 pier protection decision** (V3.2 Task 7, built 24 Dec): an
   optional, qualitative application that reuses sources already cited for
   Exp1 and the shipyard decision, marked "needs educator review". It opens
   after Exp1 is completed (and, by the owner's "gate both" ruling of
   24 Dec, the shipyard decision opens after Exp3; saved decisions stay
   valid and visible); coat, galvanise and zinc anodes are each
   accepted with the right reason, and no plan is called best for every
   pier (science-sources.md "Town challenge (pier)").
4. **Backup v7, per learner.** Application records are per learner
   (explore and class profiles) and travel in `.rustcoast` file version 7;
   versions 1–6 still import.

Controller rulings in the same plan: ranks are Coastal Observer → Junior
Investigator → Harbour Detective → Materials Explorer → Coast Guardian →
Master of the Coast, from the official completed count. Achievements never
penalise wrong first answers, wrong predictions, hints or extra attempts.
Field Researcher counts the learner's own confirmed note (`field-manual` or
`field-photo`), not a curated example.

Everything here is a pure function of existing evidence. Nothing is
stored except an "achievements already announced" UI preference per scope,
which is not evidence, not backed up and not in teacher results. Teacher
results and the dashboard cover the six labs only and carry no V3.2 data.

**Visual town restoration** (V3.2 Task 8, G06, built 24 Dec): the town's
look is a pure function of the learner's evidence, recomputed on every
load and never stored (`townVisualState` in `src/town/restoration.ts`).
The pier is rusty, painted, galvanised or fitted with zinc anodes, from
the plan that completed the pier decision; the shipyard shows its zinc
anodes only after the shipyard decision; the materials workshop shows a
sample display after Exp2; the market shows a coating demo stall after
Exp4. A done decision keeps its winning plan when a later check does not
fit (owner ruling, 24 Dec 2026), so the town never draws a wrong plan. The 3D
town and the illustrated map draw the same variants, the selected place
names the change in words, and a caption says the town is a model and
does not show a real structure. Rules: progression-rules.md "Town
restoration".

Planned but not built (V3.2 plan,
[superpowers/plans/2026-12-23-v3.2-progression.md](superpowers/plans/2026-12-23-v3.2-progression.md)):
Task 11 integration test, Task 12 final journey QA.

## 6. Lab gameplay

Stages, adapted to each cKit procedure (not a forced universal wizard):
short briefing → prepare → predict → perform and observe → record → reveal
and explain → brief check → optionally apply → return to the hub.

- One clear primary action per state; apparatus visible; short actionable
  text; progress derived from required evidence.
- Learners can review earlier evidence, ask for help and return to
  unfinished observations without losing state. No forced resets.
- **No spoilers.** Never show expected outcomes, the reference activity
  order or answer-key explanations before the matching prediction or
  observation. Real results appear only after the matching trial.
  Answer-revealing source panels are hidden by default; references and
  methodology are available on request and in the teacher view.
- Do not remove scientific content just to cut reading load.
- **Questions** come from a reviewed bank: a short check covering the
  required objectives, not a compulsory long test. Extra questions are for
  optional practice or teacher use. Shuffle options by stable answer ID,
  never by position.
- Never complete a trial from visiting a stage. Missing required
  conditions, checkpoints or assessment prevent completion.
- Distinguish attempted, completed and mastered. Teacher views show
  first-try mastered; learner views show it as plain completed (owner,
  24 Dec 2026). Both use the same canonical evidence.
- Simulated time is always marked as simulated. Distinguish unavailable,
  not observed, zero and failed measurement. Undo only where scientifically
  valid. Autosave; confirm before reset.
- Open-text reflections are never graded by AI.
- Teammate ideas (Atomic Zoom, the dance analogy, a 40-question bank) are
  candidate content for educator review, not authority over the official
  sources.

## 7. The six official experiments

These are six distinct investigations, not six skins of one game. The cKit
handouts and teacher guide define the science. The labs are virtual
simulations with qualitative outcomes and, where the guide gives them,
example values. They model observable relationships, not real kinetics or
concentrations. Any extension is labelled as an extension.

Each lab has an objective, prediction, controls and apparatus, recorded
evidence, explanation, a short assessment, a teacher lesson plan and an
accessible 2D mode. Exact requirements, example observations, values and
their sources are data in `src/content/experimentDefs.ts`,
`src/content/simulation.ts` and `src/content/lessonPlans.ts`, traced in
[science-sources.md](science-sources.md). Do not copy kit text into the
repository; cite guide page ranges only.

**Completion (C04, 22 December 2026).** Each definition's `completion`
rule lists the required evidence; `evaluateCompletion` is the only
validator, used by the lab, the hub, tasks, teacher results and backups.
Status: not started / attempted / completed / mastered (mastered =
completed with every explanation item right first time; teacher-only).

| Exp | Required for completion | Optional |
|---|---|---|
| 1 | Four liquids (water, salt water, hydrogen peroxide, hydrogen peroxide + salt); for each, a learner note at the initial and 5-minute looks, the guide observation at 15–20 minutes, and (rules version 2, new trials only) a learner note at 15–20 minutes written before the guide example | 24-hour look |
| 2 | Mg, Al, Zn, Fe, Sn, Pb in the blue solution: a reading and a learner note each | — |
| 3 | Copper paired with Mg, Al, Zn, Fe, Sn, Pb (clips on), plus the glass control | — |
| 4 | Six solutions (lined or bare can strip) | Damaged-liner sample (model extension) |
| 5 | Contact arrangement (soak ≥ 1 simulated minute) with a note, and the non-contact control | Dry pair |
| 6 | Correct wiring (≥ 1 simulated minute) with a note | Reversed wiring, no power |

### Experiment 1: Corrosion Exposure (harbour, The Rusting Pier)

- cKit Exp. 1; teacher guide pp. 3–8. Curriculum: HS-PS1-5, HS-PS1-6.
- Four cups of steel wool, same conditions except the liquid: water, salt
  water, hydrogen peroxide, and "Hydrogen peroxide + salt" (cup 4's name,
  owner ruling 23 Dec). Cup 1 is the control. Learners mix the four cups,
  predict once, move one clock and compare the cups side by side; saving
  records four ordinary trials, so the evidence rules, save format and
  teacher results are the same as on the one-cup bench, which is still
  available while mixing.
- The guide says: initial observations, then after 5 minutes and after
  15 or 20 minutes; overnight is optional (owner finding from the kit,
  22 Dec). The guide prints example observations only for 15–20 minutes
  and 24 hours. So the initial and 5-minute looks are the learner's own
  notes ("I saw this / Not sure / I could not tell"), and the bench shows
  "no guide picture" for them. Never invent a reading or a temperature.
- **15–20-minute note (completion rules version 2, owner ruling 23 Dec,
  built 24 Dec).** Every new trial needs a learner note at the 15–20-minute
  look (cKit Exp. 1 student question 1). Observe before reveal: the guide
  example for a cup appears only after its note (or "I could not tell") and
  "Show the guide example", which locks the note. Trials saved before the
  change keep the version 1 rule: completed and mastered work stays so,
  and nothing new is awarded. Notes on past looks are read-only. Details:
  [experiment-domain.md](experiment-domain.md).
- The 24-hour look is optional unless a reviewed digital curriculum says
  otherwise. Optional evidence is shown as optional.
- The observations reproduce the guide's pattern, not fixed outcomes for
  every real sample. No mass-loss percentages; the virtual clock is not a
  real-world forecast.
- Explanation: the four corrosion-cell parts (anode, cathode, metallic
  path, electrolyte). Peroxide can make oxygen bubbles; not every bubble is
  hydrogen. Distinguish what is seen from the explanation.
- Atomic Zoom: optional, after the observations, as a reviewed static
  explanation (C06). Animation was cut to protect budgets.
- **Break the ACME:** optional practice after the explanation. Its cases
  are made-up practice, not results or AMPP material, and still need
  educator review.
- Application: a fictional protection choice for a steel fitting. Not a
  maintenance prescription.
- Pier decision (optional, after completion; V3.2 Task 7): protect the
  Rusting Pier's steel legs in the sea. Coat, galvanise and zinc anodes are
  each accepted with the right reason; zinc anodes cannot protect the splash
  zone; hosing with seawater is the distractor. Adds the Applied in town
  mark; never changes completion. Needs educator review.
- Open for educator review (science-sources.md §7): cup 4's name and its
  15–20-minute drawing, and the 24-hour prediction wording.

### Experiment 2: Mr. Copper and Miss Sulfate (materials workshop)

- cKit Exp. 2; teacher guide pp. 9–16. Curriculum: HS-PS1-1, HS-PS1-2.
- A mystery blue solution: Ama briefing, sample preparation, prediction,
  six observations (including "no clear change"), then the learner ranks
  by consistent observed criteria. Only after that is the solution named
  as copper sulfate and the reference order shown.
- Reference activity order for this activity: Mg → Al → Zn → Fe → Sn → Pb
  → Cu. It is not a marine galvanic series.
- Aluminium starts late because of its oxide film (passivation). Iron gets
  a reddish copper deposit, which is not rust.
- **Tin and lead in either order (owner decision, 23 Dec).** The guide
  says tin and lead are hard to tell apart in the experiment, so the
  ranking accepts them in either order. Everything else, including
  aluminium second despite its delay, is still required. After answering,
  learners see the cKit reference order and that the guide lists tin first.
- The reference-order panel appears only after the learner has tried the
  ranking question.
- Optional dance-story analogy after discovery; not a minigame and no
  "attractiveness" score.
- No practical mixing recipe.

### Experiment 3: Fruit Juice Objective (shipyard)

- cKit Exp. 3; teacher guide pp. 17–22. Curriculum: HS-PS1-1, HS-PS1-2,
  HS-PS3-3. The first lab built (it reused earlier galvanic work).
- A simulated orange electrolyte, six metals each paired with copper,
  leads, a meter and a glass control.
- Readings are the guide's illustrative examples for this cell
  (`docs/science-sources.md` §1), not standard electrode potentials,
  seawater voltages or measurements of a real device.
- Black lead on the more active metal, red on copper. Reversing the leads
  reverses the sign. A disconnected circuit shows a clear disconnected
  state, not a number. The glass control gives no meaningful reading.
- A high-impedance meter shows open-circuit voltage, not a sustained
  current. Distinguish voltage from current.
- Series-cell and LED extensions are not modelled. If ever added, they are
  labelled extensions and never delay the core.
- Application: the shipyard sacrificial-anode decision, opening after Exp3
  is completed (owner ruling, 24 Dec). It needs
  electrical contact and a shared electrolyte, uses its own seawater
  ordering, and never reuses fruit-cell numbers for ships.

### Experiment 4: Poly Coat (market)

- cKit Exp. 4; teacher guide pp. 23–28. Curriculum: HS-PS1-2.
- Soda-can aluminium with liner and outer surface in six virtual
  environments: water, cola, vinegar, strong acid, strong base, copper
  sulfate with salt.
- Strong acid and strong base react vigorously and can leave the polymer
  liner behind. Hydrogen can be produced, so this is virtual only.
- Keep the natural aluminium oxide film separate from the applied polymer
  coating. Copper deposition is labelled as copper.
- No quantities, concentrations or handling steps. The damaged-liner
  sample is a labelled model extension and does not count.
- Teachers check that learners do not equate corrosion with rust or assume
  pH alone decides every outcome.

### Experiment 5: Quick Silver (restoration studio)

- cKit Exp. 5; teacher guide pp. 29–32. Curriculum: HS-PS1-2.
- Tarnished silver, an aluminium contact and a warm virtual electrolyte.
  Compare contact with the non-contact control.
- Tarnish (mainly silver sulfide) is reduced back to silver at the surface;
  bulk silver is not removed; aluminium can darken. This is chemical
  reduction, not polishing.
- No smell prompt and no unsupervised physical instructions. Valuable
  objects need professional assessment.
- No career card: no sourced role fits.

### Experiment 6: Silver Pennies (plating facility)

- cKit Exp. 6; teacher guide pp. 33–38. Curriculum: HS-PS1-2.
- Zinc to positive (anode), penny to negative (cathode). Compare no power,
  reversed wiring and duration.
- A silver-coloured zinc coating forms, perhaps with hydrogen bubbles. The
  penny does not become silver. Reversed wiring prevents the coating.
  Long plating can look duller.
- Duration bands are virtual comparison points, never a measured
  thickness. Distinguish electroplating from galvanic action and from
  cathodic protection.

### Science rules for all labs

- Trace every trial, sample, observation, check and explanation to the
  guide or a cited source. Keep a mapping; do not reproduce the kit.
- Use experiment-specific variables, units and results. One generic rust
  animation cannot stand in for plating, tarnish or displacement.
- Say clearly what is an example observation, an inferred mechanism, a
  game simplification or an engineering application.
- Never invent rates, measurements or lifetimes. A value with no source is
  a PLACEHOLDER (see AGENTS.md).
- Every lab and teacher text needs review by a chemistry or corrosion
  educator before it is called approved. Issue #38 and
  [educator-review-checklist.md](educator-review-checklist.md) track this;
  no review has been received.
- Release minimum: three official labs that meet the definition of done.
  Unfinished labs are never counted in competition claims.

## 8. Teacher module and assessment

The page has four parts, each with its own address: Classes, Results, Labs
and answers, and Lesson plans (`#/teacher?view=…`).

Workflow:
1. Open the local teacher workspace (4-digit PIN; a convenience lock on a
   shared device, not account security).
2. Create a class with a display name and nicknames. No phone numbers,
   emails, precise locations or full names.
3. Preview any lab and its printable lesson plan; choose which
   investigations to assign (all six ticked by default) and the hint policy.
4. Save a class pack and share it by USB, school file transfer or any
   available connection. Learners load it locally.
   A changed class (labs added or removed, students added, hints) is saved
   and shared the same way: it updates the class on the student's device and
   keeps saved work. A file that would drop a student is older and refused.
5. Learners finish the assigned labs and save a results file.
6. The teacher loads one or many results at once with format and version checks, duplicate and
   conflict handling, and a summary of what was accepted.
7. The dashboard shows status per learner per assigned lab, the first
   prediction, and a follow-up column that keeps missing evidence apart
   from wrong answers.

- No live monitoring or cloud sync. Work on another device appears only
  when its file is loaded. Say so plainly.
- Each lesson plan has the inquiry question, objectives and curriculum
  links, prior concepts, apparatus overview and virtual sequence, expected
  qualitative or example data, misconceptions, discussion questions, a
  short assessment, a safety note for supervised physical labs, and pacing
  (an estimate to check in playtesting).
- Objective items are scored deterministically; reflections are not
  scored. Retries are allowed and recorded. The teacher decides grades;
  game completion is not an official grade.
- The teacher view may show the full reviewed sources, answer keys and
  question bank. The student view does not.
- **Teacher reports cover the six official labs only (owner decision,
  23 Dec).** Field notes, application decisions, marks, ranks and
  achievements are not in results files. Field discoveries may later get
  their own separate section; not planned.
- Charts have labels and a table alternative and never rely on colour
  alone. Print layouts avoid heavy art.

## 9. Field Scan and Ama

### 9.1 Field Scan (manual first)

A learner picks a safely accessible object, describes it, records context
if known (material, coating, exposure, contact with another metal), and
saves a note linked to a related official experiment. It is reachable from
the landing page, hub, Tasks and Notebook, and it opens from field tasks.

- Works fully with no camera and no model, including in the portable file.
- A photo is optional, from the camera (secure context and permission) or a
  file. Today it is shown on screen only and never saved.
- A clearly labelled curated example satisfies a field task.
- Field notes save `photo: null, classification: null`. They never change
  6/6 and never appear in teacher results.
- **Backups keep field notes, with no photos and no unvalidated AI results
  (owner decision, 23 Dec).**
- Field Scan suggestions link to official IDs and never complete labs.
- Never diagnose structural safety, material identity or hidden mechanisms
  (galvanic, crevice) from a photo. "No visible rust" does not mean
  corrosion-free or safe.
- Future photo retention (reserved slot, off): explicit opt-in,
  compressed and bounded (JPEG/WebP, ≤ 600 KB, ≤ 1600 px), metadata
  stripped, deletable, excluded from default backups and teacher results,
  with a versioned migration. No location by default.

### 9.2 Field Scan model gates

These rules come from the Field Scan and Ama playbook, as changed by the
owner on 25 Dec 2026. They bind `src/fieldscan/contract.ts` and
[fieldscan-release.md](fieldscan-release.md); v1 history is in
[fieldscan-model-v1.md](fieldscan-model-v1.md).

**Current status (owner decisions, 25 Dec 2026).** The rust checker is an
educational prototype for ages 13 to 18 that helps learners notice
obvious visible rust in a photo. It is not inspection, not a safety or
structural tool and not professionally validated, so industrial accuracy
gates do not apply. The shipped model is the supplied development
candidate `refit-robust-dev-20261225` (locked 0.55 score cut, not a
probability), chosen over v1 on development validation evidence only
(fieldscan-release.md §2, with its caveats). v1 failed C11 (2 of 32 at
0.98), is kept as a record and can no longer run. The package is
committed, downloads only on request, is verified by SHA-256 and lives in
its own IndexedDB (`rust-coast-fieldscan-demo`), never in backups or
exports. It gives exactly three outcomes with no number. **Release
control:** evidence-backed technical checks plus `ownerApproval`, which is
false; until the owner sets it, the checker is a restricted preview shown
only to a person who turns on the preview in Your data. Do not train,
retune or replace the model or its threshold.

**Release stages.**

| Stage | What it does | Acceptance |
|---|---|---|
| A. Manual Field Scan | Description, optional photo, context, notebook note, related lab | Works offline with no model (built) |
| B. ML rust detector | Visible iron/steel rust vs no visible rust on metal, with hard negatives and a separate "unable to classify" | Real trained model, independently evaluated; uncertainty shown |
| C. Wider visual patterns (optional) | Widespread rust-like, pit-like, copper patina-like, silver tarnish-like | Per-class real held-out validation; no mechanism claims |
| D. Contextual investigation | Tentative result + learner context + reviewed Ama text → related lab | Traced explanations; learner in control; no diagnosis |

The rust checker built on 25 Dec is a reduced stage B under the owner's
decisions above: three outcomes, development validation only. Stage B's
"independently evaluated" acceptance is not met and is not claimed; the
training and pilot-gate rules below describe a future validated model.

**Data and rights.**
- No scraping. Inspect each source's version, labels, licence and access
  before downloading. Keep raw images, checkpoints and keys out of git and
  out of the app.
- CC BY 4.0 is not CC0, MIT or OFL: any such source, and any weight
  redistribution, needs explicit owner approval, attribution and a rights
  review. Candidate sources considered: Roboflow ICDT, JNMP, Steel Reuse
  and Rust 2.0; Mendeley (Rios, Netto and Roehl 2023; Purdue 2020); Ostrava
  (Zenodo); individually licensed Wikimedia Commons files; AMPP or owner
  photos taken safely and with permission.
- Keep a manifest per image and crop (source, version, hashes, licence,
  permission, group ID, original and reviewed label, split, exclusions)
  and a dataset card. Never fabricate labels, counts or permissions.
- Labels: `visible_rust`, `no_visible_rust` (on metal), and
  `other_or_lookalike` only if reliably labelled. "Unable to classify" is a
  separate decision. Include hard negatives (clean or coated metal, red
  paint, brick, dirt, wood, reflections, wet surfaces).
- AI-assisted tagging may triage but never becomes ground truth. Synthetic
  images may only augment training, never validation or test.
- No collection of learner photos for training without an approved policy,
  rights and consent.

**Training and evaluation.**
- Group-aware splits by original image, specimen, scene and source, before
  augmentation; check for leakage. Keep local (Ghana) field photos as an
  untouched external test set.
- Tune thresholds and calibration on validation only. Freeze the model and
  threshold before the final blind test. Never tune on the test set; once
  it is seen, a new untouched set is needed.
- Report confusion matrix, per-class precision, recall and F1, macro F1,
  coverage and rejection, hard-negative false positives, external holdout
  results, with denominators and uncertainty.
- Proposed pilot gate: visible-rust precision and recall each ≥ 0.80 on
  independent real examples, with acceptable out-of-domain rejection,
  agreed by owner and educator. A positive-only feature needs its own
  criteria agreed before evaluation.
- If the gate fails: narrow, gather reviewed data, or ship manual only.
  Never fake a model, a confidence or a metric.

**Pack and runtime.**
- The optional package (weights, runtime JS, WASM, manifest, licences) is
  separate from the core, downloaded only after the learner taps Download,
  from the same origin's versioned folder, never at startup, never
  precached, never from a CDN. **Limit: 15,000,000 bytes for the whole
  package, as stored** (owner decision, 25 Dec 2026; was a 10 MB target).
  Measured: 13,515,765 bytes.
- Same preprocessing in Python and browser, checked for parity. Only
  allowlisted packs run; never execute code from a user file.
- No model pack may block labs. The core portable file keeps manual Field
  Scan and Ama and never embeds model weights.

**Release control** (replaces the eight v1 gates, 25 Dec 2026): pack
integrity verified against the manifest; package within 15,000,000 bytes;
licensing and attribution recorded; real-photo browser parity passing;
integration end-to-end tests passing; and explicit owner approval. Each
technical item is true only with evidence in the repository. Today
real-photo parity and owner approval are open (fieldscan-release.md §6).

### 9.3 Ama

Ama is a deterministic, offline guide built from fixed TypeScript rules
(`src/app/ama/amaRules.ts`). She is not a chatbot, not an LLM, and never
calls a remote service.

- She reads real lab and Field Scan context and gives one short line with a
  stable rule ID.
- Hint ladder, on request only: 1 look again → 2 a clue → 3 the
  explanation and next step. Step 3 in an explanation stage opens only
  after the learner has tried the question.
- Text comes only from reviewed or traced content: the lab's own checks and
  labels, each item's reviewed hint and feedback, the definition's model
  limits, and plain study-skill prompts.
- Dismissible, keyboard and screen-reader accessible, never blocking lab
  access, no fake typing. No inferred emotion or ability. No AI grading.
- Describe Ama as a rule-based offline guide, never as generative AI.
- Teacher misconception insights, if built, use only imported evidence
  with denominators shown.

## 10. Persistence and files

- Autosave learner progress, evidence and settings locally (IndexedDB via
  Dexie). No account, network or cloud database.
- **Save progress / Load saved progress** on the landing page and in Your
  data, also from the Notebook. Use a normal download. Say "load", not
  "upload": nothing leaves the device.
- Loading validates format, version, size, checksum and fields, shows a
  preview, and asks before replacing. Never silently merge or overwrite.
  If a file cannot be migrated, say why and keep current data.
- Keep every supported backup version importable. Current backup file
  version 7; versions 1–6 still import (details in
  [storage.md](storage.md)). Test with fixtures of older versions.
- Preserve historical records. Migrate only verified, equivalent evidence;
  re-check legacy completion against current rules; label insufficient
  evidence. Never fabricate.
- Three file types, three jobs: `.rustcoast` backups restore a device's
  data; class packs and results files carry teacher assignments and
  results; the single HTML file is the app.
- Checksums detect damage; they are not authentication or encryption.
- Browser storage can be evicted. If persistent storage is refused, warn
  and offer export.

## 11. Privacy and safety

- No server, accounts, telemetry, analytics or cloud AI. No data leaves the
  device except files a person saves.
- Minimum data: a nickname or local ID. Escape all learner text.
- Photos stay on the device; see §9.1.
- Labs are virtual. Give no physical mixing recipes or unsupervised
  handling steps. Safety notes point to supervised physical labs.
- Field tasks: no unsafe structures, no touching unsafe materials, no
  trespassing.
- No raw contest-kit files, raw team documents or private information in
  the public repository.

## 12. Design language

### 12.1 Look

A cinematic, approachable educational adventure in a contemporary coastal
science-museum style: tactile, legible, curious, not preschool. The
notebook is a collectible journal inside the game; do not spread dossier
borders and paper textures over every screen. AMPP-inspired red and warm
white for the product; natural coastal colours for the world. No official
AMPP logo or implied endorsement without permission. The Bright Futures
Framer site informed composition only; copy none of its design or assets.

### 12.2 Palette (§4 of the V3.1 proposal, as adopted)

| Role | Token | Hex |
|---|---|---|
| Brand crimson, one primary action and the current objective | `--crimson` | `#C8102E` |
| Warm white surface | `--warm-white` | `#F8F7F3` |
| Ink / charcoal | `--ink` | `#202326` |
| Steel neutral | `--steel` | `#A4ADB4` |
| Ocean / links | `--ocean` | `#245C7A` |
| Protection accent, sparing | `--zinc-spark` | `#3FE0C5` |

- The proposal's oxide `#A4512D` was **not adopted** (A01, 22 Dec): under
  deuteranopia it is almost indistinguishable from crimson. Material rust
  uses the tested rust ramp (`--rust-1` to `--rust-4`).
- Rust colours are used only for iron and steel rust.
- Crimson is not hazard or oxide, and never appears in scenery or apparatus
  (a test enforces this).
- Paint violet `#6A4FA3` is for painted wood and fabric only (owner
  approved, 16 Dec; paint green dropped).
- Use labels, icons or patterns as well as colour. Check contrast (AA).
- Fonts: Bricolage Grotesque and Atkinson Hyperlegible, bundled locally.
- Avoid excess cards, decorative numbering, nested frames, badges, huge
  headings and repeated copy.

### 12.3 The three scales

- **Website:** compact header, strong coastal hero, one clear
  Start/Continue action in the first view, secondary experiment entry, and
  visible Save/Load. No autoplay, carousels, stats or filler.
- **World:** a composed near-orthographic diorama with believable terrain,
  shoreline, water, structures and wear; six labelled places; an accessible
  list. No open world or crowds.
- **Bench:** tactile, recognisable apparatus at clear scale, stable view,
  controls that never cover the apparatus. Chemistry state is independent
  of rendering.

### 12.4 Art production

Original procedural low-poly assets and small local textures, generated in
code. No manual Blender requirement, no runtime remote images, no physics
engine, no video dependency. Every imported asset is licensed and credited.

## 13. Interface and accessibility

- Student shell: Explore, Tasks (with the direct six-lab list), Field
  Scan, Notebook. Your data and settings are secondary. The teacher
  workspace is styled separately but consistently. Ama is a small help
  affordance, never a competing destination or forced modal.
- Desktop lab: apparatus plus one contextual action, short Ama prompt when
  useful, collapsible evidence drawer, minimal HUD. Mobile: the same
  sequence, apparatus first, no horizontal scrolling, no panels that trap
  the viewport.
- Every drag has a tap and keyboard alternative. Every lab can be completed
  without dragging. Visible focus. Respect `prefers-reduced-motion`.
- Support zoom, screen readers, touch targets and colour-vision
  differences. Aim for WCAG 2.2 AA; automated checks are not proof of
  conformance.
- Interface text: plain words, active verbs, sentence case, about a
  13-year-old reading level.

## 14. Rendering and graphics

- Complete accessible 2D mode for every lab and the town; no WebGL
  dependency for learning.
- Quality tiers: 2D, Lite 3D, Standard, High (High stays locked until a
  measured scene is within budget). Auto-select from WebGL start-up and
  measured pacing; the learner can override. Switching tier or losing the
  WebGL context keeps the same state and evidence.
- **The lab bench defaults to Standard 3D, including on software graphics
  (owner decision, 23 Dec).** Learners can choose 2D or Lite on the bench or
  in Your data.
- Direct Three.js, not React Three Fiber (19 Dec gate: R3F added runtime
  and bought nothing).
- Town: compact static meshes, one camera, instancing, simple water,
  cheap lights, no expensive shadows or post-processing. Lab: modular bench,
  masks and small textures, capped particles. Atomic views: diagrams or
  simple schematics, never molecular dynamics.
- Render on demand, pause hidden scenes, cap pixel ratio, dispose GPU
  resources on route change, handle context loss.

## 15. Offline, budgets and performance

- **PWA:** the first visit needs a connection. Cache the full core and say
  "offline ready" only after checking. Offline launch never fetches a CDN,
  font or AI service. Updates must not break old files or wipe work.
- **Portable file:** one self-contained HTML file for USB or local sharing,
  launched from `file://`; no service worker. Storage on `file://` varies
  by browser, so test it and point to `.rustcoast` export.
- Both builds support the full student and teacher workflow offline.
- Budgets (enforced by `scripts/check-budgets.mjs`): each core output under
  5 MB (the PWA measured without `dist/fieldscan/`); first-screen JS
  under 500 KB gzip; landing hero stills ≤ 200 KB; no model files or
  engine code in the core outputs, the precache or the portable file; the
  optional rust checker package at most 15,000,000 bytes and matching its
  contract.
- Targets still to measure on real hardware: stable 30 FPS on a
  representative school laptop or low-end phone (60 where capable), cached
  start-up within 3 seconds, no unbounded memory growth across scene
  changes. A probe for the current hub and benches has not been written.
- Cost: no paid runtime services. A school can share the portable file at
  no hosting cost.

## 16. Testing and definition of done

| Area | Evidence |
|---|---|
| Science | Traceability to sources; educator review of observations, units, diagrams, hints and keys |
| Domain | Unit tests for valid and invalid actions, controls, polarity, evidence and completion |
| Student journeys | Landing, direct lab, prediction, all trials and controls, observation, explanation, retry, autosave, backup and restore including legacy files |
| Teacher journeys | Class setup, pack, learner import, results export and import, duplicates, invalid and older files, dashboard, print |
| Renderer parity | Same results in 2D and 3D; context loss and tier changes keep evidence |
| Accessibility | Keyboard only, tap only, screen reader, zoom, reduced motion, colour vision, touch targets; axe plus manual checks |
| Offline | Cold visit, cache, offline relaunch of all core routes, labs and file exchange; portable file on a disconnected machine |
| Performance | Build sizes, first-screen JS, start-up, frame pacing, memory, per tier |
| Privacy | Malformed and oversized imports, escaped text, no remote requests, PIN limits, asset rights |
| Field Scan and Ama | Manual offline path, pack install and removal, no photo transmission, legacy backups, hint rules; no fake predictions |
| Tasks and progress | Same attempt from every route; idempotent completion and restore; class isolation; no extra credit to 6/6 |
| Usability | A first-time learner starts without a manual and never sees an answer before predicting; at least a small real-user walkthrough |

A passing test count from before a change is not proof the change works.
Test the production build and the exact release artifacts, and record
browser versions, devices, dates and failures honestly.

**Done for one lab:** official conditions and comparisons, evidence
logging, explanation and assessment, teacher lesson and results, accessible
2D, offline and portable completion, tested domain, source mapping,
reviewed content, no major blocker.

**Done for release:** at least three labs meet that definition; teacher
exchange works end to end; accurate release text; accessibility and
performance tests recorded; no unlicensed core assets; reproducible build;
contest documents complete; delivery to the official repository verified.
Count and demonstrate only labs that pass. Model recognition only after
§9.2's gates; otherwise manual only.

## 17. Priorities and scope cuts

Priorities, in order: remove duplicated activity; scientific reliability
and progress; consistent game-first UI; offline and teacher gates
(throughout); validated optional recognition last. Major product decisions
are frozen; ask the owner before changing one.

If behind, cut in this order: motion and music; animated Atomic Zoom (keep
the reviewed static explanation); extra achievements; advanced lighting and
graphics; optional town application polish; career extras; the optional ML
pack (manual Field Scan and Ama stay); the demo video. Keep the complete 2D
route. Defer unvalidated labs rather than call them complete. Never cut the
three official labs, the teacher module, scientific accuracy, offline use,
accessibility, required documents or source delivery.

## 18. Owner decisions on record

| Date | Decision | Where it lives |
|---|---|---|
| 16 Dec | Paint violet added; paint green dropped | §12.2, `tokens.css` |
| 19 Dec | Performance gate ADJUST: 2D is the guaranteed path; 3D opt-in; direct Three.js | §14 |
| 22 Dec | V3.1 game-first refinement adopted; major decisions frozen | this document |
| 22 Dec | Official lab sessions travel in backups (file v4) | §10, storage.md |
| 22 Dec | Exp1 looks: initial, 5 min, 15–20 min required; overnight optional | §7 |
| 23–24 Dec | Exp1 four-cup comparison merged; cup 4 "Hydrogen peroxide + salt"; required 15–20-minute learner note (rules version 2, earlier work grandfathered); notes locked before the guide example; Break the ACME optional practice | §7 Exp1 |
| 22 Dec | Personal `origin` kept in sync with team `main` | AGENTS.md |
| 22 Dec | Oxide `#A4512D` not adopted (A01) | §12.2 |
| 23 Dec | Pre-cKit shipyard mission retired (clean break); shipyard application kept | §4 |
| 23 Dec | Sn/Pb accepted in either order | §7 Exp2 |
| 23 Dec | Teacher reports cover the six labs only | §8 |
| 23 Dec | Backups carry field notes, never photos or AI results | §9.1 |
| 23 Dec | Lab bench stays Standard 3D on software graphics | §14 |
| 23 Dec | After C11 failed: no retraining or retuning; opt-in private demo only | §9.2 |
| 23 Dec | V3.2: map-only soft lock; two marks; Exp1 pier decision (needs educator review); backup v7 per learner | §5.3 |
| 25 Dec | Field Scan rust checker: educational prototype; candidate `refit-robust-dev-20261225` at 0.55 replaces v1; assets committed; CC BY 4.0 sources approved; package limit 15,000,000 bytes; release control with `ownerApproval` (false) and a preview switch | §9.2, fieldscan-release.md |

## 19. Open questions

- Educator or AMPP review of all six labs, lesson plans, Ama text, curated
  field examples, career link lines, Break the ACME, the open Exp1 points
  in science-sources.md §7, and the V3.2 framing copy (issue #38).
- Field Scan rust checker: owner approval; real CC0 or own photos for
  browser parity; the upstream ImageNet-pretrained MobileNetV3-Small weight
  notice; physical-device tests (fieldscan-release.md §10–11).
- Real-device evidence: frame rate, memory and start-up on a school laptop
  and a low-end Android phone; a probe for the current hub and benches.
- Firefox and Safari behaviour of the portable file on `file://`.
- Team eligibility and portal rules (owner to confirm).
