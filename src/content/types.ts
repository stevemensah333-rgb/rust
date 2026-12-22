// Content types. All mission, dialogue, quiz, lesson-plan and simulation data
// lives in typed files in this folder, never in components.

/** The six cKit metals plus iron/steel, which the town's structures are made of (spec §6). */
export type MetalId = 'Mg' | 'Al' | 'Zn' | 'Sn' | 'Pb' | 'Cu' | 'Fe'

export type StructureId = 'shipyard' | 'bridge' | 'pipeline' | 'pier' | 'market'

/** Character expressions (spec §7). */
export type Expression = 'neutral' | 'happy' | 'worried' | 'surprised' | 'thinking'

/**
 * A number used by the simulation, with where it came from.
 * `source` is a citation, or starts with "PLACEHOLDER:" when `placeholder` is true.
 */
export interface SourcedValue {
  value: number
  unit: string
  source: string
  placeholder: boolean
}

export interface Mission {
  id: string
  structure: StructureId
  title: string
  priority: 'core' | 'stretch'
  ckitTopic: string
  briefSceneId: string
  successSceneId: string
  failureSceneId: string
  prediction: PredictionQuestion
  /** Quiz questions asked after the mission, in order. */
  explainQuestionIds: string[]
  /** Game values for the bench step. */
  bench: { stripAllowanceUm: number }
  fix: FixSpec
  careerCardId: string
  mentorId: string
  crewId: string
}

/** The answer is computed by the engine from the pair. */
export interface PredictionQuestion {
  id: string
  prompt: string
  galvanicPair: [MetalId, MetalId]
}

export interface Character {
  id: string
  name: string
  role: string
  /** Skin tone as a hex colour. Never a rust-ramp colour (rust is for corrosion only). */
  skin: string
}

export interface CareerCard {
  id: string
  characterId: string
  role: string
  dayToDay: string
  studied: string
  fact: string
  /** URLs; each must appear in docs/science-sources.md. */
  sources: string[]
}

export type FixOption =
  | {
      id: string
      kind: 'anodes'
      metal: AnodeMetal
      massKg: number
      costEach: number
      maxCount: number
      /** One line shown when this anode is picked, with where the claim comes from. */
      note?: { text: string; source: string }
    }
  | { id: string; kind: 'paint'; cost: number; scratch: { widthMm: number; areaFraction: number } }

export interface FixSpec {
  budget: number
  /**
   * Story parameter: the design life the mission chooses for the structure. No standard sets it
   * (DNV-RP-B401 only says anodes must last the structure's design life, whatever it is).
   */
  designLifeYears: number
  environment: { kind: EnvironmentKind; temperatureC: SourcedValue }
  /** Steel area used by the scenario, in m²; mission-specific game values are documented in content. */
  steelAreaM2: number
  /** Optional galvanic partner; pair-based scenarios include one, other mission scenarios may not. */
  galvanicPartner?: { metal: MetalId; areaM2: number }
  allowanceUm: SourcedValue
  options: FixOption[]
}

export interface DialogueLine {
  text: string
  expression: Expression
}

export interface DialogueScene {
  id: string
  characterId: string
  lines: DialogueLine[]
}

export interface QuizQuestion {
  id: string
  missionId: string | null
  prompt: string
  choices: { id: string; text: string }[]
  correctChoiceId: string
  hint: string | null
  /**
   * The two metals a "which one corrodes?" prediction is about, or null.
   * validateContent rejects pairs the data file marks as unconfirmed.
   */
  galvanicPair: [MetalId, MetalId] | null
}

export interface LessonPlan {
  id: string
  /** Linked mission where one exists (the three shipyard-linked core labs). Exp2 has none: it is a workshop bench, so the field is omitted rather than faked. */
  missionId?: string
  /** Optional linked experiment (fruit-cell lesson leading into the mission). */
  experimentId?: string
  title: string
  /** Intended learners and access assumptions (Rust Coast target is ages 13–18). */
  audience: string
  /** Instructional-time estimate for the virtual activity; simulated bench time is separate. */
  pacingEstimate: string
  objectives: string[]
  apparatusOverview: string[]
  virtualSequence: string[]
  steps: string[]
  observationExamples: string[]
  misconceptions: string[]
  discussionPrompts: string[]
  assessment: string[]
  safetyNotes: string[]
  /** Guardrail for any teacher-supervised physical analogue; the app activity itself is virtual. */
  supervisedLabSafetyNote: string
  standards: string[]
  /** Page/section-level provenance for the guide outcomes and modelling choices. */
  sourceTrace: string[]
  modelLeavesOut: string[]
}

/** A range of values from one source, such as a galvanic-series band. */
export interface SourcedRange {
  low: number
  high: number
  unit: string
  source: string
  placeholder: boolean
}

export type Sourced = SourcedValue | SourcedRange

/** A rule (not a number) taken from a source, such as "no cathodic protection in the splash zone". */
export interface SourcedRule<T> {
  applies: T
  source: string
}

export type EnvironmentKind = 'dryAir' | 'soil' | 'freshWater' | 'seawater' | 'splash'

/** Metals used as sacrificial anodes. */
export type AnodeMetal = 'Mg' | 'Zn' | 'Al'

/** Every number the simulation uses. See src/content/simulation.ts for sources. */
export interface SimulationValues {
  /** Flowing-seawater galvanic series, V vs SCE. */
  potentialsV: Record<MetalId, SourcedRange>
  /**
   * cKit Experiment 3 guide values: illustrative potential difference (V)
   * of each sample metal paired with copper in fruit juice. Examples from
   * the teacher guide, not standard potentials (see simulation.ts).
   */
  fruitCellGuideV: Record<'Mg' | 'Al' | 'Zn' | 'Fe' | 'Sn' | 'Pb', SourcedValue>
  /** Pairs whose order sources disagree on. Computed, but never used as prediction questions. */
  unconfirmedPairs: SourcedRule<[MetalId, MetalId]>[]
  voltmeterJitterV: SourcedValue
  /** Below this potential difference there is no galvanic effect. */
  galvanicThresholdV: SourcedValue
  /** At or above this potential difference the galvanic effect is at full strength. */
  galvanicFullEffectV: SourcedValue
  areaRatioExponent: SourcedValue
  maxAreaRatio: SourcedValue
  /** Each metal's own corrosion rate in dry indoor air. */
  dryAirRateUmPerYear: Record<MetalId, SourcedValue>
  /** Carbon-steel corrosion rate in each environment. */
  environmentRateUmPerYear: Record<EnvironmentKind, Sourced>
  temperature: { referenceC: SourcedValue; doublingC: SourcedValue; minC: SourcedValue; maxC: SourcedValue }
  noElectrolyteIn: SourcedRule<EnvironmentKind[]>
  zincCoatingThicknessUm: SourcedValue
  /** Width of bare steel next to zinc that stays fully protected. */
  zincProtectedWidthMm: Record<EnvironmentKind, SourcedValue>
  steelProtectionPotentialV: SourcedValue
  anodes: Record<AnodeMetal, { potentialV: SourcedValue; capacityAhPerKg: SourcedValue }>
  anodeUtilisation: SourcedValue
  anodePassivatesIn: SourcedRule<{ metal: AnodeMetal; environments: EnvironmentKind[] }>[]
  noCathodicProtectionIn: SourcedRule<EnvironmentKind[]>
  /** Cathodic-protection current needed per m², by surface (DNV-RP-B401). */
  currentDensity: {
    /** Bare steel in seawater, mean design values, 0–30 m, by climatic region (surface water temperature). */
    seawaterMeanAPerM2: Record<ClimaticRegion, SourcedValue>
    /** Lower temperature bound of each region: tropical is above it, the others at or above it. */
    regionLowerBoundC: Record<Exclude<ClimaticRegion, 'arctic'>, SourcedValue>
    /** Bare steel in soil or fresh water (DNV covers seawater only). */
    otherElectrolytesAPerM2: SourcedValue
    /** Zinc-coated steel. */
    zincCoatedAPerM2: SourcedValue
  }
  /** Paint coating breakdown factor f = a + b·t (t in years), capped at 1. */
  paintBreakdown: { a: SourcedValue; b: SourcedValue }
}

export type ClimaticRegion = 'tropical' | 'subTropical' | 'temperate' | 'arctic'

export type TownStructureId = 'shipyard' | 'bridge' | 'pipeline' | 'pier' | 'market'

export interface TownStructure {
  id: TownStructureId
  /** Route id: the structure opens '#/mission/<missionId>'. */
  missionId: string
  availability: 'playable' | 'coming-soon'
  /** Story value: rust level while the mission isn't solved (the town starts run-down, §4). 0..1 */
  unsolvedLevel: number
  /** Near corner of the footprint, in town tiles. */
  tile: { x: number; y: number }
  /** What the scene shows around it (§5: environment is a variable). */
  setting: 'salt-spray' | 'harbour' | 'river-mouth' | 'shore' | 'street'
}

export interface TownSpec {
  /** Game value: world size in px; the viewport pans over it. */
  world: { w: number; h: number }
  structures: TownStructure[]
  /** Game values: kept sparse so structures read clearly (§5). */
  ambient: { canoes: number; walkers: number; gulls: number }
  /** Game values: where ambient life rests, in town tiles. One spot per canoe, walker and gull; waves are scenery. */
  ambientTiles: {
    /** A beached canoe rests on the sand; one afloat bobs at sea. */
    canoes: { x: number; y: number; beached?: boolean }[]
    walkers: { x: number; y: number }[]
    gulls: { x: number; y: number }[]
    waves: { x: number; y: number }[]
  }
}

// -- Official experiments: the pure session domain's typed content ----------
// The six official experiments (experiments.ts) carry the catalogue entry;
// these definitions carry what a session of each experiment needs: the
// apparatus variables a learner sets, the observation channels the domain
// derives, the prediction and explanation items, and where every claim
// comes from. The session machine lives in src/sim/experiment.ts and never
// imports this file's data; definitions are handed to it as values.

/** What kind of thing an apparatus variable lets the learner choose. */
export type ApparatusVariableKind = 'metal' | 'environment' | 'temperature' | 'boolean' | 'option'

export interface ApparatusVariableDef {
  /** Stable id within the experiment (for example 'metalA'). Sessions store values under this id. */
  id: string
  label: string
  kind: ApparatusVariableKind
  /** Must be set before the trial can run (subject to `requires` applicability). */
  required: boolean
  /**
   * Allowed values: MetalId[] for 'metal', EnvironmentKind[] for 'environment',
   * option ids for 'option'. Absent for 'temperature' and 'boolean'.
   */
  options?: readonly string[]
  /** Inclusive bounds for 'temperature' variables, in `unit`. Sourced where the def is written. */
  min?: number
  max?: number
  unit?: string
  /** This variable applies only when another variable holds this value (for example a scratch state needs a coating). */
  requires?: { varId: string; equals: string }
  source: string
}

/** How an observation channel's reading is derived from the apparatus. */
export type ObservationDerivationKind =
  | 'potential-difference'
  | 'galvanic-roles'
  | 'guide-cell-potential'
  | 'guide-cell-roles'
  | 'self-corrosion-rate'
  | 'displacement-expectation'
  | 'electrolyte-presence'
  | 'coating-barrier'
  | 'tarnish-reversal-expectation'
  /** Exp5 silver appearance after the virtual soak (arrangement × soak time). */
  | 'quick-silver-appearance'
  | 'plating-circuit'
  | 'plating-appearance'
  | 'learner-recorded'
  /** Exp1 steel-wool guide observations: early checkpoint (15–20 simulated minutes). */
  | 'steel-wool-early'
  /** Exp1 steel-wool guide observations: later checkpoint (24 simulated hours). */
  | 'steel-wool-late'
  /** Exp4 can-sample guide observations (sample surface × environment). */
  | 'polycoat-reaction'

export interface ObservationChannelDef {
  id: string
  label: string
  derivation: ObservationDerivationKind
  /** Unit of numeric readings ('V', 'µm/y'); '—' for qualitative channels. No reading is ever unitless-by-accident. */
  unit: string
  /** Apparatus variable ids the derivation reads, in the order the derivation for this kind expects. */
  reads: readonly string[]
  source: string
  /** The modelling assumption behind a qualitative derivation, where no sourced number exists. */
  assumption?: string
  /**
   * Learner-recorded channels only: the timed look (ExperimentDefinition.looks)
   * this note belongs to. The note can only be recorded while the trial is at
   * that look.
   */
  lookId?: string
}

/**
 * One timed look in a trial, from the official procedure (e.g. cKit Exp1:
 * initial, 5 minutes, 15 or 20 minutes, optional overnight). The trial moves
 * forward to each look in simulated time; it never moves back.
 */
export interface ObservationLookDef {
  id: string
  label: string
  /** Simulated minutes when this look is made. */
  minutes: number
  /** Last simulated minute still inside this look (a guide range such as 15–20 min). Defaults to `minutes`. */
  maxMinutes?: number
  /** An extension beyond the required procedure. */
  optional?: boolean
  /**
   * True when the source gives no example outcome for this look. The bench
   * then shows no reference appearance and says so; the learner records what
   * they noticed, or that they are unsure or could not tell.
   */
  noReference?: boolean
  source: string
}

/** An apparatus value a completion condition accepts: one value, or any of several. */
export type CompletionMatchValue = string | number | boolean | readonly (string | number | boolean)[]

/** One piece of evidence a completion condition needs, judged from the saved evidence trail only. */
export type CompletionEvidenceDef =
  /** A frozen trial checkpoint with a reading on this channel (inside the look's window, or after minMinutes). */
  | { kind: 'reading'; channelId: string; lookId?: string; minMinutes?: number; optional?: boolean }
  /** A frozen trial checkpoint where the channel honestly had no reading for this reason (a control). */
  | { kind: 'no-reading'; channelId: string; reason: string; optional?: boolean }
  /** A note the learner recorded on this learner-recorded channel during a matching trial. */
  | { kind: 'learner-note'; channelId: string; optional?: boolean }

/** One official condition (a liquid, a metal, an arrangement) and the evidence it needs. */
export interface CompletionConditionDef {
  id: string
  label: string
  /** Apparatus values a trial must have had to count for this condition. */
  match: Record<string, CompletionMatchValue>
  evidence: CompletionEvidenceDef[]
  /** A control or extension that is recorded but not required. */
  optional?: boolean
}

/**
 * What official completion of an experiment requires (C04). Completion is
 * derived from this and the saved evidence; it is never a stored flag.
 */
export interface CompletionRuleDef {
  conditions: CompletionConditionDef[]
  /** Whether the explanation check must be passed (every item answered correctly at least once). */
  explanation: 'required' | 'none'
  /** Where each requirement comes from in the official source. */
  source: string
  /** Source steps the digital lab cannot yet evidence (audit gaps), stated rather than hidden. */
  gaps?: string[]
}

/** How a prediction is graded against the sourced model. 'not-graded' only records the choice. */
export type PredictionGrading =
  | { kind: 'galvanic-anode'; metalVars: [string, string] }
  | { kind: 'fastest-environment'; metalVar: string }
  /** Choice id must equal the guide displacement outcome category for the specimen metal. */
  | { kind: 'activity-outcome'; metalVar: string }
  /** The sample strip is the anode (choice 'sample') for guide metals; ungraded for copper/glass samples. */
  | { kind: 'guide-cell-anode'; sampleVar: string }
  /** Correct when the choice id is in the set (e.g. vigorous in strong acid OR strong base). */
  | { kind: 'choice-in'; choiceIds: string[] }
  /** Guide Exp1: choice 'peroxideSalt' (most change by 24 h in the guide example) is right. */
  | { kind: 'medium-most-changed'; mediumVar: string }
  /** Correct when the choice id equals the channel's derived reading value; ungraded when unavailable. */
  | { kind: 'channel-value'; channelId: string }
  | { kind: 'not-graded' }

export interface PredictionDef {
  id: string
  prompt: string
  choices: { id: string; text: string }[]
  grading: PredictionGrading
  source: string
}

export interface ExplanationChoiceDef {
  id: string
  text: string
  /**
   * Misconception-specific feedback shown when this choice is picked in a
   * wrong answer (preferred over the item's feedbackIncorrect). Lets each
   * distractor name the idea it represents instead of one generic "not quite".
   */
  feedback?: string
}

interface ExplanationItemBase {
  id: string
  prompt: string
  choices: ExplanationChoiceDef[]
  hint: string
  /** Shown after a correct answer. */
  feedbackCorrect?: string
  /** Shown after an incorrect answer (falls back to the hint). */
  feedbackIncorrect?: string
  source: string
}

/**
 * One explanation/assessment item. Graded deterministically by the domain:
 * - `single`: exactly one correct choice.
 * - `multiple`: choose all that apply; the selected set must match exactly.
 * - `sequence`: put the choices in the correct order.
 */
export type ExplanationItemDef =
  | (ExplanationItemBase & { kind: 'single'; correctChoiceId: string })
  | (ExplanationItemBase & { kind: 'multiple'; correctChoiceIds: string[] })
  | (ExplanationItemBase & { kind: 'sequence'; correctOrder: string[] })

/**
 * A link to an application challenge (a mission). The challenge is separate
 * content with its own scientific assumptions: the experiment session never
 * reads mission state, and the challenge never changes experiment readings.
 */
export interface ApplicationChallengeLink {
  /** Mission id in missions.ts. */
  challengeId: string
  relationship: string
  /** Assumptions that belong to the challenge alone (story values, budgets, design life). */
  separateAssumptions: string[]
}

export interface ExperimentDefinition {
  /** The official experiment id from experiments.ts. Stable: sessions and saves refer to it. */
  experimentId: string
  variables: ApparatusVariableDef[]
  channels: ObservationChannelDef[]
  prediction: PredictionDef
  explanation: ExplanationItemDef[]
  /** Where the def's science comes from (see also each variable/channel source). */
  sources: string[]
  /** Modelling assumptions and honest limits of this def (what the model does not claim). */
  assumptions: string[]
  /** Optional linked application challenge, kept scientifically separate. */
  challengeLink?: ApplicationChallengeLink
  /** Timed looks within one trial, in order (cKit procedure checkpoints). */
  looks?: ObservationLookDef[]
  /** Official completion requirements (C04). */
  completion: CompletionRuleDef
}
