# Rust Coast simulation model

> **Archived.** Rules 1–5 and 9 below (electrode potentials, the voltmeter, the environment ladder, temperature and the no-electrolyte rule) are still live in `src/sim/potentials.ts` and `src/sim/environment.ts`, with tests. The rest, the long-term steel, coating and anode model, was retired from the app on 24 December 2026 by owner decision. Its code (`src/sim` simulate, demand, protection, coatings, galvanic and time modules and their tests) is in git history before the retirement commit. The values' sources stay in [docs/science-sources.md](../science-sources.md).

This document is for reviewers checking the science. Rust Coast is a classroom model, not a lab. It is meant to be **correct in direction** (which metal corrodes, what speeds corrosion up, what protects) and honest about how sure each number is. It is not meant to be precise.

- **Values:** `src/content/simulation.ts`. Every number carries a source and a confidence label from `docs/science-sources.md`. A test fails the build if a cited URL isn't in that document.
- **Engine:** `src/sim/`, plain TypeScript, one module per rule below.
- **Units:** potentials in V vs SCE. Corrosion rates in µm of metal lost per year. Time in years.

## The rules

| # | Rule | How the model does it | Sources |
|---|---|---|---|
| 1 | Each metal has a potential | Midpoint of the flowing-seawater galvanic series range: Mg −1.615, Zn −1.005, Al alloy −0.88, steel −0.66, Cu −0.335, Sn −0.315, Pb −0.22 V vs SCE | ACA (secondary), believed to reproduce LaQue / ASTM G82 Fig. 1 |
| 2 | The more active metal is the anode | Lower midpoint = anode. Below the 50 mV threshold (Sn–Cu, 0.02 V) no anode is named, but the meter still reads the small difference. Same metal on both sides: no anode, 0 V | as above; NPL §3.1 |
| 3 | Voltmeter reading | Midpoint difference ± 0.01 V jitter, kept within a range of [cathode low − anode high, cathode high − anode low], shown to 0.01 V. The range reproduces the source's derived pair ranges (Zn–Cu 0.61–0.73 V, Mg–Cu 1.23–1.33 V, Fe–Cu 0.23–0.42 V, Zn–Fe 0.26–0.43 V, Al–Cu 0.39–0.70 V) | ACA; jitter is a PLACEHOLDER |
| 4 | Rate = base rate × environment factor | Steel: dry air 1, soil 12, fresh water 25, seawater 42.5, splash zone 92.5 µm/y at 25 °C. Factor = environment rate ÷ dry-air rate × 2^((T − 25)/20). The steel ladder is applied to every metal. Zinc's dry-air rate (0.1, ISO 9223 C1 "≤0.1") makes zinc 0.1× steel everywhere. That ratio is an assumption: in CX air the same table gives about 0.04× | ISO 9223 via Materials 14:5219; EN 1993-5 via ArcelorMittal; DOE Handbook (temperature) |
| 5 | Temperature limit | Only 5–30 °C is accepted, the range the galvanic series was measured in | ASTM G82 Fig. 1 caption (verified primary) |
| 6 | Galvanic effect grows with potential difference | Strength 0 below 0.05 V, rising linearly to 1 at 0.15 V and flat above that, because a larger difference "usually, but not always" means more attack. **The 0.15 V full-strength point is a modelling choice.** Engineers Edge gives 0.15 V as a compatibility limit on its anodic-index scale, which is not SCE | NPL Guide No. 5 §3.1 (verified primary); Engineers Edge (secondary); ASTM G82 §4.4.2 |
| 7 | Area effect | Anode rate × (1 + strength × min(Ac/Aa, 100)^0.5). This fits NPL's 2× at 1:1 and 3× at 4:1 exactly. It is never below the anode's own rate | NPL §5.6 (verified primary); KFUPM rivets ("mild" ≠ zero); cap is a PLACEHOLDER |
| 8 | The noble metal is protected | Cathode rate × (1 − strength), and never faster than the anode. The cap matters because some own rates are placeholders: without it, aluminium as the cathode in Zn–Al would corrode faster than the zinc protecting it | NPL; AGA; spec §6 |
| 9 | No electrolyte, no galvanic effect | Dry air: both metals corrode at their own rate | NPL §3.4 |
| 10 | A coating hides steel; a scratch exposes it | Paint: bare rate at the scratch. Unscratched coatings expose nothing | — |
| 11 | Zinc protects a scratch | Steel within 2 mm (soil, fresh water) or 5 mm (seawater, splash) of the zinc edge doesn't rust; wider scratches rust on the unprotected share. In dry air there's no electrolyte, so there's no galvanic protection and the scratch corrodes at the bare dry-air rate. The 100 µm coating is used up at zinc's own rate, faster when it is protecting a scratch | AGA Bare Spots, AGA Time to First Maintenance (verified primary). Immersion protects further, but no number is given, so the air figure is a floor |
| 12 | Tin makes a scratch corrode faster | The exposed steel is the anode and the tin around it the cathode, so the area effect applies: steel rate × (1 + strength × min(tin area ÷ steel area, 100)^0.5). Fe–Sn is at full strength. In dry air there's no extra attack. The tin doesn't corrode | INFLIBNET, Oxford VR (secondary); NPL area principle |
| 13 | Sacrificial anodes are used up | The anodes hold count × mass × capacity × 0.85 A·h (Al 2000, Zn 780, Mg 1100 A·h/kg). They last until the structure has drawn that much charge. **Current demand** comes from DNV-RP-B401:<br>• Bare steel in seawater: the mean design density for the climatic region set by water temperature (tropical > 20 °C 0.070; sub-tropical 0.080; temperate 0.100; arctic 0.120 A/m², 0–30 m).<br>• Paint: a scratch counts as bare steel, and the rest × f_c = 0.10 + 0.10·t (Category I), reaching bare steel after 9 years.<br>• Zinc-coated steel: 0.010 A/m² until the zinc is gone.<br>• Tin: full bare current, like any non-ferrous surface.<br>Full protection while the anodes last | DNV-RP-B401 Tables 10-2, 10-4, 10-6, 10-8, §6.3.10, §6.3.11, §6.4.2, §6.4.9 (verified primary); Farwest (Mg) |
| 14 | Where anodes fail | No cathodic protection in the splash zone or dry air. Aluminium anodes passivate in fresh water and soil | Michels & Powell; Wikipedia (de Rincon); open-exam-prep |
| 15 | Impressed current | Inert anode that never depletes. Protected share = min(1, current ÷ demand), with demand as in rule 13. As paint breaks down, demand rises, so a current sized for new paint falls behind | ECS Encyclopedia; DNV-RP-B401 |
| 16 | Time | Dial 0–1 maps to 1 day × 18262.5^p, so 1 day to 50 years, logarithmically | Spec §4 |
| 17 | A noble partner on the structure | A more noble metal wired to the structure (a copper propeller on a steel hull) makes the steel the anode, so its rate is multiplied by 1 + strength × min(partner area ÷ exposed steel area, 100)^0.5 (rule 7). It does nothing if steel is not the anode (a zinc partner), without an electrolyte, or while protection is fully on; under partial protection it acts on the unprotected share. The exposed steel is the scratch (scratch area fraction × steel area) while a coating is intact, and all the steel once zinc is used up or for bare steel; an unscratched coating exposes none, so no attack. For paint or tin with a scratch, the factor multiplies on top of the coating's own scratch rate (for tin, steel is already the anode against tin and copper adds a second cathode; multiplying is the simple, documented choice). The partner also draws protection current: demand rises by partner area × bare-steel density, in every piece of rule 13 | DNV-RP-B401 §6.3.10 (verified primary); rules 7 and 13 |
| 18 | Anodes must outlast the design life (mission rule) | A fix passes only if the steel stays within its allowance **and** the anodes are still working at the end of the mission's design life. DNV says anodes should last at least the structure's design life; it does not say how long that is. The length is a story parameter in the mission content (`designLifeYears`, 20 years for the shipyard), not a value from a standard | DNV-RP-B401 (science-sources.md §4, verified primary); story parameter in `src/content/missions.ts` |

## Unconfirmed pairs

Sources disagree on the order of **tin, lead and copper**. ACA puts lead noble to both copper and tin, while ASTM G82 Fig. 2, KFUPM and the anodic index put copper above lead. The tin and copper ranges overlap. The model computes Sn–Pb, Sn–Cu and Pb–Cu but labels them **unconfirmed**. `validateContent` rejects any quiz question whose `galvanicPair` is one of them, in either order. With current values, Sn–Cu (0.02 V) is also below the 50 mV threshold, so no anode is named and there's no galvanic effect.

**Still to enforce in the shipyard mission (Milestone 3):** students pair metals freely at the bench, so the bench itself must not grade a prediction when the pair is unconfirmed or has no anode. Prediction questions should also be a type with a required pair, so a question can't skip the check by leaving `galvanicPair` empty.

## Placeholders (no source yet)

| Value | Now | What would replace it |
|---|---|---|
| Dry-air rate of Mg, Al, Sn, Pb, Cu | 1 µm/y (same as steel) | ISO 9223 tables for those metals, or measurements |
| Voltmeter jitter | ±0.01 V | Real cKit readings (gap #1 below) |
| Cap on area ratio | 100:1 | A source for behaviour beyond 100:1 |
| Protection current density in **soil and fresh water** | 0.1 A/m² | A soil or fresh-water source (DNV covers seawater only; its 0.020 A/m² for seabed sediments is not onshore soil) |

Seawater current densities now come from DNV-RP-B401. The soil value matters most, because the pipeline mission is underground.

## What the model leaves out

- **Throwing distance:** how far galvanic current spreads with conductivity (wide in seawater, near the joint in fresh water). There is no numeric source.
- **Stifling:** galvanic attack falling about 10× within a year (NPL §3.8).
- **Paint ageing and corrosion:** the DNV breakdown factor raises the *current* a painted structure needs, but unprotected painted steel doesn't start rusting as the paint ages. Only a scratch corrodes.
- **Paint with anodes over time:** the coating breakdown and the scratch focus are not yet consistent over time, so painting a hull that also has anodes comes out worse than anodes alone. The shipyard therefore offers no paint. Coatings are modelled in the bridge mission.
- **Water chemistry:** flow and velocity, pH and acids, and oxygen as its own variable (oxygen is folded into the environment ladder).
- **Overprotection:** below −1.15 V, including hydrogen embrittlement with magnesium.
- **Zinc polarity reversal** above about 60 °C. This is outside the 5–30 °C range anyway.
- **Anode driving voltage against soil resistivity:** magnesium's bigger "push" in high-resistivity soil.
- **Long-term slowdown:** atmospheric rates falling as rust builds up (ISO 9224).
- **One galvanic series for every electrolyte:** the flowing-seawater series is used in fresh water and soil too, although ASTM G82 §5.2 says each series applies only to its own environment.
- **Placeholder own rates:** magnesium, aluminium, tin, lead and copper corrode like steel on their own (1 µm/y in dry air, scaled by the steel ladder) until sourced rates are found.
- **Coating categories and depth:** paint always uses DNV Category I at 0–30 m. Better paint systems (Categories II and III) and deeper water aren't offered. DNV's seawater current densities are also applied to splash-zone steel (where cathodic protection doesn't work anyway).
- **Zinc and anodes together:** a zinc coating is consumed at the same rate even when sacrificial anodes also protect the scratch.
- **Scratch geometry:** scratch width and scratch area share are separate inputs and aren't checked against each other.
- **Galvanic pairs, any area ratio:** the cathode in a galvanic pair is fully protected (at full strength) whatever the area ratio. In reality a small anode can't protect a very large cathode. Its current runs out and protection falls off with distance.
- **Tin scratches are illustrative:** the tin-scratch result uses the area formula far beyond NPL's measured range (up to 4:1). A 1% scratch is a 99:1 ratio, so the "about 11× faster" figure shows the direction of the effect, not a measured rate.
- **Anodes during a run:** the shipyard mission doesn't replace anodes during its design life. Once an anode is used up, it stays used up.
- **One propeller area:** the mission uses a single propeller area. The student can't change the size of the copper propeller.
- **Rust only on steel:** the bench draws rust on steel only. The other metals' corrosion products (white zinc and aluminium oxide, for example) aren't drawn, because their own corrosion rates are still placeholders.
- **No read aloud yet:** nothing in the mission is spoken. Screen readers read the text, but there is no built-in read-aloud button.

## Open questions for experts (from science-sources.md)

1. Real cKit cell voltages in the kit's electrolyte. No source reports them.
2. The original ASTM G82 Fig. 1 values, to check the ACA reproduction.
3. The order of lead, tin and copper.
4. Which aluminium grade the cKit uses.
5. Whether to teach fresh water and seawater as similar (Total Materia) or about 2.5× apart (EN 1993-5).
6. The zinc protection distance: 2 and 5 mm, or 1/4 inch?
