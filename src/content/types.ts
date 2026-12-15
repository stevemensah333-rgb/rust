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
}

export interface LessonPlan {
  id: string
  missionId: string
  title: string
  objectives: string[]
  steps: string[]
  safetyNotes: string[]
  standards: string[]
  modelLeavesOut: string[]
}

export type EnvironmentFactor = 'moisture' | 'chloride' | 'oxygen' | 'temperature'

export interface SimulationValues {
  potentialsV: Partial<Record<MetalId, SourcedValue>>
  environmentFactors: Partial<Record<EnvironmentFactor, SourcedValue>>
}
