# Rust Coast: cited corrosion data for the simulation

The numbers Rust Coast needs exist and can be cited, but most come second-hand, and several sources disagree on the details. The flowing-seawater galvanic series that most textbooks reproduce (LaQue / ASTM G82 Fig. 1) was only readable as text through the Australasian Corrosion Association (ACA). That source puts **Mg at -1.60 to -1.63, Zn -0.98 to -1.03, Al alloys -0.76 to -1.00, mild steel -0.60 to -0.72, Sn -0.30 to -0.33, Cu -0.30 to -0.37 and Pb -0.19 to -0.25 V vs SCE**. Those values are good enough for deciding which metal is the anode, and only approximate for cell voltages. Four ideas are well supported: under cathodic control in neutral water, galvanic attack scales with **cathode area**; carbon steel corrodes at roughly **≤1.3 µm/y in dry indoor air, about 20–30 µm/y in fresh water and about 35–50 µm/y immersed in seawater** (long-term design averages); per kilogram, **aluminium anodes supply the most charge (2,000 A·h/kg), zinc is the most efficient (~90%) and magnesium gives the biggest voltage but wastes ~50% of its mass**; zinc protects a scratch because it is anodic to steel, while tin makes a scratch worse because it is cathodic to steel. Sources disagree on six main points: the lead/tin/copper order, how "aluminium" should be represented, fresh water versus seawater rates, whether area-ratio scaling is linear, the AGA protection distance for zinc, and anode efficiencies. The single most valuable next step is to **measure the real cKit cell voltages** in the classroom electrolyte, because no source reports them.

## How to read this document

**Status, 24 December 2026.** By owner decision, the long-term steel, coating and anode model (the old `src/sim` simulate, demand, protection, coatings, galvanic and time modules) was retired from the app. Its code is in git history before the retirement commit, and its reviewer notes are in [archive/simulation-model.md](archive/simulation-model.md). This document stays the source record for every value below, but the app no longer computes with the area-ratio model (Topic 2 recommendation), the anode mechanic (Topic 4 recommendation), the zinc protected width and coating thickness (Topic 5 recommendation) or the DNV current-demand and paint-breakdown values (section 4b). The anode potentials and capacities stay in `src/content/simulation.ts` as a sourced record only; no lab reads them. The values the labs still use are the galvanic series and fruit-cell guide values (Topic 1), the 50 mV galvanic threshold (Topic 2), the dry-air and environment rate ladder with its temperature factor (Topic 3) and the no-electrolyte rule.

This file is the citation source for the simulation's data file. Every value has a source URL and one of three confidence labels:

| Label | Meaning |
|---|---|
| **Verified primary** | Read directly from the standard, the government page or the originating organisation (sometimes a hosted copy of a standard) |
| **Secondary** | Read from a source that reproduces, summarises or teaches from an original that was not itself checked |
| **Unverified** | Mentioned in the research notes from memory or without a retrievable source. Do not put these values in the data file until confirmed |

Text labelled **Derived (researcher calculation)** is arithmetic or reasoning by the research team, not a cited value. Text labelled **Recommendation** is a proposed simulation value, and it names the source it rests on. A data-file comment should name the source and its confidence, e.g. `// ACA flowing-seawater galvanic series, V vs SCE (secondary) https://www.corrosion.com.au/?p=9907`.

### Reference electrodes stay explicit because they shift values by up to ~0.07 V

Potentials in this document use four references. The conversion constants come from two sources that disagree slightly, so the variant used must be recorded.

| Electrode | Potential vs SHE | Units | Source | Confidence |
|---|---|---|---|---|
| Saturated calomel (SCE) | +0.2415 | V | [Curtin Corrosion Centre](https://corrosion.curtin.edu.au/knowledge/resources/conversion-of-reference-electrode-potentials/) | Secondary |
| Ag/AgCl in seawater | +0.266 | V | [Wikipedia: Silver chloride electrode](https://en.wikipedia.org/wiki/Silver_chloride_electrode) | Secondary |
| Ag/AgCl in saturated KCl | +0.197 | V | [Wikipedia: Silver chloride electrode](https://en.wikipedia.org/wiki/Silver_chloride_electrode) | Secondary |
| Ag/AgCl saturated (Curtin's figure) | +0.2224 | V | [Curtin](https://corrosion.curtin.edu.au/knowledge/resources/conversion-of-reference-electrode-potentials/) | Secondary. **Disagrees** with Wikipedia's 0.197 |
| Cu/CuSO₄ (CSE) relation | -0.850 V CSE ≈ -0.790 V Ag/AgCl, "usually rounded to -800 mV" | V | [ECS Electrochemistry Encyclopedia](https://knowledge.electrochem.org/encycl/art-c06-cathodic.htm) | Secondary |

DNV-RP-B401 §6.1.5 says the Ag/AgCl/seawater potential is **"virtually equivalent to that of the standard calomel electrode (SCE)"** ([DNV-RP-B401](https://www.engr.mun.ca/~sbruneau/teaching/8751ocean/DNV%20cathode%20design.pdf), verified primary).

**Derived (researcher calculation):** using +0.266 and +0.2415, E(vs Ag/AgCl/seawater) ≈ E(vs SCE) − 0.025 V. Saturated-KCl Ag/AgCl would instead read about 0.02–0.045 V *more positive* than SCE. CSE readings are about 0.05 V more negative than Ag/AgCl/seawater readings for the same physical potential. No source with a salinity correction for the seawater Ag/AgCl electrode was found.

**Recommendation:** store all simulation potentials **vs SCE**. For a classroom simulation, treat Ag/AgCl/seawater as equivalent to SCE, as DNV does, and say so in a comment.

## 1. Seawater potentials rank Mg < Zn < Al < steel < Sn ≈ Cu, with lead disputed

### Cited values: flowing-seawater galvanic series

The ACA page is titled "Corrosion potentials in flowing seawater (V vs SCE half-cell reference electrode)" and comes from its "ACA Educational Guide & Technical Bulletin". It gives no author, date, velocity, temperature or attribution to LaQue/ASTM. Its two columns are unlabelled, so the values are recorded as ranges ([ACA, Seawater Corrosion](https://www.corrosion.com.au/?p=9907)). The ASTM G82 copy that was read has Fig. 1 as an image, so the ACA numbers **were not checked against ASTM**.

| Metal | Value (range) | Units | Reference / conditions | Source | Confidence |
|---|---|---|---|---|---|
| Magnesium | -1.60 to -1.63 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Zinc | -0.98 to -1.03 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Aluminium alloys (single row; no pure-Al row) | -0.76 to -1.00 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Cadmium (context) | -0.70 to -0.74 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Mild steel, cast iron | -0.60 to -0.72 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Low-alloy steel (context) | -0.57 to -0.63 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Copper | -0.30 to -0.37 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Tin | -0.30 to -0.33 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Pb-Sn solder 50/50 (context) | -0.27 to -0.36 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Lead | -0.19 to -0.25 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |
| Graphite (for scale) | +0.2 to +0.3 | V | SCE, flowing seawater | [ACA](https://www.corrosion.com.au/?p=9907) | Secondary |

The test conditions come from the primary standard. The **ASTM G82-98 Fig. 1 caption** gives flowing seawater at **2.4–4.0 m/s, 5–15 days of exposure and 5–30 °C**. The text does not name the reference half-cell; §6.3 says only that it should be stable in the environment ([ASTM G82-98, hosted copy](https://softbank.iust.ac.ir/Railway/Codes/ASTM-standard/ASTM_2004_Standards/ASTM%202004%20PART%20IA/ASTM%202004%20Volume%2003.02%20Wear%20and%20Erosion_%20Metal%20Corrosion/G%2082%20-%2098%20%20_RZGYLTK4.pdf), verified primary). The project brief's "10–27 °C" is **unverified**. It is often attributed to LaQue's original, but no retrieved source confirmed it. ASTM G82 also gives four cautions. A galvanic series is not the EMF series (§5.1). Each series applies only to its own environment, so the flowing-seawater series does not apply to fresh water or heated seawater (§5.2). The series "provides qualitative prediction of galvanic corrosion" only, and currents should be taken from Guide G71 (§5.5). A larger potential difference usually, but "not always", means more galvanic corrosion (§4.4.2).

ACA asterisks some alloys that "may become active and exhibit a potential near -0.5 volts in low-velocity or poorly aerated water and at shielded areas". This mainly affects stainless steels, not the seven Rust Coast metals ([ACA](https://www.corrosion.com.au/?p=9907)).

### Cited orderings and other scales

| Source | What it gives | Conditions | Confidence |
|---|---|---|---|
| [ASTM G82-98 Fig. 2](https://softbank.iust.ac.ir/Railway/Codes/ASTM-standard/ASTM_2004_Standards/ASTM%202004%20PART%20IA/ASTM%202004%20Volume%2003.02%20Wear%20and%20Erosion_%20Metal%20Corrosion/G%2082%20-%2098%20%20_RZGYLTK4.pdf) | Order only, active → noble: Mg, Zn, galvanized steel, Al alloys, Cd, iron and steels, stainless (active), lead, tin, brasses/bronzes, copper, Cu-Ni … Ag, graphite, Au, Pt | Seawater, no numbers | Verified primary for the order. **The lead-vs-tin order is unverified**, because the text extraction was ambiguous |
| [KFUPM course notes, Table 4.1](https://faculty.kfupm.edu.sa/ME/hussaini/Corrosion%20Engineering/04.03.03.htm) | Order only: Mg; Zn; Be; Al 1100/3003/5052/6053; Cd; Al 2017/2024/2117; mild steel, wrought iron; HSLA, cast iron; … Pb/Sn solder, lead, tin after the stainless and nickel alloys; copper in the noble group after the brasses | Seawater | Secondary |
| [Engineering ToolBox](https://www.engineeringtoolbox.com/metals-galvanic-series-seawater-d_1495.html) | Ranked list, no voltages | "25 °C (77 °F)", no velocity | Secondary |
| [Wikipedia: Galvanic series](https://en.wikipedia.org/wiki/Galvanic_series) | Ranked list, no voltages; cites MIL-STD-889C among others | **Stagnant, low-oxygen** seawater; page layout jumbled, so positions are unreliable | Secondary |
| [Engineers Edge "anodic index"](https://www.engineersedge.com/galvanic_capatability.htm) | Mg 1.75; Zn 1.25; hot-dip galvanized 1.20; cast Al (non-Si) and chromated Cd 0.95; wrought Al (non-2000) and Si-cast 0.90; iron/carbon/low-alloy steel 0.85; 2000-series Al 0.75; lead 0.70; tin-plate and Sn-Pb solder 0.65; tin-plated 0.60; copper 0.35; gold 0.00. Limit of **0.15 V** difference between paired metals in harsh/salt environments | V on an anodic-index scale, gold = 0.00. Not directly comparable to SCE | Secondary. Widely attributed to MIL-STD-889, but **that attribution is unverified** |
| [DNV-RP-B401 Table 10-6](https://www.engr.mun.ca/~sbruneau/teaching/8751ocean/DNV%20cathode%20design.pdf) | Al-Zn-In anode -1.05 (sediments -0.95); Zn anode -1.00 (sediments -0.95) | V vs Ag/AgCl/seawater, closed-circuit **design** values | Verified primary |

### Aluminium varies by ~0.4 V with alloy, and the EMF series misleads for it

ASTM G69 measures aluminium alloys in 1 M NaCl + H₂O₂ at 25 °C, vs SCE. This is not seawater, but it shows how much alloying matters. **1100 (commercially pure) ≈ -0.750 V** (-0.758 for 1100-H18); 3003-H18 -0.748 ± 0.011 V; **2024-T3 (Cu-bearing) -0.600 to -0.620 V**; **7072 (Zn-bearing) -0.885 V**. Copper moves the potential noble and zinc moves it active ([ASTM G69-97(2003), hosted copy](https://softbank.iust.ac.ir/Railway/Codes/ASTM-standard/ASTM_2004_Standards/ASTM%202004%20PART%20IA/ASTM%202004%20Volume%2003.02%20Wear%20and%20Erosion_%20Metal%20Corrosion/G%2069%20-%2097%20R03%20%20_RZY5.pdf), verified primary). The ECS Encyclopedia gives **commercially pure Al ≈ -0.8 V vs CSE**, too close to steel to be a useful anode, which is why anode aluminium is alloyed with Zn and In ([ECS](https://knowledge.electrochem.org/encycl/art-c06-cathodic.htm), secondary).

The standard (EMF) potentials explain why players might expect a different order. Values are E° vs SHE at 25 °C, from [Wikipedia's standard electrode potential data page](https://en.wikipedia.org/wiki/Standard_electrode_potential_(data_page)) (secondary):

| Couple | E° | Units | ACA galvanic range converted to SHE (+0.2415) — Derived (researcher calculation) |
|---|---|---|---|
| Mg²⁺/Mg | -2.372 | V vs SHE | ≈ -1.36 to -1.39 |
| Al³⁺/Al | -1.662 | V vs SHE | ≈ -0.52 to -0.76 (alloys) |
| Zn²⁺/Zn | -0.7618 | V vs SHE | ≈ -0.74 to -0.79 |
| Fe²⁺/Fe | -0.44 | V vs SHE | ≈ -0.36 to -0.48 |
| Sn²⁺/Sn | -0.13 | V vs SHE | ≈ -0.06 to -0.09 |
| Pb²⁺/Pb | -0.126 | V vs SHE | ≈ +0.05 to -0.01 |
| Cu²⁺/Cu | +0.337 | V vs SHE | ≈ -0.06 to -0.13 |
| O₂ + 2H₂O + 4e⁻ → 4OH⁻ | +0.401 | V vs SHE | – |

**Derived (researcher inference, to verify against Jones or Fontana):** E° assumes 1 M of the metal's own ions at equilibrium. In seawater, a metal instead sits at a mixed corrosion potential. Aluminium reads about 1 V more positive than its E° because of its Al₂O₃ passive film. Copper reads well below its E° because chloride complexes Cu⁺. The E° values of tin and lead differ by only 4 mV, so film formation and complexing decide their order, which explains why sources flip them. No retrieved source explained the passive-film mechanism in its own words.

### Where sources disagree

The sources agree on the order **Mg < Zn < Al alloys < steel**. They disagree in four places. **Tin vs lead:** ACA puts lead about 0.1 V more noble than tin, while the anodic-index table puts tin 0.05–0.10 V more noble than lead, so the sign flips between sources. **Tin vs copper:** the ACA ranges overlap (-0.30 to -0.33 vs -0.30 to -0.37), so the two are effectively equal in flowing seawater. **Lead vs copper** (an inconsistency spotted while writing this report, not flagged in the notes): taken at face value, the ACA ranges put lead (-0.19 to -0.25) *more noble* than copper (-0.30 to -0.37). ASTM G82 Fig. 2, the KFUPM table and the anodic index all put copper more noble than lead. This should be checked against the original ASTM G82 Fig. 1 before the simulation features a Pb–Cu couple. **Aluminium vs steel:** the anodic index puts 2000-series Al (0.75) on the noble side of steel (0.85). ASTM G69 data agree that Cu-bearing alloys sit nearer steel.

**Zinc** is a point of agreement. ACA's -0.98 to -1.03 V SCE (open circuit, flowing) and DNV's -1.00 V Ag/AgCl (closed-circuit design) agree within about 0.03 V after conversion (Derived, researcher calculation).

### Classroom cell voltages differ across all three available methods

The project brief says a Zn–Cu cell in salt water gives "~0.8–1.0 V". **That figure is unverified**: no peer-reviewed or educational source reporting a measured Zn–Cu voltage in NaCl solution was found. The three kinds of number available do not agree with each other:

| Pair | Value | Units | Basis / conditions | Source | Confidence |
|---|---|---|---|---|---|
| Zn–Cu lemon cell | ≈0.9 (same page uses 0.7 elsewhere) | V | Lemon juice; underlying refs Goodisman 2001 *J. Chem. Educ.* 78(4):516, Swartling & Morgan 1998 *J. Chem. Educ.* 75(2):181 | [Wikipedia: Lemon battery](https://en.wikipedia.org/wiki/Lemon_battery) | Secondary, internally inconsistent |
| Mg–Cu lemon cell | 1.5–1.6 | V | Lemon juice | [Wikipedia: Lemon battery](https://en.wikipedia.org/wiki/Lemon_battery) | Secondary |
| Zn–Cu acidic cell cap | ≈1.0 | V | Below pH ≈3.4 zinc also corrodes at open circuit; voltage falls as acidity falls | [Wikipedia: Lemon battery](https://en.wikipedia.org/wiki/Lemon_battery) | Secondary |
| Zn washer / Cu penny voltaic pile | 4 cells light an LED needing "a little more than 1.5 volts"; no per-cell voltage | V | Saturated-NaCl-soaked card | [ACS, Building a voltaic pile](https://www.acs.org/content/dam/acsorg/education/outreach/ncw/plan-an-event/educational-resources/building-a-voltaic-pile-hist.pdf) | Verified primary (but gives no cell value) |
| Mg–Cu galvanic-series difference | 1.23–1.33 | V | ACA ranges, flowing seawater | Derived (researcher calculation) from [ACA](https://www.corrosion.com.au/?p=9907) | Derived |
| Zn–Cu | 0.61–0.73 | V | as above | Derived from ACA | Derived |
| Al–Cu | 0.39–0.70 | V | as above | Derived from ACA | Derived |
| Fe–Cu | 0.23–0.42 | V | as above | Derived from ACA | Derived |
| Zn–Fe | 0.26–0.43 | V | as above | Derived from ACA | Derived |

The researchers also quote textbook EMF differences of 1.10 V (Zn–Cu) and 2.71 V (Mg–Cu). These follow from the E° table above (Derived). **Researcher inference:** fruit juice is acidic, so hydrogen evolution becomes a cathodic reaction, which fits lemon-cell voltages being higher than the seawater galvanic-series differences. Classroom aluminium strips are often covered by an oxide film, so their voltage is likely to be lower than predicted and to drift.

**Adopted for Experiment 3 (Fruit Juice Objective):** following the V2 proposal §6, the cKit teacher guide's illustrative fruit-juice potential differences against copper — Mg 1.800 V, Al 0.920 V, Zn 0.820 V, Fe 0.550 V, Sn 0.400 V, Pb 0.280 V — are the experiment's teaching values (`fruitCellGuideV` in `src/content/simulation.ts`, source-labelled as guide examples). They are examples for this cell, not standard potentials or measurements on a real device; the metal order agrees with the ACA galvanic series above, and the magnitudes run higher than the seawater differences, consistent with the acidic-juice inference. The seawater midpoints below still serve the shipyard mission bench, whose numbers remain its own game values.

### Recommended simulation values (Topic 1)

**Recommendation:** use the **midpoints of the ACA ranges, in V vs SCE**: **Mg -1.615, Zn -1.005, Al (labelled "typical Al alloy") -0.88, carbon steel/iron -0.66, Cu -0.335, Sn -0.315, Pb -0.22** ([ACA](https://www.corrosion.com.au/?p=9907), secondary; the midpoints are a researcher calculation). Label the source in the data file as "ACA, reproducing the flowing-seawater galvanic series; original believed to be LaQue/ASTM G82 Fig. 1".

These values need three handling rules in the game. First, use them to decide **which metal is the anode**, and show cell voltages as a range with a "measured values vary" note; ASTM G82 §5.5 and §5.2 call the series qualitative and environment-specific. Second, keep **two aluminium entries**: structural "Al alloy" (-0.88 V SCE, ACA) and "Al anode alloy" (-1.05 V Ag/AgCl, DNV, ≈ -1.03 V SCE derived). Third, Sn–Cu and Pb–Cu pairs should show **no confident winner** until the lead/copper order is confirmed. Note that the midpoints make Sn (-0.315) very slightly noble to Cu (-0.335), the reverse of the ASTM Fig. 2 order, which is another reason not to feature that pair.

## 2. Galvanic attack scales with cathode area, but less than linearly in practice

### Cited values

The qualitative rule is primary-sourced from the UK's National Physical Laboratory. Under static conditions, bimetallic attack "is independent of the size of the anode and is proportional to the area of the cathodic metal surface". **"The larger the cathode compared to the anode, the more oxygen reduction can occur"**, and "the intensity of corrosion is increased as the area of the anodic metal is decreased". The reason given is that **"in neutral electrolytes the cathode is almost always polarised much more than the anode"**, which puts the reaction under cathodic control. The same logic explains why "a small area of sacrificial anode will effectively provide protection to a relatively large cathodic area" ([NPL Corrosion Guide No. 5, §3.2, §3.5](https://www.npl.co.uk/getattachment/29dda13f-3434-4de4-9ac5-a03d4b3911aa/Corrosion-Guide-No-5.pdf?lang=en-US), verified primary). Total Materia states the strong form: "The galvanic current (corrosion) is directly proportional to the cathodic area" ([Total Materia](https://www.totalmateria.com/articles/galvanic-corrosion), secondary).

| Quantity | Value | Units | Conditions | Source | Confidence |
|---|---|---|---|---|---|
| Rate increase at 1:1 passive:active area | "no more than doubling" | × self-corrosion rate | Oil & gas, passive alloy coupled to active alloy | [NPL Guide No. 5, §5.6](https://www.npl.co.uk/getattachment/29dda13f-3434-4de4-9ac5-a03d4b3911aa/Corrosion-Guide-No-5.pdf?lang=en-US) | Verified primary |
| Rate increase at 4:1 passive:active area | "up to three times" | × self-corrosion rate | as above | NPL §5.6 | Verified primary |
| Test cathode/anode ratio | 10:1 | ratio | 63 days, natural seawater | NPL §5.2 | Verified primary |
| Seawater design guidance | "a high anode to cathode area ratio (e.g. valve trim) or a generous corrosion allowance is needed" | – | Seawater service | NPL §5.2 | Verified primary |
| Smallest problem potential difference | 50 | mV | Bimetallic corrosion has occurred at this difference | NPL §3.1 | Verified primary |
| Acid multiplier | ×100 to ×1,000 ("two to three orders of magnitude") | × neutral rate | pH 1, H₂ evolution dominant | NPL §3.4 | Verified primary |
| Carbon-steel anode protecting 304/316 stainless | protection up to 100:1 SS:CS at 14 °C; complete at 10:1 at 28 °C; at 50:1 "a tenfold reduction" in crevice-initiation sites | ratio | Seawater; original study not named | [Total Materia](https://www.totalmateria.com/articles/galvanic-corrosion) | Secondary |
| Stifling | bimetallic corrosion of steel "decreased by one order of magnitude after less than a year's exposure" | × | Some conditions | NPL §3.8 | Verified primary |

The classic rivet demonstrations come from a teaching lab in 3.5 wt% NaCl. **Steel rivets in a copper plate corrode** (small anode, high anodic current density). **Copper rivets in a steel plate leave the plate largely uncorroded**, "a good example of minimizing corrosion". A Cu bolt with a steel nut corrodes the nut; a steel bolt with a Cu nut shows no appreciable corrosion. Al rivets in steel or copper plates corrode. One anomaly matters for game design: an Al plate with steel rivets (large anode, small cathode) still showed some corrosion, so **"mild" should mean slow, not zero** ([KFUPM Lab Experiment 3](https://faculty.kfupm.edu.sa/ME/hussaini/Corrosion%20Engineering/model-03.htm), secondary). That page's potentials (Al -1.03, steel -0.44, Cu +0.344 V) give no reference electrode and look like standard-reduction values, so do not use them. The original INCO/LaQue rivet experiment (attributed in memory to ~15 months of seawater exposure and reproduced in Fontana) is **unverified**.

### Conductivity sets how much of the cathode counts

| Quantity | Value | Units | Source | Confidence |
|---|---|---|---|---|
| Seawater conductivity | ≈40,000 | µS/cm | [NPL §3.4](https://www.npl.co.uk/getattachment/29dda13f-3434-4de4-9ac5-a03d4b3911aa/Corrosion-Guide-No-5.pdf?lang=en-US) | Verified primary |
| Saturated NaCl | ≈250,000 | µS/cm | NPL §3.4 | Verified primary |
| Distilled water | 0.5–2 | µS/cm | NPL §3.4 | Verified primary |
| Aggressive soil threshold | >≈1,000 | µS/cm | NPL §5.4 | Verified primary |
| Near-neutral water that behaves as seawater for bimetallic purposes | ≥3 | g/L chloride | NPL §5.2 | Verified primary |
| Fe/Zn polarity reversal | >60 | °C (iron becomes anodic to zinc) | NPL §3.3 | Verified primary |
| Al/Fe polarity reversal in seawater | ≈95 | °C | NPL §3.3 | Verified primary |

NPL states that "the severity of corrosion often increases with increasing ionic conductivity of the electrolyte". Total Materia says galvanic effects are "confined to the immediate area of the junction in fresh water" but spread "over rather large areas in highly conductive waters such as seawater". It calls the "two or four diameters" rule of thumb outdated, because in seawater the effective cathode area "is multiplied far beyond" it ([Total Materia](https://www.totalmateria.com/articles/galvanic-corrosion), secondary). The same page also says "the intensity of the galvanic effect decreased with salinity", which contradicts the rest of the page and NPL. **Treat that sentence as uncertain.** No numeric "throwing distance" versus conductivity was found.

### Disagreement and researcher reasoning

NPL's measured increases are **sublinear**: about 2× at 1:1 and about 3× at 4:1, where pure proportionality would predict 4× the 1:1 increase. Total Materia states direct proportionality. **Researcher inference:** real systems fall below proportionality because the anode also corrodes on its own (the galvanic part adds to a baseline), IR drop and anode polarisation limit the current, and the cathode may not be fully efficient. The idealised model is i_anode ≈ i_L,O₂ × (A_c/A_a) under oxygen-diffusion control, but no citable worked example with current densities was found. The figures sometimes quoted (i_L ≈ 1e-4 A/cm² ≈ 1 mm/y Fe) are **unverified** and must not be used.

### Recommended simulation values (Topic 2)

*Source record only: the model that used this recommendation was retired from the app on 24 December 2026 (see the status note at the top).*

**Recommendation (a researcher modelling choice, not a sourced law):** anode rate = r_self × (1 + k × A_c/A_a), with k < 1 and a cap. Calibrate k so that 1:1 gives about 2× and 4:1 gives about 3× ([NPL §5.6](https://www.npl.co.uk/getattachment/29dda13f-3434-4de4-9ac5-a03d4b3911aa/Corrosion-Guide-No-5.pdf?lang=en-US)). Weight the cathode area by an effective radius tied to conductivity: large in seawater and small (near the joint only) in fresh water or condensation, following [Total Materia](https://www.totalmateria.com/articles/galvanic-corrosion) and NPL §3.4. In dry air there is no electrolyte, so set the galvanic current to about 0. An optional time-decay ("stifling") factor can follow NPL §3.8 (about 10× lower within a year). Never let a "mild" large-anode case reach zero (KFUPM anomaly).

## 3. Seawater immersion corrodes steel roughly 1.5–2.5× faster than fresh water, and dry air almost not at all

### Cited values: atmosphere (ISO 9223)

ISO 9223:2012 first-year corrosion rates for low-carbon steel, reproduced in [Materials 14:5219, Table 1 (citing EN ISO 9223)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8467660/table/materials-14-05219-t001) (secondary, peer-reviewed reprint of the standard's table). Lower bounds are exclusive.

| Category | Risk | Mass loss (g/m², year 1) | Thickness loss (µm, year 1) | Confidence |
|---|---|---|---|---|
| C1 (dry indoor) | very low | ≤10 | ≤1.3 | Secondary |
| C2 | low | 10–200 | 1.3–25 | Secondary |
| C3 | medium | 200–400 | 25–50 | Secondary |
| C4 | high | 400–650 | 50–80 | Secondary |
| C5 | very high | 650–1,500 | 80–200 | Secondary |
| CX | extreme | 1,500–5,500 | 200–700 | Secondary |

The same table gives zinc for comparison: C1 ≤0.1 µm up to CX 8.4–25 µm (first year).

### Cited values: immersion (EN 1993-5)

EN 1993-5 Tables 4.1/4.2 give loss of thickness of steel piles, in mm, as excerpted by [ArcelorMittal Sheet Piling, Durability](https://sheetpiling.arcelormittal.com/durability) (secondary). Early loss is relatively high, so these are conservative design allowances averaged over decades, not instantaneous rates.

| Environment | 5 y | 25 y | 50 y | 75 y | 100 y | Units |
|---|---|---|---|---|---|---|
| Undisturbed natural soil | 0.00 | 0.30 | 0.60 | 0.90 | 1.20 | mm |
| Common fresh water, waterline | 0.15 | 0.55 | 0.90 | 1.15 | 1.40 | mm |
| Seawater, permanent immersion and intertidal | 0.25 | 0.90 | 1.75 | 2.60 | 3.50 | mm |
| Seawater, splash and low-water zone | 0.55 | 1.90 | 3.75 | 5.60 | 7.50 | mm |

### Cited values: local peaks and modifiers

| Quantity | Value | Units | Conditions | Source | Confidence |
|---|---|---|---|---|---|
| Splash/spray-zone rate, carbon steel | up to 0.9 | mm/y | Cook Inlet, Alaska ("have been reported") | [Michels & Powell, CDA](https://www.copper.org/applications/marine/cuni/pdf/splash_zone_michels_powell.pdf) | Secondary (review of reported data) |
| Splash/spray-zone rate | up to 1.4 | mm/y | Gulf of Mexico | Michels & Powell | Secondary |
| Below mean low tide | ≤0.25 | mm/y | Wrightsville Beach (LaQue Center) | Michels & Powell | Secondary |
| Temperature rule of thumb | rate doubles per 20–50 °F rise (≈11–28 °C) | – | Does not continue indefinitely (oxide film changes) | [DOE Fundamentals Handbook: Chemistry (tpub mirror)](https://nuclearpowertraining.tpub.com/h1015v1/css/Factors-Affecting-General-Corrosion-Rate-115.htm) | Secondary (mirror) |
| Erosive water velocity | 30–40 | ft/s | General | DOE Handbook (tpub mirror) | Secondary |
| Heated seawater systems | 25–30 above ambient | °C | – | [NPL §5.2](https://www.npl.co.uk/getattachment/29dda13f-3434-4de4-9ac5-a03d4b3911aa/Corrosion-Guide-No-5.pdf?lang=en-US) | Verified primary |
| Flow effect (90/10 Cu-Ni, not steel) | initial rates 3–4× quiescent at 0.6 m/s; long-term rates converge; temperature peak ≈18–28 °C, and Melchers suggests "a similar 'dip'" for steel | – | Seawater | [Melchers 2001, CDA](https://www.copper.org/applications/marine/cuni/pdf/Melchers_2001.pdf) | Verified primary (but for Cu-Ni) |

The splash zone is worst because steel there has continuous contact with highly aerated seawater, is eroded by spray, waves and tides, and **cathodic protection does not work there** because the steel is not continuously in electrolyte ([Michels & Powell](https://www.copper.org/applications/marine/cuni/pdf/splash_zone_michels_powell.pdf)). In flowing water, the corrosion of low-carbon steel pipe depends on oxygen concentration and temperature, but the numbers are only in diagrams that could not be read ([Engineering ToolBox](https://www.engineeringtoolbox.com/oxygen-steel-pipe-corrosion-d_1170.html), secondary).

### Where sources disagree

**Fresh water vs seawater.** Total Materia says carbon steel in seawater is "similar in overall rate to freshwater" but more prone to localised pitting because of higher conductivity ([Total Materia](https://www.totalmateria.com/articles/Art60.htm), secondary). EN 1993-5 allows 1.40 mm (fresh) vs 3.50 mm (seawater) over 100 years. **Researcher inference:** both can hold, since general uniform loss can be similar while seawater adds pitting and a wider galvanic spread. No source reconciles them directly. **Atmosphere vs immersion:** ISO 9223 C5 first-year loss (80–200 µm) exceeds EN 1993-5 immersion averages (≈50 µm/y over the first 5 y), so a severe marine atmosphere can out-corrode immersed steel. **Short-term vs long-term:** reported splash maxima (0.9–1.4 mm/y) are about 10× the EN 1993-5 long-term splash allowance (≈0.075 mm/y). The often-quoted "typical seawater immersion ≈0.1–0.13 mm/y" is **unverified** (from memory) and probably reflects first-year rates in warm, aerated water.

### Derived ladder (researcher calculation)

| Environment | Rate | Units | Derivation |
|---|---|---|---|
| Dry indoor air (C1) | ≈1 (≤1.3) | µm/y | ISO 9223 first year |
| Rural (C2) | ≈10–25 | µm/y | ISO 9223 |
| Urban/industrial (C3/C4) | ≈25–80 | µm/y | ISO 9223 |
| Marine coastal (C5) | ≈80–200 | µm/y | ISO 9223 |
| Fresh water, immersed | ≈30 (first 5 y: 0.15 mm/5 y); ≈14 (100-y mean: 1.40/100) | µm/y | EN 1993-5 |
| Seawater, immersed | ≈50 (first 5 y: 0.25/5); ≈35 (100-y mean: 3.50/100) | µm/y | EN 1993-5 |
| Seawater splash zone | ≈110 (0.55/5); ≈75 (7.50/100) | µm/y | EN 1993-5 (splash ≈ 2× immersion) |

The ladder mixes two bases. ISO 9223 values are first-year atmospheric rates, which fall as rust builds up (ISO 9224 covers this but was not retrieved). EN 1993-5 values are multi-decade design means.

### Recommended simulation values (Topic 3)

**Recommendation:** dry air **≈1 µm/y** ([ISO 9223 C1 via Materials 14:5219](https://pmc.ncbi.nlm.nih.gov/articles/PMC8467660/table/materials-14-05219-t001)); fresh water **≈20–30 µm/y**, seawater immersion **≈35–50 µm/y** and splash zone **≈75–110 µm/y** ([EN 1993-5 via ArcelorMittal](https://sheetpiling.arcelormittal.com/durability)). For a relative scale, set **dry air ≈ 1 : fresh water ≈ 20–30 : seawater ≈ 35–50**, keeping seawater at about 1.5–2.5× fresh water (derived from EN 1993-5). A temperature factor of 2^((T − 25 °C)/20 °C), capped, sits inside the DOE 11–28 °C doubling range. That factor is a researcher modelling choice. The often-cited fall-off above ≈80 °C in open vessels (an Uhlig figure) is unverified. Treating rate as proportional to dissolved oxygen in neutral water is a widely taught premise that was not retrieved, so label it a modelling assumption.

## 4. Sacrificial anodes trade voltage against charge per kilogram

### Cited values: potentials and protection criteria

| Item | Value | Units | Reference / conditions | Source | Confidence |
|---|---|---|---|---|---|
| Steel design protective potential | -0.80 | V | Ag/AgCl/seawater; "generally accepted" for carbon/low-alloy steel | [DNV-RP-B401](https://www.engr.mun.ca/~sbruneau/teaching/8751ocean/DNV%20cathode%20design.pdf) | Verified primary |
| Typical well-designed system | -0.90 to -1.05 | V | Ag/AgCl/seawater | DNV-RP-B401 | Verified primary |
| CP range with Al/Zn anodes; over-protection threshold | -0.80 to -1.10; below -1.15 | V | Ag/AgCl/seawater | DNV-RP-B401 | Verified primary |
| NACE criterion | -0.850 polarised (≈ -0.790 Ag/AgCl), or 100 mV polarisation | V | CSE | [ECS Encyclopedia](https://knowledge.electrochem.org/encycl/art-c06-cathodic.htm) | Secondary |
| Al-based (Al-Zn-In) anode | -1.05 (sediments -0.95) | V | Ag/AgCl/seawater, closed-circuit design, ≤30 °C yearly mean | DNV-RP-B401 Table 10-6 | Verified primary |
| Zn-based anode | -1.00 (sediments -0.95) | V | as above | DNV-RP-B401 Table 10-6 | Verified primary |
| Pure Mg / Mg alloy / Zn / Al-5%Zn / pure Al | -1.75 / -1.6 / -1.1 / -1.05 / -0.8 | V | CSE, neutral soil/water | [ECS Table I](https://knowledge.electrochem.org/encycl/art-c06-cathodic.htm) | Secondary |
| Zinc | ≈ -1.10 | V | CSE, in soil | [US DoD UFC 3-570-06](https://ufgscriteria.tpub.com/UFC3-570-06/UFC3-570-060046.htm) | Verified primary (via mirror) |
| Mg anode open-circuit | -1.70 | V | SCE | [Farwest Corrosion](https://www.farwestcorrosion.com/fw/downloads/mag-anode.pdf) | Verified primary (manufacturer) |
| Standard Mg (H-1/AZ63) | -1.45 to -1.55 in body text, but -1.60 in its own table; driving ≈0.65 | V | CSE | [open-exam-prep, AMPP CP-1 guide](https://open-exam-prep.com/study-guides/ampp-cp-1-tester/principles-of-cp/sacrificial-anode-materials) | Secondary, internally inconsistent |
| High-potential Mg | -1.70 to -1.75; driving ≈0.90 | V | CSE | open-exam-prep | Secondary |
| Zn driving voltage | ≈0.25 | V | CSE | open-exam-prep | Secondary |
| Al alloy anode | -1.10 to -1.15 | V | Ag/AgCl | open-exam-prep (only source; no manufacturer sheet found) | Secondary |

Farwest's -1.70 V SCE is about -1.77 V vs CSE by the researchers' conversion (approximate). Magnesium can cause hydrogen embrittlement if it over-polarises the steel it protects ([Wikipedia: Galvanic anode](https://en.wikipedia.org/wiki/Galvanic_anode), secondary).

### Cited values: capacity, efficiency, consumption

| Anode | Quantity | Value | Units | Source | Confidence |
|---|---|---|---|---|---|
| Al-based | Design capacity | 2,000 (seawater); 1,500 (sediments) | A·h/kg | [DNV-RP-B401 Table 10-6](https://www.engr.mun.ca/~sbruneau/teaching/8751ocean/DNV%20cathode%20design.pdf); also [Wikipedia](https://en.wikipedia.org/wiki/Galvanic_anode) citing DNV 2005 | Verified primary |
| Zn-based | Design capacity | 780 (seawater); 700 (sediments) | A·h/kg | DNV-RP-B401 Table 10-6 | Verified primary |
| Al-Zn-In | Lab capacity (DNV warns not to use for design) | ≥2,500 | A·h/kg | DNV-RP-B401 | Verified primary |
| Mg | Theoretical / practical / efficiency | 2,200 A·h/kg / 500 A·h/lb / ≈50% | mixed | [KFUPM notes](https://faculty.kfupm.edu.sa/ME/hussaini/Corrosion%20Engineering/05.03.02.htm) | Secondary |
| Zn | Theoretical / practical / efficiency | 820 A·h/kg / 335 A·h/lb / 90% | mixed | KFUPM notes | Secondary |
| Al | Theoretical / practical / efficiency / consumption | 2,970 A·h/kg / 1,000 A·h/lb / ≈75% / 6.8 lb/A·yr | mixed | KFUPM notes (its Al potential of -1.65 V, with no reference electrode, is excluded as suspect) | Secondary |
| Mg | Theoretical / practical / efficiency | ≈1,000 / ≈500 A·h/lb / ≈50% | A·h/lb | [open-exam-prep](https://open-exam-prep.com/study-guides/ampp-cp-1-tester/principles-of-cp/sacrificial-anode-materials) | Secondary |
| Zn | Theoretical / practical / efficiency | ≈372 / ≈335 A·h/lb / 90–95% | A·h/lb | open-exam-prep | Secondary |
| Al alloy | Theoretical / practical / efficiency | ≈1,350 / >1,150 A·h/lb / 85–90% (seawater) | A·h/lb | open-exam-prep | Secondary |
| Zn | Design efficiency; consumption | 90%; 10.6 kg (23.5 lb) per A·yr | % ; kg/A·yr | [UFC 3-570-06](https://ufgscriteria.tpub.com/UFC3-570-06/UFC3-570-060046.htm) | Verified primary (via mirror) |
| Mg | Current efficiency | "50% or 500 amp hours" (per lb) | – | [Farwest Corrosion](https://www.farwestcorrosion.com/fw/downloads/mag-anode.pdf) | Verified primary (manufacturer) |
| Utilisation factor | Long slender stand-off 0.90; short slender stand-off 0.85; long flush 0.85; short flush/bracelet/other 0.80 | – | DNV-RP-B401 Table 10-8 | Verified primary |
| Minimum net mass / design life | ≥0.5 (Al); ≥1.0 (Zn) | kg/yr | DNV-RP-B401 | Verified primary |

**Disagreements.** Al-alloy efficiency is about 75% in KFUPM's notes but 85–90% in the exam-prep source; KFUPM may reflect older Al-Zn-Hg/Al-Zn-Sn alloys, which is **uncertain**. Practical Al capacity is 2,000 A·h/kg (DNV, conservative) against about 2,200 (KFUPM) or more than 2,530 A·h/kg (exam-prep) after unit conversion. KFUPM's own 6.8 lb/A·yr implies about 2,840 A·h/kg, which does not match its 1,000 A·h/lb. There is no primary-standard Mg capacity in A·h/kg, because DNV covers only Al and Zn.

**Derived (researcher calculation):** consumption (kg/A·yr) = 8,760 h ÷ capacity. With DNV values: Zn ≈ 11.2 kg/A·yr (consistent with UFC's 10.6), Al ≈ 4.4 kg/A·yr; Mg at about 1,100 A·h/kg (500 A·h/lb) ≈ 8.0 kg/A·yr. Faraday's-law theoretical capacities are Mg ≈ 2,205, Zn ≈ 820 and Al ≈ 2,980 A·h/kg, which match KFUPM. Driving voltage = anode potential − protection potential, so Mg gives roughly 3–4× the "push" of Zn or Al. The design-mass relation M = I_mean × t_f × 8,760 / (u × ε) is implied by DNV's definitions but was not quoted directly, so it is **uncertain**.

### Where each anode belongs

Magnesium suits high-resistivity electrolytes such as soil and fresh water ([Wikipedia: Galvanic anode](https://en.wikipedia.org/wiki/Galvanic_anode)). The exam-prep guide gives resistivity bands: **standard Mg for soils below ~2,000 Ω·cm and high-potential Mg up to ~10,000 Ω·cm, seldom used in seawater; Zn for soils below ~1,000 Ω·cm and seawater (~30 Ω·cm); Al alloy for seawater and brackish water, "not suitable for typical soils"** because it passivates ([open-exam-prep](https://open-exam-prep.com/study-guides/ampp-cp-1-tester/principles-of-cp/sacrificial-anode-materials), secondary). ECS lists typical uses: Mg for on-shore buried structures and process equipment; Zn for marine pipelines, freshwater ballast tanks and ship hulls; Al for offshore structures ([ECS Table II](https://knowledge.electrochem.org/encycl/art-c06-cathodic.htm)). Aluminium passivates below about **1,446 ppm chloride** (citing de Rincon et al., NACE 2010) and is "less reliable" than zinc ([Wikipedia](https://en.wikipedia.org/wiki/Galvanic_anode)).

The zinc temperature limit differs slightly between sources. UFC says zinc potential can reverse in some fresh waters **"above 58.3 C (140 F)"** ([UFC 3-570-06](https://ufgscriteria.tpub.com/UFC3-570-06/UFC3-570-060046.htm)); the exam-prep guide says not above 140 °F (60 °C). The AGA explains that reversal needs **60–82 °C oxygenated water with bicarbonate or nitrate**. It takes about a month near 60 °C and a couple of hours near 82 °C, and chlorides and sulfates keep zinc anodic ([AGA, Polarity Reversal](https://galvanizeit.org/knowledgebase/article/polarity-reversal), verified primary). A ~50 °C limit for Zn in seawater (from intergranular corrosion) is **unverified**. The claim that water heaters use Al or Mg anodes for this reason is **unverified**.

Design life is set by the owner. DNV says it is normal to "apply at least the same anode design life as for the protection object" ([DNV-RP-B401](https://www.engr.mun.ca/~sbruneau/teaching/8751ocean/DNV%20cathode%20design.pdf)). **Do not cite a "20–30 years offshore" figure**, because none was found. Impressed-current CP uses a rectifier that "forces the current in the desired direction" through anodes "made from materials that would normally be cathodic to carbon steel" (high-silicon cast iron, graphite, MMO, platinum-clad, polymer, scrap steel, lead alloy). Protection criteria are the same as for sacrificial anodes ([ECS](https://knowledge.electrochem.org/encycl/art-c06-cathodic.htm)).

### Recommended simulation values (Topic 4)

*Source record only: the model that used this recommendation was retired from the app on 24 December 2026 (see the status note at the top).*

**Recommendation (one reference, Ag/AgCl/seawater ≈ SCE):** steel is protected at **≤ -0.80 V** (DNV); Zn anode **-1.00 to -1.05 V** (DNV -1.00); Al-Zn-In anode **-1.05 to -1.10 V** (DNV -1.05; the -1.10 upper end rests only on exam-prep); Mg anode **≈ -1.5 to -1.7 V** (Farwest -1.70 V SCE; ECS alloy -1.6 V CSE). Use these anode-alloy values for the anode mechanic and the Topic 1 galvanic-series values for bare-metal pairs, and explain the difference in a comment. Capacity per kg: **Al 2,000, Zn 780 (DNV), Mg ≈1,100 (derived from Farwest/KFUPM 500 A·h/lb)**. Efficiency: **Zn 90% (UFC), Al 85–90% (exam-prep), Mg 50% (Farwest)**. Consumption: **Zn ≈10.6–11.2, Al ≈4.4, Mg ≈8.0 kg/A·yr** (UFC plus derived values). An anode is "used up" at **80–90% mass loss** (DNV utilisation factors). Environment rules: Mg works in fresh water and soil, Al passivates in low-chloride water, and Zn reverses above ≈60 °C in fresh water.

### Town challenge (shipyard) — qualitative traceability

The optional town challenge at the shipyard (`#/challenge/shipyard-anode`) is a *decision model*, not a simulation: it shows no voltages, rates, anode sizes or costs, and deliberately does not reuse the shipyard mission's game values (budget, anode masses, design life). Its only science claims are the orderings already established above: in seawater zinc sits above (more reactive than) steel, which sits above copper (Topic 1), so a zinc block touching steel in shared seawater corrodes in the steel's place (Topic 4); copper joined to steel makes the steel the anode and corrodes faster (Topics 1–2); and a coating over existing rust does not remove the rust, which keeps spreading where the film is damaged (Topic 5's barrier logic, cf. the polymer-liner work). Outcomes are qualitative ("slowly corrodes away", "will need checking and replacing one day" — the used-up-anode idea in Topic 4's utilisation note, without numbers). The screen labels itself a simplified classroom model and points real boats at qualified advice. Since 24 December 2026 (owner ruling "gate both") it opens after Exp3 is completed; decisions saved earlier stay valid.

### Town challenge (pier) — qualitative traceability (needs educator review)

**Status: needs educator review.** Added 24 December 2026 (V3.2 Task 7, owner ruling 3). Nothing here has been reviewed by an educator or by AMPP.

The optional pier decision (`#/challenge/pier-protection`, table `PIER_DECISION` in `src/content/challenges.ts`, words in `strings.pierChallenge`) is a *decision model* linked to Experiment 1 (the Rusting Pier at the harbour). It opens after Exp1 is officially completed. Like the shipyard, it shows no voltages, rates, sizes, costs or design lives, and it adds no number to the app. It reuses only claims already cited in this document:

| Element | Claim on screen (plain words) | Existing source |
|---|---|---|
| Setting | Steel legs; the bottom always under the sea; a splash zone above that is wet and dry in turn | Topic 3: splash zone is "highly aerated", wetted by spray, waves and tides (Michels & Powell) |
| Paint or coat (accepted with "keeps water off") | Clean the legs back to bare steel, then paint them; the coat on bare steel keeps seawater and air off, so the rust cell cannot work; it works only while whole; spray and waves wear it; a scratch lets rust restart; it needs checking and fixing | §7 Exp1 `exposure-protect-choice` (keep an intact barrier; block the electrolyte pathway; oxygen is a reactant); Topic 5 barrier logic; Topic 4b (DNV expects coatings to break down with age, and gives a coating applied without blast cleaning no credit, which is why the plan cleans back to bare steel rather than painting over rust); shipyard: paint over rust does not remove it, and the rust keeps spreading |
| Galvanise (accepted with either reason) | A zinc coat keeps water off; where scratched, the nearby zinc corrodes first and the bare steel is spared; the zinc is used up over time | Topic 5: zinc is the anode at a scratch (AGA, verified primary); the cKit Exp1 guide (question 14) frames galvanising as keeping the electrolyte off |
| Zinc anodes (accepted with "zinc corrodes instead") | Under water the blocks corrode in place of the steel they touch; they cannot protect the splash zone because the steel there is not always in the water; that part needs another kind of protection, such as a coat; worn blocks need replacing | Topics 1 and 4 (zinc above steel in the seawater series; zinc anodes for marine steel), as in the shipyard; Topic 3: "cathodic protection does not work" in the splash zone (Michels & Powell); Topic 4 utilisation note (used-up anode), without numbers |
| Hose with seawater (distractor, never accepted) | Adds more salty water; in the lab the salt-water wool changed sooner than plain water; the rust spreads faster | §7 guide example (salt water murky at 15–20 min, water little change); Exp1 `protect-more-salt` feedback (dissolved ions strengthen the electrolyte) |
| "Harder and shinier" (a reason that fits no plan) | Not the mechanism | Exp1 `protect-shiny` feedback (appearance is not the mechanism) |
| Trade-off line | No plan is best for every pier; each has a weak spot; real structures in the sea can use a coat and anodes together | Topic 4b: DNV designs anodes for coated steel (offshore structures; coating breakdown factor). How often this is done is not sourced |

Grading: three plans are accepted, each with the reason(s) above; the seawater plan never completes; an accepted plan with a reason that does not fit it is "right move, wrong reason". No plan is called universally best, because the cited sources do not settle that.

Items for educator review:
1. Galvanise accepts **both** reasons (barrier and sacrificial). The Exp1 guide frames it as a barrier, the AGA as sacrificial at a scratch. Should one be preferred?
2. Zinc anodes alone **complete** the decision, with the outcome saying they leave the splash zone unprotected. Should this be "partly right" instead?
3. "Real structures in the sea can use a coat and anodes together" rests on DNV's anode design for coated steel, which is for offshore structures; nothing here says how common it is, or that it applies to small piers.
4. The seawater distractor's link to the Exp1 observation (salt water changed sooner than plain water) rests on the guide example, not on a fixed outcome.
5. The coat plan cleans the legs back to bare steel because DNV gives a coating applied without blast cleaning (an unprepared coating) no credit, and the shipyard rejects paint over rust; the screen gives no surface-preparation procedure.

## 5. Zinc sacrifices itself at a scratch; tin turns the scratch into a small anode

### Cited explanations and values

| Claim / value | Value | Units | Conditions | Source | Confidence |
|---|---|---|---|---|---|
| Zinc is anode, steel is cathode at a scratch; cut edges also protected | – | – | Galvanized steel | [AGA, What is Cathodic Protection?](https://galvanizeit.org/knowledgebase/article/what-is-cathodic-protection) | Verified primary |
| Fully protected bare width | up to 2 | mm | Urban atmosphere; partial protection beyond | [AGA, Cathodic Protection on Bare Spots](https://galvanizeit.org/knowledgebase/article/cathodic-protection-on-bare-spots-of-galvanized-steel) | Verified primary |
| Fully protected bare width | up to 5 | mm | Industrial-marine climate (one study) | AGA, Bare Spots | Verified primary |
| Protection when immersed | greater than in air ("more current flows") | – | Immersion | AGA, Bare Spots | Verified primary |
| Protected bare width (conflicting) | up to 1/4 inch (≈6 mm) | inch | Not environment-specific | [AGA, What is Cathodic Protection?](https://galvanizeit.org/knowledgebase/article/what-is-cathodic-protection) | Verified primary. **Conflicts** with 2/5 mm |
| Typical hot-dip galvanized thickness | 4–5 mils (100–125 µm) | µm | – | [AGA, Time to First Maintenance](https://galvanizeit.org/uploads/publications/Galvanized_Steel_Time_to_First_Maintenance.pdf) | Verified primary |
| Time to first maintenance (5% rust) | ≈72 years at 3.9 mils (100 µm), ¼-inch steel; TFM is "linearly related" to thickness | years | Industrial environment | AGA, TFM PDF | Verified primary |
| TFM range | 70–90+ years at 3.9–5.0 mils | years | Industrial | [AGA, Estimating the Life of HDG Coatings](https://galvanizeit.org/knowledgebase/article/estimating-the-life-of-hot-dip-galvanized-coatings) | Verified primary |
| Galvanized pail | "Scratch a galvanized pail and the pail will not corrode; the zinc will be oxidized instead." | – | – | [Oxford VR Chemistry](https://vrchemistry.chem.ox.ac.uk/potential/text/corro3.htm) | Secondary |
| Tin cathodic to iron | "Under normal conditions on the outside of a can, tin is cathodic to iron"; at pores "the attack on the iron is accelerated by the presence of tin" | – | Outside of can, air/moisture | [INFLIBNET, Corrosion of Metal Packaging](https://ebooks.inflibnet.ac.in/ftp08/chapter/corrosion-of-metal-packaging-materials/) | Secondary |
| Thinner tin rusts sooner | "rusting occurring more readily the thinner the tin coating" | – | Moisture | INFLIBNET | Secondary |
| Pitting of base steel; later H₂, can swelling, perforation | – | – | Where iron stays anodic to tin | INFLIBNET | Secondary |
| Polarity reversal inside cans | Food constituents form soluble complexes with Sn²⁺, so "the tin becomes the anode, thus protecting the steel"; O₂ removed because it accelerates corrosion | – | Deaerated, acidic food | INFLIBNET | Secondary |
| Scratched tin can | "the iron will oxidize preferentially instead of the tin"; tin is like "a super-tight protective coating like paint" | – | – | [Oxford VR Chemistry](https://vrchemistry.chem.ox.ac.uk/potential/text/corro3.htm) | Secondary |
| Zn galvanizing loss by reversal | – | – | Hot (60–82 °C) oxygenated bicarbonate/nitrate water | [AGA, Polarity Reversal](https://galvanizeit.org/knowledgebase/article/polarity-reversal) | Verified primary |

The numbers in Topic 1 support the explanation. In flowing seawater, zinc (-0.98 to -1.03 V SCE) is active to steel (-0.60 to -0.72) and tin (-0.30 to -0.33) is noble to it ([ACA](https://www.corrosion.com.au/?p=9907)). The standard potentials give the same order, Zn -0.7618 < Fe -0.44 < Sn -0.13 V SHE ([Wikipedia data page](https://en.wikipedia.org/wiki/Standard_electrode_potential_(data_page))). The anode notes give Sn as -0.14 V from an unfetched textbook; use the cited -0.13. **Report-writer inference:** a scratch in tin is a textbook small-anode/large-cathode couple. The researchers found no source that states the area principle specifically for tinplate. The general principle, though, is primary-sourced from NPL: "the intensity of corrosion is increased as the area of the anodic metal is decreased" ([NPL Guide No. 5](https://www.npl.co.uk/getattachment/29dda13f-3434-4de4-9ac5-a03d4b3911aa/Corrosion-Guide-No-5.pdf?lang=en-US)). Citing both together is defensible.

### Recommended simulation values (Topic 5)

*Source record only: the model that used this recommendation was retired from the app on 24 December 2026 (see the status note at the top).*

**Recommendation:** for galvanized steel, exposed steel within **2 mm** of zinc does not rust in normal air, rising to **5 mm** in industrial-marine air and further when immersed. Beyond that, the steel rusts progressively while the zinc is consumed (AGA Bare Spots; prefer these environment-specific figures to the ≈6 mm figure). For tinplate, exposed steel at a scratch corrodes **faster than bare steel**, and the rate rises with A_tin/A_steel using the Topic 2 area model; the tin itself does not corrode (INFLIBNET; Oxford VR). An optional "sealed food can" mode, deaerated and acidic, reverses polarity so that tin protects (INFLIBNET). The researchers suggest these classroom one-liners (their own wording, not cited): "Zinc is a bodyguard: it takes the hits so the steel doesn't." "Tin is a raincoat: perfect until it rips. Then the steel underneath rusts even faster."

## 4b. Cathodic protection current demand (DNV-RP-B401)

*Source record only: the app stopped using these values when the long-term model was retired on 24 December 2026 (see the status note at the top).*

Added 15 December 2026. Read directly from **DNV-RP-B401, October 2010, amended April 2011** ([hosted copy](https://www.engr.mun.ca/~sbruneau/teaching/8751ocean/DNV%20cathode%20design.pdf), verified primary). A secondary source quoted the 1993 edition as tropical 0–30 m initial 0.150, final 0.090, mean 0.070 A/m². The 2010 edition gives the same initial and mean values but a **final value of 0.100**, not 0.090.

### Design current densities for bare steel in seawater, 0–30 m depth

The climatic region is set by surface water temperature. Mean values are used for anode life (DNV §6.3; Table 10-2).

| Region | Surface water | Initial (Table 10-1) | Final (Table 10-1) | Mean (Table 10-2) | Units |
|---|---|---|---|---|---|
| Tropical | > 20 °C | 0.150 | 0.100 | 0.070 | A/m² |
| Sub-tropical | 12–20 °C | 0.170 | 0.110 | 0.080 | A/m² |
| Temperate | 7–12 °C (Table 10-1 says 7–11) | 0.200 | 0.130 | 0.100 | A/m² |
| Arctic | < 7 °C | 0.250 | 0.170 | 0.120 | A/m² |

Other DNV current densities (verified primary):

| Item | Value | Units | Clause |
|---|---|---|---|
| Bare steel buried in seabed sediments (initial/final and mean) | 0.020 | A/m² | §6.3.8 |
| Components coated with zinc or aluminium (initial/final and mean) | 0.010 | A/m² | §6.3.11 |
| Stainless steel and non-ferrous components in a system with carbon steel | Same as bare steel (Tables 10-1 and 10-2) | – | §6.3.10 |
| Heated components | +0.001 per °C above 25 °C | A/m² | §6.3.9 |

DNV gives no figures for onshore soil or fresh water. Seabed sediments are not onshore soil.

### Coating breakdown factor for paint

DNV §6.4.1–6.4.2 defines the coating breakdown factor as **f_c = a + b·t**, where t is the coating age in years. f_c = 0 means the coating insulates completely, and f_c = 1 means it gives no current reduction. f_c is capped at 1 (§6.4.5). Damage expected during fabrication or installation is counted as **bare metal area** (§6.4.9). Table 10-4 gives default constants (verified primary):

| Category (§6.4.6) | Description | a | b (0–30 m) | b (> 30 m) |
|---|---|---|---|---|
| I | One layer of epoxy paint, min. 20 µm DFT (includes shop primers) | 0.10 | 0.10 | 0.05 |
| II | One or more marine paint layers, min. 250 µm DFT | 0.05 | 0.025 | 0.015 |
| III | Two or more marine paint layers, min. 350 µm DFT | 0.02 | 0.012 | 0.008 |

DNV calls these values "rather course but conservative engineering judgements" (§6.4.6 guidance note). Coatings applied without blast cleaning use f_c = 1 (§6.4.6).

**Recommendation:** for a simple paint system, use Category I at 0–30 m: a = 0.10, b = 0.10. f_c then reaches 1 after 9 years. Current demand on a painted surface with a scratch = density × (scratch area + coated area × f_c(t)).

## 6. Two of the five careers need no degree to start

All five roles are real and documented. Coatings inspector and CP technician have tiered, experience-based AMPP certifications with no degree requirement at entry. Marine engineer and materials scientist are degree-route jobs covered by government careers sites. Corrosion engineer has **no government career profile** under that title (BLS, NCS and Prospects all use "materials engineer"), so its description rests on an industry job-description site plus AMPP's certification ladder.

| Role | What they do | Typical qualifications / pathway | Sources | Confidence |
|---|---|---|---|---|
| **Marine engineer** | "design, develop, and evaluate the operation of marine vessels, ship machinery, and related equipment", including hulls and superstructures. In the UK they also service and repair vessels, install engines and safety systems, and maintain offshore platforms and **wind turbines**. They work in offices, shipyards, at sea or offshore, "outdoors in all weathers" | US: bachelor's in marine engineering, naval architecture or related field (some at state maritime academies); PE licence later; Coast Guard Merchant Mariner Credential may be preferred. UK: degree/foundation degree (usually 2–3 A levels incl. maths + a science), Level 3 Advanced Apprenticeship (3–4 y), or start as technician/officer in the Merchant Navy or Royal Navy | [BLS OOH](https://www.bls.gov/ooh/architecture-and-engineering/marine-engineers-and-naval-architects.htm); [NCS](https://nationalcareers.service.gov.uk/job-profiles/marine-engineer) | Verified primary |
| **Coatings inspector** | Checks that protective coatings on pipelines, bridges and storage tanks meet standards; tests adhesion and thickness. Sectors: marine, pipeline, energy transmission, transportation | "A formal degree isn't required." AMPP CIP Level 1 "Basic Coatings Inspector" (5–6 day course, no prerequisite, plus Ethics course, exam, application; valid 3 y) → CIP 2 "Certified Coatings Inspector" → CIP 3 "Senior Certified Coatings Inspector" (peer review). Role guidance runs Basic (0–24 months) → Certified (24–48 months) → Senior. Alternatives: FROSIO (80-h course, 4-h theory + 4-h practical exams; Level II ≥2 y experience; Level III +3 y), ICorr Coating/Protective Coatings Inspector Levels 1–3 | [AMPP blog](https://blogs.ampp.org/protectperform/start-your-corrosion-career); [AMPP CIP 1](https://ampp.org/cip-1); [AMPP CIP 2](https://ampp.org/events/cip-2); [AMPP CIP 3](https://ampp.org/education/education-resources/courses-by-program/coating-inspector-program/cip-peer-review); [AMPP roles](https://ampp.org/education/job-function/coatings-inspectors/coating-inspector-roles-and-responsibilities); [Kiwa FROSIO](https://www.kiwa.com/en/services/training/frosio-surface-treatment-training-course/); [ICorr](https://www.icorr.org/training-qualifications/) | Verified primary (FROSIO via training provider: secondary; FROSIO recognition **uncertain**) |
| **Cathodic protection technician** | Installs, tests and maintains electrochemical systems that control corrosion on buried pipelines, marine structures and reinforced concrete. Sectors: municipal water, transportation, energy | Training in electrical engineering, corrosion technology or materials science helps. AMPP ladder (guide only): CP1 Tester (0–24 months; basic testing), **CP2 Cathodic Protection Technician (2+ y)**, CP3 Technologist (3+ y incl. design), CP4 Specialist (6+ y). ICorr also runs a CP certification scheme (level names **uncertain**; believed to follow ISO 15257) | [AMPP blog](https://blogs.ampp.org/protectperform/start-your-corrosion-career); [AMPP CP roles](https://ampp.org/education/cathodic-protection-roles-and-responsibilities); [CP1](https://www.ampp.org/cp-tester), [CP2](https://www.ampp.org/cp-technician), [CP3](https://ampp.org/events/cp-technologist), [CP4](https://ampp.org/cp-specialist); [ICorr](https://www.icorr.org/training-qualifications/) | Verified primary (ICorr levels uncertain) |
| **Materials scientist / engineer** | Develop, process and test materials; study the structure and properties of metals, polymers and other substances; select materials; investigate failures; monitor degradation. In the UK they test resistance "to heat, corrosion or chemical attack" and use modelling/FEA | Bachelor's in materials science and engineering or related (chemistry, metallurgy, mechanical engineering, physics, polymer science); R&D often needs a master's or PhD. UK also offers HND, foundation degree, technician route, and degree apprenticeship ("Materials Process Engineer Level 7"); IOM3 and Engineering Council (IEng/CEng) | [BLS OOH](https://www.bls.gov/ooh/architecture-and-engineering/materials-engineers.htm); [Prospects](https://www.prospects.ac.uk/job-profiles/materials-engineer); [NCS](https://nationalcareers.service.gov.uk/job-profiles/materials-engineer) | Verified primary |
| **Corrosion engineer** | (Pipeline example) Assess and rank corrosion threats; design and verify CP; select coatings and check quality incl. holiday detection; monitor internal corrosion (chemistry, inhibitors, microbes); run coupons and probes; plan inline inspection ("pigging"); estimate remaining life; investigate incidents. Onshore, offshore (14/14 or 28/28 rotations) and office | Rigzone cites "AMPP/NACE CP Level 2–3" and "AMPP Corrosion Technologist or Specialist". AMPP ladder: Corrosion Technician → Corrosion Technologist (4 y experience + Ethics; no degree required; valid 3 y) → Senior Corrosion Technologist (8 y incl. 4 in responsible charge, or bachelor's + 4 y) → Corrosion Specialist ("highest certification"; needs an active PCS, CP4 or Internal Corrosion Specialist) | [Rigzone](https://www.rigzone.com/insights/job-descriptions-2/what-are-the-tasks-of-a-pipeline-corrosion-engineer-381) (secondary); [AMPP Corrosion Technician](https://ampp.org/corrosion-technician); [Technologist](https://ampp.org/corrosion-technologist); [Senior](https://ampp.org/senior-corrosion-technologist); [Specialist](https://www.ampp.org/certification/corrosion-specialist) | Tasks: secondary. Certifications: verified primary |

Pay data exist only for the two government-profiled roles. **Marine engineers:** US median **$112,230/y** (May 2025), +7% growth 2025–2035, about 500 openings a year ([BLS](https://www.bls.gov/ooh/architecture-and-engineering/marine-engineers-and-naval-architects.htm)); UK £27,000 starting, £55,000 experienced ([NCS](https://nationalcareers.service.gov.uk/job-profiles/marine-engineer)). **Materials engineers:** US median **$112,860/y** (May 2025), +8%, about 1,300 openings a year, about 23,800 US jobs ([BLS](https://www.bls.gov/ooh/architecture-and-engineering/materials-engineers.htm)); UK £28k–£32k starting, £35k–£55k experienced, £65k+ senior chartered ([Prospects](https://www.prospects.ac.uk/job-profiles/materials-engineer), "a guide only"), or £27k–£52k ([NCS](https://nationalcareers.service.gov.uk/job-profiles/materials-engineer)). No reputable Ghana or West Africa salary source was found.

Several sourced facts suit career cards. Corrosion costs the global economy "more than $2.5 trillion every year" according to AMPP ([AMPP Show Daily](https://showdaily.ampp.org/news/ampp-launches-talentforce-to-address-corrosion-industry-talent-crisis)). The Statue of Liberty's copper skin and iron frame "produced electric currents like a battery, causing corrosion" once their insulation broke down, and on NIST's advice the frame was largely replaced with stainless steel ([NIST](https://www.nist.gov/nist-time-capsule/fixed-life-nist-help/statue-liberty-still-stands-tall-thanks-science)). AMPP launched **TalentForce**, a 501(c)(3) workforce organisation, at AMPP 2026. It says these careers "often do not require a four-year degree" and offers EMERG scholarships; eligibility for non-US students is unknown ([AMPP Show Daily](https://showdaily.ampp.org/news/ampp-launches-talentforce-to-address-corrosion-industry-talent-crisis); [PGJ](https://pgjonline.com/news/2026/march/ampp-launches-talentforce-to-tackle-corrosion-workforce-shortage)). AMPP's West Asia & Africa Area lists a **Ghana Chapter** alongside chapters in Lagos, Port Harcourt, Kenya, Algeria and Egypt Central ([AMPP](https://ampp.org/membership/west-asia-africa-area)). AMPP's workforce statistics (a 1.7 million US infrastructure worker shortfall by 2031; >70% of employers reporting skills gaps) are second-hand and **unverified** against BLS and ManpowerGroup.

### Recommended card content (Topic 6)

**Recommendation:** base marine engineer and materials scientist cards on BLS/NCS/Prospects, and coatings inspector and CP technician cards on AMPP pages, flagging both as "no degree needed to start" (AMPP CIP 1; CP1 at 0 months' experience). Label the CP card **"CP2 – Cathodic Protection Technician"** so it is not confused with AMPP's separate general "Corrosion Technician" certification. For the corrosion engineer card, quote AMPP's certification names and describe tasks with Rigzone attributed as an industry source. The marine engineer card needs a corrosion link from AMPP, because neither BLS nor NCS mentions corrosion: AMPP names "marine" as a coatings-inspector sector and marine structures as something CP technicians protect ([AMPP blog](https://blogs.ampp.org/protectperform/start-your-corrosion-career)). Print salaries only from BLS (US, May 2025) and NCS/Prospects (UK), labelled by country.

## 7. Experiment 1 (Corrosion Exposure): qualitative steel-wool comparison from the cKit teacher guide

Experiment 1 is deliberately **not** modelled with the Topic 3 rate ladder: the cKit teacher guide (pp. 3–8) asks students to compare identical steel-wool samples in four liquids at two checkpoints (15–20 minutes; 24 hours) and record what they see. The simulation reproduces that guide example pattern qualitatively; it models no corrosion rate, percentage or forecast.

| Liquid (identical steel wool) | Early look (15–20 min) | Later look (24 h) |
|---|---|---|
| Water | Little visible change | Visible rust |
| Salt water | Some murkiness or small particles | Visible rust |
| Hydrogen peroxide | Little/no visible rust in the guide's example | No visible rust in the guide's example |
| Hydrogen peroxide + salt | Extensive visible reaction and disintegration in the example | Darkened/disintegrated wool |

**Modelling decisions.** (1) Checkpoint observations are gated on simulated time (early look needs ≥15 simulated minutes; later look needs 1440) and are simply unavailable before then — never degraded into numbers. (2) The peroxide+salt container is a virtual bench only: the interface gives no real-world mixing procedure. (3) Bubbles are never labelled hydrogen: peroxide can release oxygen bubbles, so the wool's darkening/disintegration — not fizz — is the corrosion evidence. (4) The explanation uses the guide's ACME model (anode, cathode, metallic pathway, electrolyte), with anode/cathode sites distributed across the one piece of wool; dissolved ions strengthen the electrolyte pathway, and oxygen is a genuine reactant, which is why conditions differ. (5) These observations reproduce the guide's example, not fixed outcomes for every real sample — concentrations and conditions vary, so no universal kinetics are claimed. The explanation's protective-choice item (fictional coastal steel fitting: reduce wetting or keep an intact barrier) is a classroom application of the same ACME reasoning, explicitly framed in-game as a simplified model rather than engineering advice.

**Four-cup comparison (branch `v1`, reviewed 24 Dec 2026 against cKit Exp. 1 pp. 3–7).** The default Exp1 bench mixes the guide's four cups (procedure p. 4: cup 1 water; cup 2 water + salt; cup 3 3% hydrogen peroxide; cup 4 3% peroxide + salt) and saves them as four ordinary trials. Peroxide mixed with water is refused as "not one of the guide's mixes". The fair-test panel repeats the guide's quantities only (50 mL per cup, ½ tablespoon of salt in cups 2 and 4, one sugar-cube-sized piece of steel wool, same look times). No percentages, temperatures or rates are shown. Three kinds of information are labelled apart: the bench drawing (the domain's picture of the guide example), "Guide example" text, and "Your note". The cup 4 cue ("bubbling, and noticeably warmer than the other cups") comes from the teacher notes, p. 5, which give no time for it; the app shows it with the 15–20-minute guide example.

Open science questions for educator review (not changed in code):
Resolved on 24 Dec 2026 (fix rounds 1 and 2):
- Cup 4 is now shown as "Hydrogen peroxide + salt", as in the guide (owner ruling; ids unchanged). Until fix round 1 the mixing model wrongly accepted water + peroxide + salt as cup 4; any water with peroxide is now "not one of the guide's mixes", because cups 3 and 4 have no added water (p. 4).
- The bench drawing now follows the guide at 15–20 minutes: cup 4's wool and liquid are rust coloured (p. 4) with oxygen bubbles (p. 5), and cup 2 shows a murky liquid with minute rust spots (p. 4). Each trait carries the guide sentence in `steelWoolView.ts`.
- The prediction asks about the required 15–20-minute look, not the optional 24 hours (prompt text only; grading unchanged).
- The ingredient notes before the prediction are neutral descriptions; "Can supply extra oxygen" and "no liquid, so no electrolyte" answered the guide's questions 3 and 6.

- A learner note at 15–20 minutes is now required for new trials, written before the guide example (owner ruling, 23 Dec; built 24 Dec as completion rules version 2). Source: cKit Exp. 1 student question 1, p. 7: "Write a paragraph summarizing your observations. Note signs of chemical reaction or change after 5 minutes and after 20 minutes", with procedure step 6 (p. 4). On both benches the guide example for a cup appears only after the learner writes that cup's 15–20-minute note (or chooses "I could not tell") and presses "Show the guide example", which locks the note (observe before reveal); until then the trial cannot move on, reach the explanation or pass the 15–20-minute look; the drawing is the observation and stays. Work recorded before the change keeps the old rule (no stamp, see `docs/experiment-domain.md`), so no completed record went back to in progress. No value was added or changed.

Still open:
- None for the 15–20-minute note. The "I could not tell" button still fills every blank cup at once (owner item, unchanged); it shows no guide example by itself.

**Break the ACME (optional practice, adapted from the team's ampp_v2 prototype).** These are made-up practice cases. They are not observations, not official AMPP material and not yet reviewed by an educator (issue #38); the activity says so on screen, saves nothing and never changes completion. Correction made on 24 Dec 2026: in the "steel wool in salty peroxide" case the wool must stay under the liquid, and the peroxide breaks down into water and oxygen in the cup (teacher notes p. 5). So "Take out the oxygen" and "Drying pack" no longer count as working there; their feedback now says why. Still to review: zinc coat explained as sacrificial protection (the Exp1 guide's question 14 frames galvanising as keeping the electrolyte off), and a barrier coating counted as working on an iron pipe joined to copper (a flawed coating on the anode side can focus attack at the flaws; the feedback says it works only while intact).

## 8. Experiment 4 (Poly Coat): soda-can aluminium across six environments

Experiment 4 is modelled qualitatively from the cKit teacher guide (pp. 23–28; proposal §6 table) — no dissolution rates, concentrations or mass losses. Representative bare-aluminium outcomes: water — little detectable reaction; cola/vinegar — slow, subtle change; strong acid — vigorous bubbling reaction and possible heat; strong base — same; copper sulfate + salt — reaction with copper deposited on the surface. With the polymer liner in place, mild environments show little detectable reaction (the barrier separates metal from liquid), while the strong acid/base trials can react vigorously and leave the polymer liner behind.

**Modelling decisions.** (1) Two sample states are compared like-for-like: lined (as supplied) versus bare (liner removed control). (2) Passivation is taught as aluminium's own natural oxide film, distinct from the applied polymer liner; cola/vinegar disturb the film slowly, strong acid/base break through vigorously from both sides (amphoteric behaviour), evolving hydrogen. (3) The reddish coating in copper sulfate is deposited **copper**, never rust — the sample contains no iron. (4) Copper sulfate + salt reacting despite being neither strong acid nor strong base is used to warn against "pH strength decides everything". (5) Strong-environment trials are virtual observations only: no concentrations, quantities or handling/mixing procedure appear anywhere, and hydrogen/heat are interpretation points in the assessment, not a reenactment. (6) The fictional-panel application (intact barrier + maintenance) is framed as the classroom model, not a coating specification. The scratched-liner (damaged) sample and the fictional panel-inspection strip are labelled model extensions for barrier-break transfer — explicitly separated in the app from guide observations, qualitative only, with no structural safety claim.

## 9. Experiment 2 (Mr. Copper and Miss Sulfate): qualitative copper-displacement trials from the cKit teacher guide

Experiment 2 is modelled qualitatively from the cKit teacher guide (pp. 9–16; proposal §6 table) — six metal specimens (Mg, Al, Zn, Fe, Sn, Pb) in blue copper sulfate solution, with the guide's example observations per metal: Mg — rapid reaction, reddish copper deposit and bubbles; Al — delayed start behind its natural oxide film, then reaction with copper deposited and the blue colour fading; Zn — dark/red copper deposit; Fe — reddish copper deposit (deposited copper, not rust); Sn — slower, subtle change with the solution turning cloudy; Pb — little visible change within the guide interval. The guide's classroom activity order for this solution is Mg → Al → Zn → Fe → Sn → Pb → Cu (copper last, the no-displacement reference).

**Modelling decisions.** (1) Exactly one observation code per specimen (`mg-rapid-deposit-bubbles`, `al-delayed-deposit-fade`, `zn-dark-red-deposit`, `fe-red-copper-deposit`, `sn-slow-cloudy`, `pb-little-change`), so recorded trials attribute unambiguously to their metal on the bench; prediction grading stays in the guide's three outcome categories (deposit / slow / nothing). (2) Intrinsic activity, observed rate and passivation are taught as three separate things: the order ranks tendency to react in this solution; what learners see first also depends on the surface — aluminium's oxide film delays its visible start (passivation) without moving it down the order, and tin/lead just above copper show slow/subtle and little-visible-in-the-interval results respectively, which are rate statements, not places below copper. (3) The reddish coating on iron is deposited **copper** (the specimen dissolves beneath it), explicitly not rust; the fading blue is read as dissolved copper ions leaving the solution to become that deposit. (4) Oxidation (specimen loses electrons, dissolves as ions) and reduction (copper ions gain electrons, deposit as metal) are explained qualitatively — no half-equations, moles or quantities. The foundry game adds five balanced equations as text (iron with copper sulfate and four yes/no cards) from "Developing the Activity Series" (ASM International, hosted by CRISP: https://crisp.southernct.edu/wp-content/uploads/2016/09/Activity-Series-of-Metal-Guide.pdf), the lesson that shares the dance story; its zinc and lead sulfate answer says "silver" where it means lead, corrected here. (5) This copper-sulfate classroom order is **not** the seawater galvanic series of §1: the liquid, the purpose and aluminium's/steel's places differ (aluminium alloys vary in seawater), and the assessment includes an explicit item refusing to derive boat anode choices from this beaker order. (6) Virtual bench only: copper sulfate solution is a fixed simulation condition with no concentration, quantity or preparation procedure anywhere in the app (the physical analogue belongs to a school risk assessment — see the lesson plan's supervised-lab note). "How fast" remains qualitative words (rapid/delayed/slow/little): no times, rates or mass changes are modelled. (7) The specialist bench draws only recorded domain codes: deposits are patterned copper (diagonal hatch; cross-hatch for zinc's dark coat) with text chips and a legend — never colour alone, and never rust flecks, since iron's reddish coat is deposited copper. Aluminium's own oxide film is drawn as a striped band over the specimen (intact before its trial, breached in its recorded delayed-start outcome) and explained in an optional cross-section schematic; the electron handover (oxidation/reduction) is an optional static labelled diagram in the CorrosionCellDiagram pattern. A comparison strip reads the activity order from the definition's own sequence item and tags each metal with its recorded outcome. The schematics are teaching aids following the guide; educator review of them remains requested (issue #38), not received.

## 10. Experiment 6 (Silver Pennies): externally driven zinc plating from the cKit teacher guide

Experiment 6 is modelled qualitatively from the cKit teacher guide (pp. 33–38; proposal §6): a copper penny and a zinc electrode in electrolyte, driven by an external battery. With the correct polarity — zinc connected to the positive terminal as the anode and the penny to the negative terminal as the cathode — a silver-coloured zinc coating forms on the penny and hydrogen bubbles may occur. Reversing the polarity prevents the intended coating on the penny, and prolonged plating can look duller in the guide example.

**Modelling decisions.** (1) The penny, zinc electrode, electrolyte and external battery are fixed parts of the virtual guide setup; the learner chooses only the circuit arrangement (correct / reversed / no power / incomplete) and the powered duration. The app gives no electrolyte composition, concentration, quantity, current or real battery/chemical assembly recipe. (2) The chemistry taught is externally driven electrolysis: zinc is oxidised at the anode (Zn → Zn²⁺ + 2e⁻ in words: zinc atoms lose electrons and enter the electrolyte as ions), electrons move through the external wires, and zinc ions are reduced at the penny cathode (Zn²⁺ gains electrons and deposits as zinc metal). This is explicitly contrasted with spontaneous galvanic action (Exp3), where no external source drives the cell. (3) “Silver” describes the coating’s colour only: the deposited layer is zinc metal and the bulk penny underneath remains copper — the assessment attacks the “penny became silver” and “silver ions deposited” misconceptions directly. (4) Controls are first-class evidence, not failure states: reversed polarity (penny becomes the anode, so it is no longer the deposition cathode), no power (no external drive) and an incomplete circuit each prevent the intended coating on the penny; the model claims only that prevention, not detailed side reactions. (5) Duration is a virtual comparison condition recorded in simulated minutes and grouped into app-chosen bands (none / brief / standard / prolonged). The guide supports the qualitative prolonged-can-look-duller observation; the bands are **not** guide times, rates or thickness measurements, and no duration-to-thickness conversion is modelled or implied. (6) Hydrogen bubbles are worded “may occur” and are never used as proof of coating identity or thickness. (7) The specialist bench draws only recorded codes: bright zinc is a hatched silver-coloured layer and the prolonged look is speckled/duller, always captioned as zinc over copper; lead/polarity labels and the optional static plating diagram carry the same information in text. (8) No stray-current extension is included in this official core lab — it is deferred rather than mixed, unsourced, into the guide-verified comparisons. (9) Close-up tactile presentation: learners place the labelled positive/negative leads on the zinc or penny (radio targets, a source toggle, or tapping a keyboard-focusable electrode), and that placement maps deterministically onto the same four circuit arrangements — reversed, no-power and incomplete placements give announced invalid-arrangement feedback and the identical uncoated-penny outcomes. The penny close-up draws coverage/finish texture only from the recorded appearance band (brief = patchy bright zinc; standard/prolonged = broad bright/duller zinc) over a visible copper rim; coverage is a visual cue, never a measured area or thickness. The bench is the flat 2D equivalent by design and reports through the shared render-quality decision, so forced-2D/no-WebGL rendering shows the same recorded outcome; the optional atomic-level schematic (anode oxidation, Zn²⁺ in electrolyte, electrons in wires only, cathode deposition) is its static 2D equivalent. Educator review of the schematics, wording and duration-band framing remains requested (issue #38), not received.

## 11. Experiment 5 (Quick Silver): electrochemical tarnish reversal from the cKit teacher guide

Experiment 5 is modelled qualitatively from the cKit teacher guide (pp. 29–32; proposal §6): a tarnished silver item is brought into contact with aluminium in a warm electrolyte. The dark tarnish — mainly silver sulfide — becomes much less visible and the silver looks brighter, while the aluminium can darken. No external battery is involved: the aluminium–silver pairing in the electrolyte is the electrochemical source (contrast Exp6 driven plating).

**Modelling decisions.** (1) The tarnished silver item, aluminium contact and warm virtual electrolyte are fixed parts of the guide setup; the learner chooses only the arrangement and the virtual soak. The app gives no electrolyte composition, concentration, quantity or temperature value, no preparation recipe and — although the physical guide mentions an odour — no smell prompt anywhere. (2) The guide comparison is contact versus the **noncontact control** (aluminium in the same electrolyte but not touching): same bath, broken electron path, tarnish stays. The dry touching pair (touching, no electrolyte) is an explicitly labelled validity control showing the electrolyte's role (proposal §6: a connected path and electrolyte allow the processes); its stays-tarnished outcome is the logical negation, not a separate guide observation. (3) The chemistry taught is paired surface change, age-appropriately worded: aluminium atoms lose electrons (**oxidation**, foil can darken); electrons travel through the touching metals while ions carry charge through the electrolyte; the silver compound gains electrons at the silver surface (**reduction**) and changes back to silver metal, so the dark tarnish becomes less visible. This is explicitly distinguished from abrasion/polishing, from removal of bulk silver, from warmth alone and from depositing new silver (contrast Exp6). (4) Time and finish are qualitative: no kinetics, temperature coefficient, timescale or measured brightness is sourced or modelled; virtual soak presets are app comparison checkpoints, and longer soaks change no outcome code. (5) The specialist bench draws only recorded codes: the tarnish is a small dark speckled mask of patches on the silver item (faint handle speckle; the base silver fill never changes — a recorded contact outcome fades the mask to faint traces and adds one soft sheen streak, i.e. limited reflectance/texture cues rather than a new item or a measured finish), bright-to-darkened aluminium foil as a distinct overlay, contact/noncontact/dry scene states with the electron path marked only at a complete touching seam, close-up surface swatches, an explicit contact-versus-control comparison drawn from the latest recorded trials, and an optional atomic-level 2D diagram; all information is also carried in text. (6) The safety framing is deliberate: virtual bench only, no cleaning recipe, and valuable, antique or mixed-material objects need professional conservation assessment — the lab must not be read as universal cleaning advice. Educator review of the schematics, wording and control framing remains requested (issue #38), not received.

## Gaps and items to confirm with AMPP's experts

| # | Item | Why it matters | Suggested resolution |
|---|---|---|---|
| 1 | **Real cKit cell voltages** (Mg, Al, Zn, Sn, Pb, Cu, steel pairs in the kit's electrolyte); the brief's Zn–Cu "~0.8–1.0 V" is unverified | No source reports measured Zn–Cu voltage in NaCl, and the galvanic-series, EMF and lemon-cell numbers all disagree | Bench-measure with the actual cKit, or ask AMPP for its expected values; store measured ranges |
| 2 | ASTM G82 Fig. 1 bar values | ACA values are second-hand, with unlabelled columns and no attribution | Read the original figure (ASTM G82, LaQue *Marine Corrosion* 1975, Fontana, Jones or Revie/Uhlig) |
| 3 | **Lead vs copper and lead vs tin order** | ACA puts Pb noble to Cu and Sn; ASTM Fig. 2, KFUPM and the anodic index disagree | Confirm against the original Fig. 1; until then, avoid Pb–Cu and Sn–Pb as featured pairs |
| 4 | G82 temperature range: 5–30 °C (extracted) vs "10–27 °C" (brief) | Data-file comment accuracy | Check the LaQue original |
| 5 | MIL-STD-889 attribution of the anodic index | Engineers Edge cites no standard | Retrieve MIL-STD-889 |
| 6 | Aluminium representation | ~0.4–0.45 V spread by alloy; classroom strips are film-covered | Ask AMPP which Al grade the cKit uses |
| 7 | Area-ratio worked example and INCO rivet experiment | No citable current-density example; rivet study details unverified | Jones Ch. 6; Fontana Ch. 3; Mansfeld papers |
| 8 | Seawater immersion "0.1–0.13 mm/y" figure; ISO 9224 long-term atmospheric rates | Unverified; first-year vs long-term mismatch in the ladder | Uhlig/Revie; ISO 9224; DNV-OS-C101 splash allowances |
| 9 | O₂, NaCl-concentration (~3% peak) and temperature (~80 °C open-system peak) curves | Currently modelling assumptions only | *Uhlig's Corrosion Handbook* / Revie & Uhlig |
| 10 | Fresh water vs seawater rate disagreement | Total Materia "similar" vs EN 1993-5 ≈2.5× | Ask AMPP experts which framing to teach |
| 11 | Al-Zn-In at -1.10 to -1.15 V Ag/AgCl; Mg capacity in A·h/kg | Exam-prep only; no primary standard for Mg | NACE SP0387/SP0492, ISO 15589 (paywalled); manufacturer datasheets |
| 12 | Al anode efficiency (75% vs 85–90%) | Two secondary sources disagree | AMPP CP course material |
| 13 | Zn temperature limit in seawater (~50 °C claimed) | Unverified | DNV/NACE standards |
| 14 | AGA zinc protection distance (2/5 mm vs 1/4 inch) | Direct conflict within one organisation | Ask AGA or AMPP; default to 2/5 mm |
| 15 | Passive-film and chloride-complexing explanations for Al, Cu, Sn, Pb | Currently researcher reasoning only | Jones or Fontana Ch. 3 |
| 16 | Careers: FROSIO recognition, ICorr CP level names, CIP 2 experience requirement, EMERG eligibility, Ghana-specific employers, training and salaries | Card accuracy for Ghanaian students | AMPP Ghana Chapter; talentforce.org |

## Conclusion

The data set is strong on *direction* and weak on *magnitude*. Every qualitative rule Rust Coast teaches rests on primary or reputable secondary sources: which metal corrodes, why area matters, why zinc protects and tin betrays, and why magnesium burns out fastest. The absolute numbers sit at different levels of reliability: a second-hand galvanic table, design allowances that average out decades, and anode figures spread across three reference electrodes. The simulation should therefore present rates and voltages as ranges and explain the reasons behind them, so the game models how things behave without claiming the precision of a measurement.

The cheapest large improvement is empirical. A half-hour of multimeter readings on the physical cKit would replace the least defensible numbers in this document, the classroom cell voltages, with measured ones from the exact electrolyte students will use. It would also give AMPP's experts a concrete basis for settling the lead–copper and aluminium questions.

## Experiment 3 electrical bay game (29 Dec 2026)

- Voltages: `simulation.fruitCellGuideV` (cKit Lab 3 sample data), read through the lab, never copied into the game text.
- Oranges in series: cKit Lab 3 extension 1 (two oranges about double, three about triple). The game adds ideal cells and says real readings differ.
- LED: cKit Lab 3 extension 2 (needs voltage and current, works one way round). The beacon's 5 V minimum is a game rule, not a device value.
- Statue of Liberty: iron frame, copper skin, failed barrier, stainless steel replacement in the 1980s (cKit Lab 3; NIST restoration account).
- USS Independence (LCS 2): aluminium corrosion where it met steel, within about a year. The game names no company or person as at fault.

## Experiment 4 market game (29 Dec 2026)

- What each liquid does to the coated and bare halves: the lab's own `polycoat-reaction` observations, never written again in the game.
- Salt with copper sulfate: the Royal Society of Chemistry classroom experiment "The reaction of aluminium and copper(II) sulfate" adds sodium chloride to disrupt the oxide layer (https://edu.rsc.org/experiments/the-reaction-of-aluminium-and-copperii-sulfate/439.article). The exact chemistry of how chloride does this is still discussed, so the game says only that it breaks through the film.
- Exposing the can liner: ASM Foundation Materials Discovery curriculum (sand while unopened, then open, empty and rinse). The game shows no amounts or strengths and says never to try it.
- The liner is drawn limp and held by the can top; the time is speeded up and labelled.

## Experiment 5 studio game (29 Dec 2026)

- Which spoon brightens: the lab's own `reversal` channel (contact, not touching, dry), never written again in the game.
- Contact is needed to complete the circuit: UC Davis demonstration, Chemistry LibreTexts, "Cleaning Silverware: Electrochemical Reaction".
- Dark silver makes signals noisy, seen on stored satellites: The Aerospace Corporation report on silver sulfide growth during satellite storage (DTIC ADA196217).
- Why the plate is scrap: NASA guidance on silver-coated copper wire rules out aqueous cleaning (NTRS 20100009723). The game says a specialist must decide for real parts. That source is about wire; the wider caution is a teaching choice.
- No recipe, amount, temperature or smell is given, as decided for the lab.

## Experiment 6 plating floor game (29 Dec 2026)

- What forms on the penny, and when it looks duller: the lab's own `plating` and `penny-appearance` channels, never written again in the game.
- Clean, oil-free metal: Flinn Scientific, "Turning Copper Pennies into Silver and Gold", publication 10991 (skin oils may interfere with zinc plating).
- The penny must not touch the zinc: University of Utah "Zinc Plated Penny" lesson plan, and Chemistry LibreTexts, UC Davis "Coin (Penny) Colors/Electroplating". Touching metals can plate with no battery, so contact would spoil the no-power test.
- Stray current: metal is lost where current leaves the pipe. Corrosionpedia, "Electric Transportation Systems and Stray Current Corrosion"; Energies 18(21) 5570 (2025) on DC railways and buried pipelines. A return wire for the current ("pipe drainage") is described in NBS Technologic Paper 52.
- Zinc plated on silver, and the wire held above the ring, come from the team's brief. They are bonus illustrations outside the lab's evidence, not taken from a measured experiment.
- No recipe, strength, amount or thickness is given. "Power off first" is explained by hydrogen, which can burn.

## Summer ending: ten jobs (29 Dec 2026)

Job titles come from the team's epilogue brief. Each "what they do" is a short summary in our own words of:

- Ships (hull, marine electrical): US Bureau of Labor Statistics (BLS), marine engineers and naval architects (https://www.bls.gov/ooh/architecture-and-engineering/marine-engineers-and-naval-architects.htm): hull design, ship machinery, power supply. Corrosion planning: see §6, corrosion engineer.
- Materials; cathodic protection: the career sources already in §6.
- Packaging inspector: BLS, quality control inspectors (https://www.bls.gov/ooh/production/quality-control-inspectors.htm): check products against standards and remove those that fail; usually trained on the job.
- Aerospace finishing and electroplating: My Next Move, plating machine operators (https://mynextmove.org/vets/profile/summary/51-4193.00) and Vault, electroplating workers (https://vault.com/professions/electroplating-workers/requirements), which lists an aerospace finisher certificate.
- Automotive coatings: Products Finishing, "Corrosion Testing of Automotive Coatings" (https://www.pfonline.com/articles/scratching-the-surface-on-corrosion-testing-of-automotive-coatings), salt spray tests.
- Battery engineer: The Faraday Institution career portfolio (https://www.faraday.ac.uk/career-development/career-portfolio-engineer/).
- Circuit board plating: occupationalinfo.org, "Plater, Printed Circuit Board Panels" (https://occupationalinfo.org/50/500684026.html).
- Left out of the brief because the games do not show them: chrome, electroforming, gold contacts, shelf-life tests and rechargeable cells. The brief's link from Experiment 5 to cathodic protection was removed.
