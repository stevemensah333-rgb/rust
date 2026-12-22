# Independent educational product review — 2026-12-22

Reviewer role: an AI-assisted product review of the shipped build and
source, written to be adversarial where the evidence warrants it. It is
**not** an AMPP/CCI review, not educator approval, and no human
classroom review has taken place: the educator review requested in
issue #38 remains unanswered (0 comments; the 68-box request pack in
`docs/educator-review-checklist.md` is unchecked). Where this document
and the earlier functional review (`docs/official-labs-review.md`)
overlap, findings below were re-verified independently.

Evidence tags, used throughout:

- **[V] Verified behaviour** — observed in the running production build
  (headless Chromium walkthroughs 2026-12-22) or read in source that
  renders verbatim.
- **[J] Judgement** — the reviewer's professional inference from [V]
  evidence; another reviewer could weigh it differently.
- **[U] Untested assumption** — plausible but not exercised here
  (real classroom, real devices, real learners). Nothing tagged [U]
  should be quoted as a finding of fact.

## How the review was done

Read in full: all six experiment definitions (`experimentDefs.ts`,
including every explanation item and its misconception feedback), the
simulation derivations (`src/sim/experiment.ts`, `potentials.ts`,
`values`), all six lesson plans, the cited-values document
(`docs/science-sources.md` §1–2 spot-checked against `simulation.ts`),
content/strings for tone, and the teacher/student/data flows in source.
Walked live: landing → town → Exp1 (predict/run/explain/complete),
Exp2 (Pb run, explanation), Exp5 (noncontact + contact runs), Exp6
(reversed-polarity run), learner observation recorder, evidence
notebook, and the complete teacher chain in two fresh browser
contexts (PIN setup → create class → pack export → student import →
nickname start → Exp1 completion → results export → teacher import →
dashboard). Accessibility and performance claims below cite the
verified results of `docs/accessibility.md` (2026-12-22) and
`docs/performance.md` rather than re-deriving them.

## Against the contest criteria

### Educational accuracy — the strongest suit, with edges fraying

**[V] The chemistry core is unusually well sourced.** Seawater
potentials in `simulation.ts` (Mg −1.63…−1.60, Zn −1.03…−0.98, Al
−1.00…−0.76 with an honest "typical alloy" note, Fe −0.72…−0.60,
Cu/Sn ≈ −0.3, Pb −0.25…−0.19) match the cited flowing-seawater series,
and the Sn/Pb/Cu ordering is flagged *unconfirmed* in data, UI-adjacent
docs and explanation feedback rather than smoothed over. The two
rankings students meet — seawater galvanic series vs copper-sulfate
displacement order — are kept explicitly separate, and Exp2's feedback
teaches exactly that distinction ("tin in a beaker ≠ tin against steel
in seawater"). Fruit-juice voltages are labelled guide-illustrative,
never dressed as standard potentials. Reversed-polarity plating,
passivation delay vs activity, "deposit is copper, not rust",
observation-vs-interpretation separation: all modelled correctly and,
more importantly, *explained* correctly.

**[V] Feedback after wrong answers names the mechanism, not just
"wrong".** Every distractor in the six labs carries bespoke feedback
("Electrons do not swim through the solution: at the metal surface the
specimen hands electrons to copper ions…"). This is the single best
teaching surface in the app.

**[J] Accuracy risks are at the edges, not the core.** (a) Exp1 grades
the prediction against the *guide example's* ordering (peroxide+salt
most change) — pedagogically defensible, but a learner who predicts
salt water from the seawater-corrosion story in the town framing is
marked wrong against a beaker example; the app never reconciles the
two contexts in one place. (b) Exp5's bench drawing barely changes
when tarnish lifts (subtle appearance state; the outcome is carried
by text), so the visual channel under-teaches the headline phenomenon.
(c) Exp6's static mechanism panel describes the correct arrangement
even when the learner ran reversed polarity — the recorded observation
("No intended zinc coating — reversed polarity") does adapt, but the
explanation text beside it does not acknowledge the mismatch.

**[V] Learner-facing provenance leaks internal jargon.** Every lab's
evidence notebook cites "(proposal §6 table; teacher guide pp. 9–16)"
to 13-year-olds. Transparency is good; "proposal §6" is meaningless to
a learner and the full citation paragraph is heavy reading at the
moment of reflection. (See improvement H2.)

### Engagement — real decisions in places, click-through in others

**[V] Where the interaction is genuine:** choosing the metal specimen
and waiting-time in Exp2 with per-metal recorded observations that
persist and differ; Exp5's arrangement choice including two honest
controls (noncontact, dry pair) — a learner *can* run the control
first and be surprised; Exp6's lead wiring (connect +/− to electrodes)
with polarity consequences; the free-text "Record what you saw"
recorder; retry-with-frozen-evidence attempts; per-attempt prediction
history in the notebook. Hints and undo soften dead-ends without
removing the decision.

**[V] Where it degrades to clicking:** the simulated-time controls are
"Add 1 minute / 10 minutes / 1 hour / 1 day" buttons — advancing time
is button tourism, and in Exp1 the early/later looks only unlock at
thresholds (15 min / 24 h), so learners spam "Add 1 day" rather than
reason about duration. Exp6 offers **both** free lead-wiring radios
**and** a one-click "Circuit arrangement" preset (correct / reversed /
no power / incomplete) that reaches the same states without wiring
anything — the preset quietly deletes the lab's best interaction.
Exp1 couples prediction to vessel selection (clicking a vessel
pre-checks the matching prediction radio), so the graded "first
prediction" can be committed without ever asking "which will change
most?" as a separate act of mind.

**[J]** The observe-stage status line ("Trial run. The readings are
below and in your evidence notebook.") is identical for every lab and
outcome. Deliberate (observation≠interpretation is itself taught), but
at age 13–18 the moment right after a run is when attention peaks; a
single condition-specific *observation restatement* ("You recorded:
lead — little visible change") costs nothing and doesn't blur the
separation the app rightly teaches. The recordings list does restate
it — one panel further down. [J]

**[U]** Whether the town narrative (Engineer Ama, harbour decay,
place-by-place restoration) sustains motivation across six labs, or
whether learners skim past it after lab two, cannot be known without
learners. The careers cards (Kojo/marine, Ama/corrosion…) are the most
"contest-flavoured" engagement feature and the least testable here.

### Feasibility — works alone, but the logistics are the lesson

**[V] A teacher can operate the whole loop without developer help** —
verified by walking it: PIN setup copy is honest and one-screen;
empty dashboard names the next action; class creation is one form;
the saved-class screen shows roster, assignments with quiz questions
spelled out, and lab previews; pack/results are ~300-byte files with
review-before-import; the dashboard deduplicates by latest submission
and shows "No result received" per student honestly. Errors are
specific ("unknown class", "nickname mismatch" paths exist in code).

**[V] The hard prerequisite is invisible until it bites:** both file
transfers (pack out, results back) require *some* file-moving method
— USB stick, LMS, email, shared drive — which a fully offline
classroom may not have in the moment. The app neither provides nor
(after the empty-state screens) mentions this. A teacher discovers the
requirement at "Save class pack file" → a download lands somewhere.
This is the difference between a demo that works and a lesson that
survives period 3.

**[J] Two operability traps:** (1) changing assignments/hints after a
pack is issued does nothing for students until the pack is re-saved
and redistributed — the settings panel doesn't say so; shrinking
assignments also makes already-collected results reject as
"unassigned". (2) Profile selection doesn't survive direct
`#/student` navigation (hub falls back to Explore profile; only
`?profile=` links from labs restore the class student) — I hit this
myself mid-walk; a student clicking "Student" in the top bar after
finishing a lab can land on the wrong profile identity. (Fix is small;
listed as H5.)

**[U]** Real-period feasibility (30 15-year-olds, one shared Chromebook
cart, 40 minutes) is untested. Lesson pacing estimates (45–60 min)
are asserted in the plans, not measured.

### Accessibility — verified strong, with a known testing ceiling

**[V]** Per `docs/accessibility.md` (same-day verified): axe-clean on
all routes at 1440/1024/768/360 after fixes; keyboard-operable
electrodes and benches; focus-trapped confirmations; 28px+ targets;
no 320px overflow; reduced-motion respected; every canvas scene
mirrored by link lists. Exp2's specimen radios sit under their SVG
illustrations (automation clicks get intercepted; human clicking
targets the combined chip) — [U] whether a real mouse/touch user ever
misses. **[U]** remains: no real phone/tablet, no real screen reader,
no Firefox/WebKit in the review sandbox (CI covers Firefox/Edge over
http). Accessibility is *simulated-device* verified, not
*assisted-user* verified.

### Creativity — a coherent world, thin where it matters most

**[J]** The restraint is the creativity: one harbour town, five named
places, characters with jobs that map to real corrosion careers
(including external reference links), evidence-notebook framing,
"the rust is real enough". Nothing is gamified with points theatre;
completion is quiet. Against that: the 3D town/diorama and landing
miniature consume the largest engineering budget (per
`docs/performance.md`: ~2 MB precache, software-rendered 3D at 7.5fps
in SwiftShader) while contributing navigation that the link lists
already provide for free. Creativity spent on *scenery* rather than on
*phenomena* — the benches themselves are honest schematics, and the
one place a visual should surprise (Exp5 tarnish lifting, Exp2 copper
blooming) is where the drawing is most static. **[J]** A contest
judge will feel the 3D; a learner learns from the diagrams and text.

### Cost effectiveness — excellent, with one honest caveat

**[V]** Zero licence cost, zero accounts, runs offline after first
load, single-file USB build <2 MB, works on genuinely weak hardware in
2D (60fps in SwiftShader where 3D crawls), no consumables, no
reagents, no disposal, no safety supervision burden — the virtual
bench is the *safest* way to run peroxide+salt at all, and the lesson
plans say so. **[J]** The true cost is teacher time: two file
transfers per class per round plus dashboard triage. That is still
cheaper than any physical kit, but "free" should be sold as
"free software, some teacher minutes" — which is why gate B3 exists.

## Blockers (release gates that currently fail)

- **B1 — No human educator review exists. [V]** Issue #38 open with
  0 comments; `docs/educator-review-checklist.md` unchecked. This
  review is an AI product review, explicitly not a substitute. Any
  contest entry claiming educator/AMPP endorsement today would be
  false; the app's own docs correctly avoid the claim. **Gate: a
  named educator completes the playtest below (or the §6 proposal's
  pre-release check) and inaccuracies are dispositioned.**
- **B2 — No real-device classroom run. [V/U]** All device evidence is
  emulation (headless Chromium + CI browsers over http://). Lowest-spec
  school hardware, real touch, real projector, real screen reader:
  untested. **Gate: one full period on the weakest device the target
  schools actually have, 2D tier, with the file-transfer path used.**
- **B3 — File-transfer logistics unproven. [V]** The loop needs
  pack-out and results-back transfers the app cannot perform offline.
  **Gate: the pilot teacher moves both files by the school's real
  method (USB/LMS/shared drive) without developer assistance.**

Until B1–B3 pass, the honest release label is: *functionally complete,
pilot-ready, not educator-approved.* The app mostly says this itself;
keep it that way.

## High-value improvements (in order)

- **H1 [J] Delete Exp6's preset selector, keep the wiring.** One
  interaction fewer, and the lab's reasoning (polarity → outcome) must
  be done by hand. The preset radios also duplicate state that can
  disagree with the lead radios. *Verified basis: both control groups
  reach identical sim modes.*
- **H2 [V→fix] Learner notebook provenance in learner language.**
  Replace "(proposal §6 table; teacher guide pp. 9–16)…" with e.g.
  "From the teachers' guide example — real samples can differ", and
  move full citations to a teacher-only details element. Small string
  change, real reading-age win.
- **H3 [J] Decouple Exp1 prediction from vessel choice.** Require an
  explicit "which will change most?" commitment independent of which
  container is loaded; or relabel honestly ("your first container
  choice is your prediction"). The current coupling silently weakens
  the app's best habit (predict → test).
- **H4 [J] Outcome-visible bench drawings.** Exp5 silver visibly
  brightens; Exp2 deposit already grows ([V] pattern rect renders on
  recorded state — extend the same treatment); Exp1 wool already
  darkens/fizzes by state ([V] via `data-darkened`/`data-bubbles`).
  Exp5 is the laggard.
- **H5 [V] Hub profile survives navigation.** Restore the class
  student on plain `#/student` (persist last-used profile per device),
  or rename the fallback so Explore-vs-class confusion is impossible.
  I fell into this pit during the walk; students will too.
- **H6 [J] After saving assignment changes, prompt re-export.** One
  line in the settings save feedback: "Save and re-share the class
  pack for this to reach students." Prevents silent pack drift.
- **H7 [J] Printable prediction worksheet from the lesson plan.**
  Paper prediction/record sheets for device-poor classrooms; the
  print handout system already exists for lesson plans.
- **H8 [V-fixed] "1 result submissions received"** — pluralisation
  corrected in `strings.ts` with a unit test in this change.

## Cut rather than polish

- **C1 — Exp6 circuit-arrangement preset radios** (see H1). Duplicate
  control; cut the preset, keep wiring.
- **C2 — Further 3D investment.** Freeze the diorama/miniature at
  current quality; every future hour goes to 2D interactions and
  feedback. The 3D is already-linked-around for accessibility; it
  cannot become the teaching surface on school hardware. [J]
- **C3 — Career external links inside the student flow.** Keep the
  career *content*; move outbound links to the teacher/lesson view.
  Mid-investigation exits to third-party sites are a classroom-
  management and link-rot liability. [J]
- **C4 — The dive transition motion.** Decorative, reduced-motion
  gated, zero teaching value; first candidate when maintenance time
  is scarce. [J, low conviction — cut only under time pressure.]

## Educator playtest checklist (≈45 minutes, no developer present)

Bring: the weakest device your students would use, your real
file-transfer method, and this list. Note anything you must ask for
help with — that *is* the test.

1. **Setup (10 min).** Open the app offline (load once online, then
   disconnect/`file://`). Set the teacher PIN. Create a class of 3+
   nicknames. Save a pack. Move it to a "student" device/profile by
   your normal method. Time each step.
2. **Student entry (5 min).** Import the pack. Pick a nickname. Can
   you tell, without instructions, what to do first and how your work
   is kept separate from "Explore"? Open a lab from the hub.
3. **Exp2 as a learner (10 min).** Predict, run lead and magnesium,
   read one wrong-answer explanation. Did any feedback teach you
   something you didn't know? Did any visual mislead you?
4. **Exp5 controls (5 min).** Run the noncontact control *first*.
   Does the app make you believe the contact result is chemistry,
   not cleaning? Would you trust learners with the real-world warning?
5. **Exp6 hands (5 min).** Wire it backwards by hand (no presets).
   Is the outcome obvious before the explanation? Where did you look?
6. **Evidence return (5 min).** Complete anything small, export
   results, move the file back, import as teacher. Can you tell what
   this student did, what they got wrong first, and what to reteach?
7. **Classroom hazards (5 min).** Print the lesson plan. Try it with
   keyboard only. Try it at arm's length on the projector. Try it on
   the shared device with a second student mid-flow. Write down every
   point where you wanted a developer in the room.

Pass = no step needs help, accuracy reads true to a chemist, and the
evidence tells you something actionable about one learner.

## Release-readiness gates

| Gate | Verdict | Basis |
|---|---|---|
| Functional completeness (all six labs run offline, resume, export/import) | **PASS** [V] | Live walk + CI journeys (608 tests) |
| Chemistry accuracy of models & feedback | **PASS with H2/H4 polish** [V/J] | Source audit vs `science-sources.md`; values inspected |
| Educator/AMPP human approval | **FAIL** [V] | Issue #38: 0 comments; checklist unchecked (B1) |
| Real-device classroom feasibility | **UNTESTED** [U] | Emulation only (B2) |
| Teacher solo operability | **PASS in-browser, UNTESTED with real file transfer** [V/U] | Full loop walked; transfer method is external (B3) |
| Accessibility (WCAG 2.2 AA aim) | **PASS simulated; UNTESTED with AT** [V/U] | `docs/accessibility.md` |
| Cost (cash) | **PASS** [V] | Zero-cost offline/static; teacher-time cost noted |
| Honest labelling (no approval/accuracy overclaims in UI/docs) | **PASS** [V] | Catalogue status lines, PIN copy, checksum labelling all checked |

**Recommendation:** ship as a *pilot* build to one classroom under
gate B2/B3 conditions and send the playtest above to one named
educator (B1). Do not submit anywhere as educator-approved until B1
passes. The fastest path to "ready" is not more features — it is one
teacher, one real device, one transferred file, and honest notes back.
