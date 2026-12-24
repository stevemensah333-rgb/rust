# Scientific experiment session domain

The pure TypeScript domain behind the six official cKit experiments,
implemented and tested before any presentation work. Written 2026-12-19.

## Where things live

| Piece | File | Notes |
|---|---|---|
| Catalogue (number, title, question, town link, availability) | `src/content/experiments.ts` | Unchanged; the stable official ids come from here |
| Session definitions (variables, channels, prediction, explanation, sources, assumptions) | `src/content/experimentDefs.ts`, types in `src/content/types.ts` | Typed content, validated by `experimentDefs.test.ts` |
| Session machine, derivations, checkpoint format | `src/sim/experiment.ts` | Pure: no rendering, no DOM, no storage (enforced by `src/sim/boundary.test.ts`) |
| Persistence glue | `src/data/experimentSessions.ts` | `meta` records, carried in backups v4+; see Backups below |

Conventions follow the existing sim/mission code: a typed-action reducer
(`experimentReducer`, like `benchReducer`/`missionReducer`), sourced values
from `src/content/simulation.ts` only, strict checkpoint validation with
migration (like `fromCheckpoint`), and `RangeError`-free user actions —
invalid actions leave the state untouched, as in `flow.ts`/`bench.ts`.

## The session

Phases: `setup → predict → run → observe → explain → complete`, with
`retry` (new attempt; evidence trail and first-try records kept) and
`restart` (fresh session). Entering `run` grades the prediction against the
sourced model, freezes the derived observations, and appends the first
evidence checkpoint; finishing the explanations appends an `explanation`
checkpoint, and completion a `completion` checkpoint. Checkpoints are
immutable snapshots: a later trial never rewrites an earlier checkpoint
(tested).

Prediction grading is by rule, per definition: galvanic anode (from the
galvanic series), fastest environment (from the sourced carbon-steel rates),
displacement (from series order vs copper), or channel-value (choice equals
the derived qualitative expectation). Anything the sources cannot settle —
disputed pairs, below-threshold gaps, missing apparatus — grades
`ungraded`, never right or wrong. Assessment at completion
(`completionSummary`) reports status (`completed` or `mastered`), attempts,
first-try prediction grade, first-try explanation success, checkpoint count
and learner-observation count; presentation decides what to show. It is
null until the official rule below is met.

## Official completion (C04, 2026-12-22)

Completion is derived, never clicked. Each definition carries a
`completion` rule in content data (`src/content/experimentDefs.ts`): a list
of conditions (apparatus `match` values) with the evidence each needs, plus
whether the explanation is required. `evaluateCompletion` in
`src/sim/completion.ts` is the one validator; the lab frame, the town tick,
teacher results and backups all read it.

Evidence kinds: `reading` (a trial checkpoint of that condition holds a
reading on the channel, optionally at a named look or after a minimum
simulated time), `no-reading` (the honest unavailable result, e.g. the
glass control's `nonconductive`), and `learner-note` (the learner's own
note in a trial of that condition). A trial checkpoint is attributed to a
condition by the apparatus frozen into it (checkpoint v5); older
checkpoints without apparatus never count, so no legacy work is
auto-awarded. Status is `not-started`, `attempted`, `completed`, or
`mastered` (completed with every explanation item right on its first
answer). The explanation is asked once per investigation: after it is
passed, a new trial (`retry`) keeps it, and the session reaches `complete`
only when every required condition has evidence. A legacy checkpoint saved
as `complete` that does not meet the rule reloads in `observe` with its
evidence kept.

**Rules versions (grandfathering).** A definition may set
`completion.rulesVersion` (only Exp1 does: version 2, since 24 Dec 2026).
`runTrial` then stamps each new trial checkpoint with that number, and
`advanceTime` copies the stamp of the attempt's first trial checkpoint, so a
trial started under older rules keeps them to its end. A `learner-note`
evidence item with `fromRulesVersion: n` applies only to trials stamped `n`
or later; an unstamped trial counts as version 1 and meets the item if it
reached the note's look (the old rule asked for no note there). A checkpoint
without a stamp is never given one: not on load, migration, import or
restore. The stamp is an optional field, so the session checkpoint version
(5) and the `.rustcoast` file version (7) are unchanged and old files load
as before. The result: completed and mastered records stay completed or
mastered, an old in-progress investigation keeps its old trials valid, new
trials need the new note, and nothing is awarded that the old rule did not
give. Tests: `src/sim/rulesVersion.test.ts`, `src/data/backupSessions.test.ts`.

| Exp | Required conditions (cKit procedure) | Optional | Known gaps |
| --- | --- | --- | --- |
| 1 Corrosion Exposure | water, salt water, peroxide, peroxide + salt: a note at the initial and 5-minute looks, the guide observation at the 15–20-minute look, and (rules version 2, new trials only) a note at the 15–20-minute look written before the guide example | 24-hour look | The guide prints no example for the initial or 5-minute looks; those are learner notes with certainty (`observed`, `unsure`, `not-observed`; empty text only with `not-observed`) and the bench shows no reference |
| 2 Mr. Copper and Miss Sulfate | Mg, Al, Zn, Fe, Sn, Pb: displacement reading + observed-change note | — | — |
| 3 Fruit Juice Objective | Cu paired with Mg, Al, Zn, Fe, Sn, Pb (clips on): potential difference; glass control: no reading (nonconductive) | — | Series and LED extensions not modelled |
| 4 Poly Coat | water, cola, vinegar, strong acid, strong base, copper sulfate + salt (lined or bare): reaction observation | — | The guide's initial look is not separately evidenced |
| 5 Quick Silver | contact (soak ≥ 1 min) + tarnish note; noncontact control (soak ≥ 1 min) | dry pair | — |
| 6 Silver Pennies | correct wiring (powered ≥ 1 min) + coating note | reversed, no power | — |

Exp1 trials step through the guide's looks with `advanceTime` (forward
only, to a minute inside a look's range); the free simulated clock
(`setSimulatedMinutes`) is refused for definitions with looks. Notes on a
look channel are accepted only at that look. At the 15–20-minute look the
guide example waits for the trial's own note (`guideExampleOpen`,
`hiddenGuideChannels` in `src/sim/completion.ts`): the one-cup bench, the
lab's Notebook tab and the student notebook show "Write your 15–20-minute
note first" in place of the guide words (or leave them out) until the note
(or "I could not tell") is recorded. On the one-cup bench the learner writes
the note and presses "Show the guide example": that records the note, shows
it read-only with a line saying it is locked, and moves focus to the guide
example. The domain refuses a second 15–20-minute note in the same trial, so
a note cannot be rewritten after the reveal. Until then the trial owes the
note (`pendingLookNote`): the reducer refuses run → observe, the explanation
(`explanationOpen`) and moving the clock past 15–20 minutes, and the bench,
the explanation recap and Ama say the note comes first instead of showing
the guide words. A trial from an older session that is already past the
look without its note (`missedLookNote`) may continue and be tried again,
but it keeps the guide example hidden, cannot open the explanation and
earns no credit. The drawing stays, because it is
what the learner observes. Unstamped (older) trials are not held back, and
no other experiment has a look where a note comes before a guide example.

Exp1's four-cup comparison (`src/ui/labframe/compareModel.ts`) adds no
state or rule to the domain. `saveComparison` turns a finished comparison
into ordinary actions, one trial (attempt) per cup, each frozen at every
look reached, and applies them as one undo step. It records nothing unless
the session is at set up, the four guide liquids differ, the prediction is
one the definition offers, every cup has a note at each look with a
learner-recorded channel (`noteLooks`, `missingNotes`: initial, 5 minutes
and 15–20 minutes), and the clock reached the 15–20-minute look. At the
15–20-minute look each cup's guide example and cue stay hidden until the
learner has written that cup's note (or chosen "I could not tell") and then
pressed "Show the guide example" for it (`canReveal`, `cupExampleOpen`).
Text alone shows nothing. Pressing it locks that cup's note as read-only,
with a line saying why, and moves focus to the example
(`noteLockedByReveal`). The clock cannot move on and the comparison cannot
be saved until every cup's example was shown (`unrevealed`), so the saved
notes are the locked ones. The close-up and side-by-side table show the
note, then the guide example. A
saved comparison is always new trials, so every one is stamped with the
current rules version. A saved comparison leaves set up, so the same comparison cannot be
saved twice. Like the one-cup bench, time only moves forward: once the
clock has passed a look, that look's notes are shown read-only with a line
saying why. Any water with peroxide is not a guide cup (`mixOf`). The
one-cup switch is offered only while mixing, so a learner cannot predict
on the one-cup bench after seeing four-cup results. The one prediction is copied into each of the four trials;
the notebook and teacher results read the first, as before. An unfinished
comparison lives only in the tab's sessionStorage and is never evidence,
backed up or exported. Break the ACME keeps its state in memory only.
Tests: `compareModel.test.ts`, `compareEvidence.test.ts` (notebook entry,
`.rustcoast` round trip, teacher results).

## Observations: sourced, deterministic, and honest about gaps

`deriveChannel` returns either a `reading` (value, unit, optional source
range, provenance) or `unavailable` with one of `missing-apparatus`,
`disconnected`, `no-electrolyte`, `below-threshold`, `unconfirmed`,
`invalid`. **Unavailable is never reported as 0.** A genuine 0 V (same metal
in both slots) is a reading with range `[0, 0]`, distinguishable from a
disconnected meter in tests.

Determinism: no clock and no randomness anywhere in the domain. Potential
differences are the galvanic-series midpoint and source range (no display
jitter — the mission bench's jitter stays a bench concern). Corrosion rates
come only from `selfCorrosionRate` over the sourced ISO 9223 / EN 1993-5
ladder, and provenance carries each underlying value's `source` string and
`placeholder` flag — an unsourced metal rate (for example magnesium in dry
air) arrives at the learner explicitly flagged `PLACEHOLDER`, exactly as
`simulation.ts` records it.

Per experiment, derivations read apparatus variables by kind (metals,
boolean, environment, options, temperature — ids are defined per experiment
and never hardcoded):

| Experiment | Derived channels | Basis |
|---|---|---|
| 1 Corrosion Exposure | self-corrosion rate (µm/y), electrolyte presence | Sourced ladder (`selfCorrosionRate`), NPL electrolyte rule |
| 2 Mr. Copper and Miss Sulfate | displacement expectation | Series order vs Cu; disputed Sn/Pb-vs-Cu pairs are `unconfirmed`; no rate/timescale claimed |
| 3 Fruit Juice Objective | potential difference (V + range), anode/cathode roles | `galvanicCouple`; same-metal true zero; disconnected ≠ 0 |
| 4 Poly Coat | electrolyte presence, coating barrier (qualitative) | Coatings-domain rule; no Al/polymer rate exists in the repo, so none is reported |
| 5 Quick Silver | tarnish-reversal expectation + silver appearance (qualitative) | cKit guide pp. 29–32: contact in warm electrolyte lifts dark silver-sulfide tarnish (silver brightens, aluminium can darken); noncontact control and dry pair keep the tarnish; no kinetics, times or measured finish modelled |
| 6 Silver Pennies | plating-circuit + penny-appearance expectations (qualitative) | cKit guide pp. 33–38: correct polarity (Zn anode +, penny cathode −), reversed/no-power/incomplete controls, possible hydrogen bubbles, duller prolonged look; simulated-minute bands are virtual checkpoints — no deposition rate/current/thickness modelled |

Learner-recorded channels (what the learner saw) are stored and validated —
channel, attempt, text, optional numeric value, forced unit — but never
measured or derived by the domain.

## Application challenges are separate

Missions are application challenges, linked from definitions as content
only (`challengeLink`). Fruit Juice Objective links the shipyard decision
and, since V3.2 Task 7, Corrosion Exposure links the pier decision; each
link's `separateAssumptions` record that the decision is a qualitative
classroom model with no rates, sizes or costs (the retired shipyard
mission's design life, budget, anode sizes and steel allowance were
story/game values; DNV-RP-B401 sets no design-life length). Experiment sessions never read
mission state and mission outcomes never change experiment readings; town
links in the catalogue are settings, not challenges, and carry no link.

## Persistence, migration, and the deviation

Sessions save as versioned checkpoints
(`{version, experimentId, state}` — v5 current; v5 (C04) adds optional
`apparatus` on trial checkpoints and optional `simulatedMinutes`/`certainty`
on learner notes, so v4 loads unchanged; v3 added `simulatedMinutes`,
the trial's simulated elapsed time, a recorded condition frozen into each
evidence checkpoint — never real waiting, never affecting a reading; v1/v2
checkpoints migrate with 0) in the existing `meta`
table under `experimentSession:<profileId>:<experimentId>` keys, with the
same per-key save queue as mission saves. Load validates strictly
(unknown variables, bad units, broken cross-field invariants →
`damaged: true` and a fresh session, mirroring mission loading) and
sessions resume mid-flow on reload.

**Backups (C03, 2026-12-22):** sessions live in `meta`, and since backup
file v4 they travel in `.rustcoast` backups as `data.experimentSessions`
(`{profileId, experimentId, checkpoint}`), validated with
`fromSessionCheckpoint`, limited to official IDs and to `explore` or
profiles carried in the same file. A v4 restore replaces the device's
sessions; a v1–v3 file has none, so restore keeps them. The Dexie schema
stays v3. See `docs/storage.md`.

Checkpoint v1 (a fixture format created for migration tests; it never
shipped) lacks `predictionHistory`, `learnerObservations` and
`checkpoints`; migration fills them (history from the single prediction,
a trial checkpoint summarising the frozen observations). The v1 fixture in
`src/sim/experiment.test.ts` is synthetic test data, not a shipped format
and not a physical measurement.

## Tests and fixtures

- `src/sim/experiment.test.ts` — state transitions, phase/choice guards,
  invalid-apparatus handling, disconnected-vs-zero, unconfirmed handling,
  placeholder propagation, determinism (including full replay), checkpoint
  immutability across retries, round-trip, damage rejection, v1 migration.
  Its `FIXTURE` definition is synthetic with different variable ids to prove
  genericity; fixture provenance is marked `fixture`, never `sourced-model`.
- `src/content/experimentDefs.test.ts` — the six official ids, unique
  ids/read references, a source on every line, temperature bounds taken
  live from `simulation.temperature`, challenge-link integrity, and no
  numeric rate modelled where none is sourced.
- `src/data/experimentSessions.test.ts` — save/resume, per-profile and
  per-experiment keying, damaged-load behaviour, v1 migration on load, and
  Clear-local-data wiping sessions with meta.
- `e2e/labframe.spec.ts` — the frame in a browser: empty state, invalid
  advance with a stated reason, the full valid flow, keyboard-only input,
  mobile Bench/Notebook tabs, undo, reset confirmation and focus, resume
  after reload. Frame pure helpers (`format.ts`, `benchMapping.ts`) have
  their own unit tests beside the components.

## Limitations (honest list)

- Presentation exists as the shared lab frame (`src/ui/labframe/`,
  `#/experiment/<id>`): objective, stage navigation, HTML apparatus controls,
  the chosen 2D/3D bench adapters for the galvanic bench (generic schematic
  otherwise), observations with simulated-time controls, evidence notebook,
  hints, undo and confirmed reset/retry. Specialist bespoke benches for
  Experiments 1, 2, 4, 5 and 6 exist in-frame
  and only Experiment 3 additionally links its mission bench
  (the shipyard application challenge).
- Qualitative derivations (Poly Coat barrier, Quick Silver reversal,
  Silver Pennies plating) encode the proposal §6 school procedures as
  expectations with stated assumptions; they produce no numbers.
- Experiment 3 (Fruit Juice Objective) no longer routes through the
  seawater galvanic series: its potential differences are the cKit guide's
  fruit-juice example values against copper (Mg 1.800 V, Al 0.920 V,
  Zn 0.820 V, Fe 0.550 V, Sn 0.400 V, Pb 0.280 V; `fruitCellGuideV` in
  `simulation.ts`, labelled as guide examples, not standard potentials).
  The orange juice is a fixed condition of the def. The glass sample strip
  is the non-conductive control (no complete circuit, no meaningful
  reading — distinct from a disconnected meter and from the copper-vs-copper
  true zero), and reversing the meter leads reverses the sign. The seawater
  series still serves the shipyard mission bench and the other experiments.
  Peroxide conditions (Experiment 1's original procedure) and warm-electrolyte
  effects (Experiment 5) are not modelled quantitatively.
- Environment rates are carbon-steel measurements. Experiment 1’s specimen
  is fixed to iron/steel (the guide’s steel wool) so its readings are sourced;
  other metals have no sourced dry-air rate in this repo and none is invented
  for them. Rates are long-term µm/year values, not lesson-timescale
  observations. The engine’s steel-ladder factor remains a recorded modelling
  assumption wherever else it is applied (see `simulation.ts`).

## Evidence tables, formative assessment, and teacher results (checkpoint v4)

- **Evidence table:** the observe stage renders the frozen domain observations
  as a table (channel, reading, unit, source) labelled with the attempt that
  was actually completed. Qualitative channels show words, never an invented
  number. No chart is drawn from invented data; the table is the graphic's
  accessible alternative and its text description.
- **Comparison view:** learner-recorded observations from every attempt are
  listed side by side (channel, attempt, note/value), so a retry can be
  compared with the first trial. Nothing is synthesised for missing attempts.
- **Assessment item kinds:** `single` (one choice), `multiple` (exact set,
  any order), and `sequence` (exact order, reordered with buttons — no
  dragging). Grading is deterministic in the domain; there is no runtime AI
  and free text is never scored.
- **Feedback, retries, history:** a wrong answer stays in `explainAttempts`
  with corrective feedback and the hint shown; the learner retries the same
  item. First-try status is tracked separately, so retries never erase the
  record of the first attempt.
- **Reflection:** an optional open text (max 1000 chars, unscored) the learner
  can write from the run stage onward. It is carried, not graded.
- **Checkpoint v4** adds `explainAttempts`, `lastFeedback`, and `reflection`;
  v1–v3 checkpoints migrate with empty defaults and are validated before use.
  On load, content drift is repaired rather than treated as damage: entries
  for items/variables/choices that no longer exist in the current def are
  dropped or defaulted, while structural corruption still loads as damaged.
  Retry restarts explanation and first-try tracking for the new attempt (the
  full attempt history and evidence trail are kept).
- **Teacher results are additive v1:** result files may carry an
  `experiments` section (completion, prediction grade, explanation attempt
  count, reflection) alongside the unchanged missions contract. Older files
  without the section still import. Lab completion is formative evidence and
  is labelled as such — it is not a school grade.
