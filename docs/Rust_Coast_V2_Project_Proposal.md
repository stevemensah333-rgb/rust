# RUST COAST
## An interactive field notebook for corrosion science

**Comprehensive product, design and technical proposal — v2.2 (development specification)**  
**Digital cKit Challenge | 20 December 2026 (updated)**  
**Project owner:** Stephen • **Status:** Owner-directed development baseline; implementation and performance validation pending

> Rust Coast makes the invisible chemistry of corrosion tangible. Students investigate a coastal town, conduct virtual experiments, record evidence in a field notebook, and apply what they discover to protect the places and objects that matter to the community.

This proposal consolidates the design direction, official cKit experiment coverage, implementation approach, and competition delivery strategy. It is intended to become the shared specification for Stephen, Codex, Claude Code and other development tools for development. It is not a claim that v2 has been built, nor the final competition submission. The target is a useful, finished learning product, not a technology showcase at the expense of the science.

---

## 1. Product decisions at a glance

| Area | Direction |
|---|---|
| Product identity | Interactive field notebook, with a playable miniature coastal world |
| Learning model | Predict → experiment → observe → explain → apply |
| Platform | Offline-first browser app/PWA plus portable standalone HTML |
| Audience | Learners aged 13–18 and teachers, including low-connectivity Ghanaian classrooms |
| Visual style | Stylized, handcrafted-looking 3D/2.5D miniature diorama; readable scientific instruments and illustrations |
| Interaction | Controlled camera, tactile virtual lab instruments, no open-world walking or complex controls |
| Core curriculum | Six official cKit experiments designed; minimum three complete and tested for competition |
| Recommended core release | Experiments 1, 3 and 4, with full teacher workflows; then 2, 6 and 5 |
| Existing project | Preserve Rust Coast's stable engineering foundation; replace/refactor the experience incrementally |
| Rendering | Three.js/WebGL 2, React Three Fiber selectively, with complete accessible 2D equivalents |
| Runtime | Local-first React/TypeScript, no required servers, cloud AI, subscriptions, CDN or accounts; optional on-device vision pack |
| Offline intelligence | Ama adaptive field companion (deterministic, source-reviewed hints); optional Field Scan photo-based corrosion recognition and manual guide |
| AI development | Arena.ai as primary UI and interactive prototype builder; Codex for repository integration, build/offline verification and optimization; Claude Code for review |
| Release principle | A beautiful scene is optional; a working experiment, intelligible explanation and offline access are not |

### 1.1 What Rust Coast is — and is not

Rust Coast is a learning environment with a game-like sense of place, agency and discovery. Its central interface is a field notebook rather than a conventional menu-heavy school dashboard or a sprawling simulation.

It is not a corrosion prediction tool, a substitute for supervised laboratory procedures, a 3D open-world adventure, a multiplayer service or a general-purpose game engine. It does not need characters with full skeletal animation, realistic physics, dynamic weather, realistic ocean simulations, or an online AI tutor.

The project's most important innovation is linking observable laboratory evidence to practical corrosion decisions in a coherent miniature world. Graphics serve that purpose. Technical spectacle alone is not a measure of success.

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

References: [current repository](https://github.com/stevemensah333-rgb/rust), [current deployment](https://rust-sepia.vercel.app/), current source, `CLAUDE.md` and existing design/proposal documentation.

- React/TypeScript/Vite application; Zustand, Dexie, Motion, Phosphor, locally bundled fonts; automated Vitest and Playwright/axe checks.
- A flat/isometric SVG town, role selection, student and teacher routes, Shipyard mission content, and Bridge/Pipeline locations that are not yet complete equivalent missions.
- Local student profile/progress, class-pack and student-result exchange, versioned/checksummed export data, PWA and a portable single-file build.
- The existing mission data substantially centers on Shipyard; lesson-plan data is empty and the quiz seed is limited. The application cannot yet be counted as three complete official cKit experiments merely because it teaches corrosion.
- The repository documents a checkpoint of 557 unit tests and 142 end-to-end tests, build sizes of roughly 875 KB PWA / 887 KB single-file and 165.6 KB gzipped initial JavaScript. These are prior recorded results, not newly executed benchmarks; rerun on the actual selected baseline. Review temporary browser test flags that relax web security and do not use them as evidence of production compatibility.
- The original spec explicitly prioritizes 2D and a small self-contained runtime. This proposal changes the graphics direction, not the requirements for small downloads, offline portability, plain-language learning and rigorous testing.

### 2.3 Keep, revise, build

| Keep | Revise | Build |
|---|---|---|
| Local-first architecture, PWA and standalone distribution | Separate scientific experiment schemas from town missions | Six official experiment models and lesson plans |
| Student/teacher role and data exchange | Navigation, town camera, visual components and notebook | Reusable lab bench and evidence controls |
| Existing accessible fonts, icons, palette semantics | Rust rendering, character treatment and map | Accessible 2D/3D renderer adapters |
| Testing, storage and versioning conventions | Quiz and mastery schema, profile/class workflow where needed | Teacher dashboard coverage for every shipped experiment |
| Existing repo/history, working deployment and .rustcoast progress backups | Documentation and performance budgets after measured proof | Science review, real-device and offline acceptance evidence |

**Repository decision:** retain the Rust Coast project and its history instead of starting over. Record the pre-v2 baseline in Git history. Stephen has directed that the new specification and eventual verified v2 implementation go to main, not a separate permanent product branch. Use reversible commits, test each change before pushing, and do not force-push. The existing repository is public; keep private contest materials out of it and use the official team repository for the authorized submission. Main may trigger Vercel deployment, so do not commit untested application changes. Do not commit supplied confidential/copyrighted kit PDFs into a public repository.

## 3. Learning experience

### 3.1 Audience and outcomes

A student should be able to explain why metals deteriorate, distinguish oxidation from other visible changes, identify the components of an electrochemical corrosion cell, interpret observations and simple voltage measurements, and choose an appropriate protection strategy with evidence. The target age is 13–18: scaffold terminology, show particles/ions only where useful, and avoid assuming prior electrochemistry knowledge.

A teacher should be able to teach the same experiment without running a hazardous physical demonstration or requiring internet for every student. They can assign an experiment, prepare a discussion, collect local results, assess comprehension and identify misconceptions. Rust Coast complements classroom teaching; it does not prescribe real-world chemical handling procedures.

### 3.2 Core learning loop

1. **Encounter.** Choose an investigation or notice a corrosion-related problem in the coastal town.
2. **Predict.** Select or type a hypothesis before observing results. No penalty for a wrong prediction.
3. **Investigate.** Manipulate virtual apparatus; control conditions, compare samples and advance simulated time.
4. **Record.** Log observations and instrument readings in the field notebook; distinguish what was measured from what was inferred.
5. **Explain.** Answer short evidence-based questions. Feedback addresses the misconception, not just the score.
6. **Apply.** Optional linked town challenge requires transferring the concept to a real-world context.
7. **Reflect.** Record the evidence that changed the prediction; revisit or retry.

Lab completion and town success are separate. Exploration is not gated by a perfect answer, and no experiment is locked behind cinematic story progression. A teacher can select an experiment directly. Progress represents demonstrated learning, not arbitrary XP, coins or streaks.

### 3.3 World and story

The fictional coastal town is inspired by Ghana's coast (particularly Tema's industrial and harbor setting), not a literal copy of real infrastructure. It is a compact scenic map, with the harbor/shipyard, bridge, market and homes, workshop, pipeline/energy area and waterfront. Small contextual details — fishing canoes, painted shutters, a repair shed, concrete quays — make it distinct without cluttering the navigation.

Ama welcomes the learner as a field investigator and offers succinct context. Other fictional mentors can represent distinct trades and corrosion-related careers. Dialogue is short (roughly one to three lines per interaction), skippable, written in natural speech and never a prerequisite for learning. Local details are respectful and intentional, not stereotypes. A mission's mentor has a problem, not a lecture.

The town gradually reflects successfully completed application challenges: cleaned/protected samples or repaired infrastructure show visual change. This is a motivating, simplified feedback model, not a prediction of actual structural safety or an assumption that existing corrosion is magically reversed by coatings.

## 4. Design language and art direction

### 4.1 Signature aesthetic

A tactile scientific field notebook meets a small sculpted coastal diorama. The clean form language of a miniature model, warm daylight, crisp silhouettes, soft layered shadows and readable materials create the premium effect. Use stylization rather than photorealism: plausible objects and recognizable instruments, simplified geometry, curated contrast, intelligent framing. One camera language, one palette, one material style.

The visual goal is a browser experience that *feels* like a well-made small game, as inspired by the breadth of experiences curated by [VibeGamer](https://vibegamer.io/), not a copy of any particular game, interface or asset. Its existence is not evidence that all its games are offline, efficient or suitable for this target hardware.

### 4.2 Visual tokens and rules

Retain approved Rust Coast visual semantics and extend them to 3D:

| Token | Value | Use |
|---|---|---|
| Harbour | #1E6FA8 | Sea, primary actions and navigation |
| Spray | #BFE6EE | Sky, pale surfaces and atmosphere |
| Sand | #F2D7A0 | Land and warm environmental details |
| Galvanized | #8FA3B0 | Clean metal and instrument bodies |
| Rust 1–4 | #E8A15B, #C8632A, #8A3A1C, #4A2312 | Steel rust/damage only; progressive pitting and flakes |
| Zinc spark | #3FE0C5 | Protection and electron-flow cues; special accent |
| Painted violet | #6A4FA3 (light #8A71C4, shade #4A347A) | Approved accent for painted non-metal scenery, not status UI |
| Notebook paper (proposed) | #F9F6ED | Reading surface, journal pages |
| Ink (proposed) | #172C39 | Long-form text, labels and high contrast controls |

The sea is harbor blue rather than a competing saturated teal. Copper deposits, silver tarnish, zinc coatings, aluminum corrosion and iron oxide must look chemically distinct: do not use the rust ramp to imply all corrosion is iron rust. If real reaction colors compete with interface colors, labels, shapes and patterns disambiguate. Update existing color-vision tests when introducing new material colors; every intended distinction must also be readable without color.

- **Typography:** Bricolage Grotesque for titles and standout figures; Atkinson Hyperlegible for body, form labels, instructions and notes. Keep fonts local (OFL). Body text normally 16–18 px, never shrinking essential instructions to accommodate the art. Strong hierarchy, short headings, tabular numerals for instruments where available.
- **UI grammar:** warm paper-like panels, thin structural borders, restrained shadows, functional tabs, a compact top bar, clear focus outlines, generous spacing. The notebook may suggest ruled pages or a spine at the margins but must not sacrifice readability. Avoid faux handwriting for essentials, clutter, skeuomorphic drawers that hide key controls, redundant badges and large decorative headings.
- **Shapes:** chunky rounded silhouettes, chamfered object edges, subtle side shading; interactive objects receive a distinct outline on hover/focus or selection. Instruments remain recognizable.
- **Camera:** fixed orthographic or near-orthographic three-quarter view of town; constrained pan/zoom and optional reset; no free orbit by default. Lab uses an intentional fixed/limited angle and clear apparatus spacing. UI remains normal HTML, not projected onto 3D geometry.
- **Material:** matte painted wood, concrete, metal with a limited roughness/reflectivity range, stylized water and controlled specular highlights. Small shadows baked or faked where practical. Rust spreads through masks; pitting and flaking communicate damage but do not overwhelm the underlying shape.
- **Animation:** meaningful short movements for clipping, pouring, switching, comparing, time-lapse and restoration. No perpetual complex animated scene when nothing is happening. Reduced-motion mode replaces zooms/morphs with fades or immediate updates.
- **Sound:** optional local short effects (clip snap, clink, fizz, waves and feedback), muted on demand and configurable by teacher. Music is lowest priority. All dialogue and outcomes are text-first; browser read-aloud is optional because offline speech availability varies.

### 4.3 The three scales

| Scale | Experience | Purpose |
|---|---|---|
| Town | Miniature map and investigation hotspots | Context, navigation and application |
| Bench | Close-up physical apparatus, samples and instruments | Student-controlled tests and observations |
| Atomic/cell | Optional diagrams or small animated model of ions, electron flow and reactions | Explain what the eye cannot see |

A signature transition can take students into a water droplet before showing the electrochemical cell, a local lightweight visual effect using a circular mask, highlight and simple embedded animation. If shader-based refraction is too expensive, use a 2D mask. The animation is skippable and never necessary to understand the content.

### 4.4 Art production without manual 3D modeling

All primary geometry can be written programmatically: extruded paths, boxes and bevels, tubes, cylinders, instancing, curves, vertex colors and small generated texture masks. AI can produce Three.js geometry and shader code, or asset-generation scripts, and generate visual mood boards. Stephen chooses among directions and plays the builds; he is not expected to use Blender manually.

Start with procedural reusable pieces (a quay, boat, steel girder, tank, beaker, leads, sample strips, meter, electrodes and connector), then compose them into scenes. Only introduce GLB/glTF assets if they visibly improve quality beyond procedural geometry and meet license/download/memory budgets. Prefer a single curated source of compatible assets, not a mixture of arbitrary generated styles.

Use static references from AI tools for mood boards, not automatically shipped graphics. Assets in the release must have verified reuse and redistribution rights; maintain asset provenance, attribution and licenses in CREDITS.md. Existing fonts/icons are already a sensible foundation. If necessary, use one compatible CC0 asset pack (e.g. Kenney) rather than importing large scene collections. A generated asset remains subject to licensing and the applicable terms; do not assume it is legally equivalent to CC0.

## 5. UI and UX specification

### 5.1 Information architecture

```
Public landing page / primary website interface
├── Start investigation / continue / restore .rustcoast backup
├── Experiments preview / offline download / about
├── Student field notebook
│   ├── Explore coastal town (optional direct navigation)
│   ├── Experiments — six cKit lab entries, status and objectives
│   │   └── Predict → Bench → Evidence → Explain → Apply
│   ├── Notebook — predictions, recorded observations, conclusions
│   ├── Field Scan — manual photo investigation / optional local model
│   ├── Skills, mastery and careers (contextual)
│   └── Settings / offline status / export / resume
└── Teacher workspace
    ├── Class dashboard
    ├── Lesson plans & experiment preview
    ├── Assignments & quiz selection
    ├── Class pack export / student result import
    └── Class results / export / data management
```

The teacher interface is a professional, compact data workspace, not a game scene. Student and teacher roles stay immediately visible and switchable. No required sign-in or online account. A local teacher PIN can discourage accidental changes, but is not a security boundary.

### 5.2 Screen and component contracts

| Screen | Layout and controls | Required behaviour |
|---|---|---|
| Landing page | Wordmark, concise headline, diorama hero, start/continue/load progress, experiments preview, teacher route and offline download | Functions as the primary website interface; lightweight first screen; no account; direct routes to labs and teacher workspace |
| Welcome / profile setup | Compact local profile and optional join-class import after entering; skippable context | Resume local work; no compulsory tour or story gate |
| Student home | Town scene, notebook and experiments tabs, compact progress and offline status | Map markers named and accessible, direct lab listing always available; navigation independent of 3D |
| Lab catalogue | Six named official experiments, plain-language question, duration guidance, mastery/status | Teacher assignments marked; unfinished future experiments honest and disabled, not presented as playable |
| Lab | Wide bench, objective and stage heading, sample/control inventory, bottom evidence/time/reset toolbar, adjacent collapsible journal | Consistent visual affordances; experiment state deterministic; action feedback; no drag-only action |
| Evidence | Table of trials/readings, comparison view, timeline or small chart only when explanatory, notes | Data logged only for completed actions, units/conditions clearly labeled; exportable |
| Explanation | Cause-and-effect diagram, short assessment, hints and feedback | Correct misconception; show scientific interpretation after learner's attempt; retry without clearing evidence |
| Town challenge | Related structure/problem, constrained choices, state changes and short rationale | Success requires evidence-based decisions, not guessing or pointless clicking |
| Notebook | Investigation entries with hypothesis, evidence, conclusion, completion and optional reflection | Review offline, reopen lab, delete/reset with confirmation, preserve data across reload |
| Field Scan | Capture/import, crop/inspect, context questions, possible visual finding/manual comparison, notebook and related lab | Always works manually; actual model inference only if installed and validated; uncertainty, local privacy, no definitive diagnosis |
| Ama | Small field companion, contextual hints, evidence-based misconception feedback and hint ladder | Deterministic source-backed behavior, user controls, no chatbot/API; accessible and offline |
| Teacher dashboard | Assignment controls and learner list by nickname/ID, experiment completion, quiz, misconceptions and reviewed lesson suggestions | Import validation, duplicate warning, feedback, useful empty state, no implied live sync |
| Lesson plan | Objectives, curriculum alignment, apparatus overview, virtual procedure, discussion, assessment and safety note | Print-friendly and offline; use teacher guide as source, no requirement to handle chemicals |
| Settings | Graphics quality, reduce motion, sound, text sizing, offline/download status, data controls | Settings persist; immediate feedback; fallback mode reachable at all times |

### 5.3 Primary website / landing experience

The public-facing root route is a designed website, not a bare role picker or the in-game map. It establishes Rust Coast's product identity and helps both audiences understand what they can do before starting.

- **Header:** distinctive wordmark, Experiments, Teacher workspace, and Offline/Download. Keep navigation concise and mobile-friendly.
- **Hero:** editorial headline such as “Investigate a coast. Discover the science of corrosion.” Pair it with a carefully composed, stylized miniature coastal diorama. Use the approved palette, typography and material style; avoid generic edtech graphics, stock gamification badges or a dashboard as the first screen. The exact headline is editable based on playtesting.
- **Primary action:** Start investigating. If browser progress exists, show Continue investigation prominently. Also provide Load saved progress (.rustcoast) with the existing backup workflow.
- **Experiment overview:** compact preview of all six official investigations, with clear availability status; direct access to completed labs and visible identification of upcoming content. No false claims that an unimplemented experiment is playable.
- **Teacher and offline access:** a visible teacher workspace entry, brief explanation of student/teacher workflow, authentic offline readiness status and a portable file download when available. Distinguish downloading the app itself from exporting a learner's progress file.
- **Performance:** render meaningful hero text/navigation before loading 3D. Use a lightweight local visual fallback and lazy-load the scene only if appropriate; no mandatory autoplay video, remote art, expensive background rendering or forced WebGL download for the landing experience. Hero navigation works completely in 2D, offline and with reduced motion. Reuse the town's geometry/art where worthwhile.
- **Responsive design:** the landing page remains a real website on phones: readable type, naturally flowing sections and obvious entry points. In-game chrome (bench, notebook and time controls) appears only after entry. The landing page remains reachable from all views.

### 5.4 Responsive layout

- **Desktop/laptop:** scene and apparatus occupy the majority of the content area; a right-hand notebook/panel provides the objective and evidence without crowding. Controls sit within normal tab order. Full-screen toggle optional.
- **Tablet:** side panel collapses to a drawer or bottom sheet; larger tap targets, no hidden hover requirements.
- **Mobile portrait:** explicit one-column experiment sequence. Scene is framed to fit without requiring precision panning; bottom sheet or tabs present controls and evidence. Prefer native scroll; preserve visible back/home and avoid forcing landscape. The fully functional 2D view may be default on low-spec mobile.
- **All sizes:** minimum target size recommended 44 × 44 CSS pixels; readable at 200% zoom without missing critical controls; visible focus, non-color cues, ordered landmarks and a reduced-motion path. Screen-reader announcements report meaningful readings/status rather than every animation frame. WCAG 2.2 AA is the target, not a claim of conformance before testing.

### 5.5 Interaction patterns

Bench actions have both direct physical interaction and equivalent HTML controls. Dragging a lead onto a metal, for example, must be paired with selecting the lead then choosing the metal via keyboard or touch. Snap to valid locations, clarify why invalid actions are rejected, let students undo/reset, and keep the result accessible in text. Simulated time controls are explicitly labeled, including changes that represent minutes or hours. Show elapsed simulated time, not misleading real-time measurements.

Buttons and objects are purposeful. Avoid action overload, decorative stats, lengthy onboarding, dopamine mechanics or reward loops detached from learning. Every state (loading, offline ready, empty, attempted, invalid input, completed, context loss, recovery and retry) has an intelligible UI. A lesson can be resumed after accidental reload; clearing student data requires confirmation.

## 6. The six official cKit experiments

These are six distinct investigations, not six skins of a single galvanic mini-game. The official experiment handouts and teacher guide define the scientific basis. The activities are virtual simulations with qualitative and, where provided, example quantitative outcomes. They model observable relationships, not laboratory kinetics or precise chemical concentrations. Any extension is clearly labeled as an extension, not an official cKit procedure.

Each experiment ships with an objective, prediction, controls and apparatus, recorded evidence, explanation, formative assessment, teacher lesson plan, and a text/2D accessible mode. The following design specifies the intended experience; precise reaction visuals, labels and example values must be checked against the source and reviewed by a knowledgeable educator before release.

### Experiment 1 — Corrosion Exposure

**Investigation:** What conditions affect the corrosion of iron/steel?  
**Town link:** Waterfront steel fittings; shipyard or bridge.  
**Source:** cKit Exp. 1; teacher guide printed pp. 3–8.  
**Core release priority:** Required.

**Bench:** Four labeled clear containers with steel wool under the same comparison conditions except the liquid: water; salt water; hydrogen peroxide; hydrogen peroxide with salt. Select trials, record a prediction, initiate virtual exposures, compare at the guide's early observation interval (15–20 minutes) and a later sample (24 hours). No real physical mixing instructions are required by this interface.

| Virtual condition | Early observation | Subsequent observation |
|---|---|---|
| Water | Little visible change | Visible rust |
| Salt water | Some murkiness or small particles | Visible rust |
| Peroxide alone | Little/no visible rust in the guide's example | No visible rust in the guide's example |
| Peroxide with salt | Extensive visible reaction and disintegration in the example | Darkened/disintegrated wool |

These observations reproduce the pattern in the guide, not fixed outcomes for every real sample. Avoid inventing mass-loss percentages or using the accelerated virtual time rate as a real-world forecast.

**Graphics:** Individual stylized wool curls, limited particle/flake sprites, opacity changes and spreading rust masks, comparative close-up. The early and later views should be visually distinct. No expensive fluid dynamics.

**Atomic view:** Four corrosion-cell requirements: anode, cathode, metallic pathway and electrolyte (ACME). Demonstrate oxidation, electron motion through the metal and ionic transport through the electrolyte; oxygen availability and dissolved ions matter. Distinguish an observed color/bubble from the scientific explanation. Peroxide may produce oxygen bubbles according to the guide, not every bubble is hydrogen.

**Evidence and assessment:** Select/rank the observed changes, identify conditions that differ, explain why electrolytes matter, label the corrosion-cell components and choose a justified mitigation. Teacher assesses comparison quality and correct reasoning.

**Application:** Choose between keeping a vulnerable steel fitting dry, an intact coating, or another well-justified mitigation in a fictional coastal setting. Explain why salt exposure can matter. A simplified visual outcome is not a real maintenance prescription.

**Curriculum:** HS-PS1-5 and HS-PS1-6 as listed in the guide; align locally with teacher objectives.

**Acceptance:** All four trials are independently comparable at both checkpoints; observations match the guide; no fictitious precision; explanation identifies ACME; all interactions work with keyboard and 2D mode.

### Experiment 2 — Mr. Copper and Miss Sulfate

**Investigation:** Why do different metals react differently with dissolved copper ions?  
**Town link:** Workshop or material selection investigation.  
**Source:** cKit Exp. 2; teacher guide pp. 9–16.  
**Release priority:** First additional official experiment.

**Bench:** Six metal sample choices (magnesium, aluminum, zinc, iron, tin, lead) and separate blue copper sulfate solution trials. Predict activity, compare at consistent virtual observation times and note which changes are fast, delayed or subtle. Include the guide's aluminum/passivation context and its role in reaction behavior; do not give a practical chemical mixing recipe.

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

**Atomic view:** Metal oxidation releases electrons; copper ions gain electrons and become deposited copper. Teach displacement/redox and the difference between copper deposition and iron corrosion products.

**Evidence and assessment:** Compare six observations, construct a relative activity order, explain an exception/delay and identify the material deposited on iron. Provide a correct-versus-observed model distinction rather than awarding only exact ranking.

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
**Town link:** Market/household materials, workshop coatings.  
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
**Town link:** Household restoration or jewelry/workshop conservation.  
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
**Town link:** Plating workshop, surface protection/manufacturing.  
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

## 8. Application challenges, careers and roadmap

An optional engineering challenge comes *after* a related official experiment, or is reachable freely with a linked prerequisite recommendation. It has an authentic question, a manageable trade-off, and feedback grounded in available evidence. Retain shipyard, bridge and pipeline themes, but refactor existing content into this separate application layer.

| Location | Related labs | Possible practical decision (game model) |
|---|---|---|
| Shipyard | 1, 3 | Explain a corrosion cell; arrange a generic sacrificial anode in a sound way |
| Bridge/waterfront | 1, 4 | Inspect exposure and damaged barrier; prioritize maintenance |
| Workshop | 2, 6 | Interpret metal pair reactions and identify a suitable coating process |
| Market/household | 4, 5 | Explain material/coating/tarnish changes |
| Energy/pipeline | 1, 3, 6 | Identify protection principles and electrical-contact issues |

Teach the limitations of simplified decisions (environment, geometry, material history, correct protection design). Do not represent a classroom game as professional structural inspection or corrosion control guidance. Where information goes beyond cKit, source it separately from authoritative corrosion/engineering educational references and get a content review.

Careers fit naturally through mentors and short contextual cards: marine corrosion technicians, bridge/infrastructure engineers, coating inspectors, corrosion specialists in energy, aerospace and defense-related materials, and manufacturing/plating work. Describe what practitioners actually do, using reliable sources, and avoid unverified earnings or credential claims.

### 8.1 Field Scan — photo-based corrosion investigation (approved expansion)

Field Scan expands the field notebook beyond simulations. A learner selects or captures a photograph of a safely accessible object, crops a visible region, records material/exposure/contact/coating context if known, compares visual evidence and saves an observation with a related official experiment. The interface is available from the landing page and the student notebook; manual identification remains complete without a model or camera. It is not an engineering inspection tool and must not diagnose structural safety, material identity or hidden corrosion mechanisms from a photograph alone.

- **V1: manual guide and visible-rust recognition.** Train a small model on real, rights-cleared photographs to distinguish visually apparent iron/steel rust from no visible rust on a metal crop and reviewed lookalikes. A separate unable-to-classify state handles ambiguity/poor quality. No visible rust does not mean corrosion-free or structurally safe.
- **V2 stretch: visual-pattern suggestions.** With sufficient scientifically reviewed examples, distinguish widespread rust-like, localized pit-like, copper patina-like and silver tarnish-like appearances. Galvanic/crevice mechanisms require contextual evidence; never label them definitively from a photo. Use student-supplied unknown-permitted context and curated explanations.
- **Dataset pipeline:** candidate Roboflow ICDT/JNMP/Steel Reuse/Rust 2.0, Mendeley field/Purdue datasets, Ostrava Zenodo, individually licensed Wikimedia examples and AMPP-approved/owner field photos. Audit licence, provenance, labels and actual access before acquisition. Many candidates are CC BY 4.0, outside the current shipped-asset policy; approval and downstream rights review required. Store manifests, attribution, reviewed labels and specimen-aware grouped splits; raw datasets stay out of public repo and runtime. No arbitrary image scraping, unreviewed AI labels or synthetic-only training. Real holdout and locally relevant Ghanaian test photos are important.
- **Training:** Codex/Claude generate reproducible Python/Colab scripts, run actual transfer learning (MobileNetV3Small/MobileNetV2 or measured smaller baseline), assess per-class metrics, hard negatives, real independent holdout, calibration and abstention, then export quantized ONNX or TensorFlow.js if supported. Use validation for tuning and freeze before blind test. Proposed pilot precision/recall target >=0.80 for visible rust on independent real data; report sample counts and uncertainty. If evidence is inadequate, retain manual only; no simulated confidence or fake model. 
- **Offline distribution:** optional model pack includes all required model/runtime/WASM assets, version/hash, input/output metadata, model card, licences and thresholds. Explicit install from approved same-origin static assets, local cache, remove/retry, no automatic background download, no third-party requests/inference. Measure full pack size (proposed <=10 MB) and latency on low-end devices; 5 MB core and 500 KB initial JS budgets remain. Core standalone includes fully offline manual Field Scan and Ama, not mandatory model weights; a separate model-enabled portable distribution only if tested on file:// or a clearly documented supported offline launch. No model pack must block labs.
- **Data/privacy:** capture/file picker on-device only; optional camera when secure context and permission allow; manual and picker fallback. Bound size/dimensions and strip metadata from stored compressed copies; no default location or student photograph retention. Record context, finding/uncertainty, model version, learner correction and lab link. Photos saved only by opt-in, deletable and excluded from default .rustcoast backups and teacher results; optional inclusion only with size/consent and versioned migration. No automatic transmission.

### 8.2 Ama — offline adaptive field companion (approved expansion)

Ama evolves from a story mentor into a lightweight event-driven, rule-based adaptive tutor. She observes actual lab events (prediction, invalid connection, observation, evidence mismatch, assessment error, repeated attempts, explicit help), uses source-reviewed content, and offers a short hint ladder: observation question, conceptual clue, explanation/next action. A student can dismiss, mute, reopen or request help; avoid intrusive popups and generic chatbot UI. Field Scan uses the same tutor to encourage context and related lab evidence, not generate a diagnosis. No LLM, external AI service, inferred emotion/intelligence, or AI grading. The teacher view may aggregate actual misconception tags and reviewed teaching suggestions from locally imported results, with missing data and denominators clearly shown.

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
| State | Zustand | Local UI/simulation state, existing patterns |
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
Official curriculum definitions + validated example datasets
                      │
      Deterministic experiment domain / rules
       conditions → events → observable results
                      │
       Shared session store + assessment engine
            ┌─────────┼──────────────┐
            │         │              │
  Accessible UI    3D adapter    2D adapter
  & notebook       town/bench    town/bench
            │         │              │
            └─────────┼──────────────┘
                      │
        Local persistence + teacher exchange
                      │
              PWA | standalone build
```

The domain layer owns valid actions and results, not the renderer. Both presentation modes dispatch the same actions and receive the same state. A failed WebGL context must not lose an experiment's evidence or reset it. Teacher view reads the shared domain schema and persisted outputs, not canvas pixels.

Suggested organization (adapt to actual repository conventions rather than imposing needless moves):

- `src/content/experiments/`: official objective, source notes, observations/checkpoints, assessments and lesson references.
- `src/domain/experiments/`: pure state machines/transition functions, typed actions, polarity/control validation, evidence model.
- `src/content/challenges/`: town scenarios linked to official IDs, with separate educational sources and simplified decision rules.
- `src/features/lab/`: shared lab frame, inventory, controls, evidence, notebook, assessment; renderer-neutral orchestration.
- `src/features/town/`, `src/renderers/three/`, `src/renderers/two/`: scene composition and adapters.
- `src/features/teacher/`: plans, assignment/class packs, import/export and dashboard.
- `src/storage/`: schema migration, validation, settings, local persistence, portable file compatibility.
- `docs/`: proposal, source traceability, architecture decisions, test results, submission docs; `CREDITS.md` as asset/license register.

### 9.3 Data model and invariants

A versioned experiment definition contains stable ID, title, curriculum/source metadata, available apparatus and choices, required trials and checkpoints, hints, assessment items and linked challenge IDs. A run has profile/class context, experiment/version IDs, status, prediction, typed action events or state snapshot, recorded observations, answers, attempts and timestamps where appropriate. Observation fields include condition ID, simulated elapsed time, observation type/value, units and data provenance. A complete run meets explicit evidence and learning-check requirements. Teacher imports preserve version and distinguish missing work from incorrect answers.

- Deterministic simulation results for the same action sequence; no randomized scientific result to make the game exciting.
- A disconnected/incomplete configuration is distinct from a numerical zero reading.
- No false precision: qualitative observations remain qualitative; labeled examples do not imply measurements.
- No sensitive real student details required. Validate imported file schema, size, supported version and content before accepting; do not execute imported strings or HTML.
- Keep existing class-pack version/checksum contract where possible. A checksum helps detect accidental corruption; it is not authentication or encryption. Migrate compatible data, clearly reject incompatible versions, and always offer a safe export/reset path.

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

These are engineering targets inherited or proposed for v2, not measured v2 performance.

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

**Arena-first sequence:** supply this specification as context and start with the landing page and shared navigation, then build a working Experiment 3 slice with local state and an explicit 2D equivalent. Iterate separately on the town diorama and experiment visual polish. Preserve the existing backup file schema, import/export and teacher workflows instead of letting Arena replace them with fake buttons or a cloud service. Extract the actual code after each approved milestone using available code/export features. If Arena returns a self-contained prototype, integrate the useful components into the existing Vite/React project rather than overwriting the repository blindly. Codex or Claude can do the merge, dependency reconciliation, migration tests, production build, performance measurement and main commit. Use precise prompts and a running list of acceptance criteria; a visually appealing preview alone is not done.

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

The hackathon began December 18; as of the December 20 update, approximately 15 calendar days remain to the January 4 deadline. The full six-experiment product is ambitious for one AI-led development stream. These are target checkpoints, not promises. Maintain the working baseline and prioritize complete end-to-end official labs over broad partial implementation.

| Dates (Ghana, 2026–27) | Work and deliverables | Gate |
|---|---|---|
| Dec 18–19 | Approve proposal; confirm competition/AI/team rules; tag and test baseline; review current data schemas; make 3D/2D vertical spike; finalize art tokens and wireframe | Reproducible build, measured renderer decision, official source traceability |
| Dec 20–24 | Core Experiment 3 vertical slice; bounded Field Scan dataset rights audit and Arena manual scan/Ama prototype only if capacity permits | First official experiment works end-to-end, both formats, both graphics modes; scientific review; no claim of model until trained |
| Dec 21–27 (optional, no core delay) | Approve dataset, curate grouped splits and train/evaluate lightweight V1 detector; integrate only if rights, evidence and budget gates pass | Real held-out evaluation, model card, optional offline pack or manual-only decision |
| Dec 25–27 | Experiment 1 and its four trials; Experiment 4 and its six trials; shared reusable graphics, teacher plans and quiz integration | Three complete official experiments with reviewable learning evidence |
| Dec 28–30 | Teacher dashboard/import/export hardening, responsive and accessible UI, real-device/low-network testing; repair high-priority issues. Add Experiment 2 then 6 then 5 only if all core gates pass | Core submission candidate; each additional lab separately reviewed and tested |
| Dec 31 | Feature freeze; validate portable/PWA artifact sizes and permissions; finish missing content and fix blockers; no new risky frameworks | Signed-off release candidate, documented limitations |
| Jan 1–3 | Repeat playthroughs, prepare one-page summary and teacher guide using templates, release notes, source/credits/design docs, optional ≤3-minute video | Submission package, reproducible official repository, usable prototype |
| Jan 4 | Commit/deliver early in the official team repository; verify required files and any applicable submission confirmation; use remaining buffer for submission problems, not risky development | Confirm submission before 23:59 UTC |

### 12.1 Work breakdown and dependency order

1. **Baseline and decisions:** Git tag, existing screenshots, source and test inventory, known bugs, explicit architecture decision for renderer and offline package.
2. **Domain foundation:** official IDs; action/state schemas; experiment 3 unit tests; migration; shared result model; renderer interface.
3. **Vertical slice:** scene and fallback; accessible lead connection/meter; prediction, record, explain; teacher plan and quiz; local export/import; actual offline dist.
4. **Reusable lab kit:** apparatus geometry, sample labels and interactive controls; comparison table/timeline; hints, reset/resume; consistent states, responsive layouts.
5. **Additional core science:** experiments 1 and 4, each with reference checks, domain/UI tests, teacher content; at least one coherent application challenge.
6. **Teacher hardening and shell:** dashboard data displays, assignment flow, clear empty/error states, local privacy, print layouts; map and careers refinements.
7. **Stretch labs:** 2, then 6, then 5; one fully functional and tested lab at a time. Add bounded Field Scan and Ama work using the companion playbook; dataset/ML work must not delay core, and any trained model requires independent validation and offline pack acceptance. Never present placeholders as functional.
8. **Polish and release:** visual consistency, accessibility audit, optimization, deployment, QA notes and submission materials.

Issue-level definition: objective, references, acceptance checks, expected changed files, no implicit new dependencies, tests and reviewer. Use feature flags only if necessary and do not expose a half-built official experiment as complete.

### 12.2 Scope reduction order if behind

Cut in this order: optional music and special transitions; visual embellishments/high mode; advanced town challenges and career interactions; advanced classification/optional model pack, AR or extra asset work (manual scan and Ama may be retained if already verified); optional demo video; then extra official labs in reverse implementation priority. Switch to improved 2D if WebGL threatens readiness. Do not cut the three official experiments, teacher module, scientific accuracy, accessibility, offline operation, competition-required documents or required source delivery.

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
| Student/teacher usability | At least a small real-user walkthrough if available; users identify controls, record evidence, explain the concept and transfer results without developer coaching |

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

**Previously agreed or retained:** Rust Coast identity; interactive field notebook; coastal setting; game-like browser presentation; low-connectivity/offline-first; no manual 3D requirement; hybrid Three.js/WebGL approach with fallback; preserve useful existing work; official cKit alignment, six-experiment product vision and teacher module; locally bundled palette, violet style accent, fonts and accessibility goals.

**Provisional refinements to validate:** specific notebook paper/ink tokens and screen structure; official implementation order 3 → 1 → 4 → 2 → 6 → 5; specific experiment UI and extensions; the quality tiers, 3-second cached startup aspiration, test/device gates, work schedule and design details. These are deliberate recommendations, not already verified outcomes. The updated proposal supersedes the previous 2D-only direction for planned work. Stephen explicitly requested main as the destination and a landing page with .rustcoast backups retained. WebGL remains conditional on the spike; application changes must pass gates before pushing.

**Open before implementation:** confirm team eligibility, participant agreement and official submission access; identify a representative low-spec school device and an available chemistry educator; confirm scope/final UI preferences, browser target and any teacher feedback. The first technical task is the baseline/spike, not a wholesale rewrite.

**Success statement:** a learner with a modest laptop or phone can investigate corrosion, perform the completed official cKit experiments without a live internet connection, explain why the observed changes happen, and return their learning evidence to a teacher. The depth and beauty of Rust Coast are in service of that result.

---

## Appendix A — Source and verification register

- Supplied **Digital cKit Challenge – Team Contest Kit** ZIP: 00 Start Here.pdf; 01 Judging Matrix.pdf; 02 Whats in a cKit.pdf; experiment handouts 1–6; 04 cKit Teachers Guide.pdf; 05 Submission Templates.docx. Authoritative for contest minimums, official experiments, judging and submission format; confirm signed agreement/portal for separate binding terms.
- Supplied **EMERG-cKit-Teachers-Guide.PDF**: printed pp. 3–38 for six investigations as mapped above; consult introductory/safety and curriculum sections. The kit contains a companion guide; verify any differences when converting precise source data into code.
- [Rust Coast repository](https://github.com/stevemensah333-rgb/rust), `CLAUDE.md`, prior design/proposal, package manifest, mission and lesson definitions, recorded test/build checkpoints; [existing deployment](https://rust-sepia.vercel.app/). Current repository state inspected while preparing this specification; no application code modified, test suites not rerun.
- [VibeGamer](https://vibegamer.io/) as a broad browser-game experience reference rather than an offline, performance, design ownership or accessibility benchmark.
- Technical tool/repository links listed in §11; validate actual versions and licenses during implementation. Scientific extensions need their own source checks before shipping.

This is the owner-directed development specification, not the official contest submission or finished product. The owner authorized placement of the specification on main. Do not publish raw official kit materials, private team information, or untested app changes.
