> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../product-spec.md).

# cKit mission crosswalk: Bridge and Pipeline

> **Evidence status: pending.** This is a review ledger, not a record of official cKit procedures. The physical teacher's guide and expert responses have not been provided or found in this repository. Do not treat any `DRAFT` or `PENDING` row as approved content.

- **Owner:** Rust Coast project
- **Last checked:** 17 December 2026
- **Related plan:** `docs/superpowers/plans/2026-12-17-bridge-pipeline-missions.md`
- **Design source:** `docs/superpowers/specs/2026-12-13-rust-coast-design.md` §5–§8

## Status key

- `PENDING GUIDE` — needs the actual teacher's guide or a guide page reference.
- `PENDING SCIENCE` — needs a cited source, relevant expert review, or a documented measurement.
- `DRAFT` — an implementation/design proposal only; not an official procedure or validated claim.
- `APPROVED` — evidence and reviewer are recorded in this table and the associated source/test/content files agree.
- `PLACEHOLDER` — a value/rule remains explicitly provisional in code and must not be presented as confirmed.

Move a row to `APPROVED` only with a guide page/section, cited source, measurement record, or expert response that supports the *specific claim and conditions*. A topic named in the public kit description is not proof that the guide contains a particular procedure.

## Bridge mission

| Item | Official guide / source | Kit procedure or evidence | Digital mapping / claim | Status | Follow-up |
|---|---|---|---|---|---|
| Coatings and a visible scratch | Guide page/section: **not yet inspected** | Materials, coating method, scratch method, order, timing and expected observation: **unknown** | Design target: student investigates an existing coating and scratch, then chooses a repair. Exact setup and whether a physical kit analogue exists are **not approved**. | PENDING GUIDE | Read the relevant procedure; record what the app directly mirrors and what is only an analogy. |
| Paint/coating breakdown over time | Current model notes: `docs/simulation-model.md` “What the model leaves out”; source register: `docs/science-sources.md` “Coating breakdown factor for paint” | Guide support: **unknown** | Existing DNV Category I values concern coating breakdown/current demand in the cited cathodic-protection context; they do not on their own establish the lifetime or atmospheric performance of this river-mouth bridge's coating. The model's long-run paint/protection behavior needs review. | PENDING SCIENCE | Ask the corrosion expert which exposure/system and outcome metric apply; test only after conditions are stated. |
| Zinc coating and scratched steel | Current model: `src/sim/coatings.ts`; evidence/source status must be reconciled with `docs/science-sources.md` | Guide support: **unknown** | The proposal contrasts zinc and tin at a defect. Applicability depends on electrolyte, coating, geometry and the selected model outcome; do not present it as an unqualified universal service-life claim. | PENDING GUIDE / PENDING SCIENCE | Verify guide demonstration (if any) and review model assumptions and metric. |
| Tin coating and scratched steel | Current model: `src/sim/coatings.ts`; source register includes a scratched-tin teaching reference | Guide support: **unknown** | Candidate teaching point: tin can make steel at a defect more vulnerable when the galvanic couple and electrolyte support it. Conditions and wording need review. | PENDING GUIDE / PENDING SCIENCE | Verify conditions and use a qualified explanation; do not grade an unsupported numerical comparison. |
| Bridge environment | Design §5 places a bridge at a river mouth; current model environments are in `src/content/types.ts` | Actual exposure/material details: **unknown** | Choose an environment that matches the intended bridge scenario. Do not substitute offshore seawater or splash-zone data for coastal atmosphere without evidence. Current model disables CP in dry air/splash. | PENDING SCIENCE | Ask which exposure category and protection options are appropriate; add a model environment only if evidence requires it. |
| 30-year horizon, repair budget and dimensions | Design §5 and `src/content/missions.ts` shipyard pattern | These are story/game design values, not cKit measurements or standard lifetimes. | Use the 30-year horizon only as the story's chosen design life. Mark budget, credits, area, scratch dimensions and tuning values as game/story parameters unless separately sourced. | DRAFT | Confirm against approved screen plan; never label these as real bridge design specifications. |
| Bridge prediction, explanation and quiz answer | Actual guide and reviewed model behavior: **pending** | No question or answer has been approved. | Do not add a graded pair question unless its pair is confirmed. A durability prediction may be used only after the outcome metric and science are reviewed. | PENDING GUIDE / PENDING SCIENCE | Decide the question type after the guide crosswalk; add tests for each approved answer and hint. |
| Coatings inspector career card | `docs/science-sources.md` career section lists candidate AMPP/FROSIO/ICorr sources; card not yet present | Career facts need review and source links in typed content. | Keep pathways plain-language and avoid unsupported salary, eligibility, or local-employer claims. | DRAFT | Verify current source details before adding to `src/content/careers.ts`. |
| Bridge physical safety and lesson plan | Actual guide: **not yet inspected** | Safe handling, materials and cleanup: **unknown** | No physical procedure or safety text can be written as official before guide review. | PENDING GUIDE | Copy the relevant guide guidance with page/section references; then create the structured lesson plan and printable. |

## Pipeline mission

| Item | Official guide / source | Kit procedure or evidence | Digital mapping / claim | Status | Follow-up |
|---|---|---|---|---|---|
| Cathodic-protection demonstration | Guide page/section: **not yet inspected** | Whether the kit demonstrates sacrificial anodes, battery/impressed current, or another setup: **unknown** | Design target is an underground fuel line. The proposed anode and battery options are candidates, not approved kit steps. | PENDING GUIDE | Read the entire procedure, materials, connection order, timing and safety notes. Label any beyond-guide analogy. |
| Soil current demand | `src/content/simulation.ts`, `docs/simulation-model.md` § “Placeholders” | DNV seawater values do not establish onshore soil demand; no applicable value or measurement has been recorded. | Current input is **`PLACEHOLDER` 0.1 A/m²**. Do not replace it with a seawater or seabed-sediment value. Do not grade a numeric result or call a placeholder-derived lifetime a real prediction. | PLACEHOLDER | Ask for a soil-specific source, value/range, conditions and confidence. Record sensitivity if the source supplies a range. |
| Anode material and soil behavior | Existing model/source notes in `src/content/simulation.ts` and `docs/science-sources.md` | Actual soil, resistivity, moisture, chloride and kit setup: **unknown** | Current model contains environment-specific rules, including aluminium passivation in soil/fresh water. Confirm the material and conditions before offering it as a viable repair. | PENDING SCIENCE | Ask experts which metals are appropriate for the represented soil and why; test only supported combinations. |
| Anode depletion | Existing pure-TypeScript model: `src/sim/protection.ts`, `src/sim/demand.ts`, `src/sim/simulate.ts` | No pipeline scenario has been validated. | The design requires visible depletion, but the exact count, mass, demand and depletion year must not be selected or presented as scientific values without evidence. Separate story tuning from science inputs. | PENDING SCIENCE | Validate the scenario, unit conversion, depletion transition and outcome metric; do not tune evidence values for a preferred ending. |
| Battery / impressed-current analogy | Existing model treats impressed current as constant/non-depleting | Whether and how the cKit guide uses the AA battery: **unknown** | An industrial impressed-current system is not an AA cell lasting 50 years. If included, distinguish the classroom demonstration from the simplified long-run model. | PENDING GUIDE / PENDING SCIENCE | Confirm guide method and safe setup; have an expert review the analogy and limitations. Never suggest mains power. |
| 50-year horizon, budget and dimensions | Design §5; no cKit or standard source | These are story/game choices, not a real pipeline lifetime or design specification. | Use 50 years only as the story's design life. Label budget/credits, area, anode mass/count and visual tuning as game values unless sourced otherwise. | DRAFT | Keep wording explicit in content and teacher-facing model notes. |
| Pipeline prediction, explanation and quiz answer | Actual guide and reviewed model behavior: **pending** | No question or answer has been approved. | A conceptual protection/depletion question may be suitable; numeric depletion or “best anode” grading must not depend on unresolved soil demand/material behavior. | PENDING GUIDE / PENDING SCIENCE | Select prediction type and question after evidence review; test answer/hint references. |
| Cathodic-protection technician career card | `docs/science-sources.md` career section lists candidate AMPP/ICorr sources; card not yet present | Career facts need source checks and plain-language copy. | Do not claim salaries, eligibility, or local employers without sources. | DRAFT | Verify current source details before adding to typed content. |
| Pipeline physical safety and lesson plan | Actual guide: **not yet inspected** | Safe handling, battery, lead, liquids and cleanup: **unknown** | No official procedure or safety text can be written before the guide is read. | PENDING GUIDE | Record exact guide-based safety notes and model limitations in the lesson plan. |

## Shared review record

| Date | Reviewer / source | Question or material reviewed | Outcome / change | Status |
|---|---|---|---|---|
| 17 Dec 2026 | Design spec and existing repository notes only | Initial pre-guide crosswalk skeleton | No cKit procedure or new science value verified; existing soil current-density placeholder retained. | DRAFT |

## Release checklist

- [ ] Relevant guide sections and safety notes are read and referenced for both missions, or an explicit “not in guide” decision and labelled digital analogy are recorded.
- [ ] Expert/source responses are recorded with conditions, confidence and limitations.
- [ ] Every scientific number in content/model is sourced or remains `PLACEHOLDER`; story/game values are separate.
- [ ] Tests, `docs/science-sources.md`, `docs/simulation-model.md`, typed content, this crosswalk and lesson plans agree.
- [ ] No unresolved placeholder controls a graded answer or is presented as a measured real-world lifetime.
