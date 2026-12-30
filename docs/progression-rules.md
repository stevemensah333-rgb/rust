# Progression rules (V3.2)

The town is an expedition route of six stops. Everything on it is worked out
from evidence that already exists. Nothing about progress is stored by the
route: no unlock flags, stars, points, ranks or achievement grants.

Code: `src/town/route.ts` (`routeStates`, `appliedExperiments`). Application
per lab: `APPLICATION_FOR_EXPERIMENT` in `src/content/tasks.ts`.

## The six stops (official order)

| Stop | Place | Official investigation |
| --- | --- | --- |
| 1 | Harbour | Experiment 1: Corrosion Exposure (`corrosion-exposure`) |
| 2 | Materials workshop | Experiment 2: Mr. Copper and Miss Sulfate (`mr-copper-miss-sulfate`) |
| 3 | Shipyard | Experiment 3: Fruit Juice Objective (`fruit-juice-objective`) |
| 4 | Market | Experiment 4: Poly Coat (`poly-coat`) |
| 5 | Restoration studio | Experiment 5: Quick Silver (`quick-silver`) |
| 6 | Plating facility | Experiment 6: Silver Pennies (`silver-pennies`) |

## Route states

Each stop has one of five states, taken from the task projection (C16), which
itself comes from `evaluateCompletion` and the application records.

- **Completed**: the official task is done (the canonical validator says the
  investigation is completed or mastered).
- **Mastered**: Completed, and the lab has a linked application decision, and
  that decision is done. Labs with no application (today: all but Exp1 and
  Exp3) top out at Completed and never read Mastered.
- **In progress**: the official task is started but not done.
- **Available**: not started, and either it is stop 1, or the previous stop is
  Completed or Mastered, or the lab is assigned by the teacher (class scope).
- **Locked**: not started, and none of the above.

The next stop is the first stop, in order, that is not Completed or Mastered.

## The soft lock

The lock is on the map only.

- A locked pin stays visible, focusable and selectable. Its panel says to
  finish the previous stop first, and offers a secondary link that opens the
  same canonical attempt.
- A stop that is in progress or completed is never shown Locked, and there is
  no cascade: finishing stop 4 early does not unlock stop 3.
- In class scope, every lab in the class's `experimentIds` is Available
  (teacher override).
- Tasks and the Experiments catalogue, the landing list, teacher links,
  class-assigned labs and Field Scan links are never gated.

## On the map

- One route joins the six stops in official order along the town's streets
  (`EXPEDITION_ROUTE` and `routeLegs()` in `src/ui/world/geo.ts`). The 3D town
  and the illustrated map draw the same five legs.
- A leg is **walked** when the stop it leads into is Completed or Mastered
  (`walkedLegs` in `src/town/route.ts`); otherwise it is **ahead**. Walked is a
  solid line, ahead is dashed: the pattern tells them apart, not only colour.
- Each pin shows its state with a shape: a lock badge (Locked), its number
  (Available), a half-filled badge (In progress), a check (Completed), a check
  and a flag badge (Mastered). The next stop has a "Next stop" tag.
- The town follows the active learner. A class learner's town is
  `#/explore?profile=…`, and their class's assigned labs are Available.

## Two marks

1. **Completed**: the official validator passed.
2. **Applied in town**: the learner made the lab's protection decision. Only
   two labs have one: Exp1 (made inside its game, when the protected ship
   reaches harbour) and Exp3 (the shipyard decision).

Points and stars from the six games show beside the marks and the rank
(v3). They never change a mark, a rank, an achievement or the 6/6 count.

Mastered is both marks (or just Completed where there is no application). The
canonical first-try `mastered` flag stays for teachers only. It is not used
for student marks, route state, ranks or achievements.

## Application decisions

| Lab | Decision | Route | Opens |
| --- | --- | --- | --- |
| Exp1 | Protect the ship's hull (the voyage record's `plan`) | Inside the Experiment 1 game | During the game |
| Exp3 | Protect Kojo’s boat (`application:shipyard-anode`) | `#/challenge/shipyard-anode` | After Exp3 is completed |

- Owner ruling (24 Dec 2026, "gate both"): every decision opens after its
  own lab (`opensAfterLinkedLab` in `src/content/tasks.ts`). This is worked
  out from evidence each time: it is open when the linked lab is Completed,
  or once a decision for it is recorded. Saved decisions, marks and
  achievements are never hidden or taken away. Until then the town place and Tasks do
  not offer it, it is never suggested as the next step, and its own page
  says to finish the lab first, with a link to the lab.
- Since v3 the separate pier decision page is no longer offered. A pier
  decision saved before then still counts for the mark, the achievements and
  the town's look; a plan from the game is drawn ahead of it. Harbour
  protector is earned by either. Grading is shared with the shipyard (`gradeDecision` in
  `src/town/challenge.ts`, tables in `src/content/challenges.ts`).
- Records are per learner (`townChallenge:<scope>:<id>`) and travel in
  `.rustcoast` files since version 7.
- Owner ruling (24 Dec 2026, "keep the winning plan", both decisions):
  once a decision is done, a later check with a pair that does not fit
  keeps the saved completing pair (`choiceId`, `justificationId`). The
  check still counts: `attempts` and `updatedAt` go up. The page shows the
  outcome of that wrong check for this visit only; after a reload the
  decision page and the town show the winning plan. A later check that
  fits saves its own pair. Before the decision is done, every check saves
  its own pair. The rule is `nextChallengeRecord` in
  `src/town/challenge.ts`. The record format, its validator, backup
  version 7 and teacher files do not change, and the town never writes
  evidence.

## Town restoration (Task 8)

The town draws four places from the learner's own evidence
(`townVisualState` in `src/town/restoration.ts`). It is worked out on
every load, in the learner's own scope, and never stored; the town never
writes evidence.

| Place | Look | From |
| --- | --- | --- |
| Harbour pier | Rusty legs (default), painted legs, rusty legs with zinc blocks or powered anodes at the waterline, or galvanised legs | The Exp1 game's plan: coating → painted, zinc blocks → anodes, impressed current → powered anodes. With no game plan, a pier decision saved before v3 |
| Shipyard | Zinc anodes on the hull | The shipyard decision is done (zinc anode is its only accepted plan) |
| Materials workshop | A display of metal samples in a blue tray | Exp2 officially completed |
| Market | A stall with coated and bare aluminium pans | Exp4 officially completed |

- The town draws the saved pair's plan, which is the winning plan (see
  "keep the winning plan" above). Records saved before that ruling can
  hold a later pair that does not fit while "done" latches. For those the
  town draws the saved pair only if it still grades as complete, else the
  shipyard's only accepted plan; a done pier decision in that state stays
  rusty and the harbour panel says to check a plan that fits to show it
  again. A wrong plan is never drawn.
- Painted and galvanised legs carry no old rust (cleaned back to bare
  steel, or new). Zinc anodes leave the splash-zone rust, which they
  cannot protect, and the shipyard's rust stays too.
- The 3D town and the illustrated map draw the same variants. The
  selected place names its change in words, and a caption says the town
  is a model and does not show a real structure. Nothing is animated.
- Completing Exp1 or Exp3 alone changes no structure; the decision does.
  None of this changes 6/6, marks, route states or teacher results.

## What never counts

- Visiting a place or opening a screen.
- Using apparatus, or incomplete attempts (these only give In progress).
- Optional field and application tasks, for any official state. Applications
  only add the Applied mark; they cannot complete a lab.
- Field Scan results, photos or the experimental AI.
- Hints, wrong answers or extra attempts do not reduce any state.

## Storage

Nothing is stored. `routeStates` is a pure function of the projection (and,
in class scope, the teacher's assigned experiment IDs). The same evidence
always gives the same route. Only the six official labs change 6/6, and
teacher results are unchanged.
