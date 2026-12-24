// The scientific experiment session domain: one learner's run through one
// official experiment, as pure TypeScript with no rendering and no storage
// access (the boundary every src/sim file keeps). Definitions come from
// typed content (src/content/experimentDefs.ts); this file owns the state
// machine, the apparatus validity rules, the observation derivations and the
// checkpoint format sessions are saved with.
//
// Principles the tests lock in:
// - Deterministic: no clock, no randomness. The same definition, apparatus
//   and actions always produce the same readings and checkpoints.
// - Sourced: every numeric reading is computed by existing sim functions
//   from src/content/simulation.ts values, and carries that value's source
//   (and placeholder flag) as provenance. No rate is invented here.
// - Honest gaps: a disconnected circuit, a missing specimen, no electrolyte,
//   a below-threshold gap and an unconfirmed pair are distinct unavailable
//   states — never a reading of 0. A true 0 (same metal both sides) is a
//   reading, and stays distinguishable from all of those.
// - Simulated time: state.simulatedMinutes is the trial's simulated elapsed
//   time (a recorded condition, set before the trial and frozen into evidence
//   checkpoints). It is never real waiting and never changes a reading —
//   readings are model values, stated instantly.
// - Separate challenges: application challenges (missions) are linked from
//   definitions as content only. Nothing here reads or writes mission state.
import { simulation } from '../content/simulation'
import { evaluateCompletion, explanationOpen, lookAt, noteBeforeExampleChannel, pendingLookNote } from './completion'
import type {
  ApparatusVariableDef,
  EnvironmentKind,
  ExperimentDefinition,
  ExplanationItemDef,
  MetalId,
  ObservationChannelDef,
  PredictionGrading,
  SimulationValues,
} from '../content/types'
import { hasElectrolyte, selfCorrosionRate, type Environment } from './environment'
import { galvanicCouple, isUnconfirmedPair } from './potentials'

export type ApparatusValue = string | number | boolean

export type ExperimentPhase = 'setup' | 'predict' | 'run' | 'observe' | 'explain' | 'complete'

/** Why a channel has no reading. Always distinct from a reading of 0. */
export type UnavailableReason =
  | 'missing-apparatus'
  | 'disconnected'
  | 'no-electrolyte'
  | 'below-threshold'
  | 'unconfirmed'
  | 'invalid'
  /** A non-conductive sample (the glass control): clips may be attached, but no circuit exists. */
  | 'nonconductive'
  /** The simulated-time checkpoint for this observation has not been reached yet. */
  | 'too-early'

export interface ObservationProvenance {
  kind: 'sourced-model' | 'learner-recorded' | 'fixture'
  source: string
  placeholder: boolean
}

export type Observation =
  | {
      status: 'reading'
      channelId: string
      value: number | string
      unit: string
      /** Source range of the reading, where the sourced value is a range. */
      range?: [number, number]
      anode?: MetalId | null
      cathode?: MetalId | null
      provenance: ObservationProvenance
    }
  | {
      status: 'unavailable'
      channelId: string
      reason: UnavailableReason
      unit: string
      provenance: ObservationProvenance
    }

/** A frozen copy of one derived observation, kept in an evidence checkpoint. */
export interface ObservationSummary {
  channelId: string
  status: 'reading' | 'unavailable'
  value: number | string | null
  unit: string
  reason: UnavailableReason | null
  source: string
  placeholder: boolean
}

/** One graded explanation answer, kept in the attempt history (including wrong retries). */
export interface ExplainAttemptRecord {
  itemId: string
  answer: string[]
  correct: boolean
  /** The corrective/feedback text shown for this answer. */
  feedback: string
}

/** The most recent explanation feedback, shown until the next answer. */
export interface ExplanationFeedback {
  itemId: string
  correct: boolean
  text: string
}

export interface PredictionRecord {
  questionId: string
  choiceId: string
  grade: 'right' | 'wrong' | 'ungraded'
  attempt: number
}

/** How sure the learner was about a note: they may say they are unsure or could not make the look. */
export type ObservationCertainty = 'observed' | 'unsure' | 'not-observed'

/** An observation the learner recorded (for learner-recorded channels). Stored, never measured by the domain. */
export interface LearnerObservation {
  channelId: string
  attempt: number
  text: string
  value: number | null
  unit: string
  /** Simulated minutes of the trial when the note was recorded (C04; absent on older notes). */
  simulatedMinutes?: number
  /** Absent on older notes, which were all free-text observations. */
  certainty?: ObservationCertainty
}

/** One immutable entry in the session's evidence trail. */
export interface EvidenceCheckpoint {
  seq: number
  attempt: number
  phase: ExperimentPhase
  kind: 'trial' | 'explanation' | 'completion'
  /** Simulated elapsed time set for the trial (minutes): a recorded condition, not real time. */
  simulatedMinutes: number
  observations: ObservationSummary[]
  /**
   * The apparatus the trial ran with (trial checkpoints, C04 onward). It lets
   * completion attribute evidence to an official condition. Older checkpoints
   * lack it and therefore never count toward completion.
   */
  apparatus?: Record<string, ApparatusValue>
  /**
   * The completion rules version the trial was recorded under (trial
   * checkpoints of experiments whose definition sets completion.rulesVersion).
   * Written only when a trial runs; never added on migration, import or
   * restore. Absent means version 1, the rules before any change.
   */
  rulesVersion?: number
}

export interface ExperimentSessionState {
  experimentId: string
  phase: ExperimentPhase
  attempt: number
  apparatus: Record<string, ApparatusValue>
  /** Simulated elapsed time for this attempt's trial, in minutes (0 until set). */
  simulatedMinutes: number
  /** This attempt's prediction, graded when the trial runs; null before predicting. */
  prediction: PredictionRecord | null
  /** Every graded prediction across attempts; the first entry is the first attempt's. */
  predictionHistory: PredictionRecord[]
  /** Derived observations frozen when the trial ran; null until then. */
  observations: Observation[] | null
  learnerObservations: LearnerObservation[]
  explainIndex: number
  explainFirstTry: boolean[]
  explainDone: boolean
  /** Every explanation answer given, in order, wrong retries included. */
  explainAttempts: ExplainAttemptRecord[]
  lastFeedback: ExplanationFeedback | null
  /** Optional open reflection in the learner's own words. Never scored. */
  reflection: string
  hint: string | null
  checkpoints: EvidenceCheckpoint[]
}

export type ExperimentAction =
  /** Sets (or with null, clears) one apparatus variable. Setup phase only. */
  | { type: 'setVariable'; id: string; value: ApparatusValue | null }
  /** Sets the trial's simulated elapsed time (minutes). Setup phase only. */
  | { type: 'setSimulatedMinutes'; minutes: number }
  | { type: 'next' }
  | { type: 'predict'; choiceId: string }
  | { type: 'recordObservation'; channelId: string; text: string; value?: number | null; certainty?: ObservationCertainty }
  /** Moves the running trial forward to a later timed look (defs with looks only). Freezes a new trial checkpoint. */
  | { type: 'advanceTime'; minutes: number }
  /** Submits an explanation answer: one id (single), the chosen set (multiple), or the full order (sequence). */
  | { type: 'answerExplain'; answer: string[] }
  /** Sets the open reflection text (max 1000 characters; unscored). */
  | { type: 'setReflection'; text: string }
  /** New attempt: apparatus resets; evidence trail and the full explanation-attempt history are kept, while first-try tracking and the explanation stage restart for this attempt. */
  | { type: 'retry' }
  /** Fresh session, records included (for example after a damaged save). */
  | { type: 'restart' }

const METALS: readonly MetalId[] = ['Mg', 'Al', 'Zn', 'Sn', 'Pb', 'Cu', 'Fe']
const ENVIRONMENTS: readonly EnvironmentKind[] = ['dryAir', 'soil', 'freshWater', 'seawater', 'splash']
const PHASES: readonly ExperimentPhase[] = ['setup', 'predict', 'run', 'observe', 'explain', 'complete']

const isMetal = (v: unknown): v is MetalId => typeof v === 'string' && (METALS as readonly string[]).includes(v)
const isEnvironment = (v: unknown): v is EnvironmentKind =>
  typeof v === 'string' && (ENVIRONMENTS as readonly string[]).includes(v)

export function initialExperimentState(def: ExperimentDefinition): ExperimentSessionState {
  return {
    experimentId: def.experimentId,
    phase: 'setup',
    attempt: 1,
    apparatus: {},
    simulatedMinutes: 0,
    prediction: null,
    predictionHistory: [],
    observations: null,
    learnerObservations: [],
    explainIndex: 0,
    explainFirstTry: def.explanation.map(() => true),
    explainDone: def.explanation.length === 0,
    explainAttempts: [],
    lastFeedback: null,
    reflection: '',
    hint: null,
    checkpoints: [],
  }
}

function variableDef(def: ExperimentDefinition, id: string): ApparatusVariableDef | undefined {
  return def.variables.find((v) => v.id === id)
}

/** Whether a value fits a variable's kind, options and bounds. */
export function validValue(varDef: ApparatusVariableDef, value: unknown): boolean {
  switch (varDef.kind) {
    case 'metal':
      return isMetal(value) && (varDef.options === undefined || varDef.options.includes(value))
    case 'environment':
      return isEnvironment(value) && (varDef.options === undefined || varDef.options.includes(value))
    case 'option':
      return typeof value === 'string' && (varDef.options === undefined || varDef.options.includes(value))
    case 'boolean':
      return typeof value === 'boolean'
    case 'temperature':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        (varDef.min === undefined || value >= varDef.min) &&
        (varDef.max === undefined || value <= varDef.max)
      )
  }
}

export interface ApparatusStatus {
  ready: boolean
  /** Stable problem codes in definition order: `missing:<id>`, `invalid:<id>`, `inapplicable:<id>`. */
  problems: string[]
}

/**
 * Whether the apparatus can run a trial. A variable that `requires` another
 * variable's value is only required while that requirement holds; set while
 * it does not, it is reported inapplicable rather than silently kept.
 */
export function apparatusStatus(def: ExperimentDefinition, apparatus: Record<string, ApparatusValue>): ApparatusStatus {
  const problems: string[] = []
  for (const v of def.variables) {
    const applicable = v.requires === undefined || apparatus[v.requires.varId] === v.requires.equals
    const set = v.id in apparatus
    if (set && !applicable) problems.push(`inapplicable:${v.id}`)
    else if (set && !validValue(v, apparatus[v.id])) problems.push(`invalid:${v.id}`)
    else if (!set && applicable && v.required) problems.push(`missing:${v.id}`)
  }
  return { ready: problems.length === 0, problems }
}

// -- Derivations -------------------------------------------------------------
// Each derivation reads the variables its channel lists, by variable kind:
// metals in listed order, then the boolean, the environment, the options in
// listed order, and the temperature. Definitions name their own ids; nothing
// here hardcodes an experiment's variable names.

interface Reads {
  metals: (MetalId | null)[]
  connected: boolean | null
  environment: EnvironmentKind | null
  options: (string | null)[]
  temperatureC: number | null
}

function readsOf(def: ExperimentDefinition, apparatus: Record<string, ApparatusValue>, channel: ObservationChannelDef): Reads {
  const vars = channel.reads.map((id) => variableDef(def, id))
  const valueOf = (kind: ApparatusVariableDef['kind']) =>
    channel.reads.filter((_id, i) => vars[i]?.kind === kind).map((id) => apparatus[id])
  const metals = valueOf('metal').map((v) => (isMetal(v) ? v : null))
  const envRaw = valueOf('environment')[0]
  const boolRaw = valueOf('boolean')[0]
  const tempRaw = valueOf('temperature')[0]
  return {
    metals,
    connected: typeof boolRaw === 'boolean' ? boolRaw : null,
    environment: isEnvironment(envRaw) ? envRaw : null,
    options: valueOf('option').map((v) => (typeof v === 'string' ? v : null)),
    temperatureC: typeof tempRaw === 'number' && Number.isFinite(tempRaw) ? tempRaw : null,
  }
}

function unavailable(channel: ObservationChannelDef, reason: UnavailableReason, provenance: ObservationProvenance): Observation {
  return { status: 'unavailable', channelId: channel.id, reason, unit: channel.unit, provenance }
}

function reading(
  channel: ObservationChannelDef,
  value: number | string,
  provenance: ObservationProvenance,
  extra?: { range?: [number, number]; anode?: MetalId | null; cathode?: MetalId | null },
): Observation {
  return { status: 'reading', channelId: channel.id, value, unit: channel.unit, ...extra, provenance }
}

/** Provenance for qualitative derivations: the channel's own traceability line. */
function channelProvenance(channel: ObservationChannelDef): ObservationProvenance {
  return {
    kind: channel.source.startsWith('FIXTURE') ? 'fixture' : 'sourced-model',
    source: channel.source,
    placeholder: false,
  }
}

/** Provenance taken live from simulation values, placeholder flags included. */
function sourcedProvenance(parts: { source: string; placeholder?: boolean }[]): ObservationProvenance {
  return {
    kind: 'sourced-model',
    source: parts.map((p) => p.source).join('; '),
    placeholder: parts.some((p) => p.placeholder === true),
  }
}

function derivePotentialDifference(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
): Observation {
  const r = readsOf(def, apparatus, channel)
  const [a, b] = r.metals
  if (!a || !b) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  // An electrolyte variable, when the channel reads one, must be present and conducting.
  const envVarId = channel.reads.find((id) => variableDef(def, id)?.kind === 'environment')
  if (envVarId !== undefined) {
    if (r.environment === null) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
    if (!hasElectrolyte({ kind: r.environment, temperatureC: 25 }, values)) {
      return unavailable(channel, 'no-electrolyte', sourcedProvenance([values.noElectrolyteIn]))
    }
  }
  if (r.connected !== true) return unavailable(channel, 'disconnected', channelProvenance(channel))
  const provenance = sourcedProvenance([values.potentialsV[a], values.potentialsV[b]])
  // Same honesty gates as the roles channel: sources disagreeing on the order,
  // or a gap under the 50 mV threshold, mean the model will not present a
  // precise-looking voltage. A true 0 (same metal both sides) stays a reading.
  if (isUnconfirmedPair(a, b, values)) return unavailable(channel, 'unconfirmed', provenance)
  const couple = galvanicCouple(a, b, values)
  if (a !== b && couple.anode === null) return unavailable(channel, 'below-threshold', provenance)
  return reading(channel, couple.nominalV, provenance, {
    range: couple.rangeV,
  })
}

function deriveGalvanicRoles(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
): Observation {
  const r = readsOf(def, apparatus, channel)
  const [a, b] = r.metals
  if (!a || !b) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  const envVarId = channel.reads.find((id) => variableDef(def, id)?.kind === 'environment')
  if (envVarId !== undefined) {
    if (r.environment === null) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
    if (!hasElectrolyte({ kind: r.environment, temperatureC: 25 }, values)) {
      return unavailable(channel, 'no-electrolyte', sourcedProvenance([values.noElectrolyteIn]))
    }
  }
  if (r.connected !== true) return unavailable(channel, 'disconnected', channelProvenance(channel))
  const provenance = sourcedProvenance([values.potentialsV[a], values.potentialsV[b]])
  // Sources disagreeing on the order outranks the threshold: we will not name an anode the sources dispute.
  if (isUnconfirmedPair(a, b, values)) return unavailable(channel, 'unconfirmed', provenance)
  const couple = galvanicCouple(a, b, values)
  if (couple.anode === null) return unavailable(channel, 'below-threshold', provenance)
  return reading(channel, couple.anode, provenance, { anode: couple.anode, cathode: couple.cathode })
}

function deriveSelfCorrosionRate(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
): Observation {
  const r = readsOf(def, apparatus, channel)
  const metal = r.metals[0] ?? null
  if (!metal || r.environment === null) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  const temperatureC = r.temperatureC ?? values.temperature.referenceC.value
  if (temperatureC < values.temperature.minC.value || temperatureC > values.temperature.maxC.value) {
    return unavailable(channel, 'invalid', sourcedProvenance([values.temperature.minC, values.temperature.maxC]))
  }
  const env: Environment = { kind: r.environment, temperatureC }
  const rate = values.environmentRateUmPerYear[r.environment]
  return reading(
    channel,
    selfCorrosionRate(metal, env, values),
    sourcedProvenance([values.dryAirRateUmPerYear[metal], rate, values.temperature.referenceC]),
  )
}

/** The six sample metals of Experiment 3's guide table (each paired with copper). */
export const GUIDE_CELL_METALS: readonly ('Mg' | 'Al' | 'Zn' | 'Fe' | 'Sn' | 'Pb')[] = ['Mg', 'Al', 'Zn', 'Fe', 'Sn', 'Pb']

const isGuideCellMetal = (v: string): v is 'Mg' | 'Al' | 'Zn' | 'Fe' | 'Sn' | 'Pb' =>
  (GUIDE_CELL_METALS as readonly string[]).includes(v)

/**
 * Experiment 2's guide expectation for a specimen in copper sulfate,
 * categorised for prediction grading: the teacher guide's example
 * observations (proposal §6) — Mg/Zn/Fe form a copper deposit, Al reacts
 * after its oxide-film delay (deposit eventually), Sn shows only a slow
 * subtle change, Pb little visible change. This is the classroom activity
 * series for copper sulfate, NOT the marine galvanic series.
 */
export function guideDisplacementOutcome(metal: MetalId): 'deposit' | 'slow' | 'nothing' {
  switch (metal) {
    case 'Mg':
    case 'Al':
    case 'Zn':
    case 'Fe':
      return 'deposit'
    case 'Sn':
      return 'slow'
    case 'Pb':
    case 'Cu':
      return 'nothing'
  }
}

function deriveDisplacement(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
): Observation {
  void values
  const r = readsOf(def, apparatus, channel)
  const metal = r.metals[0] ?? null
  if (!metal) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  const provenance = channelProvenance(channel)
  // cKit Experiment 2 teacher guide example observations (pp. 9–16; proposal
  // §6 table) — qualitative only, one code per specimen so the bench can
  // attribute each recorded trial to its metal:
  //   Mg — rapid reaction, reddish copper deposit, bubbles
  //   Al — delayed start behind the natural oxide film, then reaction with
  //        the blue colour fading as copper leaves the solution
  //   Zn — dark/red copper deposit
  //   Fe — reddish copper deposit (deposited copper, not rust)
  //   Sn — slower, subtle change; the solution clouds
  //   Pb — little visible change within the guide interval
  // Cu is not a selectable specimen in Exp2; it stays the no-displacement
  // reference at the foot of the guide's activity order (Mg→Al→Zn→Fe→Sn→Pb→Cu).
  // This classroom copper-sulfate order is NOT the seawater galvanic series.
  switch (metal) {
    case 'Mg':
      return reading(channel, 'mg-rapid-deposit-bubbles', provenance)
    case 'Al':
      return reading(channel, 'al-delayed-deposit-fade', provenance)
    case 'Zn':
      return reading(channel, 'zn-dark-red-deposit', provenance)
    case 'Fe':
      return reading(channel, 'fe-red-copper-deposit', provenance)
    case 'Sn':
      return reading(channel, 'sn-slow-cloudy', provenance)
    case 'Pb':
      return reading(channel, 'pb-little-change', provenance)
    case 'Cu':
      return reading(channel, 'no-displacement', provenance)
  }
}

/**
 * Experiment 3's signed guide potential: the sample strip's guide value
 * against the fixed copper strip. The guide lead arrangement (black on the
 * sample, red on copper) reads positive; reversed leads read negative.
 * The copper sample (identical-metal extension) reads a true 0; the glass
 * control is nonconductive — no meaningful reading, distinct from both a
 * disconnected meter and a true zero.
 */
function deriveGuideCellPotential(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
): Observation {
  const r = readsOf(def, apparatus, channel)
  const [sample, orientation] = r.options
  if (!sample || !orientation) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  if (r.connected !== true) return unavailable(channel, 'disconnected', channelProvenance(channel))
  if (sample === 'glass') return unavailable(channel, 'nonconductive', channelProvenance(channel))
  if (sample === 'Cu') return reading(channel, 0, channelProvenance(channel), { range: [0, 0] })
  if (!isGuideCellMetal(sample)) return unavailable(channel, 'invalid', channelProvenance(channel))
  if (orientation !== 'guide' && orientation !== 'reversed') return unavailable(channel, 'invalid', channelProvenance(channel))
  const guide = values.fruitCellGuideV[sample]
  return reading(channel, orientation === 'reversed' ? -guide.value : guide.value, sourcedProvenance([guide]))
}

/** Experiment 3's roles: every guide sample is the anode against copper; glass/Cu have no anode to name. */
function deriveGuideCellRoles(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
): Observation {
  void values
  const r = readsOf(def, apparatus, channel)
  const sample = r.options[0] ?? null
  if (!sample) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  if (r.connected !== true) return unavailable(channel, 'disconnected', channelProvenance(channel))
  if (sample === 'glass') return unavailable(channel, 'nonconductive', channelProvenance(channel))
  if (sample === 'Cu') return unavailable(channel, 'below-threshold', channelProvenance(channel))
  if (!isGuideCellMetal(sample)) return unavailable(channel, 'invalid', channelProvenance(channel))
  return reading(channel, sample, channelProvenance(channel), { anode: sample, cathode: 'Cu' })
}

function deriveElectrolytePresence(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
): Observation {
  const r = readsOf(def, apparatus, channel)
  if (r.environment === null) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  return reading(channel, hasElectrolyte({ kind: r.environment, temperatureC: 25 }, values) ? 'present' : 'absent', channelProvenance(channel))
}

function deriveCoatingBarrier(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
): Observation {
  const r = readsOf(def, apparatus, channel)
  const [coating, coatingState] = r.options
  if (coating === null || coating === undefined) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  if (coating === 'none') return reading(channel, 'no-barrier', channelProvenance(channel))
  if (coating !== 'polymer') return unavailable(channel, 'invalid', channelProvenance(channel))
  if (coatingState === null || coatingState === undefined) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  if (coatingState === 'intact') return reading(channel, 'barrier-intact', channelProvenance(channel))
  if (coatingState !== 'scratched') return unavailable(channel, 'invalid', channelProvenance(channel))
  if (r.environment === null) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  if (!hasElectrolyte({ kind: r.environment, temperatureC: 25 }, values)) {
    return unavailable(channel, 'no-electrolyte', sourcedProvenance([values.noElectrolyteIn]))
  }
  return reading(channel, 'metal-exposed', channelProvenance(channel))
}

/**
 * Exp5 Quick Silver expectation. The apparatus is fixed by the guide setup
 * (tarnished silver item, aluminium contact, warm virtual electrolyte); the
 * learner chooses only the arrangement, and simulated minutes supply the
 * virtual soak. With aluminium touching the silver in the electrolyte, the
 * dark silver-compound tarnish is reduced at the surface and becomes less
 * visible as the silver brightens. The guide's noncontact control (same
 * electrolyte, no touching path) and a dry touching pair (no electrolyte
 * path) both leave the tarnish in place. Qualitative only: no kinetics,
 * temperature coefficient, timescale or finish measurement is modelled.
 */
function deriveTarnishReversal(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
  simulatedMinutes = 0,
): Observation {
  void values
  const arrangement = readsOf(def, apparatus, channel).options[0] ?? null
  if (arrangement === null) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  const provenance = channelProvenance(channel)
  switch (arrangement) {
    case 'contact':
      return reading(channel, simulatedMinutes > 0 ? 'tarnish-lifts' : 'tarnish-stays', provenance)
    case 'noncontact':
    case 'dry':
      return reading(channel, 'tarnish-stays', provenance)
    default:
      return unavailable(channel, 'invalid', provenance)
  }
}

/** Exp5's silver appearance after the virtual soak, attributed per arrangement. */
function deriveQuickSilverAppearance(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
  simulatedMinutes = 0,
): Observation {
  void values
  const arrangement = readsOf(def, apparatus, channel).options[0] ?? null
  if (arrangement === null) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  const provenance = channelProvenance(channel)
  switch (arrangement) {
    case 'contact':
      return reading(
        channel,
        simulatedMinutes > 0 ? 'quick-silver-lifted-bright' : 'quick-silver-not-applied',
        provenance,
      )
    case 'noncontact':
      return reading(channel, 'quick-silver-noncontact', provenance)
    case 'dry':
      return reading(channel, 'quick-silver-dry', provenance)
    default:
      return unavailable(channel, 'invalid', provenance)
  }
}

/** Exp6 virtual powered-duration bands, in simulated minutes. These are app comparison checkpoints chosen for the bench — not guide times, rates or coating-thickness measurements. */
export const SILVER_PENNY_STANDARD_MINUTES = 60
export const SILVER_PENNY_PROLONGED_MINUTES = 180

/**
 * Exp6's externally driven plating expectation. The apparatus is fixed by the
 * guide setup (copper penny, zinc electrode, electrolyte, external battery);
 * the learner chooses only the circuit arrangement, and the trial's simulated
 * minutes supply the powered duration. Correct polarity places zinc at the
 * positive anode and the penny at the negative cathode, where zinc ions gain
 * electrons and deposit as a silver-coloured zinc coating. Reversed polarity,
 * no power and an incomplete circuit prevent that intended coating on the
 * penny. Qualitative only: no current, rate or thickness is modelled.
 */
function derivePlatingCircuit(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
  simulatedMinutes = 0,
): Observation {
  void values
  const mode = readsOf(def, apparatus, channel).options[0] ?? null
  if (mode === null) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  const provenance = channelProvenance(channel)
  switch (mode) {
    case 'correct':
      return simulatedMinutes > 0
        ? reading(channel, 'zinc-coating-on-penny', provenance, { anode: 'Zn', cathode: 'Cu' })
        : reading(channel, 'no-zinc-coating-on-penny', provenance, { anode: 'Zn', cathode: 'Cu' })
    case 'reversed':
      return reading(channel, 'no-zinc-coating-on-penny', provenance, { anode: 'Cu', cathode: 'Zn' })
    case 'no-power':
    case 'disconnected':
      return reading(channel, 'no-zinc-coating-on-penny', provenance)
    default:
      return unavailable(channel, 'invalid', provenance)
  }
}

/** Exp6's penny appearance after the powered run, including the guide example's duller prolonged look. */
function derivePlatingAppearance(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues,
  simulatedMinutes = 0,
): Observation {
  void values
  const mode = readsOf(def, apparatus, channel).options[0] ?? null
  if (mode === null) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  const provenance = channelProvenance(channel)
  switch (mode) {
    case 'correct':
      if (simulatedMinutes <= 0) return reading(channel, 'silver-penny-not-applied', provenance)
      if (simulatedMinutes < SILVER_PENNY_STANDARD_MINUTES) return reading(channel, 'silver-penny-brief-bright', provenance)
      if (simulatedMinutes < SILVER_PENNY_PROLONGED_MINUTES) return reading(channel, 'silver-penny-standard-bright', provenance)
      return reading(channel, 'silver-penny-prolonged-duller', provenance)
    case 'reversed':
      return reading(channel, 'silver-penny-reversed', provenance)
    case 'no-power':
      return reading(channel, 'silver-penny-no-power', provenance)
    case 'disconnected':
      return reading(channel, 'silver-penny-disconnected', provenance)
    default:
      return unavailable(channel, 'invalid', provenance)
  }
}

/** Derives one channel's observation from the apparatus. Learner-recorded channels are never derived. */
/** Guide Exp1 checkpoints (teacher guide pp. 3–8, proposal §6 table). */
export const STEEL_WOOL_EARLY_MINUTES = 15
export const STEEL_WOOL_LATE_MINUTES = 1440

const STEEL_WOOL_EARLY: Record<string, string> = {
  water: 'wool-little-early-change',
  saltWater: 'wool-murky-early',
  peroxide: 'wool-peroxide-early',
  peroxideSalt: 'wool-extensive-early',
}

const STEEL_WOOL_LATE: Record<string, string> = {
  water: 'wool-rust-late',
  saltWater: 'wool-rust-late',
  peroxide: 'wool-peroxide-late',
  peroxideSalt: 'wool-darkened-late',
}

/**
 * Exp1's qualitative guide observations. Identical steel wool, rendered
 * comparable only through the frozen simulated time: the early look needs
 * 15+ simulated minutes, the later look needs 24 hours. Values are the
 * guide's example outcomes (see the def's sources/assumptions), never a
 * corrosion rate.
 */
function deriveSteelWool(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  checkpoint: 'early' | 'late',
  simulatedMinutes: number,
): Observation {
  const medium = readsOf(def, apparatus, channel).options[0] ?? null
  if (!medium) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  const table = checkpoint === 'early' ? STEEL_WOOL_EARLY : STEEL_WOOL_LATE
  const value = table[medium]
  if (!value) return unavailable(channel, 'invalid', channelProvenance(channel))
  const needed = checkpoint === 'early' ? STEEL_WOOL_EARLY_MINUTES : STEEL_WOOL_LATE_MINUTES
  if (simulatedMinutes < needed) return unavailable(channel, 'too-early', channelProvenance(channel))
  return reading(channel, value, channelProvenance(channel))
}

/** Guide Exp4 qualitative outcomes: sample surface (lined/bare) × environment. */
const POLYCOAT_CODES: Record<string, Record<string, string>> = {
  bare: {
    water: 'can-bare-water',
    cola: 'can-bare-cola',
    vinegar: 'can-bare-vinegar',
    strongAcid: 'can-bare-strong-acid',
    strongBase: 'can-bare-strong-base',
    copperSulfateSalt: 'can-bare-copper-salt',
  },
  // Model extension (labelled in the UI/def, not a guide observation): scratched liner.
  damaged: {
    water: 'can-damaged-water',
    cola: 'can-damaged-cola',
    vinegar: 'can-damaged-vinegar',
    strongAcid: 'can-damaged-strong-acid',
    strongBase: 'can-damaged-strong-base',
    copperSulfateSalt: 'can-damaged-copper-salt',
  },
  lined: {
    water: 'can-lined-water',
    cola: 'can-lined-cola',
    vinegar: 'can-lined-vinegar',
    strongAcid: 'can-lined-strong-acid',
    strongBase: 'can-lined-strong-base',
    copperSulfateSalt: 'can-lined-copper-salt',
  },
}

/**
 * Exp4's qualitative guide observations. The polymer liner shields the
 * aluminium in mild environments; strong acid/base attack vigorously in
 * both sample states (amphoteric behaviour), leaving the liner behind
 * when it was present. Codes are the guide's representative outcomes —
 * never a rate.
 */
function derivePolyCoat(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
): Observation {
  const [sample, environment] = readsOf(def, apparatus, channel).options
  if (!sample || !environment) return unavailable(channel, 'missing-apparatus', channelProvenance(channel))
  const code = POLYCOAT_CODES[sample]?.[environment]
  if (!code) return unavailable(channel, 'invalid', channelProvenance(channel))
  return reading(channel, code, channelProvenance(channel))
}

export function deriveChannel(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  channel: ObservationChannelDef,
  values: SimulationValues = simulation,
  simulatedMinutes = 0,
): Observation {
  switch (channel.derivation) {
    case 'potential-difference':
      return derivePotentialDifference(def, apparatus, channel, values)
    case 'polycoat-reaction':
      return derivePolyCoat(def, apparatus, channel)
    case 'steel-wool-early':
      return deriveSteelWool(def, apparatus, channel, 'early', simulatedMinutes)
    case 'steel-wool-late':
      return deriveSteelWool(def, apparatus, channel, 'late', simulatedMinutes)
    case 'guide-cell-potential':
      return deriveGuideCellPotential(def, apparatus, channel, values)
    case 'guide-cell-roles':
      return deriveGuideCellRoles(def, apparatus, channel, values)
    case 'galvanic-roles':
      return deriveGalvanicRoles(def, apparatus, channel, values)
    case 'self-corrosion-rate':
      return deriveSelfCorrosionRate(def, apparatus, channel, values)
    case 'displacement-expectation':
      return deriveDisplacement(def, apparatus, channel, values)
    case 'electrolyte-presence':
      return deriveElectrolytePresence(def, apparatus, channel, values)
    case 'coating-barrier':
      return deriveCoatingBarrier(def, apparatus, channel, values)
    case 'tarnish-reversal-expectation':
      return deriveTarnishReversal(def, apparatus, channel, values, simulatedMinutes)
    case 'quick-silver-appearance':
      return deriveQuickSilverAppearance(def, apparatus, channel, values, simulatedMinutes)
    case 'plating-circuit':
      return derivePlatingCircuit(def, apparatus, channel, values, simulatedMinutes)
    case 'plating-appearance':
      return derivePlatingAppearance(def, apparatus, channel, values, simulatedMinutes)
    case 'learner-recorded':
      return unavailable(channel, 'invalid', {
        kind: channel.source.startsWith('FIXTURE') ? 'fixture' : 'learner-recorded',
        source: channel.source,
        placeholder: false,
      })
  }
}

/** Every derived channel's observation, in definition order. Learner-recorded channels are excluded. */
export function deriveAllObservations(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  values: SimulationValues = simulation,
  simulatedMinutes = 0,
): Observation[] {
  return def.channels
    .filter((c) => c.derivation !== 'learner-recorded')
    .map((c) => deriveChannel(def, apparatus, c, values, simulatedMinutes))
}

// -- Prediction grading --------------------------------------------------------

function metalVarValue(def: ExperimentDefinition, apparatus: Record<string, ApparatusValue>, varId: string): MetalId | null {
  if (variableDef(def, varId)?.kind !== 'metal') return null
  const v = apparatus[varId]
  return isMetal(v) ? v : null
}

function gradeByRule(
  def: ExperimentDefinition,
  apparatus: Record<string, ApparatusValue>,
  choiceId: string,
  grading: PredictionGrading,
  values: SimulationValues,
  simulatedMinutes = 0,
): 'right' | 'wrong' | 'ungraded' {
  switch (grading.kind) {
    case 'not-graded':
      return 'ungraded'
    case 'galvanic-anode': {
      const a = metalVarValue(def, apparatus, grading.metalVars[0])
      const b = metalVarValue(def, apparatus, grading.metalVars[1])
      if (!a || !b || a === b || isUnconfirmedPair(a, b, values)) return 'ungraded'
      const { anode } = galvanicCouple(a, b, values)
      if (anode === null) return 'ungraded'
      if (choiceId === 'A') return a === anode ? 'right' : 'wrong'
      if (choiceId === 'B') return b === anode ? 'right' : 'wrong'
      return 'ungraded'
    }
    case 'choice-in': {
      if (!def.prediction.choices.some((c) => c.id === choiceId)) return 'ungraded'
      return grading.choiceIds.includes(choiceId) ? 'right' : 'wrong'
    }
    case 'medium-most-changed': {
      // Guide Exp1: by 24 hours the peroxide+salt wool darkened/disintegrated in the guide example.
      if (typeof apparatus[grading.mediumVar] !== 'string') return 'ungraded'
      if (!def.prediction.choices.some((c) => c.id === choiceId)) return 'ungraded'
      return choiceId === 'peroxideSalt' ? 'right' : 'wrong'
    }
    case 'fastest-environment': {
      const metal = metalVarValue(def, apparatus, grading.metalVar)
      if (!metal) return 'ungraded'
      const env: Environment = { kind: 'dryAir', temperatureC: values.temperature.referenceC.value }
      const rates = def.prediction.choices
        .filter((c) => isEnvironment(c.id))
        .map((c) => ({ id: c.id, rate: selfCorrosionRate(metal, { ...env, kind: c.id as EnvironmentKind }, values) }))
      if (rates.length === 0) return 'ungraded'
      const max = Math.max(...rates.map((r) => r.rate))
      const fastest = rates.filter((r) => r.rate === max)
      if (fastest.length !== 1) return 'ungraded'
      return choiceId === fastest[0]!.id ? 'right' : 'wrong'
    }
    case 'activity-outcome': {
      const metal = metalVarValue(def, apparatus, grading.metalVar)
      if (!metal) return 'ungraded'
      return choiceId === guideDisplacementOutcome(metal) ? 'right' : 'wrong'
    }
    case 'guide-cell-anode': {
      void values
      const sample = apparatus[grading.sampleVar]
      if (typeof sample !== 'string' || !isGuideCellMetal(sample)) return 'ungraded'
      if (choiceId === 'sample') return 'right'
      if (choiceId === 'copper') return 'wrong'
      return 'ungraded'
    }
    case 'channel-value': {
      const channel = def.channels.find((c) => c.id === grading.channelId)
      if (!channel) return 'ungraded'
      const obs = deriveChannel(def, apparatus, channel, values, simulatedMinutes)
      if (obs.status !== 'reading' || typeof obs.value !== 'string') return 'ungraded'
      return obs.value === choiceId ? 'right' : 'wrong'
    }
  }
}

// -- Evidence checkpoints ------------------------------------------------------

function summarize(observations: Observation[]): ObservationSummary[] {
  return observations.map((o) =>
    o.status === 'reading'
      ? {
          channelId: o.channelId,
          status: o.status,
          value: o.value,
          unit: o.unit,
          reason: null,
          source: o.provenance.source,
          placeholder: o.provenance.placeholder,
        }
      : {
          channelId: o.channelId,
          status: o.status,
          value: null,
          unit: o.unit,
          reason: o.reason,
          source: o.provenance.source,
          placeholder: o.provenance.placeholder,
        },
  )
}

function appendCheckpoint(
  state: ExperimentSessionState,
  kind: EvidenceCheckpoint['kind'],
  phase: ExperimentPhase,
  rulesVersion?: number,
): EvidenceCheckpoint[] {
  return [
    ...state.checkpoints,
    {
      seq: state.checkpoints.length + 1,
      attempt: state.attempt,
      phase,
      kind,
      simulatedMinutes: state.simulatedMinutes,
      observations: summarize(state.observations ?? []),
      ...(kind === 'trial' ? { apparatus: { ...state.apparatus } } : {}),
      ...(kind === 'trial' && rulesVersion !== undefined ? { rulesVersion } : {}),
    },
  ]
}

/**
 * The rules stamp for a later look in the running attempt: the same as the
 * attempt's first trial checkpoint, so a trial started under the old rules
 * keeps them to its end.
 */
function attemptStamp(state: ExperimentSessionState): number | undefined {
  return state.checkpoints.find((c) => c.kind === 'trial' && c.attempt === state.attempt)?.rulesVersion
}

// -- The session reducer --------------------------------------------------------

function runTrial(state: ExperimentSessionState, def: ExperimentDefinition, values: SimulationValues): ExperimentSessionState {
  if (state.prediction === null) return state
  const grade = gradeByRule(def, state.apparatus, state.prediction.choiceId, def.prediction.grading, values, state.simulatedMinutes)
  const graded: PredictionRecord = { ...state.prediction, grade }
  const observations = deriveAllObservations(def, state.apparatus, values, state.simulatedMinutes)
  const withTrial: ExperimentSessionState = {
    ...state,
    phase: 'run',
    prediction: graded,
    predictionHistory: [...state.predictionHistory, graded],
    observations,
  }
  // A new trial is stamped with the definition's rules version, if it has one (Exp1 only today).
  return { ...withTrial, checkpoints: appendCheckpoint(withTrial, 'trial', 'run', def.completion.rulesVersion) }
}

function completeSession(state: ExperimentSessionState): ExperimentSessionState {
  return { ...state, phase: 'complete', hint: null, checkpoints: appendCheckpoint(state, 'completion', 'complete') }
}

/**
 * After the explanation is passed: complete only when the experiment's
 * official requirements are met (C04); otherwise return to the observe stage,
 * where the learner sees what evidence is still needed.
 */
function completeIfMet(state: ExperimentSessionState, def: ExperimentDefinition): ExperimentSessionState {
  return evaluateCompletion(def, state).complete ? completeSession(state) : { ...state, phase: 'observe', hint: null }
}

function advanceTime(state: ExperimentSessionState, minutes: number, def: ExperimentDefinition, values: SimulationValues): ExperimentSessionState {
  if (state.phase !== 'run' && state.phase !== 'observe') return state
  // Any minute inside a look's time range (e.g. 15 or 20 for the guide's 15–20-minute look), forward only.
  if (!Number.isInteger(minutes) || lookAt(def, minutes) === null || minutes <= state.simulatedMinutes) return state
  // The clock cannot pass a look whose note is still owed (Exp1 15–20 minutes, rules version 2).
  const owed = pendingLookNote(def, state)
  if (owed && minutes > (owed.maxMinutes ?? owed.minutes)) return state
  const moved: ExperimentSessionState = {
    ...state,
    simulatedMinutes: minutes,
    observations: deriveAllObservations(def, state.apparatus, values, minutes),
  }
  return { ...moved, checkpoints: appendCheckpoint(moved, 'trial', state.phase, attemptStamp(state)) }
}

function next(state: ExperimentSessionState, def: ExperimentDefinition, values: SimulationValues): ExperimentSessionState {
  switch (state.phase) {
    case 'setup':
      return apparatusStatus(def, state.apparatus).ready ? { ...state, phase: 'predict' } : state
    case 'predict':
      return runTrial(state, def, values)
    case 'run':
      // An owed note before a guide example (Exp1 15–20 minutes) comes first.
      return pendingLookNote(def, state) ? state : { ...state, phase: 'observe' }
    case 'observe': {
      if (!state.explainDone) return explanationOpen(def, state) ? { ...state, phase: 'explain' } : state
      return evaluateCompletion(def, state).complete ? completeSession(state) : state
    }
    default:
      return state
  }
}

function gradeExplanation(item: ExplanationItemDef, answer: string[]): boolean {
  switch (item.kind) {
    case 'single':
      return answer.length === 1 && answer[0] === item.correctChoiceId
    case 'multiple': {
      const correct = new Set(item.correctChoiceIds)
      return answer.length === correct.size && answer.every((id) => correct.has(id))
    }
    case 'sequence': {
      // Ids in one equivalent group compare as the same position-holder (C08).
      const groupOf = (id: string) => item.equivalentGroups?.find((g) => g.includes(id))?.[0] ?? id
      return (
        answer.length === item.correctOrder.length &&
        new Set(answer).size === answer.length &&
        answer.every((id, i) => groupOf(id) === groupOf(item.correctOrder[i]!))
      )
    }
  }
}

function validAnswer(item: ExplanationItemDef, answer: string[]): boolean {
  if (!Array.isArray(answer) || answer.length === 0) return false
  const ids = new Set(item.choices.map((c) => c.id))
  if (answer.some((a) => !ids.has(a))) return false
  if (new Set(answer).size !== answer.length) return false
  if (item.kind === 'single' && answer.length !== 1) return false
  if (item.kind === 'sequence' && answer.length !== item.choices.length) return false
  return true
}

/**
 * Feedback for a wrong answer: the picked distractor's own misconception
 * feedback when it has one (first such choice in answer order), else the
 * item-level incorrect feedback, else the hint.
 */
function wrongAnswerFeedback(item: ExplanationItemDef, answer: string[]): string {
  const fallback = item.feedbackIncorrect ?? item.hint
  if (item.kind === 'sequence') return fallback
  const correctIds = new Set(item.kind === 'single' ? [item.correctChoiceId] : item.correctChoiceIds)
  for (const id of answer) {
    if (correctIds.has(id)) continue
    const choice = item.choices.find((c) => c.id === id)
    if (choice?.feedback) return choice.feedback
  }
  return fallback
}

function answerExplain(state: ExperimentSessionState, answer: string[], def: ExperimentDefinition): ExperimentSessionState {
  const item = def.explanation[state.explainIndex]
  if (!item || !validAnswer(item, answer)) return state
  const correct = gradeExplanation(item, answer)
  const feedback = correct ? (item.feedbackCorrect ?? '') : wrongAnswerFeedback(item, answer)
  const record: ExplainAttemptRecord = { itemId: item.id, answer: [...answer], correct, feedback }
  const attempts = [...state.explainAttempts, record]
  const lastFeedback: ExplanationFeedback = { itemId: item.id, correct, text: feedback }
  if (!correct) {
    return {
      ...state,
      hint: item.hint,
      lastFeedback,
      explainAttempts: attempts,
      explainFirstTry: state.explainFirstTry.map((ok, i) => (i === state.explainIndex ? false : ok)),
    }
  }
  const last = state.explainIndex + 1 >= def.explanation.length
  if (!last) return { ...state, hint: null, lastFeedback, explainAttempts: attempts, explainIndex: state.explainIndex + 1 }
  const explained: ExperimentSessionState = { ...state, hint: null, lastFeedback, explainAttempts: attempts, explainDone: true }
  const withExplanation: ExperimentSessionState = {
    ...explained,
    checkpoints: appendCheckpoint(explained, 'explanation', 'explain'),
  }
  return completeIfMet(withExplanation, def)
}

export function experimentReducer(
  state: ExperimentSessionState,
  action: ExperimentAction,
  def: ExperimentDefinition,
  values: SimulationValues = simulation,
): ExperimentSessionState {
  switch (action.type) {
    case 'setVariable': {
      if (state.phase !== 'setup') return state
      const varDef = variableDef(def, action.id)
      if (!varDef) return state
      // Changing (or clearing) a governing variable cascades: dependents that
      // `requires` it are cleared rather than left set-but-inapplicable, which
      // would strand the setup with no way forward.
      const cascade = (apparatus: Record<string, ApparatusValue>): Record<string, ApparatusValue> => {
        const next = { ...apparatus }
        let changed = true
        while (changed) {
          changed = false
          for (const v of def.variables) {
            if (v.requires && next[v.requires.varId] !== v.requires.equals && v.id in next) {
              delete next[v.id]
              changed = true
            }
          }
        }
        return next
      }
      if (action.value === null) {
        if (!(action.id in state.apparatus)) return state
        const apparatus = { ...state.apparatus }
        delete apparatus[action.id]
        return { ...state, apparatus: cascade(apparatus) }
      }
      if (!validValue(varDef, action.value)) return state
      return { ...state, apparatus: cascade({ ...state.apparatus, [action.id]: action.value }) }
    }
    case 'setSimulatedMinutes': {
      if (state.phase !== 'setup') return state
      // Defs with timed looks start every trial at the first look and move
      // forward with advanceTime, so each look is actually made.
      if (def.looks && def.looks.length > 0) return state
      if (!Number.isFinite(action.minutes) || action.minutes < 0) return state
      return { ...state, simulatedMinutes: Math.floor(action.minutes) }
    }
    case 'next':
      return next(state, def, values)
    case 'predict': {
      if (state.phase !== 'predict') return state
      if (!def.prediction.choices.some((c) => c.id === action.choiceId)) return state
      return {
        ...state,
        prediction: { questionId: def.prediction.id, choiceId: action.choiceId, grade: 'ungraded', attempt: state.attempt },
      }
    }
    case 'recordObservation': {
      if (state.phase !== 'run' && state.phase !== 'observe') return state
      const channel = def.channels.find((c) => c.id === action.channelId)
      if (!channel || channel.derivation !== 'learner-recorded') return state
      const certainty = action.certainty
      if (certainty !== undefined && certainty !== 'observed' && certainty !== 'unsure' && certainty !== 'not-observed') return state
      // A learner who could not make the look may say so without inventing a description.
      if (action.text.trim() === '' && certainty !== 'not-observed') return state
      if (action.text.length > 500) return state
      if (channel.lookId !== undefined && lookAt(def, state.simulatedMinutes)?.id !== channel.lookId) return state
      // A note written before a guide example (Exp1's 15–20 minutes) is saved once per trial: saving it
      // shows the example and locks the note, so it cannot be rewritten after the reveal.
      if (
        channel.lookId !== undefined &&
        noteBeforeExampleChannel(def, channel.lookId) === channel.id &&
        state.learnerObservations.some((o) => o.channelId === channel.id && o.attempt === state.attempt)
      ) {
        return state
      }
      const value = action.value ?? null
      if (value !== null && !Number.isFinite(value)) return state
      return {
        ...state,
        learnerObservations: [
          ...state.learnerObservations,
          {
            channelId: channel.id,
            attempt: state.attempt,
            text: action.text.trim(),
            value,
            unit: channel.unit,
            simulatedMinutes: state.simulatedMinutes,
            ...(certainty ? { certainty } : {}),
          },
        ],
      }
    }
    case 'advanceTime':
      return advanceTime(state, action.minutes, def, values)
    case 'answerExplain':
      return state.phase === 'explain' ? answerExplain(state, action.answer, def) : state
    case 'setReflection': {
      if (state.phase === 'setup' || state.phase === 'predict') return state
      if (action.text.length > 1000) return state
      return action.text === state.reflection ? state : { ...state, reflection: action.text }
    }
    case 'retry': {
      if (state.phase === 'setup' || state.phase === 'predict') return state
      // The explanation check belongs to the investigation, not to each trial:
      // once passed, a new trial (the next liquid or metal) does not repeat it.
      const passed = state.checkpoints.some((c) => c.kind === 'explanation')
      if (passed) {
        return {
          ...state,
          phase: 'setup',
          attempt: state.attempt + 1,
          apparatus: {},
          simulatedMinutes: 0,
          prediction: null,
          observations: null,
          explainDone: true,
          lastFeedback: null,
          hint: null,
        }
      }
      return {
        ...state,
        phase: 'setup',
        attempt: state.attempt + 1,
        apparatus: {},
        simulatedMinutes: 0,
        prediction: null,
        observations: null,
        explainIndex: 0,
        explainDone: def.explanation.length === 0,
        explainFirstTry: def.explanation.map(() => true),
        lastFeedback: null,
        hint: null,
      }
    }
    case 'restart':
      return initialExperimentState(def)
  }
}

export interface ExperimentCompletion {
  /** 'mastered' = completed with every explanation item right on its first try. */
  status: 'completed' | 'mastered'
  attempts: number
  /** The first attempt's graded prediction, or null when no trial has run. */
  predictionFirstTry: PredictionRecord | null
  predictionFirstTryRight: boolean
  explanationFirstTryAll: boolean
  evidenceCheckpoints: number
  learnerObservations: number
  /** Simulated elapsed time of the completed attempt, in minutes. */
  simulatedMinutes: number
  /** Total explanation answers given (wrong retries included), across attempts. */
  explanationAttempts: number
  reflectionPresent: boolean
}

/** The completion record once the experiment's official requirements are met (C04); null until then. */
export function completionSummary(def: ExperimentDefinition, state: ExperimentSessionState): ExperimentCompletion | null {
  const evaluation = evaluateCompletion(def, state)
  if (!evaluation.complete) return null
  const first = state.predictionHistory[0] ?? null
  return {
    status: evaluation.status === 'mastered' ? 'mastered' : 'completed',
    attempts: state.attempt,
    predictionFirstTry: first,
    predictionFirstTryRight: first?.grade === 'right',
    explanationFirstTryAll: state.explainDone && state.explainFirstTry.every(Boolean),
    evidenceCheckpoints: state.checkpoints.length,
    learnerObservations: state.learnerObservations.length,
    simulatedMinutes: state.simulatedMinutes,
    explanationAttempts: state.explainAttempts.length,
    reflectionPresent: state.reflection.trim() !== '',
  }
}

// -- Checkpoint format: serialise, validate, migrate ---------------------------
// v4 (current): v3 plus formative-assessment records (explainAttempts, lastFeedback, reflection).
// v3: state incl. simulatedMinutes, evidence checkpoints included.
// v2: as v3 but without simulatedMinutes (filled 0 on migration).
// v1 (fixture only, created for migration tests — it never shipped): the same
// state without predictionHistory, learnerObservations or checkpoints.
// Anything else, or any state that fails validation, loads as damaged (null)
// rather than being guessed at.

export const SESSION_CHECKPOINT_VERSION = 5

export interface ExperimentSessionCheckpoint {
  version: 5
  experimentId: string
  state: ExperimentSessionState
}

export function toSessionCheckpoint(state: ExperimentSessionState): ExperimentSessionCheckpoint {
  return { version: 5, experimentId: state.experimentId, state: JSON.parse(JSON.stringify(state)) as ExperimentSessionState }
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStr = (v: unknown): v is string => typeof v === 'string'

function validPredictionRecord(p: unknown, def: ExperimentDefinition): p is PredictionRecord {
  return (
    isObj(p) &&
    p.questionId === def.prediction.id &&
    isStr(p.choiceId) &&
    def.prediction.choices.some((c) => c.id === p.choiceId) &&
    (p.grade === 'right' || p.grade === 'wrong' || p.grade === 'ungraded') &&
    isNum(p.attempt) &&
    Number.isInteger(p.attempt) &&
    p.attempt >= 1
  )
}

function validProvenance(p: unknown): boolean {
  return (
    isObj(p) &&
    (p.kind === 'sourced-model' || p.kind === 'learner-recorded' || p.kind === 'fixture') &&
    isStr(p.source) &&
    p.source.trim() !== '' &&
    typeof p.placeholder === 'boolean'
  )
}

function validObservation(o: unknown, def: ExperimentDefinition): o is Observation {
  if (!isObj(o) || !isStr(o.channelId)) return false
  const channel = def.channels.find((c) => c.id === o.channelId)
  if (!channel || channel.derivation === 'learner-recorded') return false
  if (o.unit !== channel.unit || !validProvenance(o.provenance)) return false
  if (o.status === 'reading') {
    return (isNum(o.value) || isStr(o.value)) && (o.range === undefined || (Array.isArray(o.range) && o.range.length === 2 && o.range.every(isNum)))
  }
  if (o.status === 'unavailable') {
    return (
      o.reason === 'missing-apparatus' ||
      o.reason === 'disconnected' ||
      o.reason === 'no-electrolyte' ||
      o.reason === 'below-threshold' ||
      o.reason === 'unconfirmed' ||
      o.reason === 'invalid' ||
      o.reason === 'nonconductive' ||
      o.reason === 'too-early'
    )
  }
  return false
}

function validSummary(s: unknown, def: ExperimentDefinition): s is ObservationSummary {
  return (
    isObj(s) &&
    isStr(s.channelId) &&
    def.channels.some((c) => c.id === s.channelId) &&
    (s.status === 'reading' || s.status === 'unavailable') &&
    (s.value === null || isNum(s.value) || isStr(s.value)) &&
    isStr(s.unit) &&
    (s.reason === null || isStr(s.reason)) &&
    isStr(s.source) &&
    typeof s.placeholder === 'boolean'
  )
}

function validLearnerObservation(o: unknown, def: ExperimentDefinition): boolean {
  return (
    isObj(o) &&
    isStr(o.channelId) &&
    def.channels.some((c) => c.id === o.channelId && c.derivation === 'learner-recorded') &&
    isNum(o.attempt) &&
    o.attempt >= 1 &&
    isStr(o.text) &&
    (o.value === null || isNum(o.value)) &&
    isStr(o.unit) &&
    (o.simulatedMinutes === undefined || (isNum(o.simulatedMinutes) && o.simulatedMinutes >= 0)) &&
    (o.certainty === undefined || o.certainty === 'observed' || o.certainty === 'unsure' || o.certainty === 'not-observed')
  )
}

/** A trial checkpoint's recorded apparatus: every entry must be a current variable with a valid value. */
function validCheckpointApparatus(a: unknown, def: ExperimentDefinition): boolean {
  if (a === undefined) return true
  if (!isObj(a)) return false
  return Object.entries(a).every(([id, value]) => {
    const varDef = variableDef(def, id)
    return varDef !== undefined && validValue(varDef, value)
  })
}

function validState(s: Obj, def: ExperimentDefinition): boolean {
  if (!isObj(s.apparatus)) return false
  for (const [id, value] of Object.entries(s.apparatus)) {
    const varDef = variableDef(def, id)
    if (!varDef || !validValue(varDef, value)) return false
  }
  const ok =
    s.experimentId === def.experimentId &&
    typeof s.phase === 'string' &&
    (PHASES as readonly string[]).includes(s.phase) &&
    isNum(s.attempt) &&
    Number.isInteger(s.attempt) &&
    s.attempt >= 1 &&
    isNum(s.simulatedMinutes) &&
    s.simulatedMinutes >= 0 &&
    (s.prediction === null || validPredictionRecord(s.prediction, def)) &&
    Array.isArray(s.predictionHistory) &&
    s.predictionHistory.every((p) => validPredictionRecord(p, def)) &&
    (s.observations === null || (Array.isArray(s.observations) && s.observations.every((o) => validObservation(o, def)))) &&
    Array.isArray(s.learnerObservations) &&
    s.learnerObservations.every(
      (o) =>
        validLearnerObservation(o, def),
    ) &&
    isNum(s.explainIndex) &&
    Number.isInteger(s.explainIndex) &&
    s.explainIndex >= 0 &&
    s.explainIndex < Math.max(1, def.explanation.length) &&
    Array.isArray(s.explainFirstTry) &&
    s.explainFirstTry.length === def.explanation.length &&
    s.explainFirstTry.every((b) => typeof b === 'boolean') &&
    typeof s.explainDone === 'boolean' &&
    Array.isArray(s.explainAttempts) &&
    s.explainAttempts.every(
      (a) =>
        isObj(a) &&
        isStr(a.itemId) &&
        def.explanation.some((item) => item.id === a.itemId) &&
        Array.isArray(a.answer) &&
        a.answer.every(isStr) &&
        typeof a.correct === 'boolean' &&
        isStr(a.feedback),
    ) &&
    (s.lastFeedback === null ||
      (isObj(s.lastFeedback) &&
        isStr(s.lastFeedback.itemId) &&
        typeof s.lastFeedback.correct === 'boolean' &&
        isStr(s.lastFeedback.text) &&
        def.explanation.some((item) => item.id === (s.lastFeedback as { itemId: string }).itemId))) &&
    isStr(s.reflection) &&
    s.reflection.length <= 1000 &&
    (s.hint === null || isStr(s.hint)) &&
    Array.isArray(s.checkpoints) &&
    s.checkpoints.every(
      (c) =>
        isObj(c) &&
        isNum(c.seq) &&
        Number.isInteger(c.seq) &&
        c.seq >= 1 &&
        isNum(c.attempt) &&
        c.attempt >= 1 &&
        isNum(c.simulatedMinutes) &&
        c.simulatedMinutes >= 0 &&
        typeof c.phase === 'string' &&
        (PHASES as readonly string[]).includes(c.phase) &&
        (c.kind === 'trial' || c.kind === 'explanation' || c.kind === 'completion') &&
        Array.isArray(c.observations) &&
        c.observations.every((o) => validSummary(o, def)) &&
        validCheckpointApparatus(c.apparatus, def) &&
        (c.rulesVersion === undefined || (isNum(c.rulesVersion) && Number.isInteger(c.rulesVersion) && c.rulesVersion >= 1)),
    )
  if (!ok) return false
  const seqs = (s.checkpoints as { seq: number }[]).map((c) => c.seq)
  if (!seqs.every((n, i) => i === 0 || n > seqs[i - 1]!)) return false
  // Cross-field agreement, as in the mission checkpoint loader.
  if (s.phase === 'complete' && !(s.explainDone || def.explanation.length === 0)) return false
  if (s.phase === 'explain' && s.explainDone) return false
  // Observations freeze when the trial runs, so every later phase carries them.
  if (s.phase !== 'setup' && s.phase !== 'predict' && s.observations === null) return false
  return true
}

/** Upgrades a v1 fixture checkpoint to the v2 shape, or null when it cannot be recognised. */
function migrateV1(state: Obj): Obj | null {
  if (!isObj(state)) return null
  const observations = Array.isArray(state.observations) ? state.observations : []
  return {
    ...state,
    predictionHistory: state.prediction === null || state.prediction === undefined ? [] : [state.prediction],
    learnerObservations: [],
    checkpoints:
      observations.length > 0
        ? [
            {
              seq: 1,
              attempt: typeof state.attempt === 'number' ? state.attempt : 1,
              phase: typeof state.phase === 'string' ? state.phase : 'observe',
              kind: 'trial',
              observations: observations.map((o) =>
                isObj(o) && o.status === 'reading'
                  ? { channelId: o.channelId, status: 'reading', value: o.value, unit: o.unit, reason: null, source: isObj(o.provenance) && isStr(o.provenance.source) ? o.provenance.source : '', placeholder: isObj(o.provenance) ? o.provenance.placeholder === true : false }
                  : isObj(o)
                    ? { channelId: o.channelId, status: 'unavailable', value: null, unit: o.unit, reason: typeof o.reason === 'string' ? o.reason : 'invalid', source: isObj(o.provenance) && isStr(o.provenance.source) ? o.provenance.source : '', placeholder: isObj(o.provenance) ? o.provenance.placeholder === true : false }
                    : null,
              ),
            },
          ]
        : [],
    hint: typeof state.hint === 'string' ? state.hint : null,
  }
}

/** Fills the formative-assessment fields (added in v4) with empty defaults through a v3-shaped state. */
function fillFormative(state: Obj): Obj {
  return { ...state, explainAttempts: [], lastFeedback: null, reflection: '' }
}

/** Fills simulatedMinutes (added in v3) with 0 through a v2-shaped state. */
function fillSimulatedMinutes(state: Obj): Obj {
  return {
    ...state,
    simulatedMinutes: 0,
    checkpoints: Array.isArray(state.checkpoints)
      ? state.checkpoints.map((c) => (isObj(c) ? { ...c, simulatedMinutes: 0 } : c))
      : state.checkpoints,
  }
}

/**
 * Repairs content drift between the def a session was saved against and the
 * current def (items added/removed, choices renamed, variables dropped):
 * entries that no longer exist in the def are dropped or defaulted so the
 * learner's session survives a content update, instead of loading as
 * damaged and being wiped. Structural corruption (wrong types, broken
 * cross-field invariants) is NOT repaired here — validState still rejects it.
 */
function repairState(state: Obj, def: ExperimentDefinition): Obj {
  const out: Obj = { ...state }
  if (isObj(out.apparatus)) {
    const apparatus: Record<string, unknown> = {}
    for (const [id, value] of Object.entries(out.apparatus)) {
      const varDef = variableDef(def, id)
      if (varDef && validValue(varDef, value)) apparatus[id] = value
    }
    out.apparatus = apparatus
  }
  if (out.prediction !== null && out.prediction !== undefined && !validPredictionRecord(out.prediction, def)) {
    out.prediction = null
  }
  if (Array.isArray(out.predictionHistory)) {
    out.predictionHistory = out.predictionHistory.filter((rec) => validPredictionRecord(rec, def))
  }
  if (Array.isArray(out.observations)) {
    out.observations = out.observations.filter((o) => validObservation(o, def))
  }
  if (Array.isArray(out.learnerObservations)) {
    out.learnerObservations = out.learnerObservations.filter(
      (o) =>
        validLearnerObservation(o, def),
    )
  }
  if (Array.isArray(out.explainFirstTry) && out.explainFirstTry.every((b) => typeof b === 'boolean')) {
    const firstTry = [...(out.explainFirstTry as boolean[])]
    while (firstTry.length < def.explanation.length) firstTry.push(true)
    out.explainFirstTry = firstTry.slice(0, def.explanation.length)
  }
  if (Array.isArray(out.explainAttempts)) {
    out.explainAttempts = out.explainAttempts.filter((a) => {
      if (!isObj(a) || !isStr(a.itemId)) return false
      const item = def.explanation.find((candidate) => candidate.id === a.itemId)
      return (
        item !== undefined &&
        Array.isArray(a.answer) &&
        a.answer.every(isStr) &&
        a.answer.every((id) => item.choices.some((c) => c.id === id)) &&
        typeof a.correct === 'boolean' &&
        isStr(a.feedback)
      )
    })
  }
  const lastFeedback: unknown = out.lastFeedback
  if (
    isObj(lastFeedback) &&
    !(isStr(lastFeedback.itemId) && def.explanation.some((item) => item.id === (lastFeedback as { itemId: string }).itemId))
  ) {
    out.lastFeedback = null
  }
  if (isNum(out.explainIndex) && Number.isInteger(out.explainIndex) && out.explainIndex >= 0) {
    out.explainIndex = Math.min(out.explainIndex, Math.max(0, def.explanation.length - 1))
  }
  if (Array.isArray(out.checkpoints)) {
    out.checkpoints = out.checkpoints.map((c) =>
      isObj(c) && Array.isArray(c.observations)
        ? (() => {
            const kept: Obj = { ...c, observations: c.observations.filter((o) => validSummary(o, def)) }
            // Apparatus from older content that no longer validates cannot be
            // attributed to a condition: drop it rather than guess.
            if (!validCheckpointApparatus(kept.apparatus, def)) delete kept.apparatus
            return kept
          })()
        : c,
    )
  }
  return out
}

/** The saved session state, migrated to the current version, or null when missing/damaged/from another experiment. */
export function fromSessionCheckpoint(raw: unknown, def: ExperimentDefinition): ExperimentSessionState | null {
  if (!isObj(raw) || !isObj(raw.state) || raw.experimentId !== def.experimentId) return null
  let state: Obj
  // v5 adds optional fields only (trial apparatus, note minutes/certainty), so v4 loads unchanged.
  if (raw.version === 5 || raw.version === 4) {
    state = raw.state
  } else if (raw.version === 3) {
    state = fillFormative(raw.state)
  } else if (raw.version === 2) {
    state = fillFormative(fillSimulatedMinutes(raw.state))
  } else if (raw.version === 1) {
    const migrated = migrateV1(raw.state)
    if (!migrated) return null
    state = fillFormative(fillSimulatedMinutes(migrated))
  } else {
    return null
  }
  const repaired = repairState(state, def)
  if (!validState(repaired, def)) return null
  const loaded = repaired as unknown as ExperimentSessionState
  // A session saved as 'complete' under the pre-C04 rule (one trial plus the
  // explanation) is not official completion. It reopens at the observe stage
  // with all its evidence kept, and shows what is still needed.
  if (loaded.phase === 'complete' && !evaluateCompletion(def, loaded).complete) {
    return { ...loaded, phase: 'observe', hint: null }
  }
  return loaded
}
