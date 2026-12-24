> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../../../product-spec.md).

# Bridge and Pipeline Screen Flows (pre-guide)

> **Status: owner-approved preparation; flow skeleton only.** This document records the shared student journey and the decisions that can be made before the physical cKit guide/expert answers arrive. It does not define an official procedure, a science value, a quiz answer, or a final screen layout. Items marked `PENDING` must be reconciled with `docs/ckit-mission-crosswalk.md` before they appear in a playable mission.

- **Date:** 17 December 2026
- **Related implementation plan:** `docs/superpowers/plans/2026-12-17-bridge-pipeline-missions.md`
- **Product design source:** `docs/superpowers/specs/2026-12-13-rust-coast-design.md` §§4–10

## Shared journey contract

The screen sequence stays within the established town-first story and uses the same keyboard/touch conventions as the shipyard. Reuse the mission shell and components; do not force either mission into a metal-pair experiment if the guide does not support one.

| Stage | Shared behavior | Gate / mission-specific decision |
|---|---|---|
| Town entry | Open from the existing Bridge or Pipeline town link. Keep the existing town and first-visit orientation unchanged. | Route remains “being built” until the mission's guide/science gates and acceptance checks pass. |
| Brief | Short, skippable character scene (no more than three lines); the problem is specific to the structure. | Character copy and any statement about the physical kit are pending review. |
| Predict | Student chooses an expectation before seeing the run result. | Pair/anode prediction remains valid for Shipyard only. A durability/protection prediction is a candidate for Bridge/Pipeline, pending the guide and a defined outcome metric. Never invent a metal pair to reuse the current control. |
| Investigate / run | Reuse the bench, time controls, and responsive controls only where they model the reviewed activity. | Exact kit materials, order, liquid, wires, scratch method, and timing are `PENDING GUIDE`. No guessed meter reading or procedure in production. |
| Observe | Show a clear change tied to the model input; announce important changes to assistive technology. | Decide whether rust, coating state, protection state, or depletion is the meaningful observation for each mission. Keep local scratch penetration distinct from whole-structure loss. |
| Atom view | Keep the existing drop/atom view available when it explains the mechanism demonstrated in that mission. | Do not show a galvanic Fe–Cu atom story when it is not the investigated mechanism. Bridge/Pipeline atom mapping is `PENDING SCIENCE`. |
| Explain | One or two short conceptual questions with a useful hint/retry; no penalty for a wrong first prediction. | Wording, answer keys, and hints remain `PENDING GUIDE` / `PENDING SCIENCE`; do not assess placeholder-dependent numeric outcomes. |
| Choose a repair | Shared budget presentation in game credits; student can see what they selected. | Only offer choices supported by the crosswalk and represented by the simulation. Bridge coatings/scratch and Pipeline protection options are candidates, not a locked list. |
| Fast-forward and result | Use the design's time mechanic and explain what survived or failed, why, cost, and limitations. | Bridge's 30 years and Pipeline's 50 years are story design horizons, not standards or field-life predictions. Exact results are provisional until model review. |
| Payoff / return | On success, restore the same town structure and show the relevant career card; on failure, invite a retry. Keep an exit link available at every step. | Career facts and restore behavior require sources and E2E checks. No progress/star for clicks or time spent. |

## Bridge flow candidate

| Screen | Intended student task | Status and acceptance note |
|---|---|---|
| Bridge brief | Hear that the bridge coating is damaged and the town needs a repair decision. | Story premise follows design §5. Do not assert the bridge's coating type, exposure rate, or official kit procedure until reviewed. Coatings-inspector character/career content is pending source check. |
| Prediction | Make a prediction about how a coating or scratch affects protection, or whether a proposed repair meets the story horizon. | Choose question type only after the guide and model outcome metric are settled. The design's “Will the bridge last 30 years?” is a candidate wording, not a graded answer yet. |
| Investigation | Compare only the materials and scratch action approved in the crosswalk. | The design target is coating/scratch behavior, including zinc-vs-tin contrast. The physical procedure and whether to include paint, zinc, tin, or another coating are `PENDING GUIDE` / `PENDING SCIENCE`. |
| Observation | Show the supported difference at an intact surface and a defect. | State what is locally exposed and what is protected. Do not imply that DNV seawater CP coating-breakdown values give the life of a coastal bridge coating. |
| Explanation | Explain the reviewed mechanism in plain language. | Avoid numerical lifetime and universal “best coating” claims. No question should grade an unconfirmed pair or unsupported application of DNV categories. |
| Repair choice | Pick from reviewed coating/repair options within a budget. | Do not offer paint plus anodes until the documented interaction is corrected and reviewed. Do not offer CP for a splash/dry-air bridge scenario without evidence that it works there. |
| 30-year result | Fast-forward the story's chosen design horizon; explain the simulated result and any model limits. | Label 30 years as a story parameter. Distinguish local scratch depth from any area-average measure. |
| Payoff | Restore Bridge on success, then show the coatings-inspector career card; failure remains retryable. | Use the existing town restoration hand-off and shared shell; do not redesign town art. |

## Pipeline flow candidate

| Screen | Intended student task | Status and acceptance note |
|---|---|---|
| Pipeline brief | Hear that a buried fuel line needs protection. | Story premise follows design §5. No real-world engineering advice or unsupported current-demand claim. |
| Prediction | Predict which protection setup will keep the pipe protected through the story run, or when protection may stop. | The current content type only supports a galvanic-pair prediction; a non-pair form is a candidate. Do not make a numeric prediction the answer while soil current demand is unresolved. |
| Investigation | Follow the actual guide's relevant CP activity or a separately labelled digital analogy. | Whether the kit demonstrates sacrificial anodes, battery/impressed current, or both is `PENDING GUIDE`. Never add mains power or an unapproved setup. |
| Observation | Show whether protection is active and, for sacrificial protection, the anode's use over time. | Depletion must come from the simulation. An AA classroom battery is not represented as supplying a real pipeline for 50 years. |
| Atom / explanation | Explain the reviewed protection mechanism and what changes when an anode runs out. | Use the kit's mechanism if present; clearly distinguish it from a simplified industrial system. Questions stay qualitative if soil demand remains a placeholder. |
| Repair choice | Compare only effective, reviewed anode/current choices with no protection and budget tradeoffs. | Soil demand is currently `PLACEHOLDER` 0.1 A/m²; DNV seawater figures are not a soil substitute. Recheck material suitability/passivation for the scenario before offering choices. |
| 50-year result | Fast-forward the story's design horizon; show protection status, depletion, steel outcome, and caveat. | Label 50 years as a story parameter. If result ranking or lifetime depends on placeholder demand, mark the result illustrative and do not grade on the exact year. |
| Payoff | Restore Pipeline on success, then show the cathodic-protection technician career card; failure remains retryable. | Use existing town restoration hand-off and shared shell; source career facts. |

## Architecture decisions to settle before feature code

1. **Prediction model:** preserve the Shipyard's `galvanicPair` prediction as-is. The design-only union in `src/content/missionDraft.ts` records a separate ungraded qualitative-outcome candidate, with guide/science gates literal and pending. It is not consumed by `missions.ts`, the reducer, or persisted state. Replace it with production content only if the guide and model review support it.
2. **Experiment model:** `MissionExperimentDraft` currently records only interaction categories (pair, surface comparison, protection scenario); it contains no physical procedure. Final types must describe only procedures the guide supports. Keep model execution in pure TypeScript and UI controls in React.
3. **Scenario/fix model:** the existing `FixSpec` now uses `steelAreaM2` and an optional `galvanicPartner`, matching the simulation's generic `Scenario`. Keep the smallest representation needed for steel area, environment, coating, protection and optional partner; do not over-generalize into a configurable workflow engine.
4. **Structure visuals:** `src/app/mission/MissionVisual.tsx` defines the typed adapter used by the shared fix/result/payoff views. Only Shipyard/Boat is registered; missing Bridge/Pipeline adapters fail explicitly instead of silently showing boat art. Add their code-drawn renderers only after the actual screen controls and visual acceptance are reviewed.
5. **Saved progress:** preserve the existing shipyard checkpoint contract. If prediction/experiment shapes change persisted state, add an explicit version migration and fixtures for existing saved records. The current draft types are not persisted.
6. **Content readiness:** production `missions.ts`, `quiz.ts`, `dialogue.ts`, `careers.ts`, and `lessonPlans.ts` only receive reviewed content. Pre-guide tests use generic isolated fixtures; no guessed answers or values are shipped behind an “unverified” screen.

## Responsive shell draft (not a visual sign-off)

Reuse the existing mission shell and current responsive patterns; this is a region-level scaffold, not a final Bridge/Pipeline screen or screenshot.

```text
Desktop 1366×768 (under the existing top bar)
┌──────────────────────────────────────────────────────────────────┐
│ Mission exit / current screen heading                            │
│ ┌────────────────────────────┐  ┌──────────────────────────────┐ │
│ │ Structure / experiment     │  │ Instruction / current task   │ │
│ │ visual                     │  │ Guide-approved controls only │ │
│ │                            │  │ Prediction / status / action │ │
│ └────────────────────────────┘  └──────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘

Narrow touch 390×844 (content may scroll; no fixed control overlay)
┌─────────────────────────┐
│ Mission exit / heading  │
│ Structure / experiment  │
│ visual                 │
│ Instruction / status   │
│ Large labelled controls│
│ Primary action         │
└─────────────────────────┘
```

- The desktop two-column / narrow single-column direction follows the existing `FixPanel` break at 720 px. The bench already has a phone-first stack and moves the tray beside the stage from 860 px.
- Exact controls, labels, sizes, and whether the visual is a bench or structure preview stay `PENDING GUIDE` / `PENDING SCIENCE`. No desktop or narrow screenshot has been captured for these unfinished missions yet.

## Layout and accessibility review checklist

- [ ] Capture the agreed Bridge/Pipeline designs at 1366×768 and a narrow touch viewport after the guide-dependent controls are known.
- [ ] Use Atkinson Hyperlegible for body/UI and Bricolage Grotesque for headings/readouts; preserve existing palette, rust texture, focus ring, and contrast rules.
- [ ] Make scratch/anode placement work by pointer or tap-tap and keyboard selection; never require drag-only operation.
- [ ] Use semantic headings, labels and live announcements for selected materials, protection state, anode depletion, budget, and result. Keep model caveats visible to all users.
- [ ] Respect `prefers-reduced-motion`; no essential information depends on animation, sound, or color.
- [ ] Check error, retry, reset, save/resume, mission exit, and outcome hand-off at desktop and narrow sizes.

## Open decisions (must not be guessed)

- What exact physical procedures and safety instructions does the teacher's guide specify for each mission?
- Does the kit include a coating/scratch or cathodic-protection experiment, and what materials are actually used?
- What environments and comparison metric should each scenario model?
- What non-pair prediction form, if any, best tests understanding without relying on placeholder-driven numerical outcomes?
- Does the Bridge scenario include CP at all, or only coatings/repair?
- Does the Pipeline mission include impressed current, and how should the classroom battery analogy be bounded?
- Which source/expert review can resolve soil demand and the paint-breakdown interaction?
