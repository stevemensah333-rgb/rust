> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../../../product-spec.md).

# Rust Coast: a proposal for the digital cKit

AMPP Student Hackathon (TalentForce). Written 13 December 2026, revised 14 December, before the contest kit arrives on 18 December. This describes the first version (prototype), built by Stephen working with AI in our own repo, hosted on Vercel and also runnable locally. The contest submission later moves into the repo AMPP assigns.

---

## 1. The brief, and what we're building

AMPP's cKit is a classroom box for teaching corrosion. Its public description lists alligator clips, an AA battery and holder, a digital voltmeter, and an electrode set of aluminium, copper, lead, magnesium, tin and zinc strips, plus a paper teacher's guide. Its topics include the activity series of metals, electrochemistry, kinetics and thermodynamics, energy transfer, and cathodic protection. Published experiments include "Corrosion Exposure" and "Fruit Juice".

AMPP wants a digital version: a gamified web app that lets 13–18 year olds trigger, observe and prevent corrosion, and shows them what a career in materials protection looks like. The hackathon sets these requirements:

- a web app that runs when AMPP compiles it, built in a private AMPP-assigned GitHub repo;
- it must work in low-bandwidth and offline classrooms (required, not a bonus);
- a gamified student app **and** a teacher module with lesson plans, a dashboard, and a quiz or assessment tool;
- bonus points for career pathway content and for corrosion identification tools (AR or photo-based);
- due 4 January 2027: the working app, a teacher's guide, a 3-minute demo video (student view, teacher view, offline use), a one-page summary, and full source and design documentation;
- AMPP may incorporate submissions into the official digital cKit.

One panel of corrosion experts picks one winner on six criteria: **educational value, engagement, feasibility, accessibility, creativity and cost effectiveness**. Every decision below is made against those six, and the last section checks the whole design against them.

**Our answer is Rust Coast.** A small, bright coastal town, inspired by the West African coast, is slowly corroding. The student is the town's new corrosion engineer. Each structure in the town is a mission. Inside each mission is a lab bench that mirrors a real cKit experiment. At the key moment the student taps a drop of salt water on the metal, dives into it, and watches electrons leave the metal at the atomic scale.

Three scales, one idea: **town → bench → atom.** The town makes corrosion matter, the bench makes it hands-on and tied to the physical kit, and the atom view explains why it happens.

## 2. What success looks like

**Goals**
- Every game mechanic is the chemistry. Students learn by predicting, running an experiment, and explaining what happened.
- It works fully offline on low-end school laptops and tablets.
- A teacher can run a lesson with it beside the physical cKit, with no setup beyond opening the app.
- It has a visual identity no judge will confuse with another entry.
- Careers in corrosion appear inside the missions, not on a separate brochure page.

**Out of scope:** 3D rendering, game engines and physics engines; accounts, logins, a server, or any data leaving the student's device; multiplayer; teachers writing their own quiz questions; AR or a trained image classifier.

**Failure even if it technically works:**
- points and badges for clicking around, rather than progress that means understanding;
- wrong science (one expert noticing a wrong voltage or anode costs more than any visual polish gains);
- a good-looking app that needs internet to load;
- a patchwork look from mixing asset sources;
- many shallow missions instead of a few deep ones.

## 3. How we chose this direction

**Game concept.** We compared three directions. A *lab bench only* is the safest and maps one-to-one to the kit, but it's what most teams will build. A *corroding town* is the most memorable and carries careers naturally, but needs more art. *Atomic-scale puzzles* are the most distinctive, but abstract and loosely tied to the kit. We chose the town as the frame with the other two inside it, so each carries what it's best at.

**Setting.** A fictional town inspired by the West African coast (a Tema-like port, fishing canoes, a coastal bridge, a market) over a neutral anywhere-town or a mix of coasts. The structures exist everywhere, which keeps it relatable to teachers worldwide; the setting gives it personality.

**Technology.** Game engines with web export (Godot, Unreal) produce tens of megabytes and run poorly on low-end hardware, working against the offline, accessibility and cost criteria. 3D on the web is possible but heavier, hard to make look good without 3D artists, and adds nothing the chemistry needs. We chose a **2D web app**: isometric SVG drawn in code for the town and bench, Canvas 2D for the atom view, React for the interface.

**Roles.** Two roles, student and teacher, plus an explore mode. Because the app is offline, roles are modes on the device, not accounts.

**Devices.** The app is laptop-first, because it is a lab. Laptops and tablets are fully supported. Phones work in landscape with a simplified town view, without extra polish.

## 4. A student's journey

This section follows one student from opening the app to finishing a mission. Later sections give the details behind each step.

**Opening the app.** It opens straight into the town in explore mode—no separate splash/title, login or role-selection gate—so a curious student or a judge sees the best part within 30 seconds. The town starts visibly run-down: rusted railings, a stained bridge, a pipeline with warning signs. On a first visit, Engineer Ama gives a compact, non-modal orientation over the town: "I’m Engineer Ama. Help protect this town: investigate its rusty places, then choose a repair. The shipyard is a good place to start." Reuse Ama's existing mentor surface: bottom-left over a clear part of the full town, and in normal flow above the place cards on a phone. A primary **Start at the shipyard** link opens the first mission; **Explore on my own** dismisses the cue and leaves the student in the town. Use a visible heading and ordinary link/button controls; keep the town and its links usable, do not move focus automatically or trap it, and do not cover a key structure or hide teacher access in the existing menu. Respect keyboard/touch input, screen readers, visible focus and reduced motion. Dismissal is stored locally and the returning town opens unobstructed. If persistent preference storage is blocked, use a session-only fallback and do not add a storage warning for this preference. A direct mission deep link goes straight to that mission without showing or waiting for the orientation.

**The first minute.** The first mission contains a short interactive tutorial, about 60 seconds, that teaches the three core actions by doing them: placing an object (drag, or tap then tap the target), clipping a wire, and turning the time dial. The orientation is separate from and does not delay that tutorial.

**A mission, step by step.**
1. **Brief.** In the town, a character explains the problem in two or three sentences (§7).
2. **Predict.** On the bench, the student commits to an answer: "Which metal will corrode?" or "Will the bridge last 30 years?"
3. **Run.** The student sets up the experiment by placing metals, pouring liquids, clipping wires or choosing coatings, then turns the **time dial**. Time runs on a logarithmic scale from one day to fifty years, and the sky sweeps through days and nights as it turns.
4. **Observe.** Rust spreads at the rate the simulation gives (§6). The voltmeter shows live readings.
5. **Dive in.** A drop of salt water sits on the metal, and the atom view is already moving inside it. Tapping the drop grows it until it fills the screen: the student is now inside the corrosion cell, watching Fe → Fe²⁺ + 2e⁻ at the anode, electrons moving through the wire, and oxygen being reduced at the cathode. This is the app's signature moment (§9).
6. **Explain.** One or two short questions check *why*. A wrong prediction is fine. A wrong explanation sends the student back with a hint.
7. **Fix the town.** The student applies what they learned to the real structure, within a budget, and fast-forwards decades. The structure survives or it doesn't.
8. **Payoff.** On success, the view pans to the structure, the rust peels away and the colour returns. The character pops in, restates the key idea in one sentence, and hands over their career card. On failure, the character reacts with curiosity ("Huh, that pipe didn't last. Let's see why") and points back to the bench.

Students can save and resume mid-mission and reset an experiment at any time.

## 5. The world and the missions

**Geography.** One coastline in isometric view, fitting on one screen at 1366×768 with gentle panning. The sea runs along the bottom edge, then a beach and harbour, a market street, a river mouth with a bridge, a hill with a water tower, and a fuel pipeline along the shore to a jetty. Small life keeps it alive (fishing canoes with painted bows, a few walking figures, gulls, waves), kept sparse so the structures read clearly. The town draws on real, everyday details of the coast, checked by people who know it, and avoids stereotypes. Its characters are professionals with real expertise.

**Lighting.** One fixed sun from the upper left. Every isometric shape uses three tones: a lit top face, a mid left face and a dark right face. There is no real-time lighting. When the student turns the time dial, the sky sweeps through morning, noon, dusk and night and the light tints shift with it, so fast-forwarding feels like time passing.

**Environment as a variable.** Sea spray, rain, humidity and temperature are visible in the scene and feed the simulation. The pier sits in salt spray; the water tower is inland and drier. Students learn that where a structure stands changes how fast it corrodes.

**Missions.** The mapping to cKit topics is tentative. Final procedures and wording follow the teacher's guide once the kit arrives.

| Structure | Problem in the story | cKit topic / experiment | Core interaction | Priority |
|---|---|---|---|---|
| The shipyard | A boat's bronze propeller is eating its steel hull | Activity series, galvanic corrosion | Pair any two kit metals on the voltmeter; predict the anode | Core |
| The bridge | Paint is peeling; budget for one fix | Coatings, scratches, galvanizing vs tin | Choose a coating, scratch it, fast-forward 30 years | Core |
| The pipeline | Underground fuel line must last 50 years | Cathodic protection | Place sacrificial anodes or wire up the battery; watch anodes deplete | Core |
| The pier | Old iron railings rusting in the spray | Conditions for corrosion ("Corrosion Exposure") | Put iron samples in dry air, fresh water, salt water; fast-forward | Stretch |
| The market | A trader's fruit stall powers a tiny light | Electrolytes and energy transfer ("Fruit Juice") | Build a cell from fruit and two metals; read the voltmeter | Stretch |

The three core missions carry the most teaching value and are built first and fully. The pier and market are added only once the core three, the teacher module and both offline builds all work.

**Interactive elements:** placing metals and samples, liquids that pour, alligator-clip wires snapped between terminals, a live voltmeter, the time dial, a scratch tool, an anode placer, the drop-of-water dive, a budget meter, career cards.

**Field guide (photo identification bonus, kept small).** Reference images of corrosion types (uniform rust, pitting, galvanic, crevice) plus a guided checklist ("Is the damage in spots or everywhere? Is it where two metals touch?") that narrows down what the student is looking at. Fully offline, no camera AI. Cut first if time runs short.

## 6. The science underneath

The simulation is what the judges will scrutinise most, so it is designed to be simple, correct in direction, and easy for experts to check.

**The model** (simplified and qualitatively correct):
- Each metal has a potential in the seawater galvanic series. We include the six kit metals (Mg, Al, Zn, Sn, Pb, Cu) plus iron/steel, which the town's structures are made of.
- A voltmeter reading for a pair is the difference between their potentials, with a little realistic jitter.
- A metal's corrosion rate is a base rate multiplied by an environment factor (moisture, chloride, oxygen, temperature).
- In a galvanic couple the more active metal becomes the anode and corrodes faster, while the more noble one is protected. The effect grows with the potential difference and with the ratio of cathode area to anode area: a small anode beside a large cathode is attacked fast.
- Coatings reduce exposed area, and a scratch exposes the base metal. A zinc coating (galvanizing) still protects a scratch; a tin coating makes iron at a scratch corrode *faster*. This contrast is a deliberate teaching moment.
- Sacrificial anodes (Mg, Zn, Al) are used up over time and must be replaced. Impressed current uses the kit's battery.

**Accuracy process.**
- All values live in one data file, so experts can correct them without touching code. The simulation engine is plain TypeScript with no interface code, so it can be tested on its own, and every chemistry rule above is an automated test.
- Placeholder potentials come from a published galvanic series in flowing seawater (the standard reference, e.g. ASTM G82), cited in the data file next to each value. A one-time research pass builds this cited table before values are frozen.
- Values go to AMPP's experts when the kit arrives on 18 December. If no expert answer arrives by 28 December, the cited values are frozen, and the documentation says which values were expert-checked.

**Honesty about the model.** It is a model, not a lab. The app says so once, in plain words, and the teacher's guide gives a short "What the model leaves out" note for each mission.

## 7. Characters, progress and careers

**The town is the progress map.** There is no XP bar. Each solved mission permanently restores its structure, so the student's progress is visible in the town itself.

**Stars, up to three per mission:** solving it; solving it within budget; giving the correct explanation on the first try. All three reward understanding or engineering judgement, never clicks or time spent.

**Prediction record.** Students see how many predictions they've got right over time. Being wrong is framed as normal: engineers test because they can be wrong.

**Characters and careers.** A corrosion engineer mentor guides the whole game. Others join the student's crew as missions are completed: a marine engineer (shipyard), a coatings inspector (bridge), a cathodic protection technician (pipeline), and, with the stretch missions, a materials scientist (market). Each hands over a career card: what they do day to day, what they studied, and a real-world fact. This is the career-pathway bonus, delivered inside the story. Career details are checked against real sources in the same research pass as the science.

**Character scenes** are short and Duolingo-like, not cinematic. They appear at the mission brief, on completion and on failure. Each scene has at most three lines, advances on tap, is always skippable, and never makes anyone wait. Characters are drawn in code as busts with five expressions (neutral, happy, worried, surprised, thinking), made by swapping eyebrows and mouth, plus small motions like a bounce, a blink or a lean. The tone is for teenagers: dry, a little funny, specific. No "Great job, superstar!".

**What we avoid:** daily streaks, leaderboards, points for time spent, loot or random rewards.

## 8. Teachers and classrooms

**Roles without accounts.** There is no server, so roles are modes on the device, and anything that moves between teacher and students travels as a small file or QR code.

**Explore mode** is the default on first open. Anyone can play every mission with no class set up.

**Student**
- Loads a class pack from the teacher. The pack sets which missions and quiz questions are assigned and whether hints are on.
- Picks their nickname from the class list. The device keeps separate progress for each nickname, so a laptop cart shared by several classes works. A student who played in explore mode first is asked once whether to carry that progress over.
- Plays the assigned missions and quizzes, and collects career cards.
- Taps "Submit results" to produce a small file and a QR code for the teacher. Results carry the class ID and nickname so the dashboard can match them.

**Teacher** (behind a 4-digit PIN; this separates modes on shared devices and is not security, as the documentation says)
- **Creates a class:** a class name plus student nicknames or initials. No emails, no full names.
- **Builds a lesson pack:** chooses missions and quiz questions from our question bank, orders them, sets hints on or off, and exports the pack as a file or QR code.
- **Uses the dashboard:** imports result files or scans result QR codes to see completion per student and, more importantly, the most common wrong predictions across the class (for example, "18 of 24 predicted copper would corrode in the copper–zinc pair").
- **Uses lesson plans:** one per mission, aligned with the cKit teacher's guide and printable. Each includes the safety notes for the matching physical experiment (handling the lead strip, using the battery, washing hands) and is tagged with the science standards it supports (for example NGSS for US teachers, plus the cKit guide's topics). The app never suggests unsafe setups such as mains power.
- **Uses projector mode:** any bench experiment full-screen for the whole class, with large text, no scoring and no character scenes.
- Gets a one-page quick-start, in the app and printable.

**Demo mode.** A "Demo" option on the start screen unlocks every mission and loads a sample class with realistic results, clearly labelled as sample data. Judges can see the populated dashboard without setting anything up, and the demo video uses the same data.

## 9. Look, feel and sound

**The rule that makes a developer-built app look designed:** one palette, one light direction, one shape language, used everywhere. No mixing of asset sources.

**Palette** (final values tuned in the style guide)
- Harbour blue `#1E6FA8`: sea, primary interface
- Spray `#BFE6EE`: sky, light backgrounds
- Sand `#F2D7A0`: land, warm surfaces
- Galvanized `#8FA3B0`: clean metal
- Rust ramp `#E8A15B` → `#C8632A` → `#8A3A1C` → `#4A2312`: used **only** for corrosion, so orange always means damage
- Zinc spark `#3FE0C5`: protection and electrons, the one bright accent
- Paint violet `#6A4FA3` (top `#8A71C4`, right `#4A347A`), the one paint tone, added with the owner's approval: the owner approved the violet and chose to drop paint green on 16 December 2026. Painted wood and fabric only (canoes, umbrellas, walls, shutters), always with stripes or patterns in paper and ink; never steel, never interface. Every tone stays at least 15 CIEDE2000 from each rust step and zinc spark in normal, protan, deutan and tritan vision, and at least 30 degrees of CIELAB hue from zinc spark in normal vision (src/styles/cvd.test.ts). Zinc spark stays the only cyan or teal in the town.

Orange-brown rust and cyan protection stay distinguishable for common colour-vision deficiencies, and rust always has texture (pitting, flakes), so meaning never depends on colour alone.

**Type.** Bricolage Grotesque (OFL) for titles and big numbers such as the voltmeter readout. Atkinson Hyperlegible (OFL), designed for legibility, for body text and interface. Both bundled locally.

**Shapes.** Isometric blocks with slightly rounded top edges. Chunky outlines appear only on interactive objects, so anything outlined can be touched. Characters are flat geometric busts, varied in skin tone and dress.

**Rust.** Each structure has a corrosion level from 0 to 1. Rust appears as patches drawn from a small set of masks generated once at build time (live SVG noise filters are too slow on low-end machines). As corrosion grows, the patches spread, darken through the rust ramp, then show flaking and holes.

**The signature moment: diving into the drop.** Inspired by the expanding-bubble transition on DeepMind's Genie page, adapted to our constraints. There, the effect is pre-rendered 4K video streamed online, which we can't use offline. Ours is a glossy drop of salt water that already shows the moving atom view inside it, built from an expanding circular mask over the atom-view canvas, a rim, a curved highlight and a soft edge. It weighs a few kilobytes and runs on low-end laptops. True refraction (a warped fisheye look) would need a WebGL shader; it is added only if performance tests leave room. The drop is also the chemistry: corrosion needs an electrolyte, and the student literally dives into one.

**Motion.** Apart from the drop, motion answers the student's actions: pouring, snapping a clip, the sky sweeping as the dial turns, a structure restoring. The reduced-motion setting replaces the dive and the sky sweep with simple fades.

**Sound.** A short effect for every physical action (pour, clip snap, metal clink, fizz, rust crackle during the time-lapse, a bright chime when a structure is restored), a light ambient bed in the town (waves, gulls, distant market), and optionally one or two short music loops, lowest priority. Sound starts at low volume, a class pack can set it off by default, and one button mutes everything. There is no recorded voice. Dialogue is text, and a "read aloud" button uses the browser's built-in speech where available; offline voice availability varies by device, so nothing depends on it.

**Assets.** Visuals are drawn in code. Icons come from one set (Phosphor, MIT). If a pre-made graphics pack is needed, only one Kenney pack (CC0). Sounds are CC0 (Kenney audio, Freesound CC0 only). AI image tools are used for mood boards only, never in the shipped app. Because AMPP may reuse the submission, every asset must allow reuse and redistribution (CC0, MIT, OFL), and `CREDITS.md` lists each one with its licence.

## 10. Accessibility and reading level

- Every placement action has a tap or keyboard alternative (select the item, then select the target).
- Full keyboard navigation with visible focus; screen-reader labels on all controls; a live region announcing voltmeter readings and simulation results.
- Text at least 16 px and adjustable; contrast meets WCAG AA.
- Colour never carries meaning alone; reduced motion is respected; sound is never needed to understand anything.
- Student text is aimed at roughly a 13-year-old's reading level, and technical words can be tapped for a one-line glossary definition. Many students read English as a second language.
- English first, with all text in one strings file so translation is possible later.

## 11. How it runs: offline, with no backend

There is no server. Everything runs and is stored on the device. This is what makes the app work offline, cost nothing to run, and keep students' data private.

**Two ways to run it, from one build command.** `npm run build` produces both:
1. **The installable web app (PWA)** in `dist/`, which Vercel serves. The first visit with any connection caches everything; after that it works with no connection and can be installed to the desktop or home screen.
2. **A single self-contained `rust-coast.html`** in `dist-single/`, for local use, USB sticks and shared drives. A normal build can't be opened directly from a file, because browsers block module scripts and service workers from `file://`, so this version inlines everything. Browser storage from a file behaves inconsistently, so it is tested on Chrome, Edge and Firefox; if storage fails, the app warns that progress won't be kept between sessions.

`npm run preview` serves the PWA locally for testing. The README states the Node version and every way to run the app.

**Keeping data safe.**
- Progress, classes and results are stored in IndexedDB.
- Safari can clear a site's storage after about a week without use unless the app is installed to the home screen. The app requests persistent storage, encourages installation on iPads, and offers one-tap backup and restore of all progress as a file. Teachers' class data gets the same.
- Saved data and every class pack and result file carry a schema version. Older files are migrated, or rejected with a clear message, never silently broken. Result files carry a simple checksum to detect accidental corruption (not security, as the documentation says).
- When a new version is deployed, the cached app shows "A new version is ready. Reload to update."

**Moving data between teacher and students.** Class packs and results are compact, compressed JSON, sent as a `.rustcoast` file or a QR code. A QR code holds roughly 2–3 KB, so the result summary (missions done, stars, each prediction right or wrong, quiz answers) must fit within that; full detail goes in the file. Scanning uses the camera where available, but files are the reliable route because many school laptops have poor cameras or none.

**Content as data.** Missions, dialogue, quiz questions, lesson-plan text and simulation values all live in structured data files, not in components. When the teacher's guide arrives, aligning to it means editing data, not rewriting code.

**Budgets and target devices.** Total app under 5 MB; first-screen JavaScript under 500 KB compressed; nothing loaded from external sites (no CDN fonts, remote images or analytics). Target: 4 GB RAM Chromebooks and Windows laptops at 1366×768, plus touch tablets, on Chrome, Edge, Firefox and iPad Safari. Performance is tested with the CPU throttled 4× in Chrome DevTools; if the time-lapse or the dive isn't smooth, particle counts and rust detail drop automatically.

## 12. How we build it

**Stack.** Vite, React, TypeScript; SVG components for the town, structures and bench; Canvas 2D for the atom view; Motion for interface transitions; Zustand for state; Dexie for IndexedDB; `vite-plugin-pwa` (Workbox) for offline; `vite-plugin-singlefile` for the single-file build; a QR generator with camera scanning (BarcodeDetector where supported, jsQR as fallback); `lz-string` for compression; Vitest for the simulation engine; Playwright for end-to-end and offline tests.

**Tools.** GitHub (`gh` CLI) for the repo; Vercel connected to the repo so every push deploys (account setup by Stephen); Playwright for offline tests, screenshots for visual review and demo footage; Lighthouse for offline and performance checks; axe-core through Playwright for accessibility checks. Figma and Notion are available but optional; skip unless needed.

**Skills to call, and when**

| Phase | Skill | When |
|---|---|---|
| Planning | `superpowers:writing-plans` | After this proposal is approved, and again for each stretch mission |
| Planning | `superpowers:brainstorming` | Only for something new this proposal doesn't cover |
| Design | `frontend-design` | Making the style guide, and before each new screen (town, bench, atom view, teacher module) |
| Design | `dataviz` | The teacher dashboard charts |
| Build | `superpowers:test-driven-development` | The simulation engine: every chemistry rule becomes a test. Not for visuals |
| Build | `superpowers:executing-plans` | Working through the build plan task by task |
| Build | `superpowers:subagent-driven-development` / `superpowers:dispatching-parallel-agents` | Only for clearly independent pieces, sparingly |
| Build | `superpowers:systematic-debugging` | Any bug, especially offline and single-file build problems |
| Accuracy | `anthropic-skills:deep-research` | Once, before freezing values: seawater galvanic series, area-ratio effect, anode consumption, real corrosion careers. Output: the cited source table |
| Accuracy | `superpowers:verification-before-completion` | Before calling any task done: tests pass, the build opens, it works offline |
| Accuracy | `superpowers:requesting-code-review` | After each milestone: foundation, first mission, teacher module, final |
| Deliverables | `anthropic-skills:docs` | Teacher's guide and design documentation |
| Deliverables | `anthropic-skills:pdf` | Printable lesson plans |
| Deliverables | `humanizer:humanizer` | Final pass on the one-page summary and teacher's guide |
| Deliverables | `anthropic-skills:video-making` | Possibly for the demo video; the main footage is screen recordings of the real app |
| Finish | `superpowers:finishing-a-development-branch` | Wrapping up each milestone |

**Not used:** Jolt Physics, Terrain3D, Effekseer, Voxel Tools, Recast/Detour, godot-mcp, UnrealClaude, MotionBricks and Claude-Code-Game-Studios. None fits a light, offline, 2D educational web app, and the superpowers skills cover the process Claude-Code-Game-Studios offers. ACE-Step (MIT) is optional, for one music loop at the very end.

## 13. Schedule, scope and risks

**Who builds it.** One developer working with AI. AI writes most of the code; Stephen's time goes to direction, review, testing on real devices, and the written deliverables. Those, not code, are the real limits.

**Before the kit (to 18 December), in priority order.** This is an order, not a promise to finish everything:
1. Foundation: project setup, both builds, data model and content files, offline caching, storage.
2. Style guide.
3. The shipyard mission end to end: bench, voltmeter with the six kit metals, time dial and sky sweep, rust rendering, the drop dive and atom view, character scenes, simulation engine with cited placeholder values.
4. Then, as time allows: modes and PIN, class packs and results flow, quiz engine, dashboard structure, the town with all structures, sound, career cards, accessibility basics.

**After the kit (18 December to 4 January).** Align mission procedures and wording to the teacher's guide; finish the bridge and pipeline; send simulation values to AMPP's experts; write lesson plans, safety notes, standards tags and the question bank; use official photos or video if provided; move the code into the AMPP repo. Aim for a full working version by 31 December, leaving the last days for the teacher's guide, demo video, one-page summary and design documentation. Stretch missions come only after the core is complete.

**Evidence from real students.** A short playtest with five or six 13–18 year olds around 28 December, recording whether they can explain what they saw (for example, "6 of 7 could explain why the zinc corroded after one mission"). This is the strongest evidence for engagement and educational value. Still to be arranged.

**Risks and responses**
- *Scope:* core missions first; stretch missions only after the core works. If behind, cut in this order: the market, the pier, the field guide, music.
- *Science accuracy:* one data file, a cited source table, early expert review, a freeze date.
- *Single-file storage across browsers:* test early; the warning covers the worst case.
- *Holiday timing:* working version by 31 December.
- *Team eligibility:* the contest requires teams of 2–4. Building solo is fine for the prototype, but registered teammates must be on the final submission.
- *Going public:* read the participation agreement's IP terms before making the repo or the Vercel site public; keep both private or unlisted until then. Follow AMPP's rules for the cKit™ name and logos once the starter kit arrives.

## 14. How the whole design answers the six criteria

- **Educational value:** predict, run, explain in every mission; a simulation that mirrors the real kit and is checked by experts; misconception data for teachers; lesson plans aligned with the guide, with safety notes and standards.
- **Engagement:** a town you restore, decades passing in seconds, failure you can see, the dive into the drop, characters who react, a growing crew. Backed by a real playtest.
- **Feasibility:** three deep core missions, no server, plain web technology, content and science in data files, so AMPP can maintain it.
- **Accessibility:** offline, low-end hardware, keyboard and screen-reader support, legible type, no colour-only meaning, a 13-year-old reading level, no accounts.
- **Creativity:** three scales (town, bench, atom), the drop as the doorway between them, a fresh setting, time as the main mechanic.
- **Cost effectiveness:** zero running cost, zero hardware, open licences, one HTML file that can be shared on a USB stick.

## 15. Left to the builder

- Component structure, file layout, state shape and testing depth beyond the simulation engine.
- Exact palette tuning, type scale and spacing, within §9.
- Choice of QR and motion libraries, within §12.
- Exact interface copy, in a plain voice: active verbs, sentence case, and errors that say what happened and how to fix it.
