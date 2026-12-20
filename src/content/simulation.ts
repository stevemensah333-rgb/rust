import type { SimulationValues } from './types'

// Simulation values. Every number comes from docs/science-sources.md, and its
// `source` names the confidence label (verified primary, secondary or derived)
// and the URL. Values marked Unverified in that document are never used here.
// A value with no source is a PLACEHOLDER: `placeholder: true` and a source that
// starts with "PLACEHOLDER:". src/content/simulation.test.ts checks all of this.
//
// Reference electrode: all potentials are V vs SCE. Ag/AgCl/seawater readings
// are treated as SCE, as DNV-RP-B401 §6.1.5 does ("virtually equivalent").
//
// Environment rates are measured on carbon steel. The engine applies the same
// environment factor to every metal: a modelling assumption, not a measurement.

const ACA = 'https://www.corrosion.com.au/?p=9907'
const G82 =
  'https://softbank.iust.ac.ir/Railway/Codes/ASTM-standard/ASTM_2004_Standards/ASTM%202004%20PART%20IA/ASTM%202004%20Volume%2003.02%20Wear%20and%20Erosion_%20Metal%20Corrosion/G%2082%20-%2098%20%20_RZGYLTK4.pdf'
const KFUPM_SERIES = 'https://faculty.kfupm.edu.sa/ME/hussaini/Corrosion%20Engineering/04.03.03.htm'
const KFUPM_ANODES = 'https://faculty.kfupm.edu.sa/ME/hussaini/Corrosion%20Engineering/05.03.02.htm'
const ENGINEERS_EDGE = 'https://www.engineersedge.com/galvanic_capatability.htm'
const NPL =
  'https://www.npl.co.uk/getattachment/29dda13f-3434-4de4-9ac5-a03d4b3911aa/Corrosion-Guide-No-5.pdf?lang=en-US'
const TOTAL_MATERIA = 'https://www.totalmateria.com/articles/galvanic-corrosion'
const ISO_9223 = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8467660/table/materials-14-05219-t001'
const EN_1993_5 = 'https://sheetpiling.arcelormittal.com/durability'
const DOE = 'https://nuclearpowertraining.tpub.com/h1015v1/css/Factors-Affecting-General-Corrosion-Rate-115.htm'
const AGA_TFM = 'https://galvanizeit.org/uploads/publications/Galvanized_Steel_Time_to_First_Maintenance.pdf'
const AGA_BARE_SPOTS = 'https://galvanizeit.org/knowledgebase/article/cathodic-protection-on-bare-spots-of-galvanized-steel'
const DNV = 'https://www.engr.mun.ca/~sbruneau/teaching/8751ocean/DNV%20cathode%20design.pdf'
const FARWEST = 'https://www.farwestcorrosion.com/fw/downloads/mag-anode.pdf'
const WIKI_ANODE = 'https://en.wikipedia.org/wiki/Galvanic_anode'
const EXAM_PREP =
  'https://open-exam-prep.com/study-guides/ampp-cp-1-tester/principles-of-cp/sacrificial-anode-materials'
const MICHELS_POWELL = 'https://www.copper.org/applications/marine/cuni/pdf/splash_zone_michels_powell.pdf'

/** A value read directly from DNV-RP-B401 (October 2010, amended April 2011). */
const dnv = (value: number, unit: string, where: string) => ({
  value,
  unit,
  source: `Verified primary: DNV-RP-B401 (2010, amended 2011) ${where} ${DNV}`,
  placeholder: false,
})

const series = (low: number, high: number) => ({
  low,
  high,
  unit: 'V vs SCE',
  // Secondary: ACA reproducing the flowing-seawater galvanic series (original believed to be LaQue/ASTM G82 Fig. 1).
  source: `Secondary: ACA flowing-seawater galvanic series, V vs SCE ${ACA}`,
  placeholder: false,
})

export const fruitGuideV = (value: number, pair: string) => ({
  value,
  unit: 'V',
  source: `Secondary: cKit Experiment 3 teacher-guide example potential difference for ${pair} in fruit juice (proposal §6 table); the metal order agrees with the ACA galvanic series https://www.corrosion.com.au/?p=9907`,
  placeholder: false,
})

const DISPUTED = `Secondary: ACA puts Pb noble to Cu and Sn, and Sn/Cu ranges overlap; ASTM G82 Fig. 2 (verified primary for order), KFUPM and the anodic index disagree ${ACA} ${G82} ${KFUPM_SERIES} ${ENGINEERS_EDGE}`

const UNSOURCED_RATE = {
  value: 1,
  unit: 'µm/y',
  source: 'PLACEHOLDER: no dry-air rate for this metal in science-sources.md; set equal to carbon steel',
  placeholder: true,
}

const PROTECTED_WIDTH_AIR = {
  value: 2,
  unit: 'mm',
  // Verified primary: AGA, urban atmosphere. Immersion protects further but no number is given, so 2 mm is a floor.
  source: `Verified primary: AGA Bare Spots, fully protected bare width in urban atmosphere; used as a floor where no figure exists ${AGA_BARE_SPOTS}`,
  placeholder: false,
}

const PROTECTED_WIDTH_MARINE = {
  value: 5,
  unit: 'mm',
  // Verified primary: AGA, industrial-marine climate (one study).
  source: `Verified primary: AGA Bare Spots, fully protected bare width in industrial-marine climate ${AGA_BARE_SPOTS}`,
  placeholder: false,
}

export const simulation: SimulationValues = {
  // Midpoints are a researcher calculation (science-sources §1 recommendation).
  potentialsV: {
    Mg: series(-1.63, -1.6),
    Zn: series(-1.03, -0.98),
    Al: series(-1.0, -0.76), // "typical Al alloy": ACA has one aluminium-alloy row, no pure Al
    Fe: series(-0.72, -0.6), // mild steel, cast iron
    Cu: series(-0.37, -0.3),
    Sn: series(-0.33, -0.3),
    Pb: series(-0.25, -0.19),
  },

  // cKit Experiment 3 guide values (proposal §6 table, teacher guide pp. 17–22):
  // illustrative potential differences of each sample paired with copper in
  // fruit juice. Guide examples for the classroom cell — not standard
  // electrode potentials, seawater-series values, or device measurements.
  fruitCellGuideV: {
    Mg: fruitGuideV(1.8, 'Mg–Cu'),
    Al: fruitGuideV(0.92, 'Al–Cu'),
    Zn: fruitGuideV(0.82, 'Zn–Cu'),
    Fe: fruitGuideV(0.55, 'Fe–Cu'),
    Sn: fruitGuideV(0.4, 'Sn–Cu'),
    Pb: fruitGuideV(0.28, 'Pb–Cu'),
  },

  // Sources disagree on the order of Sn, Pb and Cu (science-sources §1 and gap #3).
  unconfirmedPairs: [
    { applies: ['Sn', 'Pb'], source: DISPUTED },
    { applies: ['Sn', 'Cu'], source: DISPUTED },
    { applies: ['Pb', 'Cu'], source: DISPUTED },
  ],

  voltmeterJitterV: {
    value: 0.01,
    unit: 'V',
    source: 'PLACEHOLDER: display jitter only; science-sources §1 says to show readings as a range ("measured values vary")',
    placeholder: true,
  },

  galvanicThresholdV: {
    value: 0.05,
    unit: 'V',
    // Verified primary: bimetallic corrosion has occurred at a 50 mV difference.
    source: `Verified primary: NPL Guide No. 5 §3.1, smallest problem potential difference ${NPL}`,
    placeholder: false,
  },
  galvanicFullEffectV: {
    value: 0.15,
    unit: 'V',
    // Derived (modelling choice): Engineers Edge gives 0.15 V as a compatibility limit on its
    // anodic-index scale (not directly comparable to SCE); the model uses it as the point where
    // the galvanic effect reaches full strength.
    source: `Derived (researcher modelling choice): full-strength point set at the Engineers Edge 0.15 V harsh/salt-environment compatibility limit (secondary; anodic-index scale, not SCE) ${ENGINEERS_EDGE}`,
    placeholder: false,
  },
  areaRatioExponent: {
    value: 0.5,
    unit: '',
    // Derived: 1 + ratio^0.5 gives exactly 2× at 1:1 and 3× at 4:1.
    source: `Derived (researcher calculation): fitted to NPL Guide No. 5 §5.6, about 2× at 1:1 and 3× at 4:1 (verified primary) ${NPL}`,
    placeholder: false,
  },
  maxAreaRatio: {
    value: 100,
    unit: 'cathode:anode',
    source: `PLACEHOLDER: modelling cap; cited studies reach 100:1 (Total Materia, secondary) ${TOTAL_MATERIA}`,
    placeholder: true,
  },

  dryAirRateUmPerYear: {
    // Secondary: ISO 9223 C1 (dry indoor), first year, low-carbon steel ≤1.3 µm; recommendation ≈1.
    Fe: {
      value: 1,
      unit: 'µm/y',
      source: `Secondary: ISO 9223 C1 carbon steel via Materials 14:5219 Table 1 ${ISO_9223}`,
      placeholder: false,
    },
    // Secondary: same table, zinc C1 ≤0.1 µm first year (science-sources.md §3). This is an upper
    // bound. The engine scales it by the steel environment ladder, which makes zinc 0.1× steel
    // everywhere. That ratio is a modelling assumption: the same table gives zinc CX 8.4–25 µm against
    // steel CX 200–700 µm (≈0.04×), so in severe marine air the model wears zinc out early.
    Zn: {
      value: 0.1,
      unit: 'µm/y',
      source: `Secondary: ISO 9223 C1 zinc via Materials 14:5219 Table 1 ${ISO_9223}`,
      placeholder: false,
    },
    Mg: UNSOURCED_RATE,
    Al: UNSOURCED_RATE,
    Sn: UNSOURCED_RATE,
    Pb: UNSOURCED_RATE,
    Cu: UNSOURCED_RATE,
  },

  environmentRateUmPerYear: {
    // Secondary: ISO 9223 C1.
    dryAir: { value: 1, unit: 'µm/y', source: `Secondary: ISO 9223 C1 via Materials 14:5219 ${ISO_9223}`, placeholder: false },
    // Derived: EN 1993-5 undisturbed soil, 1.20 mm over 100 y.
    soil: {
      value: 12,
      unit: 'µm/y',
      source: `Derived (researcher calculation): EN 1993-5 undisturbed soil 1.20 mm / 100 y via ArcelorMittal (secondary) ${EN_1993_5}`,
      placeholder: false,
    },
    // Derived: EN 1993-5 ladder, science-sources §3 recommendation.
    freshWater: {
      low: 20,
      high: 30,
      unit: 'µm/y',
      source: `Derived (researcher calculation): EN 1993-5 fresh water via ArcelorMittal (secondary) ${EN_1993_5}`,
      placeholder: false,
    },
    seawater: {
      low: 35,
      high: 50,
      unit: 'µm/y',
      source: `Derived (researcher calculation): EN 1993-5 seawater immersion via ArcelorMittal (secondary) ${EN_1993_5}`,
      placeholder: false,
    },
    splash: {
      low: 75,
      high: 110,
      unit: 'µm/y',
      source: `Derived (researcher calculation): EN 1993-5 seawater splash zone via ArcelorMittal (secondary) ${EN_1993_5}`,
      placeholder: false,
    },
  },

  temperature: {
    // Derived: factor 2^((T − 25)/20), a modelling choice inside the DOE 11–28 °C doubling range.
    referenceC: {
      value: 25,
      unit: '°C',
      source: `Derived (researcher modelling choice): reference temperature for the doubling rule, DOE Handbook via tpub (secondary) ${DOE}`,
      placeholder: false,
    },
    doublingC: {
      value: 20,
      unit: '°C',
      source: `Derived (researcher modelling choice): rate doubles per 20 °C, inside DOE's 11–28 °C (secondary) ${DOE}`,
      placeholder: false,
    },
    // Verified primary: the galvanic series was measured at 5–30 °C, so the model is only valid there.
    minC: { value: 5, unit: '°C', source: `Verified primary: ASTM G82 Fig. 1 caption, 5–30 °C ${G82}`, placeholder: false },
    maxC: { value: 30, unit: '°C', source: `Verified primary: ASTM G82 Fig. 1 caption, 5–30 °C ${G82}`, placeholder: false },
  },

  // Verified primary: in dry air there is no electrolyte, so no galvanic current (science-sources §2).
  noElectrolyteIn: {
    applies: ['dryAir'],
    source: `Verified primary: NPL Guide No. 5 §3.4, corrosion needs an electrolyte; §2 recommendation ${NPL}`,
  },

  zincCoatingThicknessUm: {
    value: 100,
    unit: 'µm',
    // Verified primary: typical hot-dip galvanizing 100–125 µm; TFM reference thickness 3.9 mils (100 µm).
    source: `Verified primary: AGA Time to First Maintenance, 3.9 mils (100 µm) ${AGA_TFM}`,
    placeholder: false,
  },

  zincProtectedWidthMm: {
    // Not used in dry air: with no electrolyte there is no galvanic protection (noElectrolyteIn).
    dryAir: PROTECTED_WIDTH_AIR,
    soil: PROTECTED_WIDTH_AIR,
    freshWater: PROTECTED_WIDTH_AIR,
    seawater: PROTECTED_WIDTH_MARINE,
    splash: PROTECTED_WIDTH_MARINE,
  },

  steelProtectionPotentialV: {
    value: -0.8,
    unit: 'V vs SCE',
    // Verified primary: DNV design protective potential, Ag/AgCl/seawater (≈ SCE).
    source: `Verified primary: DNV-RP-B401 design protective potential for carbon steel ${DNV}`,
    placeholder: false,
  },

  anodes: {
    Zn: {
      // Verified primary: DNV Table 10-6, closed-circuit design values in seawater.
      potentialV: { value: -1.0, unit: 'V vs SCE', source: `Verified primary: DNV-RP-B401 Table 10-6, Zn anode ${DNV}`, placeholder: false },
      capacityAhPerKg: { value: 780, unit: 'A·h/kg', source: `Verified primary: DNV-RP-B401 Table 10-6, Zn in seawater ${DNV}`, placeholder: false },
    },
    Al: {
      // Verified primary: DNV Table 10-6, Al-Zn-In anode alloy (not the structural Al above).
      potentialV: { value: -1.05, unit: 'V vs SCE', source: `Verified primary: DNV-RP-B401 Table 10-6, Al-Zn-In anode ${DNV}`, placeholder: false },
      capacityAhPerKg: { value: 2000, unit: 'A·h/kg', source: `Verified primary: DNV-RP-B401 Table 10-6, Al-based in seawater ${DNV}`, placeholder: false },
    },
    Mg: {
      // Verified primary (manufacturer): Farwest Mg anode open circuit -1.70 V SCE.
      potentialV: { value: -1.7, unit: 'V vs SCE', source: `Verified primary: Farwest Corrosion Mg anode open-circuit potential ${FARWEST}`, placeholder: false },
      // Derived: 500 A·h/lb (Farwest, KFUPM) × 2.2046 lb/kg ≈ 1,100 A·h/kg.
      capacityAhPerKg: {
        value: 1100,
        unit: 'A·h/kg',
        source: `Derived (researcher calculation): 500 A·h/lb from Farwest (verified primary) and KFUPM (secondary) ${FARWEST} ${KFUPM_ANODES}`,
        placeholder: false,
      },
    },
  },

  anodeUtilisation: {
    value: 0.85,
    unit: '',
    // Verified primary: DNV Table 10-8 utilisation factors 0.80–0.90; 0.85 for long flush / short slender stand-off.
    source: `Verified primary: DNV-RP-B401 Table 10-8 utilisation factor ${DNV}`,
    placeholder: false,
  },

  // Secondary: aluminium passivates below ~1,446 ppm chloride and is "not suitable for typical soils".
  anodePassivatesIn: [
    {
      applies: { metal: 'Al', environments: ['freshWater', 'soil'] },
      source: `Secondary: Wikipedia Galvanic anode (citing de Rincon et al., NACE 2010) and open-exam-prep ${WIKI_ANODE} ${EXAM_PREP}`,
    },
  ],

  // Secondary: CP does not work in the splash zone (steel not continuously in electrolyte); none in dry air.
  noCathodicProtectionIn: {
    applies: ['splash', 'dryAir'],
    source: `Secondary: Michels & Powell, CP does not work in the splash zone; NPL Guide No. 5 §3.4 (verified primary) for dry air ${MICHELS_POWELL} ${NPL}`,
  },

  // Verified primary: DNV-RP-B401 (October 2010, amended April 2011), read directly. Mean design
  // current densities are used for anode life (DNV §6.3). Bare steel, seawater, 0–30 m depth.
  currentDensity: {
    seawaterMeanAPerM2: {
      tropical: dnv(0.07, 'A/m²', 'Table 10-2, mean design current density, tropical (> 20 °C), 0–30 m'),
      subTropical: dnv(0.08, 'A/m²', 'Table 10-2, mean design current density, sub-tropical (12–20 °C), 0–30 m'),
      temperate: dnv(0.1, 'A/m²', 'Table 10-2, mean design current density, temperate (7–12 °C), 0–30 m'),
      arctic: dnv(0.12, 'A/m²', 'Table 10-2, mean design current density, arctic (< 7 °C), 0–30 m'),
    },
    // Climatic regions by surface water temperature, Table 10-2 header.
    regionLowerBoundC: {
      tropical: dnv(20, '°C', 'Table 10-2 climatic regions: tropical is > 20 °C'),
      subTropical: dnv(12, '°C', 'Table 10-2 climatic regions: sub-tropical is 12–20 °C'),
      temperate: dnv(7, '°C', 'Table 10-2 climatic regions: temperate is 7–12 °C'),
    },
    otherElectrolytesAPerM2: {
      value: 0.1,
      unit: 'A/m²',
      source:
        'PLACEHOLDER: DNV-RP-B401 covers seawater only (its 0.020 A/m² §6.3.8 figure is for seabed sediments, not onshore soil); no soil or fresh-water figure in science-sources.md',
      placeholder: true,
    },
    zincCoatedAPerM2: dnv(0.01, 'A/m²', '§6.3.11, components coated with zinc, initial/final and mean'),
  },

  // Verified primary: DNV-RP-B401 §6.4.2 f_c = a + b·t; Table 10-4 Category I (one layer of epoxy
  // paint, min. 20 µm DFT), 0–30 m — the simplest paint system in the table.
  paintBreakdown: {
    a: dnv(0.1, '', 'Table 10-4, coating breakdown constant a, Category I'),
    b: dnv(0.1, '1/year', 'Table 10-4, coating breakdown constant b, Category I, 0–30 m'),
  },
}
