# Scientific experiment session domain

The pure TypeScript domain behind the six official cKit experiments,
implemented and tested before any presentation work. Written 2026-12-19.

## Where things live

| Piece | File | Notes |
|---|---|---|
| Catalogue (number, title, question, town link, availability) | `src/content/experiments.ts` | Unchanged; the stable official ids come from here |
| Session definitions (variables, channels, prediction, explanation, sources, assumptions) | `src/content/experimentDefs.ts`, types in `src/content/types.ts` | Typed content, validated by `experimentDefs.test.ts` |
| Session machine, derivations, checkpoint format | `src/sim/experiment.ts` | Pure: no rendering, no DOM, no storage (enforced by `src/sim/boundary.test.ts`) |
| Persistence glue | `src/data/experimentSessions.ts` | Device-local `meta` records; see Deviation below |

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
(`completionSummary`) reports attempts, first-try prediction grade,
first-try explanation success, checkpoint count and learner-observation
count; presentation decides what to show.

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
only (`challengeLink`). Currently only Fruit Juice Objective links the
shipyard mission, and its `separateAssumptions` record that the mission's
design life, budget, anode sizes and steel allowance are story/game values
(DNV-RP-B401 sets no design-life length). Experiment sessions never read
mission state and mission outcomes never change experiment readings; town
links in the catalogue are settings, not challenges, and carry no link.

## Persistence, migration, and the deviation

Sessions save as versioned checkpoints
(`{version, experimentId, state}` — v3 current; v3 added `simulatedMinutes`,
the trial's simulated elapsed time, a recorded condition frozen into each
evidence checkpoint — never real waiting, never affecting a reading; v1/v2
checkpoints migrate with 0) in the existing `meta`
table under `experimentSession:<profileId>:<experimentId>` keys, with the
same per-key save queue as mission saves. Load validates strictly
(unknown variables, bad units, broken cross-field invariants →
`damaged: true` and a fresh session, mirroring mission loading) and
sessions resume mid-flow on reload.

**Deviation from the backup schema (documented, deliberate):** sessions are
device-local working state in `meta`, like other meta records, and are
**not** included in `.rustcoast` backups. Restoring a backup on a new
device restores mission progress but not in-progress experiment sessions;
on the same device, sessions survive a restore (meta is untouched by
restore) and are removed by Clear local data (which clears meta). The
existing Dexie schema (v3) and backup format (v3) are unchanged — no new
table, no backup version bump — because `meta` already fit a keyed,
unknown-valued, device-only record. If sessions ever need to travel inside
backups, that is a deliberate v4 change, not a silent one.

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
