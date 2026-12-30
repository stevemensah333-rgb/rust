> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../product-spec.md).

# RUST COAST
## An interactive field notebook for corrosion science

**Comprehensive product, design and technical proposal — v3.1 (game-first refinement specification)**  
**Digital cKit Challenge | 22 December 2026 (updated)**  
**Project owner:** Stephen • **Status:** Owner-directed development baseline; implementation and performance validation pending

> Rust Coast makes the invisible chemistry of corrosion tangible. Students investigate a coastal town, conduct virtual experiments, record evidence in a field notebook, and apply what they discover to protect the places and objects that matter to the community.

This proposal consolidates the design direction, official cKit experiment coverage, implementation approach, and competition delivery strategy. It is intended to become the shared specification for Stephen, Codex, Claude Code and other development tools for development. It specifies the refinement of the existing Arena-built prototype, not a claim that V3 is implemented or the final competition submission. The target is a useful, finished learning product, not a technology showcase at the expense of the science.

---

## 1. Product decisions at a glance

**An interactive field notebook for corrosion science.** A student becomes a coastal investigator, discovers problems in a central expedition hub, performs official cKit experiments, observes real-world corrosion and builds a field notebook through play. The world and the experiments are one game, not two curricula. The notebook is the player's collection, not the dominant layout of every screen.

| Component | One responsibility |
|---|---|
| Landing | Establish the world, start/resume, direct experiment access, teacher entry, local progress files |
| Expedition hub (town) | Central game home: active objective, six locations, tasks, resume and progress |
| Tasks | Investigation objectives, optional field assignments and linked applications; one evidence-derived expedition record |
| Lab | Discover through progressive, apparatus-first play; one canonical state and evidence record per attempt |
| Field Scan | Bring real observations into the learning loop; manual-first and optional validated on-device recognition |
| Notebook | Collect predictions, observations, results, explanations, field records and reflections |
| Ama | Continuous offline expedition companion, short contextual prompts and hints |
| Teacher | Assign, inspect and assess the same official investigations through local exchange |

**Platform:** retain React/TypeScript/Vite, offline PWA and portable standalone HTML. Three.js is a presentation layer, not a prerequisite for learning. Keep six official experiments, teacher workflow, local .rustcoast files, and optional separately installed ML.

### 1.1 What Rust Coast is — and is not

A real public website that leads into a coherent educational game, not a dossier or textbook with interactive pictures, a collection of unrelated minigames, a city-building simulator, a commercial corrosion diagnosis tool or a cloud chatbot. Do not rebuild the application from scratch. Use the [V3 refinement playbook](Rust_Coast_V3_Refinement_Playbook.md) for execution and the existing [Field Scan and Ama playbook](Rust_Coast_Field_Scan_and_Ama_Playbook.md) for model work.

## 2. Competition alignment and existing project audit

### 2.1 Submission requirements

Source: the supplied Digital cKit Challenge Team Contest Kit, particularly **00 Start Here**, **01 Judging Matrix**, the six experiment handouts, the teacher guide and **05 Submission Templates**.

| Requirement | Proposed response | Release gate |
|---|---|---|
| Gamified browser prototype | Rust Coast student lab, notebook, coastal challenges | Required |
| At least three official cKit experiments | Complete 1, 3, 4 first; design and attempt all six | Required |
| Teacher module | Lesson plans, dashboard, quizzes, local class setup/results workflow | Required |
| Accessibility and feasibility | Offline operation, low-spec modes, keyboard and touch support, readable scientific content | Required quality gate |
| Submission documentation | One-page project summary and teacher guide using supplied templates | Required |
| Source code/design materials | Deliver through the official team repository per contest instructions | Required |
| Demo video | Short optional walkthrough, maximum three minutes | Bonus, only after core |
| Team eligibility | Confirm registered team of 2–4 eligible AMPP student members and all applicable terms | Administrative gate |
| Deadline | January 4, 2027, 23:59 UTC (same local time in Ghana), per kit | Confirm against official portal |

Judge-facing priorities: educational value, engagement, feasibility, accessibility, creativity and cost effectiveness. Extra official experiments, original additional learning gameplay, corrosion identification via photo/AR, careers, roadmap, a demo and other eligible features can earn bonus credit under the matrix; the counted bonus is capped at 40. Prioritize three complete official labs and teacher/offline gates. The owner has approved Field Scan and Ama as a bounded expansion: a real local photo-based investigation with optional validated on-device vision, not online diagnosis or AR for its own sake. Corrosion identification can be eligible for up to 20 bonus points; scoring is discretionary and no points are assumed. Scoring is discretionary, not guaranteed.

Before public sharing or submission, verify the participant agreement/portal rules for pre-existing work, AI use, disclosure, asset rights, public deployment and team repository access. The provided kit alone does not settle all of these questions.

### 2.2 What exists today

The [deployed prototype](https://rust-sepia.vercel.app/) and [repository](https://github.com/stevemensah333-rgb/rust) are the refinement baseline. The owner has completed the initial Arena prompt sequence. The product now presents a landing page, town including earlier trial missions, six official experiment screens, a notebook and teacher functionality. Correction from the C01 audit (22 Dec 2026): Field Scan and the unified task list are planned, not implemented; Ama is currently fixed town dialogue, not the contextual tutor; and the shared completion rule marks a lab complete after one trial plus explanation, so no lab is claimed complete until its C04 validator passes. Screen availability is not proof of scientific correctness, full completion, working ML, or offline performance.

The visual review identified a dossier-like laboratory presentation that reveals expected answers before investigation (especially Exp. 2), excessive simultaneous instructions and source panels, card-like apparatus, congestion, a primary action below the first desktop fold, redundant decorative notebook labels, inconsistent laboratory styling, simplistic flat harbor artwork, promising but underdeveloped 3D composition, and duplicated practice paths. Some town locations still advertise unfinished content. One previously saved Corrosion Exposure attempt displayed completion while a later observation was not recorded; audit whether this is legacy state or a rule defect. Do not certify historical attempts without evidence.

Earlier recorded checkpoints (557 unit tests, 142 end-to-end tests, ~875 KB PWA/~887 KB single-file, 165.6 KB initial gzipped JS) are historical, not current measurements. Rerun on the actual baseline, without relying on security-relaxing browser flags as compatibility evidence.

### 2.3 Keep, revise, build

| Keep | Revise | Build or verify |
|---|---|---|
| Existing repository, six labs, scientific sources and state | Unify town and official lab routes | Canonical location-to-experiment registry and migration tests |
| Local storage, backups, class packs, portable build | Landing, shared shell, lab and notebook presentation | Completion criteria derived from required evidence |
| Existing renderer assets and accessible equivalents | Environmental composition, tactile bench and contextual controls | Measured graphics and offline gates |
| Town "Engineer Ama" dialogue (Field Scan not yet built) | Ama as contextual guide; build manual Field Scan | Real validated model pack only if gates pass |

Keep history and small reversible commits on main; no wholesale replacement.

## 3. Learning experience

### 3.1 Audience and outcomes

Secondary-school learners and teachers; accessible to curious independent learners. Students predict, control variables, observe, explain corrosion and protection mechanisms, distinguish model outputs from real measurements, and transfer evidence to new situations.

### 3.2 Core learning loop

Enter the expedition hub → accept or resume a clear investigation objective → encounter a question through the town or field observation → predict → manipulate apparatus → observe and record required evidence → discover/explain/assess → optionally apply the finding → return to the hub with a new notebook discovery. Show one primary objective at each moment, reveal explanations at the time of discovery, keep equipment labels, safety and essential instructions available. Ama gives targeted hints rather than answering the investigation for the learner.

Three equivalent entry routes: town hotspot, direct experiment catalogue/teacher assignment, and Field Scan recommendation. All resolve to the same stable official experiment ID and current attempt for the active learner/class context. Preserve that attempt on navigation; allow an explicit new attempt. No duplicate labs, assessments, stars or progression systems. Direct access is always available without story gates. Anonymous exploration and class records remain distinct.

### 3.3 World and story

A fictional miniature West African coastal town informed by Ghana's coast, not a literal recreation of a real site. Six canonical locations form a navigable expedition:

| Location | Official investigation | Context question |
|---|---|---|
| Harbor / waterfront steel fittings | 1 — Corrosion Exposure | Why does steel deteriorate differently in different environments? |
| Materials workshop | 2 — Mr. Copper and Miss Sulfate | What happens when metals and solutions interact? |
| Shipyard | 3 — Fruit Juice Objective | How can an electrochemical cell help explain corrosion protection? |
| Market / household materials | 4 — Poly Coat | How do coatings and conditions influence corrosion? |
| Restoration studio | 5 — Quick Silver | How can surface tarnish be addressed? |
| Plating facility | 6 — Silver Pennies | How can a metal surface be modified? |

These are contextual links, not substitutions for the official procedure. In particular the fruit cell is a teaching analogue, not a measurement of seawater or actual ship corrosion. Each hotspot opens a short problem, the official bench and optional evidence-based field decision. The Rusting Pier is the contextual story for official Experiment 1 (harbor), not a new mission/ID. Bridge/pipeline/pier may remain scenery or context for a linked investigation, never separate practice tracks, unfinished destinations or independent progress.

Town feedback may illustrate a scientifically appropriate protection decision. Do not magically reverse corrosion or imply verified safety. Investigation completion and optional application outcome are distinct within one canonical record. Show progress such as 2/6 investigations complete, derived from evidence, not stars or visits. Exception (owner, 28 Dec 2026; Experiments 3 to 6 added 29 Dec): Experiments 1 to 6 may show points, stars and a game budget, earned from predictions, answers and decisions. They are saved per student and never change the 6/6 completion count. Prices are labelled "game budget". No lives, streaks, timers or leaderboards. Preserve historical town missions only as legacy data unless exact evidence equivalence is independently verified.

### 3.4 Central expedition hub and unified task system

The student start/continue route opens the town as the central game home, not another dashboard of disconnected modules. Use the map as the visual center, one active objective/resume action, concise official progress (e.g. 2 of 6 investigations), quick access to the task list, Field Scan and personal notebook, and optional Ama greeting/context. A direct six-experiment list and teacher-assignment access remain available without map interaction or story gate. Centralized means shared local experience, not a server.

| Task category | Minimum release behavior | Evidence and completion |
|---|---|---|
| Official investigation objectives | One per canonical experiment; show the existing active attempt and next required action | Derived from actual validated lab requirements; only these count toward 6/6 |
| Field assignments (optional) | Find a safely accessible visible-corrosion example; find a protective coating; compare protected and unprotected objects | Link one or more learner-confirmed field observations, or a labeled manual/curated alternative; no model/camera required |
| Application tasks (optional) | Use the corresponding official evidence to justify a fictional protection decision, e.g. the Rusting Pier | Linked experiment/application evidence; never certifies a real structure or substitutes for official lab completion |

A single task projection reads canonical evidence and the active learner/class scope. Task conditions are typed and idempotent: reopening or saving twice cannot duplicate progress. Keep field tasks distinct from official completion, and optional achievement cues (first field discovery, full observation coverage, justified protective decision) derived from evidence rather than a new points/currency engine. (Experiments 1 to 6 rewards exception: see section 3 above.) No lives, mandatory streaks, competitive timers, leaderboards or locked experiments. Any optional field task may be skipped; an assigned lab can start immediately. Do not compel camera use, photo retention, physical experiments or access to hazardous/restricted places. Learners can describe an object or use a clearly marked curated example instead; distinguish these provenance types rather than claiming a real field visit.

### 3.5 Discovery-driven gameplay

The laboratory stages are presented as an interactive sequence, not a form with all sections expanded: a short contextual briefing; prepare; predict; perform and observe; record; reveal and explain; check learning and optionally apply. Adapt stages to actual cKit procedure, not a universal forced wizard. Each state has one clear primary action, visible apparatus, short actionable text and progress derived from required evidence. Let students inspect prior evidence, ask for help and return to incomplete observations without losing state.

Do not show expected outcomes, reference activity order or answer-key explanations before the corresponding prediction/observation task. During the experiment, show genuine results only after the corresponding trial; reveal the mechanism and source-reviewed explanation when the student has reached that learning moment. Allow explicitly requested hints; preserve safety labels, accessible instructions, source provenance and teacher access. The learning-check content is a reviewed question bank: select a manageable brief check covering required objectives, use extra questions for optional practice/teacher assignments, and shuffle options by stable answer ID where appropriate (not positional answer keys or rankings).

The notebook grows from learner actions: field discoveries and actual experiment evidence, predictions and reflections, with optional images kept locally by consent. Detailed scientific explanations and references are accessible in a compact reference/methodology panel and teacher workspace. They are not persistent answer-revealing sidebars during gameplay. Do not remove scientific content merely to reduce reading load.

## 4. Design language and art direction

### 4.1 Signature aesthetic

A cinematic, approachable educational adventure for young learners in a contemporary coastal science museum style: tactile, visually legible, curious and playful without being preschool-like. The notebook is a collectible scientific journal inside the game; do not spread dossier borders, paper layouts and dense textbook panels across the entire application. Use AMPP-inspired red and white for the product identity, natural materials and coastal colors for the world. Do not imply official endorsement or use an official logo without permission. The [Bright Futures Framer reference](https://brightfutureskids.framer.website/) informs compact navigation, a strong focal image, clear first-fold action and restrained program gateways; do not copy its exact interface, preschool aesthetic, assets or marketing content. Retain the existing codebase rather than rebuilding in Framer.

### 4.2 Visual tokens and rules

Proposed starting tokens (verify contrast and actual palette before adoption):

| Role | Token |
|---|---|
| Brand crimson / active action | #C8102E |
| Warm white / surface | #F8F7F3 |
| Ink / charcoal | #202326 |
| Steel neutral | #A4ADB4 |
| Oxide / material rust | #A4512D |
| Ocean / environmental blue | #245C7A |
| Protection accent, sparing | #3FE0C5 |

Warm white may replace redundant paper tones; use paper texture subtly, not on every surface. Keep existing locally bundled Bricolage Grotesque and Atkinson Hyperlegible if they work for the refined system. Typography should be human-scaled, consistent, readable, with clear hierarchy. Brand red is not synonymous with hazard or oxide: use semantic labels/icons/patterns alongside colors, reserve rust textures for appropriate materials, verify contrast. Avoid excessive cards, decorative numbering, nested frames, badges, huge headings and repeated copy.

### 4.3 The three scales

- **Website:** editorial, concise, strong hero composition. A clear start/resume action, secondary experiment access and visible local progress entry.
- **World:** a composed orthographic or near-orthographic diorama with believable terrain, shoreline, water, industrial structures, vegetation, wear and lighting. Six hotspots with labels; purposeful camera motion and a complete accessible list. No open world or simulated crowds.
- **Bench:** tactile, recognizable apparatus, clear scale and readable controls. Staged lighting and material differentiation, stable viewpoint with limited optional inspection. UI does not cover apparatus. Chemistry state is independent of rendering. Notebook feels like a genuine collection of discoveries, not a dashboard of unrelated metrics.

### 4.4 Art production without manual 3D modeling

Arena and coding agents generate original low-poly procedural assets, local textures and Three.js scene components. Use reusable primitives/instancing, small compressed assets and static composition. No manual Blender requirement, no runtime remote imagery, no heavy physics engine or cinematic video dependency. Preserve complete 2D alternatives; avoid decorative SVG overload. Profile before adding postprocessing, shadows, reflections or higher geometry. License and credit all imported assets.

## 5. UI and UX specification

### 5.1 Information architecture

Landing is the public entry. Student experience shares one game shell: Explore (central town/expedition hub), Tasks (official investigations and optional objectives, with direct six-experiment list), Field Scan, Notebook; secondary Settings / Your data; teacher workspace separately styled but consistent. Ama follows investigation context and is available as a small help affordance, never a competing top-level destination or forced modal. A lab opened from any route has the same URL/state identity; retain origin for return navigation only.

### 5.2 Screen and component contracts

| Screen | Primary purpose | Required behaviors |
|---|---|---|
| Landing | Welcome and enter learning | Start/continue, direct experiment catalogue, save/load, teacher entry, Field Scan discoverability |
| Expedition hub | Central game home | Town scene, six canonical locations, accessible list, active objective/resume and genuine progress |
| Tasks | Find a clear next objective | Official investigations, optional field and application assignments, linked evidence and direct access; no separate scoring |
| Experiment catalogue | Fast direct access | Same six official IDs, actual status, title and concise learning question, no duplicate routes |
| Lab | Discover through play | Apparatus centerpiece, one contextual action at a time, prediction before outcomes, reveal after observations, short assessment, durable resume/reset; accessible 2D |
| Field Scan | Observe and connect | Capture/file/manual, explicit consent, uncertainty, learner confirmation, recommend relevant lab, notebook record |
| Notebook | Growing discovery collection | Browse actual investigation/field records and optional pictures; reflect and reopen incomplete work; evidence details on demand, save progress |
| Ama | Contextual assistance | Short reviewed hints, escalating only when requested/appropriate, no spoilers by default, accessible dismissal |
| Teacher | Local class workflow | Assignments, lesson plans, result import, canonical evidence/coverage, printable views |
| Your data | Portable continuity | Offline readiness, download/load .rustcoast, confirm replace, clear errors, graphics/settings, optional model pack |

### 5.3 Primary website / landing experience

Compact desktop header, cinematic coastal hero (locally bundled static fallback, optional lazy-loaded 3D), concise value proposition and one strong start/continue action visible in the initial viewport. Secondary experiment entry and clear save/load controls. A small gateway section can communicate the six investigations, Field Scan and notebook without repeating the hero. Teacher access clear. No autoplay media, oversized heading, promotional filler, unrelated statistics or stacked explanatory cards. On mobile prioritize useful content and controls rather than forcing identical desktop composition.

### 5.4 Responsive layout

Desktop lab: focused apparatus plus one primary contextual action, concise Ama prompt when useful, collapsible notebook/evidence drawer and minimal game HUD. No answer-key or methodology sidebar by default; references available via intentional access. Mobile: same gameplay sequence, not a long scrolling dossier; apparatus first with accessible controls and evidence below/in a non-obstructive panel; no horizontal scrolling, avoid pinned panels trapping the viewport. Town scene and selection list remain usable independently. Honor zoom, keyboard, focus, touch, screen readers and reduced motion. Test actual narrow and wide viewports; no first-fold button guarantee at extreme text zoom if it compromises accessibility.

### 5.5 Interaction patterns

Direct tap/drag/keyboard as equivalent commands; explicit labels for samples, meters, polarity and states; distinguish unavailable, not observed, zero and failed measurement. Simulated time is clearly marked. Keep scientific citations, detailed explanations and limitations under an accessible reference/methodology section, without removing traceability. Present actual outcomes and the mechanism at the appropriate learning stage; do not reveal expected answers before prediction and observation. Show action feedback, undo where scientifically valid, durable autosave and confirmed reset. Never auto-complete a trial merely from visiting its stage. Missing required conditions/checkpoints/assessment must prevent completion. Reflect user learning in notebook and teacher outputs without fabricating observations or grading open text with AI.

## 6. The six official cKit experiments

These are six distinct investigations, not six skins of a single galvanic mini-game. The official experiment handouts and teacher guide define the scientific basis. The activities are virtual simulations with qualitative and, where provided, example quantitative outcomes. They model observable relationships, not laboratory kinetics or precise chemical concentrations. Any extension is clearly labeled as an extension, not an official cKit procedure.

Each experiment ships with an objective, prediction, controls and apparatus, recorded evidence, explanation, formative assessment, teacher lesson plan, and a text/2D accessible mode. The following design specifies the intended experience; precise reaction visuals, labels and example values must be checked against the source and reviewed by a knowledgeable educator before release.

### Experiment 1 — Corrosion Exposure

**Investigation:** What conditions affect the corrosion of iron/steel?  
**Town link:** Harbor / waterfront steel fittings — The Rusting Pier (contextual title; official ID remains Corrosion Exposure).  
**Source:** cKit Exp. 1; teacher guide printed pp. 3–8.  
**Core release priority:** Required.

**Bench:** Four labeled clear containers with steel wool under the same comparison conditions except the liquid: water; salt water; hydrogen peroxide; hydrogen peroxide with salt. Use a short pier briefing, prepare and label all four containers, predict fastest/slowest, initiate virtual exposures and record initial and 5-minute observations and the guide's 15–20-minute comparison. The 24-hour example is a clearly labeled optional extension unless the existing reviewed digital curriculum explicitly requires it; preserve previously supported checkpoints and never silently change completion eligibility. Audit and document required checkpoints against the official source before changing validation. No real physical mixing instructions are required by this interface.

| Virtual condition | 15–20 min example | Optional 24 h example |
|---|---|---|
| Water | Little visible change | Visible rust |
| Salt water | Some murkiness or small particles | Visible rust |
| Peroxide alone | Little/no visible rust in the guide's example | No visible rust in the guide's example |
| Peroxide with salt | Extensive visible reaction and disintegration in the example | Darkened/disintegrated wool |

These observations reproduce the pattern in the guide, not fixed outcomes for every real sample. Avoid inventing mass-loss percentages or using the accelerated virtual time rate as a real-world forecast.

**Graphics:** Individual stylized wool curls, limited particle/flake sprites, opacity changes and spreading rust masks, comparative close-up. The early and later views should be visually distinct. No expensive fluid dynamics.

**Atomic view (optional lightweight Atomic Zoom):** After observing the relevant trial, show a guided diagram or short accessible animation rather than an expensive molecular simulation. Four corrosion-cell requirements: anode, cathode, metallic pathway and electrolyte (ACME). Demonstrate oxidation, electron motion through the metal and ionic transport through the electrolyte; oxygen availability and dissolved ions matter. Distinguish an observed color/bubble from the scientific explanation. Peroxide may produce oxygen bubbles according to the guide, not every bubble is hydrogen.

**Evidence and assessment:** Select/rank the observed changes, identify conditions that differ, explain why electrolytes matter, label the corrosion-cell components and choose a justified mitigation. Teacher assesses comparison quality and correct reasoning.

**Application:** Choose between keeping a vulnerable steel fitting dry, an intact coating, or another well-justified mitigation in a fictional coastal setting. Explain why salt exposure can matter. A simplified visual outcome is not a real maintenance prescription.

**Curriculum:** HS-PS1-5 and HS-PS1-6 as listed in the guide; align locally with teacher objectives.

**Acceptance:** All four trials are independently comparable at every validated required checkpoint; optional later evidence is distinguishable; observations match the guide; no fictitious precision; explanation identifies ACME; all interactions work with keyboard and 2D mode.

### Experiment 2 — Mr. Copper and Miss Sulfate

**Investigation:** Why do different metals react differently with dissolved copper ions?  
**Town link:** Materials workshop.  
**Source:** cKit Exp. 2; teacher guide pp. 9–16.  
**Release priority:** First additional official experiment.

**Bench:** Brief Ama introduction to a mystery blue solution, then virtual sample preparation/labeling, prediction and six observations; reveal copper sulfate and the reference activity series only after evidence has been collected and the learner has attempted the comparison. Six metal sample choices (magnesium, aluminum, zinc, iron, tin, lead) and separate blue copper sulfate solution trials. Predict activity, compare at consistent virtual observation times and note which changes are fast, delayed or subtle. Include the guide's aluminum/passivation context and its role in reaction behavior; do not give a practical chemical mixing recipe.

| Metal | Example observed change to represent |
|---|---|
| Magnesium | Rapid change, bubbles and reddish copper deposit |
| Aluminum | Delay due to oxide film, then reaction and fading blue in the guide's conditions |
| Zinc | Dark/red copper deposit |
| Iron | Reddish copper deposit, not simply iron rust |
| Tin | Relatively slow/subtle change, cloudiness |
| Lead | Little visible change in the sample interval |

The model should distinguish screening observations from intrinsic activity. The reference activity sequence for this activity is Mg → Al → Zn → Fe → Sn → Pb → Cu. Actual surface condition, electrolyte and passivation influence visible outcomes. This activity series is not automatically a marine galvanic series.

**Graphics:** Reusable sample strips with unique texture and labels; copper deposition mask; solution color and small particle cues; aluminum oxide-layer overlay on demand. Use restrained changes for slower samples.

**Atomic view:** Optional short dance-story visual analogy from the cKit activity, followed by the real mechanism (not a separate minigame or literal attractiveness score); metal oxidation releases electrons; copper ions gain electrons and become deposited copper. Teach displacement/redox and the difference between copper deposition and iron corrosion products.

**Evidence and assessment:** Compare six observations, including an explicit no-clear-change record; construct a relative activity order using consistent observed criteria, discuss why tin/lead can be hard to distinguish, explain an exception/delay and identify the material deposited on iron. Do not pre-reveal the reference order. The teammates' prediction/during/after question bank is candidate content for educator review, not a mandatory 40-question sequence. Use a brief representative knowledge check, shuffled stable-ID choices where appropriate, and optional teacher-selected practice. Provide a correct-versus-observed model distinction rather than awarding only exact ranking.

**Application:** Identify why mixing dissimilar materials in an electrolyte can merit further corrosion investigation. Do not infer that the most reactive metal is universally the worst engineering choice.

**Curriculum:** HS-PS1-1, HS-PS1-2.

**Acceptance:** Six distinct observations, a clear delayed aluminum case, deposition not mislabeled as rust, a ranked comparison and explanation; no confusion between activity and galvanic series.

### Experiment 3 — Fruit Juice Objective

**Investigation:** How can two dissimilar metals and an electrolyte form a cell with a potential difference?  
**Town link:** Shipyard; evidence leading to sacrificial anode reasoning.  
**Source:** cKit Exp. 3; teacher guide pp. 17–22.  
**Core release priority:** Required; implement first because the existing galvanic work provides useful foundations.

**Bench:** A simulated orange electrolyte, six selectable metals paired with copper, leads, a digital meter, and a glass control. Observe each pair, compare repeated trials, reverse leads and test a nonconductive control. Provide a separately labeled identical-metal comparison if implemented as an explanatory extension.

| Pair (with Cu) | Guide's illustrative potential difference |
|---|---:|
| Mg | 1.800 V |
| Al | 0.920 V |
| Zn | 0.820 V |
| Fe | 0.550 V |
| Sn | 0.400 V |
| Pb | 0.280 V |
| Glass control | 0 V / no meaningful reading |

Readings are examples from the supplied guide, not universal standard electrode potentials, seawater voltage, or measurements on a real device. Show the lead orientation: black on the more active electrode in the guide's positive-reading setup, red on copper. Reversing leads reverses sign; a nonconductive circuit does not produce a meaningful voltage. Use a clear disconnected state rather than misleadingly presenting a precise value for every invalid connection.

**Graphics:** Tactile metal pieces, snap-to-terminal lead paths, animated meter readout, transparent or cutaway orange view, clear polarity labels. A simple circuit overlay can highlight connection validity.

**Atomic view:** Electrolyte conducts ions, external metallic route transfers electrons when a circuit carries current, unequal electrochemical tendencies produce a potential difference. The virtual high-impedance voltmeter indicates open-circuit voltage; it does not demonstrate a large sustained corrosion current.

**Extension:** Optional two-to-four Mg/Cu cells connected in series. Voltage may add; an LED lights only when the modeled supply and load conditions are sufficient. Label this extension and its simplified circuit assumptions.

**Evidence and assessment:** Collect six readings and control, interpret polarity, compare magnitude, distinguish voltage from current, identify the electrolyte's role.

**Application:** At the shipyard, compare a generic sacrificial-anode protection arrangement. Introduce the importance of electrical contact and a shared electrolyte. Do not reuse the fruit-cell numbers as real ship corrosion measurements, current or lifetime predictions.

**Curriculum:** HS-PS1-1, HS-PS1-2, HS-PS3-3.

**Acceptance:** All guide pairs, glass control, valid and invalid connections, polarity reversal, accessible instrument readout and evidence persistence. Series extension must never delay the official core.

### Experiment 4 — Poly Coat

**Investigation:** Why can a protective layer change aluminum's corrosion behavior, and why does the environment matter?  
**Town link:** Market / household materials.  
**Source:** cKit Exp. 4; teacher guide pp. 23–28.  
**Core release priority:** Required.

**Bench:** Soda-can aluminum samples with a visible liner and exterior surface, tested in six virtual environments: water, cola, vinegar, strong acid (guide's HCl), strong base (guide's NaOH), and copper sulfate with salt. Compare under consistent simulated time conditions, inspect edge/liner/oxide, and record predictions before results. Labels identify the simulated environment; the app does not give mixing quantities, concentration instructions or unsupervised chemical-handling steps.

| Condition | Representative observation |
|---|---|
| Water | Little detectable reaction in the test |
| Cola | Slow/subtle change |
| Vinegar | Slow/subtle change |
| Strong acid | Vigorous aluminum reaction, bubbling and possible heat |
| Strong base | Vigorous aluminum reaction, bubbling and possible heat |
| Copper sulfate + salt | Reaction and copper deposition; surface changes |

The guide's strong acid/base trials can leave the polymer liner behind as metal reacts. Hydrogen gas can be produced, so use a virtual observation rather than physical reenactment. The simulation distinguishes naturally occurring aluminum oxide passivation from the applied polymer coating.

**Graphics:** Layered cross-section, virtual can wall, thin polymer film, selectively masked metal loss, restrained bubbles and heat indicator, visually separate deposited copper. Keep the sample easy to interpret even on a small screen.

**Atomic/material view:** Environmental chemistry disrupts passivation; aluminum's amphoteric behavior means attack can occur in strong acid and strong base. A physical barrier helps separate metal from electrolyte until damaged. Clean/damaged polymer comparisons can be added as explicitly labeled model extensions.

**Evidence and assessment:** Compare environments, explain different results, distinguish oxide and liner, identify why apparently protective surfaces may fail under some conditions. Teacher checks that students do not equate corrosion with rust or assume pH alone determines every outcome.

**Application:** Select and inspect a proposed coating strategy for a fictional panel exposed to water/salt. Explain barrier continuity and why maintenance matters.

**Curriculum:** HS-PS1-2.

**Acceptance:** Six distinct, source-aligned trials, detachable/remaining liner visual, oxide versus polymer distinction, correct copper-deposition label, accessible teacher lesson and assessment.

### Experiment 5 — Quick Silver

**Investigation:** Can electrochemical reactions reverse visible silver tarnish?  
**Town link:** Restoration studio.  
**Source:** cKit Exp. 5; teacher guide pp. 29–32.  
**Release priority:** Final official stretch investigation; still included in full design.

**Bench:** A tarnished silver item, aluminum contact and the guide's warm electrolyte environment, all simulated. Predict whether tarnish remains, compare a contact/noncontact control and observe a time-lapse. Controls should make the presence of an electrical path and an electrolyte conceptually clear. No instruction to smell substances or reproduce the physical experiment without supervision.

**Observations:** Dark silver sulfide tarnish becomes less visible and the silver looks brighter; aluminum can darken as the reaction proceeds. The appropriate chemical explanation is electrochemical reduction of tarnish under the modeled conditions, not polishing or the removal of bulk silver. The physical guide mentions odor; omit a simulated smell prompt and label any safety note responsibly.

**Graphics:** Silver surface with a tarnish mask, reflectance restoration, selected aluminum contact, comparison split view and simple electrolyte frame. Avoid exaggerated realistic reflections and constant animated water.

**Atomic view:** Reduction of silver compounds and oxidation of aluminum; a connected path and electrolyte allow the electrochemical processes. Keep the diagram age-appropriate and use teacher-validated labels.

**Evidence and assessment:** Compare the control and connected arrangement, describe silver/aluminum changes, distinguish chemical reduction from abrasive cleaning and identify the function of the circuit.

**Application:** Choose a sensible restoration explanation for a fictional tarnished silver object; caution that valuable artifacts and mixed materials need professional assessment, not generic cleaning advice.

**Curriculum:** HS-PS1-2.

**Acceptance:** Demonstrate contact-based restoration, distinct tarnish/bright metal appearance, appropriate controls, no unsafe physical directions, and explanation of the material changes.

### Experiment 6 — Silver Pennies

**Investigation:** How can an external electrical source deposit a metal coating onto another metal?  
**Town link:** Plating facility.  
**Source:** cKit Exp. 6; teacher guide pp. 33–38.  
**Release priority:** Second additional official investigation.

**Bench:** A virtual copper penny, zinc electrode, electrolyte, low-voltage battery and two selectable connections. Correct arrangement follows the guide: zinc connects to positive (anode), penny to negative (cathode). Compare with no power, incorrect/reversed connection and varied virtual duration. Do not imply real batteries or solutions can safely be assembled solely from the game.

**Observations:** A silver-colored zinc coating develops on the penny, with possible hydrogen bubbles. The penny has not become silver or changed its bulk identity. The correct circuit supports deposition; reversing polarity prevents the intended coating. Prolonged plating can look duller in the guide's example.

**Graphics:** Close-up of penny/coin, controllable opacity/coverage zinc mask (not a measured thickness unless sourced), lead polarity indicators, local bubble animation, side-by-side visual comparisons.

**Atomic view:** Electrical source drives electrolysis; zinc ions are reduced/deposited at the cathode, with the zinc electrode associated with oxidation. Distinguish externally driven electroplating from spontaneous galvanic action and from applied cathodic protection.

**Evidence and assessment:** Identify anode/cathode, verify wiring/polarity, describe the coating with chemically correct terminology and explain the external power source's role. An optional stray-current scenario can teach an additional phenomenon, with its own explanation and no structural prediction.

**Application:** Select a surface-treatment explanation for a manufactured component; protective function varies with material, environment, coating continuity and use.

**Curriculum:** HS-PS1-2.

**Acceptance:** Polarity-sensitive behavior, no-power control, duration comparison, zinc coating not silver metal, accessible connection actions and validated teacher lesson.

### 6.7 Curriculum and content review checklist

- Trace every official trial, sample, observation, check and quiz explanation to the corresponding teacher guide/handout. Keep an internal mapping; do not replicate the entire official text.
- Use experiment-specific variable names, units, conditions and result sets. The same generic rust animation cannot stand in for plating, tarnish or displacement.
- Explicitly distinguish measured/example observations, inferred mechanisms, game simplifications and engineering applications.
- Never make up universal corrosion rates, physical measurements or protection lifetimes for game convenience. If a cost/benefit model is added for town gameplay, call it fictional game units.
- Have a chemistry/corrosion educator review each completed experiment and teacher material. Include safety context emphasizing supervised physical labs and responsible handling; the app is virtual.
- All six experiments are required in the design. The implementation gate is a complete, demonstrably correct minimum of three; unfinished entries must not be counted in competition claims.

## 7. Teacher module and assessment

### 7.1 Teacher workflow

1. Open the local teacher workspace; create a class with a display name and pseudonymous learner identifiers.
2. Preview any shipped experiment and its printable lesson plan. Choose experiments, quiz settings, hints and default sound/accessibility options.
3. Export a small class pack. Share over USB, school file transfer or an available connection; students import locally without an account.
4. Students complete assigned investigations, then export individual result files. The teacher collects them via the same offline-friendly method.
5. Import results with format/version validation, clear treatment of duplicate learners or attempts, and a summary of accepted/rejected rows.
6. Review completion, evidence of learning, question-level misconceptions and missing work. Export a readable report/CSV as appropriate.

There is no live remote monitoring or cloud sync in the core. A student completing work on another device will not automatically appear in the teacher dashboard. Explain this directly to avoid implying connectivity that is not there.

### 7.2 Lesson plan and mastery structure

Each shipped lesson contains the inquiry question, objectives and curriculum alignment; prior concepts; an apparatus overview and virtual activity sequence; expected qualitative/sample data, misconception guide, discussion questions, a short formative assessment and teacher safety note; plus suggested classroom pacing and optional follow-up activity. Pacing in minutes is a planning estimate to validate in playtesting.

Evidence records should show trial conditions, learner prediction, observation/readout and answer or conclusion. A minimum three-question assessment per experiment is proposed, spanning observation, mechanism and transfer. Score objective items deterministically; teacher-visible reflections and open explanations are not scored by an unreliable AI classifier. Allow retries and record attempts transparently. Teacher determines grades; game completion/mastery is not an official grade.

Accessibility applies equally to the teacher view. Charts have labels, a data table alternative, and do not rely exclusively on color. Print layouts avoid background-heavy art. Store the minimum useful data; local nickname/ID by default, no phone numbers, email, precise locations or full name required. Avoid online analytics and tracking.

### 7.3 Preserve the existing .rustcoast progress backup system

Rust Coast already lets users save local progress to a portable .rustcoast file and restore it later. Preserve that feature as a first-class workflow, not just teacher class packs or individual result exports. Treat the existing backup implementation and versioned schema as the compatibility baseline.

- **Autosave:** persist learner progress, evidence, answers and supported settings locally through the existing storage layer. Do not require an account, network, cloud database or browser-native file permission that is unavailable on some devices.
- **Save progress:** allow users to download a .rustcoast backup from the landing page when progress exists, from the notebook and from Your data/Settings. Use a normal browser download (Blob/object URL or supported equivalent); provide explicit success/error state and a reasonable filename.
- **Load progress:** accept a local .rustcoast file through a standard accessible file picker on the landing page and Your data. Validate format, schema version, size, checksum where applicable and expected fields before displaying a preview and confirming restoration. A file stays on-device; “load” or “import” is preferable to “upload” in UI text so users know nothing is sent to a server.
- **Compatibility:** preserve supported existing backups. Inspect the existing implementation before changing types; write migration/round-trip tests with existing fixtures. If a previously supported version cannot be migrated, explain the problem without destroying the user's current data. Confirm before replacing data; retain a recoverable backup, never silently merge conflicting records.
- **Cross-device:** download on learner device A, move the file as desired, restore on device B with the compatible Rust Coast build, and resume the correct lab and saved evidence to the extent the source schema supports. Make no claim of automatic cloud sync. If run-level resume is newly introduced, extend the versioned schema and test legacy migrations.
- **Different files, different jobs:** .rustcoast progress backups restore an individual's or browser's supported saved data; class packs and result exports exchange teacher assignments/results; the standalone HTML file is the application. Preserve the existing format definitions and make these distinctions obvious.
- **Acceptance:** test offline save/restore, cross-browser/device transfer, old version fixtures, corrupted/wrong file, replacement confirmation, empty state, storage failure and portable file:// build. Save/restore should work even when WebGL is unavailable. If the browser blocks persistent storage, provide export before exit and a clear warning.

## 8. Integrated application, Field Scan, Ama and roadmap

Optional application decisions use evidence from the corresponding official investigation and remain part of that investigation's record. They are short contextual extensions, not separate missions or scores. No mandatory detours, and no duplicated activity for the shipyard, bridge or pipeline. The notebook and teacher view record application outcomes separately from official completion. Preserve the authoritative cKit method and distinguish simplified field applications from verified real engineering advice.

### 8.1 Field Scan — photo-based corrosion investigation (approved expansion)

Field Scan expands the field notebook beyond simulations. A learner selects or captures a photograph of a safely accessible object, crops a visible region, records material/exposure/contact/coating context if known, compares visual evidence and saves an observation with a related official experiment. The interface is available from the landing page, expedition hub, task list and the student notebook; optional real-world field assignments use the same observation workflow and task record; manual identification remains complete without a model or camera. It is not an engineering inspection tool and must not diagnose structural safety, material identity or hidden corrosion mechanisms from a photograph alone.

- **V1: manual guide and visible-rust recognition.** Train a small model on real, rights-cleared photographs to distinguish visually apparent iron/steel rust from no visible rust on a metal crop and reviewed lookalikes. A separate unable-to-classify state handles ambiguity/poor quality. No visible rust does not mean corrosion-free or structurally safe.
- **Optional stretch: visual-pattern suggestions.** With sufficient scientifically reviewed examples, distinguish widespread rust-like, localized pit-like, copper patina-like and silver tarnish-like appearances. Galvanic/crevice mechanisms require contextual evidence; never label them definitively from a photo. Use student-supplied unknown-permitted context and curated explanations.
- **Dataset pipeline:** candidate Roboflow ICDT/JNMP/Steel Reuse/Rust 2.0, Mendeley field/Purdue datasets, Ostrava Zenodo, individually licensed Wikimedia examples and AMPP-approved/owner field photos. Audit licence, provenance, labels and actual access before acquisition. Many candidates are CC BY 4.0, outside the current shipped-asset policy; approval and downstream rights review required. Store manifests, attribution, reviewed labels and specimen-aware grouped splits; raw datasets stay out of public repo and runtime. No arbitrary image scraping, unreviewed AI labels or synthetic-only training. Real holdout and locally relevant Ghanaian test photos are important.
- **Training:** Codex/Claude generate reproducible Python/Colab scripts, run actual transfer learning (MobileNetV3Small/MobileNetV2 or measured smaller baseline), assess per-class metrics, hard negatives, real independent holdout, calibration and abstention, then export quantized ONNX or TensorFlow.js if supported. Use validation for tuning and freeze before blind test. Proposed pilot precision/recall target >=0.80 for visible rust on independent real data; report sample counts and uncertainty. If evidence is inadequate, retain manual only; no simulated confidence or fake model. 
- **Offline distribution:** optional model pack includes all required model/runtime/WASM assets, version/hash, input/output metadata, model card, licences and thresholds. Explicit install from approved same-origin static assets, local cache, remove/retry, no automatic background download, no third-party requests/inference. Measure full pack size (proposed <=10 MB) and latency on low-end devices; 5 MB core and 500 KB initial JS budgets remain. Core standalone includes fully offline manual Field Scan and Ama, not mandatory model weights; a separate model-enabled portable distribution only if tested on file:// or a clearly documented supported offline launch. No model pack must block labs.
- **Data/privacy:** capture/file picker on-device only; optional camera when secure context and permission allow; manual and picker fallback. Bound size/dimensions and strip metadata from stored compressed copies; no default location or student photograph retention. Record context, finding/uncertainty, model version, learner correction and lab link. Photos saved only by opt-in, deletable and excluded from default .rustcoast backups and teacher results; optional inclusion only with size/consent and versioned migration. No automatic transmission.

### 8.2 Ama — offline adaptive field companion (approved expansion)

Ama is the continuous expedition guide: a lightweight event-driven, rule-based adaptive tutor. She introduces the active objective and local context, supports preparation through discovery, and suggests the next meaningful action or return to the hub without blocking direct lab access. She observes actual lab events (prediction, invalid connection, observation, evidence mismatch, assessment error, repeated attempts, explicit help), uses source-reviewed content, and offers a short hint ladder: observation question, conceptual clue, explanation/next action. A student can dismiss, mute, reopen or request help; avoid intrusive popups and generic chatbot UI. Field Scan uses the same tutor to encourage context and related lab evidence, not generate a diagnosis. No LLM, external AI service, inferred emotion/intelligence, or AI grading. The teacher view may aggregate actual misconception tags and reviewed teaching suggestions from locally imported results, with missing data and denominators clearly shown.

Implement as pure typed TypeScript rules independent of renderer; use stable rule IDs, priority/cooldown and testable transitions. Keep short text with optional device read-aloud, accessible focus and reduced motion. Preserve existing data versioning and teacher file exchange. Accurately describe Ama as an offline adaptive system, not generative AI; Field Scan is actual ML only if a genuine trained model passes the gate.

**Implementation and prompts:** [Field Scan & Ama playbook](Rust_Coast_Field_Scan_and_Ama_Playbook.md) contains the dataset register, reproducible training/evaluation workflow, integration contracts, 14 Codex/Claude prompts and seven additional Arena prompts. It is an extension of this specification, not an alternative architecture.

### 8.3 Future roadmap

Optional AR, extended recognition categories, more local languages, enhanced offline teacher tools, expanded assessment, additional field scenarios and classroom pilots remain future work if not validated by the release freeze. The app must not depend on sending student photos to an AI API.

## 9. Technical architecture

### 9.1 Stack

| Layer | Choice | Rationale |
|---|---|---|
| App | React 19, TypeScript, Vite, existing routing conventions | Preserve existing foundation and browser-first delivery |
| 3D | Three.js (WebGL 2); React Three Fiber if compatible with React 19 and measured budget | Shader/scene control and native React integration; no engine export overhead |
| 3D helpers | Selective Drei imports or own small utilities | Avoid pulling in broad helper packages without need |
| 2D | HTML/CSS, existing SVG capabilities and Canvas only where necessary | Complete fallback, accessible instrument interactions and diagrams |
| State | React state + pure reducers (Zustand removed in 972c374) | Local UI/simulation state, existing patterns |
| Persistence | IndexedDB via Dexie, carefully versioned migration; existing local fallback where applicable | Offline progress, class packs and results |
| Motion | Existing Motion CSS/JS selectively; Three.js render loop only when necessary | Avoid parallel large animation toolchains and perpetual animation |
| UI | Existing local styles, Phosphor icons, Bricolage Grotesque and Atkinson Hyperlegible | Consistency, accessibility and license clarity |
| Offline | Existing PWA/service-worker workflow from Vite build, portable standalone HTML build | Two distinct distribution paths, no dependency on cloud after preparation |
| Assets | Procedural geometry, small masks and local SVG/icons; optional compact glTF/GLB and textures | Low download and predictable visual style |
| Tests | Vitest, Playwright, axe; DevTools performance/memory, Lighthouse and actual devices | Functional, accessibility and offline evidence |
| Source & delivery | Git/GitHub; existing Vercel deployment only when approved; official team repo for contest | Versioned reproducible builds, isolated release |
| Offline tutor | Pure TypeScript rules, typed reviewed content, shared experiment events | Adaptive hints; no LLM or remote API |
| Optional computer vision | Python/Keras or PyTorch development only; select ONNX Runtime Web (WASM) or TensorFlow.js after export/measurement | Genuine locally installed inference; runtime and weights excluded from core; manual path always works |
| Backend / AI services | None | Learning and grading deterministic, offline and privacy-preserving |

Pin dependency versions in the package lock and check current compatibility/documentation during the spike. Do not claim WebGPU support is required; WebGL 2 is the chosen browser rendering baseline and the complete non-WebGL mode handles unsupported contexts. Three.js and R3F are tools for rendering, not a substitute for good simulation design or asset optimization.

### 9.2 Architecture boundary

```
Expedition hub / task | Catalogue / assignment | Field Scan recommendation
                         ↓
          Canonical official experiment identity
                         ↓
       Existing pure TypeScript simulation / rules
                         ↓
             Shared learner/class attempt
           ↙          ↓            ↘
     2D / 3D UI    Notebook      Ama hints
                         ↓
        Evidence-derived task / progress projection
                         ↓
      Local persistence / teacher exchange / backup
                         ↓
                PWA | standalone HTML
```

Use a single canonical registry connecting existing stable experiment IDs, locations, lesson plans, assessment requirements and source references. Reuse existing paths, stores and domain conventions rather than duplicating or renaming indiscriminately. Renderers dispatch the same domain commands; context loss or quality changes must not reset a run. Field Scan observations link to experiment IDs and optional attempt IDs without auto-marking official work. The unified task list and lightweight achievement cues are projections from that shared record, not another simulation or score store. Ama reads contextual events and reviewed hint rules, not canvas pixels or remote services.

### 9.3 Data model and invariants

- Key by learner/class scope, stable official experiment ID and attempt ID; preserve experiment version and source provenance. Store typed predictions, trial actions/state, required observations (condition ID, simulated time, type, units, provenance), assessment and optional application result. Never equate route origin with identity.
- Derive canonical completion from explicit experiment-specific required trials, checkpoints and assessment submission; distinguish attempt, completion and mastery. A repeat visit resumes the current attempt unless learner explicitly starts a new one. Teacher data and notebook derive from the same state.
- Audit the existing legacy town IDs and completion flags. Preserve historical records; migrate only verifiably equivalent evidence. Revalidate legacy completion against current requirements; label insufficient evidence, do not silently delete or fabricate. Version migration, backup/restore and teacher exchange; test fixtures from previous supported versions.
- Task model: stable typed task ID/category, learner/class scope, optional official experiment link, evidence references and reviewed completion predicate; active objective is a local preference, not proof of completion. Derive official completion exclusively from canonical lab validator; derive field/application task status from confirmed evidence with explicit provenance. Save/restore through the existing versioned format, avoid duplicate completion on repeated save/import, do not expose optional task data as mandatory grades. Verify legacy backups and result exchange; never auto-award historic or unverified work.
- Field observation: optional bounded local photo, learner description, visible-pattern suggestion and uncertainty/model version if used, confirmation/correction and linked experiment. Manual entries require no model. No default photo in backups/results and no sharing without deliberate action.
- Deterministic science, no invented numeric values or false precision. Distinguish disconnected and zero. No sensitive data required. Validate imported sizes, format, version and checksum; checksum is not authentication or encryption. Confirm destructive operations and preserve export/reset path.

### 9.4 Graphics engineering plan

**Town scene:** compact static meshes, one coherent orthographic camera, instanced repeated buildings/decorative objects, grouped mesh reuse, simple water surface, low-cost ambient light and a directional light. Prefer baked/fake contact shadows; expensive dynamic shadows only if benchmarks justify them. Use a single active scene, and load it lazily.

**Lab scene:** modular bench with reusable apparatus and virtual interactions. Use procedural geometry and parametric meshes where possible. Cables follow short curves; controlled animation connects endpoints. Use masks/small textures for corrosion, deposition, liner, tarnish and zinc. Particles use fixed caps or lightweight instances. Avoid full fluid/particle collision, real-time volumetrics, computational chemistry and general physics.

**Atomic scene:** 2D diagram or simple 3D schematic, not a simulated molecular-dynamics engine. Distinguish arrows, electrons, ions, electrolyte and metal pathways with an HTML legend, static text explanation and pause/reduce motion.

**Optimization:** lazy scene chunks where compatible with the portable bundler; render on demand outside active interactions; pause hidden scenes/tabs; cap resolution/device pixel ratio, draw calls, geometry complexity and particle counts; reuse materials and meshes; dispose GPU resources on route change; handle context loss; consider smaller textures/mesh compression only when actual benefit exceeds decoder overhead. Avoid bloom, SSAO and expensive post-processing in core. No remote models, fonts, textures or shaders at runtime.

| Graphics mode | Behaviour |
|---|---|
| Accessible / 2D | Complete experiment and town navigation using HTML/SVG/Canvas as appropriate; no WebGL dependency |
| Lite 3D | Conservative resolution and geometry, static/fake shadows, few effects, minimal animation |
| Standard | Intended diorama quality with moderate detail, contact shadows and reaction effects |
| High (optional) | Higher render resolution/secondary embellishment only if device can sustain it; no extra scientific feature |

Auto-select a conservative mode based on successful WebGL initialization and measured runtime pacing, not just device name. Let learners override the choice. Switching to 2D preserves state. Reduced motion is independent of quality.

## 10. Offline, low bandwidth and performance

### 10.1 Distribution strategy

**Web/PWA:** a first visit needs a connection unless the application is separately transferred. Load the lightweight shell and cache the complete core content locally; display progress and only say “Offline ready” after verifying required local resources. Installation is useful but not necessary for a successfully cached web app. An interrupted initial download should be recoverable. An offline launch must not fetch a CDN, source file, font or AI service. Service workers require a supported secure origin (or local development context); test the actual deployed origin.

**Portable app:** deliver a self-contained HTML file suitable for USB/local sharing and direct browser launch on supported devices. No service worker is assumed for the file version. All required code, content, models and fonts must be embedded; file URL storage behavior differs across browsers, so test progress persistence, export/import and any fallback. If a browser disallows local persistence, disclose the limitation and provide manual export rather than claiming the run is saved.

Both builds support full student and teacher work offline. Browser cache may be evicted by storage pressure or user action; local data is not a backup. Offer small export files and encourage teachers to preserve them. Version-aware updates must not silently break old class packs or wipe work.

### 10.2 Proposed budgets and proof

These are engineering targets inherited from V2 and retained for V3, not measured current performance.

| Metric | Target / measurement |
|---|---|
| Initial JS | Preserve current ceiling of 500 KB gzip for first-load application JS; record actual assets and startup path |
| Total complete core | Maintain existing 5 MB ceiling for each PWA core distribution and standalone artifact; measure transfer, on-disk files and embedded/encoded size separately |
| Optional Field Scan model pack | Separate opt-in download (proposed <=10 MB including runtime + weights); measure and approve; no startup fetch; do not silently relax core budget |
| Offline | All core screens and shipped experiments run after verified caching, plus direct portable offline launch; zero required third-party network calls |
| Low-spec graphics | Aim for stable 30 FPS during interaction on a representative school laptop/low-end phone, 60 FPS on capable hardware where practical; retain responsive input |
| Startup | Proposed cached app interactive within 3 seconds on representative hardware; measure cold first-screen time and offline-preparation time separately |
| Accessibility | No blocking keyboard/screen-reader issues; test 2D equivalent first, WCAG AA target; complete every official lab without dragging |
| Memory / stability | Repeated scene changes do not produce unbounded memory growth or repeated context loss; monitor GPU/heap trends |
| Data reliability | Progress, result and class-pack export/import round trips work under airplane mode/offline conditions |

A 5 MB download at 1 Mbps takes roughly 40 seconds in ideal conditions, before overhead; a 5 MB build is not magically instantaneous. Prioritize a lightweight initial view, cache the core progressively, and use the portable file for classrooms that cannot rely on an initial download. The 5 MB cap is ambitious for 3D and must be measured, not declared achieved. If it fails, reduce visual complexity or use 2D rather than compromising offline operation. Any optional high-detail download is separate and never necessary for completing the curriculum; avoid it entirely if it adds infrastructure complexity during the hackathon.

### 10.3 Cost and maintainability

The core is designed for zero mandatory paid runtime services: no database server, accounts, inference API or recurring asset downloads. Open-source libraries, free/local browser execution and a small static deployment should keep operating costs low; this is an architectural objective, not a guaranteed hosting bill. A school can distribute the portable file with no hosting cost, or reuse its existing hosting/file-transfer infrastructure. A public static host may incur charges depending on traffic and current plan terms. AI development subscriptions, developer time, device testing and content review are development costs, not requirements for schools to operate the released product. Record actual build sizes, estimated bandwidth at an explicit number of classroom downloads, hosting plan limits, and maintenance assumptions for the final judging summary. Minimize ongoing maintenance by keeping dependencies locked, documenting the experiment domain and providing a reproducible build.

### 10.4 Technical spike: stop/go

Before the redesign, build one disposable vertical slice: a tiny diorama, a single metal/electrolyte/meter interaction, the 2D equivalent, and both distributions. Benchmark it on the developer machine plus at least one real low-spec target device (school laptop and Android phone if available). Measure cold and cached load, build size, frame pacing, memory, offline launch and state continuity when switching renderers.

**Go:** acceptable graphics, complete fallback, workable budget and reasonably stable interaction.  
**Adjust:** use Three.js directly if R3F overhead/build complicates the portable file; reduce scene, assets, lights and animations.  
**Stop:** if core stability or budget cannot be recovered quickly, retain the 2D/2.5D existing renderer and improve art direction, with 3D as a future enhancement.

This is the key safeguard for an AI-led project. No decision to use 3D justifies losing the mandatory competition functionality.

## 11. AI development, skills, tools and repositories

### 11.1 Workflow for an AI-led build

Stephen is the product lead, visual decision-maker and playtester. He does not need to learn manual 3D rendering, rigging or game-engine tooling. AI should write reusable rendering and simulation code, generate procedural geometry and controlled shader effects, test it and explain how to validate the result. AI cannot guarantee an attractive game, reliable performance or accurate chemistry without evaluation.

| Tool | Responsibility |
|---|---|
| Arena.ai | Primary development tool for the website and interactive experience; generate and iterate the landing page, shell, shared lab and scenes in bounded increments; compare alternatives, inspect code and extract the winning implementation |
| Codex | Work in an approved development copy; incremental code changes, integration, tests, device/size debugging, documentation |
| Claude Code | Alternative implementations, design/code critique, architecture/science specification review, independent QA where useful |
| Image generation | Visual mood boards and art direction, not automatic inclusion of generated assets in release |
| DevTools / Playwright / Vitest / axe | Evidence for actual interactive behavior, load, accessibility and offline readiness |
| Git / GitHub | Small reviewable commits, branches, versioned decisions, rollback and final authorized delivery |
| Optional scripted Blender | Only if code-generated meshes or exports are genuinely needed; not a requirement or manual workflow |

Arena's Code Arena supports web application generation, previews, code inspection and iterative prompting; its [official guide](https://help.arena.ai/articles/5701270322-arena-how-to-code-arena) describes these capabilities. The [WebDev leaderboard](https://arena.ai/leaderboard/code/webdev) includes 3D, gaming and simulations. The browser preview does not prove that a generated app is portable, offline-complete, dependency-compatible, or efficient on target devices. Exact project export/GitHub synchronization, build access and supported packages depend on the user's Arena workflow; verify the actual interface rather than assuming one-click repository round-trip.

**Arena refinement sequence:** audit canonical routes and completion first; prototype landing/shared navigation and a tactile Experiment 3 bench with the same state and an explicit 2D equivalent. Iterate separately on the town diorama and experiment visual polish. Preserve the existing backup file schema, import/export and teacher workflows instead of letting Arena replace them with fake buttons or a cloud service. Extract the actual code after each approved milestone using available code/export features. If Arena returns a self-contained prototype, integrate the useful components into the existing Vite/React project rather than overwriting the repository blindly. Codex or Claude can do the merge, dependency reconciliation, migration tests, production build, performance measurement and main commit. Use precise prompts and a running list of acceptance criteria; a visually appealing preview alone is not done.

Arena's capabilities and supported frameworks vary by selected model and environment. Ask for React/TypeScript/Three.js code and bundled local assets compatible with the existing project. Do not allow an unconstrained full replacement codebase. Codex/Claude can generate Three.js code, but must verify actual installed API versions and inspect the result. Do not publish sensitive team information, student data, contest materials, private specifications or secrets to third-party services without permission. The public repository does not make all project materials public.

**Common prompt:** read the approved proposal and current engineering conventions; specify one interaction, palette, camera, assets and constraints; forbid new dependencies or network calls without justification; produce code, tests, a working preview and a budget measurement; list assumptions and failures. Integration happens only after comparison and review.

**Development rhythm:** one owner or branch per work package; no simultaneous writes to the same files. Inspect existing implementations before changing them. Write failing tests for scientific rules, implement a narrow slice, verify UI and offline behavior, review diff and license changes, then commit. Record any design/architecture change and obtain Stephen's approval for scope or aesthetic changes. Keep AGENTS.md/CLAUDE.md aligned with this specification. Push verified changes to main in reversible commits, following the owner’s direction. Use independent subagents only where supported and explicitly authorized.

### 11.2 Applicable AI skills and practices

The following workflow skills are recommended where installed and supported, with equivalent manual or tool-guided practices otherwise. They are not claims that every named skill exists in every environment.

| Skill/practice | Use |
|---|---|
| Brainstorming and design exploration | Clarify divergent concepts and settle decisions before engineering |
| Frontend design | Layout, visual hierarchy, responsive controls, polished notebook/bench |
| Data visualization | Comparison tables, graph choice, accessible instrument/evidence reporting |
| Research / source verification | Trace chemistry and curriculum; review beyond-kit engineering claims |
| Writing plans | Turn proposal into bounded issue-level work and acceptance tests |
| Test-driven development | Pure simulation rules, assessment, persistence and import validation |
| Executing plans | Ship vertical slices in dependency order; record deviations |
| Systematic debugging | Reproduce and measure performance, WebGL, storage and build issues |
| Code review / requesting review | Audit correctness, security, dependency/license changes, accessibility |
| Verification before completion | Production build, real device test, true offline and portable tests |
| Documentation and PDF | Competition summary, teacher guide and reproducibility instructions |
| Video production (optional) | Brief demonstration after feature freeze, with captions |

### 11.3 Repositories considered

Not every repository that helps people develop games helps this particular product. Most proposed engines and subsystems solve problems Rust Coast intentionally avoids. The following evaluation is architecture-fit judgment, not a claim that each repository has been built or audited.

| Repository / project | Relevant capability | Decision |
|---|---|---|
| [JoltPhysics](https://github.com/jrouwe/JoltPhysics) | Rigid-body physics | Skip: predetermined lab transitions and simple snapping do not need physics simulation |
| [Terrain3D](https://github.com/TokisanGames/Terrain3D) | Godot terrain | Skip: miniature town, not large terrain or Godot |
| [Effekseer](https://github.com/effekseer/Effekseer) | Particle/effect authoring | Skip in core: small native effects suffice; revisit only if an important effect cannot be delivered cheaply |
| Godot Voxel Tools | Destructible/voxel terrain | Skip: no terrain excavation or destructibility |
| [RecastNavigation](https://github.com/recastnavigation/recastnavigation) | Navigation meshes/pathfinding | Skip: no free-walking agents, NPC navigation or open world |
| [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) | AI development workflow/role guidance | Reference only if helpful; do not import an unreviewed agent framework or force a large team workflow |
| [godot-mcp](https://github.com/Coding-Solo/godot-mcp) | Godot editor automation | Skip: no Godot project |
| [UnrealClaude](https://github.com/Natfii/UnrealClaude) | Unreal automation | Skip: no Unreal runtime/editor |
| [ACE-Step-1.5](https://github.com/ACE-Music/ACE-Step-1.5) | Music generation | Optional offline production only after core; never ship the generator or rely on AI-generated music without rights review |
| [motionbricks](https://github.com/NVlabs/motionbricks) | Character motion technology | Skip: illustrated characters and small procedural object animations |

Primary graphics/tooling references for development:
- [Three.js](https://github.com/mrdoob/three.js) and [official documentation](https://threejs.org/docs/).
- [React Three Fiber](https://github.com/pmndrs/react-three-fiber) and [Drei](https://github.com/pmndrs/drei), used selectively after compatibility and budget checks.
- [Vite](https://vite.dev/), [React](https://react.dev/), [Dexie](https://dexie.org/), [Zustand](https://github.com/pmndrs/zustand), [Playwright](https://playwright.dev/), [Vitest](https://vitest.dev/).
- [glTF specification](https://www.khronos.org/gltf/) if introducing asset files and [Kenney](https://kenney.nl/assets) if approved, compatible CC0 assets are needed.

Do not install every listed dependency. Start with the existing stack and add only the renderer needed by the spike. Verify package version, compatibility, license, package contents, security and measured incremental build size before adoption.

## 12. Implementation plan and milestones

The December 22 refinement starts from the deployed prototype. Deadline January 4, 2027, 23:59 UTC per kit (confirm portal). Avoid a rewrite. Checkpoints are proposed, not completion promises.

| Dates (Ghana) | Gate |
|---|---|
| Dec 22–23 | Baseline audit, source/route/storage inventory, reproduce completion bug, canonical registry and migration plan; Arena style prototypes only |
| Dec 23–25 | Unify official lab entry routes, remove duplicate practice, fix completion and resume, verify class separation and legacy round trips; design minimal task projection |
| Dec 25–27 | Integrate shared visual shell, landing and central expedition hub/tasks; progressive tactile bench pattern and polish official labs 3, 1, 4 first; review scientific sources |
| Dec 27–29 | Refine remaining existing labs 2, 6, 5, discovery notebook, manual Field Scan with optional assignments and Ama; teacher parity and responsive accessibility |
| Dec 22–29, separate optional track | Dataset rights, real held-out model evaluation and local browser integration using the existing ML playbook; cut model if gates fail |
| Dec 30–31 | Feature freeze; actual offline PWA and standalone, storage compatibility, size and device testing, teacher journey, release candidate |
| Jan 1–3 | Final playthrough, required written submission templates, source/credits, optional demo, fix blockers only |
| Jan 4 | Submit early to official repository/portal; confirm receipt before deadline |

### 12.1 Work breakdown and dependency order

Follow the [V3 refinement playbook](Rust_Coast_V3_Refinement_Playbook.md). Codex/Claude establish baseline and contracts first; Arena produces bounded visual components against those contracts; coding agents integrate and test, then commit to main. Each slice preserves working science and storage. Priorities, in order: eliminate duplicate town/lab activities; reliable scientific functionality and progress; consistent game-first UI; offline performance and teacher functionality (non-negotiable gates throughout); real validated image recognition last. Prioritize verified core experiments 3, 1, 4 before optional improvements, retain all six existing functional experiments where validated. Add the minimal shared task contract before visual hub changes; integrate field assignments using existing Scan/notebook after core labs pass. Freeze major product decisions now.

### 12.2 Scope reduction order if behind

Cut motion/music, animated Atomic Zoom (retain reviewed static explanation), expanded achievements, advanced lighting and graphics, optional town application polish, career extras and optional ML pack/AR (manual Scan and deterministic Ama remain if verified), then optional demo. Keep a complete accessible 2D route. If necessary defer unvalidated extra labs rather than label incomplete work complete. Never cut three official labs, teacher module, scientific accuracy, offline operation, accessibility, required docs or source delivery.

## 13. Testing and definition of done

| Test area | Required evidence |
|---|---|
| Science | Traceability matrix; educator-reviewed observations, units, diagrams, hints and quiz keys; labels for qualitative and example readings |
| Domain | Unit tests for valid/invalid actions, controls, polarity, deterministic data, evidence and completion conditions |
| Student E2E | Landing page, new profile, direct lab selection, prediction, all trials/control, observation, explanation, retry, autosave, .rustcoast download/restore including legacy backup, result export |
| Teacher E2E | Class setup, assignment/export, student import, completion and quiz, student export, teacher result import, duplicate/invalid/older data handling, dashboard and print |
| Renderer parity | Same experiment sequence produces equivalent results in 2D and 3D; context-loss and quality changes preserve evidence/progress |
| Accessibility | Keyboard-only, tap-only, screen-reader announcements, zoom, reduced motion, color-vision/logical cues, touch targets; automated axe plus manual checks |
| Device coverage | Representative school laptop, modern laptop, Android phone, available tablet; current supported Chrome/Edge and other browser support only if actually tested |
| Offline PWA | Cold online visit, complete cache, disconnect/airplane mode, reload/launch all core routes, run labs and import/export; interrupted cache/download and updates |
| Portable | Transfer single file to a separate disconnected machine; launch directly; complete student/teacher loop; verify persistence or explicit manual backup behavior |
| Performance | Build size, gzipped initial JS, device startup, frame pacing, repeated scene transitions/memory; measure Lite, Standard and 2D |
| Privacy/security | Malformed imports, oversized data, escaped free text, no required remote requests or secrets, local PIN limitations, dependency/asset rights review |
| Field Scan and Ama | Manual offline path, actual model inference if installed, real held-out evaluation, uncertainty, pack install/offline/remove, total size, capture/file and no photo transmission, legacy backup/migration, verified context hints and teacher aggregations; no fake predictions |
| Expedition tasks and progress | Same attempt from hub/task/catalogue/Scan; task state derives from actual evidence; optional field/manual/curated alternatives, idempotent completion/restore, correct class separation, no photo or model gate, no extra credit to official 6/6 |
| Progressive gameplay | First-time learner can identify objective and begin without reading a manual; no expected answers in default pre-observation views; safe/accessible help and references; all required evidence accessible and no forced resets |
| Student/teacher usability | At least a small real-user walkthrough if available; users identify objective and controls, record evidence, explain the concept and transfer results without developer coaching |

A prior passing test count is not proof a new renderer, lesson or portable build works. Production build and the exact release artifact must be tested separately from development mode. Record environment/browser versions, device specs, date, observed metrics and failures honestly.

**Definition of done for one official experiment:** official core conditions and comparisons, evidence logging, explanation/assessment, teacher lesson and result visibility, accessible equivalent, offline and portable completion, tested scientific domain, clear source mapping, reviewed content and no major blocker.

**Definition of done for release:** at least three official labs meet that definition, teacher exchange works end-to-end, accurate release copy, responsive/accessibility and performance tests recorded, no unlicensed core assets, reproducible code/build, contest documents complete, official repository delivery verified. Count and demonstrate only labs that actually pass. Optional Field Scan learned recognition is release-ready only with audited data rights, real trained/independent evaluation, measured local pack and privacy/offline tests; otherwise ship manual-only if verified. Ama uses reviewed deterministic rules and must pass event/learning checks.

## 14. Risks and mitigations

| Risk | Mitigation |
|---|---|
| AI builds visually appealing but scientifically false models | Separate source-derived domain from art, require explicit source mappings and educator review |
| 3D increases download size, memory and input lag | Early measured spike, code-generated assets, constrained camera, on-demand rendering, 2D full parity, strict budget |
| One-person development scope becomes unrealistic | Three required labs before extras, reusable bench, phased work, small commits, freeze |
| Existing progress/class packs break | Versioned migration, regression suite, preserve baseline and portable export |
| First-time offline access misunderstood | Explicit PWA preparation vs standalone file, verified offline indicator, truthful cache caveats |
| User or teacher cannot operate a 3D scene | Direct accessible controls, direct lab navigation, no drag-only operations or story gates |
| Copyright/AI/contest eligibility issue | Check participant agreement, team registration and redistribution rights before uploading; documented attribution and AI assistance where required |
| Public repo reveals private contest details | Keep raw kit materials and private team information out of the public repo; publish only approved specifications and code |
| No real devices/educator available | Borrow representative devices and find AMPP/teacher review; record untested limitations instead of claiming certainty |
| Browser storage loss or incompatible imports | Backup/export, validated versioned formats, migration and clear storage limitations |

## 15. Decision record and next action

Owner-directed V3.1: game-first expedition hub, progressive reveal instead of textbook dossiers, shared task system with optional safe field assignments, collectible notebook and contextual Ama; teammate ideas for Experiments 1 and 2 are candidate pedagogical enhancements subject to official cKit/educator review. V3 foundation remains: retain existing repository/main; one investigation architecture instead of parallel town missions; six official cKit labs as source of truth; town as context and navigation; notebook as scientific evidence; Field Scan as real-world entry and Ama as contextual local companion; AMPP-inspired red/white visual identity; compact cinematic landing, environmental town depth, tactile bench, genuine notebook. Retain .rustcoast backups, class exchange, offline PWA and portable HTML, local data and optional independently validated vision.

Proposed implementation decisions subject to audit: location mapping, specific palette hexes, responsive composition, migration strategies, performance tier/device targets and schedule. Confirm source/contest rules, chemistry educator and device access; do not assume the prototype has met any release gate. Existing ML playbook remains valid under V3 shared context and IDs. Do not rerun the previous 50+ build prompts as a replacement for targeted refinements.

Next: baseline audit and canonical-route/completion tests, then minimal task contract and bounded Arena prototypes. Use the V3.1 refinement playbook. No more major product decisions before release unless a blocker requires owner approval.

---

## Appendix A — Source and verification register

- Supplied **Digital cKit Challenge – Team Contest Kit** ZIP: 00 Start Here.pdf; 01 Judging Matrix.pdf; 02 Whats in a cKit.pdf; experiment handouts 1–6; 04 cKit Teachers Guide.pdf; 05 Submission Templates.docx. Authoritative for contest minimums, official experiments, judging and submission format; confirm signed agreement/portal for separate binding terms.
- Supplied **EMERG-cKit-Teachers-Guide.PDF**: printed pp. 3–38 for six investigations as mapped above; consult introductory/safety and curriculum sections. The kit contains a companion guide; verify any differences when converting precise source data into code.
- [Rust Coast repository](https://github.com/stevemensah333-rgb/rust), `CLAUDE.md`, prior design/proposal, package manifest, mission and lesson definitions, recorded test/build checkpoints; [existing deployment](https://rust-sepia.vercel.app/). Current repository state inspected while preparing this specification; no application code modified, test suites not rerun.
- [VibeGamer](https://vibegamer.io/) as a broad browser-game experience reference rather than an offline, performance, design ownership or accessibility benchmark.
- Technical tool/repository links listed in §11; validate actual versions and licenses during implementation. Scientific extensions need their own source checks before shipping.

This is the owner-directed development specification, not the official contest submission or finished product. The owner authorized placement of the specification on main. Do not publish raw official kit materials, private team information, or untested app changes.
