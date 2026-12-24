> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../../../product-spec.md).

# Rust Coast interface completion plan

- **Planning date:** 18 December 2026
- **Status:** core implementation and automated verification completed 18 December 2026 on `arena/2247a0d2-rust`; see `docs/progress.md` for evidence.
- **Related product plan:** `docs/superpowers/plans/2026-12-17-rust-coast-completion.md`, especially Task 5 (teacher/student classroom workflow).
- **Design source:** `docs/superpowers/specs/2026-12-13-rust-coast-design.md`, especially §§4, 8–11.
- **Follow-up evidence not completed:** no before/after route screenshots or wireframes were retained; managed Chromium/Firefox/Edge, manual high-zoom/screen-reader/real-device checks, and the classroom file round-trip specifically under `file://` were not run. These remain visibly unchecked below rather than being implied complete.

## 1. Goal

Make the Student, Teacher, and Your data routes feel like deliberate parts of Rust Coast rather than bare or utility-only pages. Give each route a clear purpose, useful next action, truthful content states, and a visual hierarchy consistent with the town and Shipyard.

The answer to the large white areas is not to cover every blank patch with decoration. Preserve breathing room, but make the page structure intentional: clear page headings, grouped tasks, purposeful empty states, and a restrained coastal backdrop that supports the content.

This plan was written before implementation. The teacher/student workflows are now connected to the real offline data contracts and operations in Task 5; do not treat the explicitly labeled sample dashboard as a substitute for local class records.

## 2. Baseline when the plan was written and product rules

- At planning time, `StudentScreen.tsx` and `TeacherScreen.tsx` rendered only a heading and short body copy.
- At planning time, `DataScreen.tsx` already supported device backup/restore, storage warnings, and persistence advice, but had little summary or page-level visual structure.
- `TopBar.tsx` exposes Explore, Student, Teacher, and Your data. Explore remains the default route.
- The app already has a visual vocabulary in `src/styles/tokens.css` and the town/mission CSS: Ink and Paper, Harbour, Spray, Sand, material colors, local fonts, chunky control outlines, and visible focus.
- Town-first entry stays intact. Do not add a splash, login, or role-selection gate before the town. Explore remains available without a class or teacher setup.
- The product remains offline-first, account-free, and local-only. Student and teacher exchange must be explicit file/QR import/export, never a server request.

## 3. Outcomes

1. The three routes share a consistent page frame and use the existing design tokens.
2. Each page states what it is for and offers an obvious next action, including useful first-use, returning, empty, loading, error, and unavailable-storage states.
3. Students can enter class-based learning without confusing it with open Explore mode; teachers can access the intended class workflow; users can understand and protect data stored on the device.
4. Every displayed count, mission status, class, assignment, prediction result, or storage claim comes from real data or is clearly labeled sample data. No decorative fake metrics.
5. Pages remain readable and operable with keyboard, touch, screen readers, reduced motion, offline use, and both PWA and single-file builds.

## 4. Recommended information architecture

### Student — class learning home

Keep **Explore** as the no-setup way to play. Treat **Student** as the class-based route described in design §8, not as a duplicate mission menu.

- **No class pack:** explain in one short paragraph that a class pack comes from the teacher; offer **Import a class pack** and a secondary link back to Explore. If QR is not implemented or available, present file import as the reliable path.
- **Pack imported, nickname not selected:** show the class name and ask the learner to choose their nickname/initials from the roster. Do not request a full name, email, or account.
- **Ready to learn:** show the current assignment and hint policy, then a prominent **Continue** or **Start** action. List other assigned missions with truthful statuses (not started, in progress, completed, unavailable/coming soon).
- **Returning learner:** make resume the primary action; show completed work and any result-submission action required by the pack.
- **Import or assignment issue:** explain what happened and how to retry or return to Explore without losing existing work.
- Do not present Bridge, Pipeline, or other unfinished missions as playable until their mission routes and content are actually complete.

### Teacher — local class workspace

Implement the existing teacher workflow, not just a decorative dashboard. The design plan's local four-digit PIN is a mode separator on a shared device, not account security; say that plainly.

- **Teacher entry:** explain the local PIN and offer create/import options. Keep Teacher reachable from the existing menu without gating town entry.
- **No classes:** use an empty state with **Create a class** and **Import a class pack** as actionable choices.
- **Class setup:** create a class using nicknames/initials only; select supported missions/questions and hint policy; show a review step before local save/export.
- **Class overview:** show the actual roster, assignments and known completion state; offer export of the class pack and import of results.
- **Results:** prioritize an accessible table by student and assignment, with common wrong predictions/misconceptions in plain language. Any chart is supplemental and never relies on color alone.
- **Demo:** keep sample class/results separate from real records and label every demo view as sample data.
- Projector mode and printable quick-start follow the core create → assign → import results → review loop; do not let presentation polish delay that loop.

The typed data formats, validation, schema migrations, PIN behavior, file/QR formats, and classroom acceptance criteria remain governed by Task 5 of the completion plan. Design screens against those contracts rather than inventing UI-only data shapes.

### Your data — device data and recovery

Retain the working backup/restore behavior and give it context, without adding new personal-data collection.

- Show a concise summary of what is stored locally, using actual profile/class/progress counts only after those queries are implemented and tested.
- Group **Back up my data** and **Restore from a file** as the primary actions. Explain what restore replaces before confirmation.
- Show storage availability and persistence advice only in the appropriate states; keep the current calm copy and do not raise an alert for an ordinary backup suggestion.
- Make success, malformed file, unsupported version, blocked storage, restore failure, and confirmation/cancel states visually distinct and screen-reader announced.
- Class packs and result files belong to the Student/Teacher workflows; whole-device backup/restore remains on Your data.

## 5. Shared visual direction

- Add a reusable non-town page frame: readable content width, consistent outer gutters, page title/intro, section spacing, and responsive card layout. Keep the town edge-to-edge and missions' own layout unchanged.
- Keep Paper as the surface for readable content, then use restrained Spray or Sand panels to distinguish sections and calls to action. Use Harbour/Ink for hierarchy and controls. Rust tones continue to mean corrosion only; zinc spark continues to mean restoration only.
- Reduce the feeling of a blank white canvas through composition, not wallpaper: a lightly tinted page field, one or two large low-contrast coastal/harbor shapes, and purposeful cards/section bands. The background must not compete with text, controls, mission art, or the town. Prefer CSS or a small local SVG; any new asset must be licensed and added to `CREDITS.md`.
- Reuse local fonts and existing tokens before adding new colors, dependencies, or component variants. Keep text at the existing minimum size, use plain active language, and avoid filling space with marketing copy.
- Build shared primitives only where they remove duplication across routes (for example page header, content card, status label, empty state, and action group). Avoid introducing a new design system or replacing the town/mission visual style.
- Use the design's focus ring, semantic headings and landmarks, minimum 44 px touch targets, reduced-motion behavior, and AA contrast. Cards must not become mouse-only click targets.

## 6. Implementation sequence

### Phase 0 — Design audit and screen-state map

- [ ] Capture the current Student, Teacher, and Your data routes at 1366×768 and 390×844; record their existing behavior before styling.
- [x] Define route/state matrices for first use, returning use, empty classes/results, active assignment, completed assignment, invalid import, storage unavailable, and storage at risk (states are documented in §4 and implemented in the route components).
- [ ] Sketch desktop and phone wireframes for all three routes, including headings, primary/secondary actions, content order, and empty states.
- [ ] Review the wireframes against the design spec and Task 5 contracts. Resolve any conflict before implementation; do not invent routes or data semantics.

**Gate:** the Student route is clearly class-based while Explore stays open; the three page purposes and primary actions are understandable without color or illustration.

### Phase 1 — Shared page frame and visual structure

- [x] Add the shared shell/card/empty-state styling needed by the three non-town routes, reusing existing tokens and local assets.
- [x] Apply the shell first to Your data and the two placeholder routes, preserving current backup/restore behavior and Town/Mission layouts.
- [x] Add responsive desktop/phone layouts and intentional background surfaces; verify the background never hides focus, text, or controls (390 px and desktop E2E/axe checks pass).

**Gate:** the three routes look related and complete at both target viewports; no button is a dead decorative affordance.

### Phase 2 — Student screen

- [x] Implement the empty/no-pack, import, roster choice, assignment, resume, completion, and error states against Task 5's real contracts.
- [x] Show only supported assignments and mission statuses; provide a clear path back to Explore.
- [x] Add contract/service tests and E2E journeys for first use, assigned work, resume, and result-file export/import. Invalid file cases are covered at the contract boundary; no class-pack UI round-trip was separately exercised under `file://`.

**Gate:** a student can follow the class-based route without a login or confusion about whether Explore requires a class.

### Phase 3 — Teacher screen

- [x] Implement the local PIN entry and teacher landing states with clear “not account security” wording.
- [x] Add class creation/import, roster and assignment review, pack export, result import, and the accessible results table, wired to Task 5's validated data contracts.
- [x] Add clearly isolated Demo data. Projector mode/quick-start remain deferred until after the core classroom loop, as planned.
- [x] Test PIN verification, no class, pack validation/duplicate cases, results validation, and the create → assign → export → student → submit → import → review workflow. Roster validation is enforced in the form.

**Gate:** the teacher can complete and inspect one real local classroom loop offline; sample records never mix with real class data.

### Phase 4 — Your data and shared polish

- [x] Improve the existing data screen's information hierarchy and truthful local-data summary, retaining backup/restore confirmation and failure behavior.
- [x] Add tests for schema-v2 migration and backup compatibility. A focused assertion of each summary count under populated data remains a test follow-up.
- [x] Check desktop and 390 px layouts for horizontal overflow and run axe on Student/Your data and teacher states.
- [ ] Complete manual high-zoom, keyboard-only, screen-reader, reduced-motion, and real-device review.

**Gate:** users can tell what is stored, whether it can be saved, and how to back it up or restore it.

### Phase 5 — Whole-app verification

- [x] Run `npm run typecheck`, `npm test`, `npm run build`, and the complete E2E suite on Node 24.
- [x] Run route-specific Axe checks and assert the no-remote-runtime rule for all three screens.
- [x] Verify PWA offline use after one visit, single-file `file://` routes/storage, and PWA class-data flows. The class-pack exchange flow was not run under `file://`.
- [x] Check both builds against existing size budgets; no new asset was added; record evidence and browser limitations in `docs/progress.md`.
- [ ] Capture final desktop and phone screenshots.

## 7. Acceptance criteria

- Student, Teacher, and Your data each have a clear purpose, a visible heading, a main action, and a useful empty/error/loading/returning state where applicable.
- No route consists only of a title/body placeholder. No apparent CTA is inert; future/unsupported actions are labeled unavailable with an explanation.
- Large open areas are intentional parts of the layout or carry a helpful section—not random decoration, filler text, or invented data.
- Town remains the default first-open experience; no splash, login, or role gate is added.
- All data stays local. Imports are validated, exports are explicit, and user data is not mixed with sample data.
- At 390 px, content has no horizontal overflow; at desktop the content is organized rather than stretched edge-to-edge. Keyboard, touch, screen reader, reduced motion, offline, PWA, and single-file criteria pass.
- Existing product, science, accessibility, privacy, and build-size constraints remain intact. The broader bridge/pipeline, cKit, and submission work is not declared complete by this UI milestone.

## 8. Dependencies and open questions

- Task 5's versioned class/assignment/result contracts must be agreed before the Student/Teacher forms are wired to persistence. The UI may be wireframed earlier but must not invent parallel formats.
- QR is optional to the first usable flow; file transfer remains the dependable offline path and must work without a camera.
- Only show class counts, completion rates, predictions, or timestamps that can be derived from stored records. Decide which summary query is useful before adding any number to the page.
- If wireframe review changes the home route or first-open behavior, ask for owner approval; do not change the settled town-first decision silently.
