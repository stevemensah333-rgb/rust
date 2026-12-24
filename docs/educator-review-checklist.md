# Educator / AMPP review request — official labs 1, 3 and 4

**Status: review requested; no review received yet.** This document is the
request pack. Nothing in it claims an educator or AMPP/CCI review has
happened. Please record agreement, corrections or queries against the row
numbers below (in a GitHub issue, annotation, or reply to the maintainer).

Scope: the three required official labs as separate, complete investigations
— **Experiment 1 Corrosion Exposure**, **Experiment 3 Fruit Juice Objective**,
**Experiment 4 Poly Coat** — in the Rust Coast lab frame
(`#/experiment/<id>`). Experiments 2, 5 and 6 are listed only for
availability honesty; they are not under review yet.

## How each lab is built (common pattern)

Every lab is a pure domain session (`src/sim/experiment.ts`): set up →
predict → run → observe → explain → complete. Prediction is locked before
results; observations freeze when the trial runs; completion is possible
only through the explanation; first-try evidence is kept across retries.
Sessions autosave locally (IndexedDB `meta`, keyed by learner profile);
unreadable saves restart fresh with a notice, never a guess. Benches are
2D-first (SVG/HTML); the one 3D-capable bench (Exp 3's galvanic bench) has
a probed WebGL fallback to the identical 2D bench. No lab makes network
requests. Teachers receive, per lab: completed (yes/no), first-try
prediction grade, explanation attempt count, first-try-all-correct flag,
and the learner's optional reflection — exported/imported through the same
validated `.rustcoast` contracts as missions (additive schema versions).

## Experiment 1 — Corrosion Exposure (`corrosion-exposure`)

Source basis: teacher guide pp. 3–8 (proposal §6 table) — qualitative
steel-wool observations at 15–20 minutes and 24 hours; *example outcomes,
not kinetics* (`docs/science-sources.md` Topic 8 area / def `sources`).

| # | Learner-facing claim / task | Source mapping | Reviewer check |
|---|---|---|---|
| 1.1 | Four virtual containers: water, salt water, hydrogen peroxide, peroxide + salt | Guide conditions; screen states "virtual containers only — no real mixing procedure" | ☐ |
| 1.2 | Early (15–20 min) and later (24 h) observations per medium, incl. "murky with small particles", peroxide + salt darkened and disintegrated by the later look | Guide example table, both checkpoints (simulated clock) | ☐ |
| 1.3 | Prediction: most change by 24 h (graded against the guide's peroxide + salt outcome) | Guide table ordering | ☐ |
| 1.4 | Explanation: ACME = anode, cathode, metallic pathway, electrolyte | Guide framing | ☐ |
| 1.5 | Explanation: anode and cathode sites both on one piece of wool | Single-metal corrosion sites | ☐ |
| 1.6 | Explanation: observation vs interpretation pairing ("camera test") | Wording mirrors guide example | ☐ |
| 1.7 | Explanation: conditions comparison pattern across the four media | Guide table | ☐ |
| 1.8 | Explanation: salt water conducts better (electrolyte ions), hence faster cell | Electrolyte role | ☐ |
| 1.9 | Explanation: bubbles in peroxide are not proof of rusting | Observation discipline | ☐ |
| 1.10 | Explanation: protection choice — dry + barrier (not shinier, not more salt) | Transfer to town/missions | ☐ |
| 1.11 | Explanation: limits — qualitative only, no rates or times beyond the two checkpoints | Guide basis stated in-app | ☐ |
| 1.12 | **Needs educator review (V3.2 Task 7).** Optional pier decision after Exp1 (`#/challenge/pier-protection`): steel legs in the sea with a wet-and-dry splash zone; plans paint/coat (after cleaning back to bare steel), galvanise, zinc anodes and a seawater-hosing distractor | science-sources.md "Town challenge (pier)"; qualitative only, no numbers | ☐ |
| 1.13 | Pier: galvanise accepted with either reason (keeps water off, or zinc corrodes instead) | Exp1 guide Q14 (barrier) vs AGA (sacrificial at a scratch); Topic 5 | ☐ |
| 1.14 | Pier: zinc anodes alone complete the decision, while the outcome says they cannot protect the splash zone | Topic 3 (Michels & Powell: CP does not work in the splash zone); Topic 4 | ☐ |
| 1.15 | Pier: "no one best plan for every pier; real structures in the sea can use a coat and anodes together" | Topic 4b (DNV designs anodes for coated steel, offshore); frequency not sourced | ☐ |
| 1.16 | Pier: seawater hosing modelled as feeding rust, tied to the Exp1 salt-water observation | §7 guide example; Exp1 `protect-more-salt` | ☐ |

## Experiment 3 — Fruit Juice Objective (`fruit-juice-objective`)

Source basis: teacher guide illustrative potential differences vs copper in
fruit juice, pp. 17–22 (values in `simulation.fruitCellGuideV`); galvanic
ordering cross-checked against `docs/science-sources.md` Topic 1
(seawater series) and Topic 2 (area effects) where the app generalises.

| # | Learner-facing claim / task | Source mapping | Reviewer check |
|---|---|---|---|
| 3.1 | Sample strips Mg, Al, Zn, Fe, Sn, Pb vs copper; readings Mg 1.800 V … Pb 0.280 V | Guide illustrative values, labelled in-app as examples, *not* standard potentials | ☐ |
| 3.2 | Copper-vs-copper sample reads a true zero (labelled identical-metal extension) | Extension, labelled in def + assumptions | ☐ |
| 3.3 | Glass strip: nonconductive, no meaningful reading; released clips: unavailable, never 0 V | Bench procedure; "unavailable ≠ 0" rule | ☐ |
| 3.4 | Lead swap (red on sample, black on copper) reverses the sign | Guide setup; sign convention stated in-app | ☐ |
| 3.5 | Prediction: which strip is the anode (graded: every guide sample is the anode vs copper) | Guide potentials ordering | ☐ |
| 3.6 | Explanation: why a potential difference appears (different potentials, not juice/maker battery) | Cu–Cu zero counterexample in feedback | ☐ |
| 3.7 | Explanation: electrons in metal, ions in juice complete the loop | Charge-pathway model | ☐ |
| 3.8 | Explanation: electron flow anode → cathode; flow-story sequence item | Electrochemistry convention | ☐ |
| 3.9 | Explanation: lead swap flips sign only | 3.4 assessed | ☐ |
| 3.10 | Explanation: glass shows nothing (open circuit) | 3.3 assessed | ☐ |
| 3.11 | Explanation: open-circuit vs current — meter reading powers nothing | OCV/current distinction | ☐ |
| 3.12 | Transfer: zinc block on a steel hull in seawater — zinc corrodes; do not bolt copper on | Link to town challenge; separate assumptions stated | ☐ |

## Experiment 4 — Poly Coat (`poly-coat`)

Source basis: teacher guide pp. 23–28 — representative qualitative
observations for soda-can aluminium in six environments; *example outcomes,
not rates*. All chemistry is virtual: no concentrations, mixing/handling
instructions, or reenactment anywhere in the app.

| # | Learner-facing claim / task | Source mapping | Reviewer check |
|---|---|---|---|
| 4.1 | Six environments (water, cola, vinegar, strong acid, strong base, copper sulfate + salt) × lined/bare can aluminium | Guide matrix, 12 qualitative outcomes | ☐ |
| 4.2 | Water: little detectable; cola/vinegar: slow, subtle; strong acid/base: vigorous bubbling, possible heat, liner may be left behind | Guide wording; heat/bubbles are symbolic cues, captioned | ☐ |
| 4.3 | Copper sulfate + salt: reaction with copper deposition — explicitly *not* rust (no iron present) | Guide outcome + deposited-copper distinction | ☐ |
| 4.4 | Prediction: most vigorous environment (accepts strong acid *or* strong base) | Guide table (both vigorous) | ☐ |
| 4.5 | Explanation: thin natural aluminium oxide film (passivation) | Oxide vs polymer distinction | ☐ |
| 4.6 | Explanation: applied polymer liner differs from the natural oxide | Two-layer model, cross-section bench | ☐ |
| 4.7 | Explanation: pure observation item ("dulled slightly") vs inferred oxide/hydrogen | Observation discipline | ☐ |
| 4.8 | Explanation: weak acids slowly disturb the oxide film | Guide slow/subtle outcomes | ☐ |
| 4.9 | Explanation: aluminium is amphoteric — strong acid and strong base both attack; hydrogen is the reaction product (virtual cue only) | Guide vigorous outcomes | ☐ |
| 4.10 | Explanation: polymer liner resists and can be left behind as a shell | Guide outcome wording | ☐ |
| 4.11 | Explanation: deposited copper ≠ rust; pH strength alone does not decide (copper sulfate counterexample) | Misconception items | ☐ |
| 4.12 | Explanation: fictional-panel protective choice (intact barrier + maintenance), labelled a classroom model | Transfer; no engineering claim | ☐ |
| 4.13 | **Extension, labelled in-app:** scratched ("damaged") liner sample — attack localises at the break; kept strictly separate from guide trials | Extension codes, bench note, def assumptions | ☐ |

## Experiment 5 — Quick Silver (`quick-silver`)

Source basis: teacher guide pp. 29–32 — aluminium contact with tarnished silver in a warm electrolyte; *qualitative outcomes, not kinetics or measured finishes*. All chemistry is virtual: no electrolyte recipe/composition/quantity/temperature, no smell prompt (the physical guide's odour mention is deliberately omitted), and no real cleaning procedure anywhere in the app.

| # | Learner-facing claim / task | Source mapping | Reviewer check |
|---|---|---|---|
| 5.1 | Fixed virtual setup: tarnished silver item, aluminium contact, warm electrolyte frame; learner chooses arrangement + virtual soak | Guide setup; fixed conditions stated in def + assumptions | ☐ |
| 5.2 | Contact arrangement: dark silver-sulfide tarnish becomes much less visible, silver looks brighter | Guide observation (pp. 29–32) | ☐ |
| 5.3 | Aluminium can darken in the contact arrangement (it is oxidised) | Guide observation; paired-change evidence | ☐ |
| 5.4 | Noncontact control (same electrolyte, no touching): tarnish remains | Guide control comparison (proposal §6) | ☐ |
| 5.5 | Dry pair (touching, no electrolyte): tarnish remains — labelled validity control, not a separate guide observation | Path+electrolyte requirement (proposal §6), explicitly labelled | ☐ |
| 5.6 | Virtual soak presets are app checkpoints; longer soaks change no outcome — no kinetics/times/finishes claimed | Explicit app-band labelling; derivation tests | ☐ |
| 5.7 | Prediction: tarnish lifts / stays, graded by arrangement + soak | Domain channel-value grading | ☐ |
| 5.8 | Explanation: touching path + electrolyte ions let electrons flow aluminium → silver surface | Qualitative electrochemistry, no stoichiometry | ☐ |
| 5.9 | Explanation: tarnish compound reduced back to silver metal; bulk silver not removed; not abrasion, warmth-only or new plating | Identity/misconception items | ☐ |
| 5.10 | Explanation: aluminium oxidised (loses electrons, can darken); no external battery (contrast Exp6) | Paired-change items | ☐ |
| 5.11 | Responsible limits: fictional-item explanation only; valuable/antique/mixed objects need professional assessment — **not universal cleaning advice** | Application caution (proposal §6) | ☐ |
| 5.12 | Safety framing: no recipe, quantities, temperatures or smell prompt; virtual bench only | Def assumptions + lesson plan safety notes | ☐ |

## Experiment 6 — Silver Pennies (`silver-pennies`)

Source basis: teacher guide pp. 33–38 — externally driven zinc plating of a
copper penny; *qualitative outcomes, not rates or thicknesses*. All chemistry
is virtual: no electrolyte composition, concentration, quantity, current or
real battery/chemical assembly recipe anywhere in the app.

| # | Learner-facing claim / task | Source mapping | Reviewer check |
|---|---|---|---|
| 6.1 | Fixed virtual setup: copper penny, zinc electrode, electrolyte, external battery; learner chooses circuit arrangement + powered duration | Guide setup; fixed conditions stated in def + assumptions | ☐ |
| 6.2 | Correct polarity: zinc is anode (+), penny is cathode (−) | Guide arrangement; domain roles asserted in tests | ☐ |
| 6.3 | Correct powered run: silver-coloured **zinc** coating on the penny; hydrogen bubbles may occur | Guide observation wording ("may occur") | ☐ |
| 6.4 | Reversed polarity: roles swap and the intended coating does not form on the penny | Control comparison; no detailed side-reaction claim | ☐ |
| 6.5 | No-power and incomplete-circuit controls: no intended coating | Control comparisons | ☐ |
| 6.6 | Prolonged powered run can look duller; simulated-minute bands are virtual checkpoints, **not** thickness measurements | Guide example appearance + explicit app-band labelling | ☐ |
| 6.7 | Prediction: coating on penny / on zinc electrode / no coating, graded by arrangement + duration | Domain channel-value grading | ☐ |
| 6.8 | Explanation: cathode reduction (zinc ions deposit) and anode oxidation (zinc dissolves as ions) | Qualitative redox, no stoichiometry | ☐ |
| 6.9 | Explanation: external energy drives electrolysis, unlike spontaneous galvanic action | Exp3 contrast item | ☐ |
| 6.10 | Explanation: coating is zinc over copper — not silver metal, not a transformed penny | Identity misconception items | ☐ |
| 6.11 | Explanation: bubbles/duration are not proof of identity or thickness | "May occur" + duration-limit items | ☐ |
| 6.12 | **Deferred, not hidden:** no stray-current extension is mixed into the core lab | Def assumptions + lesson plan modelLeavesOut | ☐ |
| 6.13 | Tactile lead placement (positive/negative targets, source toggle, electrode taps) maps onto the same `circuitMode` outcomes; same-electrode and missing-lead placements announce why they are invalid | Presentation mapping in `silverPenniesView.ts`; keyboard/tap e2e | ☐ |
| 6.14 | Close-up coverage/finish textures (patchy brief, broad standard/prolonged) are visual cues from the recorded band only — copper rim remains visible; never an area or thickness claim | Bench close-ups + coverage note | ☐ |
| 6.15 | Forced-2D / WebGL-unavailable rendering shows the identical recorded outcome (renderer-independent 2D equivalent) | `data-presentation` via shared quality decision; fallback e2e | ☐ |

## Cross-lab items for the reviewer

| # | Item | Where to check | Reviewer check |
|---|---|---|---|
| X.1 | Terminology consistency (potential difference, anode/cathode, electrolyte, observation vs interpretation, bath vs solution) | Defs in `src/content/experimentDefs.ts`; strings in `src/content/strings.ts` | ☐ |
| X.2 | Example-vs-data labelling: guide example outcomes never presented as measured real-time data; extensions labelled as extensions | 1.2, 3.1–3.2, 4.13 | ☐ |
| X.3 | Safety framing: everything virtual; safety notes in lesson plans (`src/content/lessonPlans.ts`) forbid reenacting strong trials | Lesson plans + in-lab notes | ☐ |
| X.4 | Teacher record sufficiency: completed / prediction grade / attempts / first-try-all / reflection per lab | `src/classroom/service.ts`, dashboard rows | ☐ |
| X.5 | Availability honesty: all six experiments are complete labs (Exp 1/2/4/5/6 with specialist benches in-frame, Exp3 bench-ready) — catalogue says exactly this | `src/content/experiments.ts`, landing + student hub | ☐ |

## Known items flagged for reviewer attention (not lab readings)

- `src/content/simulation.ts` carries two honestly flagged `PLACEHOLDER`
  values (a dry-air rate "set equal to carbon steel"; voltmeter display
  jitter). Both feed the *mission* bench model only; a regression test
  proves no lab derivation ever surfaces a placeholder reading. Reviewer
  may still wish them sourced or removed.
- The shipyard *mission* (outside these labs) uses game-value anode
  costs/masses/budget, labelled as game values in code with the
  design-life principle sourced to DNV-RP-B401 in `docs/science-sources.md`
  Topic 4. The town challenge deliberately reuses none of those numbers.
  Whether learner-facing mission copy labels the economy clearly enough
  is a fair reviewer question.
- Several UI mediums from an earlier internal review remain open (stage
  navigation, control exposure, dialog focus, first-try labelling). They
  do not affect domain correctness; list available on request.

## Verification snapshot at time of request

- Unit tests: 895 passing locally (typecheck clean), including per-lab
  teacher-export tests for Exp 1, 2, 3, 4 and 6 and placeholder-free derivation
  checks over every apparatus combination of every def.
- Production build within budgets: dist 3831.9 KB / 5120 KB, single-file
  1924.3 KB / 5120 KB, first-screen JS 255.8 KB gz / 500 KB.
- Full browser CI (all suites, three browsers) is the production gate and
  runs on every change; latest run recorded in `docs/progress.md`.
- Availability: Exp 1, 2, 3, 4, 6 complete investigations. Exp 5 basic
  labs completable in the generic frame; specialist benches planned.
