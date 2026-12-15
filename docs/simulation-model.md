# Rust Coast simulation model

This document is for reviewers checking the science. Rust Coast is a classroom model, not a lab. It is meant to be **correct in direction** (which metal corrodes, what speeds corrosion up, what protects) and honest about how sure each number is. It is not meant to be precise.

- **Values:** `src/content/simulation.ts`. Every number carries a source and a confidence label from `docs/science-sources.md`. A test fails the build if a cited URL isn't in that document.
- **Engine:** `src/sim/`, plain TypeScript, one module per rule below.
- **Units:** potentials in V vs SCE. Corrosion rates in µm of metal lost per year. Time in years.

## The rules

| # | Rule | How the model does it | Sources |
|---|---|---|---|
| 1 | Each metal has a potential | Midpoint of the flowing-seawater galvanic series range: Mg −1.615, Zn −1.005, Al alloy −0.88, steel −0.66, Cu −0.335, Sn −0.315, Pb −0.22 V vs SCE | ACA (secondary), believed to reproduce LaQue / ASTM G82 Fig. 1 |
| 2 | The more active metal is the anode | Lower midpoint = anode. Same metal on both sides: no anode, 0 V | as above |
| 3 | Voltmeter reading | Midpoint difference ± 0.01 V jitter, kept within a range of [cathode low − anode high, cathode high − anode low], shown to 0.01 V. The range reproduces the source's derived pair ranges (Zn–Cu 0.61–0.73 V, Mg–Cu 1.23–1.33 V, Fe–Cu 0.23–0.42 V, Zn–Fe 0.26–0.43 V, Al–Cu 0.39–0.70 V) | ACA; jitter is a PLACEHOLDER |
| 4 | Rate = base rate × environment factor | Steel: dry air 1, soil 12, fresh water 25, seawater 42.5, splash zone 92.5 µm/y at 25 °C. Factor = environment rate ÷ dry-air rate × 2^((T − 25)/20). The steel ladder is applied to every metal | ISO 9223 via Materials 14:5219; EN 1993-5 via ArcelorMittal; DOE Handbook (temperature) |
| 5 | Temperature limit | Only 5–30 °C is accepted, the range the galvanic series was measured in | ASTM G82 Fig. 1 caption (verified primary) |
| 6 | Galvanic effect grows with potential difference | Strength 0 below 0.05 V, rising linearly to 1 at 0.15 V and flat above that, because a larger difference "usually, but not always" means more attack | NPL Guide No. 5 §3.1 (verified primary); Engineers Edge (secondary); ASTM G82 §4.4.2 |
| 7 | Area effect | Anode rate × (1 + strength × min(Ac/Aa, 100)^0.5). This fits NPL's 2× at 1:1 and 3× at 4:1 exactly. It is never below the anode's own rate | NPL §5.6 (verified primary); KFUPM rivets ("mild" ≠ zero); cap is a PLACEHOLDER |
| 8 | The noble metal is protected | Cathode rate × (1 − strength) | NPL; AGA |
| 9 | No electrolyte, no galvanic effect | Dry air: both metals corrode at their own rate | NPL §3.4 |
| 10 | A coating hides steel; a scratch exposes it | Paint: bare rate at the scratch. Unscratched coatings expose nothing | — |
| 11 | Zinc protects a scratch | Steel within 2 mm (air, soil, fresh water) or 5 mm (seawater, splash) of the zinc edge doesn't rust; wider scratches rust on the unprotected share. The 100 µm coating is used up at zinc's own rate, faster when it is protecting a scratch | AGA Bare Spots, AGA Time to First Maintenance (verified primary). Immersion protects further, but no number is given, so the air figure is a floor |
| 12 | Tin makes a scratch corrode faster | The exposed steel is the anode and the tin around it the cathode, so the area effect applies: steel rate × (1 + (tin area ÷ steel area)^0.5). The tin doesn't corrode | INFLIBNET, Oxford VR (secondary); NPL area principle |
| 13 | Sacrificial anodes are used up | Life = count × mass × capacity × 0.85 ÷ (current demand × 8760 h). Capacity: Al 2000, Zn 780, Mg 1100 A·h/kg. Full protection while they last | DNV-RP-B401 Tables 10-6, 10-8 (verified primary); Farwest (Mg) |
| 14 | Where anodes fail | No cathodic protection in the splash zone or dry air. Aluminium anodes passivate in fresh water and soil | Michels & Powell; Wikipedia (de Rincon); open-exam-prep |
| 15 | Impressed current | Inert anode that never depletes. Protected share = min(1, current ÷ demand) | ECS Encyclopedia |
| 16 | Time | Dial 0–1 maps to 1 day × 18262.5^p, so 1 day to 50 years, logarithmically | Spec §4 |

## Unconfirmed pairs

Sources disagree on the order of **tin, lead and copper**. ACA puts lead noble to both copper and tin, while ASTM G82 Fig. 2, KFUPM and the anodic index put copper above lead. The tin and copper ranges overlap. The model computes Sn–Pb, Sn–Cu and Pb–Cu but labels them **unconfirmed**. `validateContent` rejects any quiz or prediction question that uses them, so no student is ever marked right or wrong on these pairs. With current values, Sn–Cu (0.02 V) is also below the 50 mV threshold, so it produces no galvanic effect.

## Placeholders (no source yet)

| Value | Now | What would replace it |
|---|---|---|
| Dry-air rate of Mg, Al, Sn, Pb, Cu | 1 µm/y (same as steel) | ISO 9223 tables for those metals, or measurements |
| Voltmeter jitter | ±0.01 V | Real cKit readings (gap #1 below) |
| Cap on area ratio | 100:1 | A source for behaviour beyond 100:1 |
| Protection current density | 0.1 A/m² | DNV-RP-B401 design current densities |

The current density sets how long anodes last in years, so it is the most important placeholder to replace.

## What the model leaves out

- **Throwing distance:** how far galvanic current spreads with conductivity (wide in seawater, near the joint in fresh water). There is no numeric source.
- **Stifling:** galvanic attack falling about 10× within a year (NPL §3.8).
- **Paint ageing:** intact paint never fails in the model.
- **Water chemistry:** flow and velocity, pH and acids, and oxygen as its own variable (oxygen is folded into the environment ladder).
- **Overprotection:** below −1.15 V, including hydrogen embrittlement with magnesium.
- **Zinc polarity reversal** above about 60 °C. This is outside the 5–30 °C range anyway.
- **Anode driving voltage against soil resistivity:** magnesium's bigger "push" in high-resistivity soil.
- **Long-term slowdown:** atmospheric rates falling as rust builds up (ISO 9224).

## Open questions for experts (from science-sources.md)

1. Real cKit cell voltages in the kit's electrolyte. No source reports them.
2. The original ASTM G82 Fig. 1 values, to check the ACA reproduction.
3. The order of lead, tin and copper.
4. Which aluminium grade the cKit uses.
5. Whether to teach fresh water and seawater as similar (Total Materia) or about 2.5× apart (EN 1993-5).
6. The zinc protection distance: 2 and 5 mm, or 1/4 inch?
