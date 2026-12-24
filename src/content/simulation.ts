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
const ISO_9223 = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8467660/table/materials-14-05219-t001'
const EN_1993_5 = 'https://sheetpiling.arcelormittal.com/durability'
const DOE = 'https://nuclearpowertraining.tpub.com/h1015v1/css/Factors-Affecting-General-Corrosion-Rate-115.htm'
const DNV = 'https://www.engr.mun.ca/~sbruneau/teaching/8751ocean/DNV%20cathode%20design.pdf'
const FARWEST = 'https://www.farwestcorrosion.com/fw/downloads/mag-anode.pdf'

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

  // Sacrificial-anode values, kept by owner decision (24 Dec 2026) when the
  // long-term steel model that computed with them was retired. No lab reads them.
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
}
