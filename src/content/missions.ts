import type { Mission } from './types'

export const missions: Mission[] = [
  {
    id: 'shipyard',
    structure: 'shipyard',
    title: 'The shipyard',
    priority: 'core',
    ckitTopic: 'Activity series, galvanic corrosion',
    briefSceneId: 'shipyard-brief',
    successSceneId: 'shipyard-success',
    failureSceneId: 'shipyard-failure',
    prediction: { id: 'shipyard-anode', prompt: 'Which metal will corrode?', galvanicPair: ['Fe', 'Cu'] },
    explainQuestionIds: ['shipyard-why-steel', 'shipyard-electrons'],
    // Game value: how much steel loss the bench strip can take before it counts as eaten through.
    bench: { stripAllowanceUm: 100 },
    fix: {
      // Game values (not science): anode sizes and prices tuned so one anode is never enough,
      // two aluminium or two magnesium anodes outlast the design life within budget, and zinc needs
      // three (over budget). A fix only counts if its anodes last the structure's design life:
      // DNV-RP-B401 says anodes should last at least that long (docs/science-sources.md §4). DNV
      // doesn't set the length; the mission does (designLifeYears). No paint option here: coatings
      // are modelled in the bridge mission. Checked in shipyard.test.ts.
      budget: 100,
      // Story parameter, not a standard: the design life this mission chooses for Kojo's boat.
      designLifeYears: 20,
      environment: {
        kind: 'seawater',
        temperatureC: {
          value: 25,
          unit: '°C',
          source: 'PLACEHOLDER: no cited Gulf of Guinea sea temperature yet; 25 °C is the model reference',
          placeholder: true,
        },
      },
      // Game values: the stern plating near the propeller.
      steelAreaM2: 4,
      galvanicPartner: { metal: 'Cu', areaM2: 1 },
      allowanceUm: {
        value: 1000,
        unit: 'µm',
        source: 'PLACEHOLDER: hull corrosion allowance; no source in science-sources.md',
        placeholder: true,
      },
      options: [
        { id: 'zinc', kind: 'anodes', metal: 'Zn', massKg: 36, costEach: 40, maxCount: 4 },
        { id: 'aluminium', kind: 'anodes', metal: 'Al', massKg: 20, costEach: 40, maxCount: 4 },
        {
          id: 'magnesium',
          kind: 'anodes',
          metal: 'Mg',
          massKg: 36,
          costEach: 50,
          maxCount: 4,
          note: {
            text: 'Magnesium is mostly used in soil and fresh water; ship hulls in seawater usually get zinc or aluminium.',
            source:
              'docs/science-sources.md §4, "Where each anode belongs": Mg suits soil and fresh water, "seldom used in seawater" (Wikipedia: Galvanic anode; open-exam-prep); Zn for ship hulls and seawater, Al for seawater (ECS Table II)',
          },
        },
      ],
    },
    careerCardId: 'marine-engineer',
    mentorId: 'mentor',
    crewId: 'marine-engineer',
  },
]
