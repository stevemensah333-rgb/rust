// When to save a mission. A dial drag changes the state many times a second, so those changes are
// written at most every 500 ms; every other change is written straight away. Plain TypeScript.
import type { MissionState } from './flow'

interface Options {
  /** The state the mission loaded with: it is already saved. */
  initial: MissionState
  save: (s: MissionState) => void
  /** Called once, the first time a save happens with the tutorial done. */
  markTutorial: () => void
  delayMs?: number
}

const sameApartFromDial = (a: MissionState, b: MissionState) =>
  (Object.keys(a) as (keyof MissionState)[]).every((k) => k === 'dialYears' || a[k] === b[k])

export function createMissionSaver({ initial, save, markTutorial, delayMs = 500 }: Options) {
  let previous = initial
  let pending: MissionState | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let tutorialMarked = false

  const write = (s: MissionState) => {
    save(s)
    if (s.tutorialDone && !tutorialMarked) {
      tutorialMarked = true
      markTutorial()
    }
  }
  const flush = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
    const s = pending
    pending = null
    if (s) write(s)
  }

  return {
    push(state: MissionState) {
      if (state === previous) return
      const dialOnly = sameApartFromDial(previous, state)
      previous = state
      if (dialOnly) {
        pending = state
        timer ??= setTimeout(flush, delayMs)
        return
      }
      if (timer !== null) clearTimeout(timer)
      timer = null
      pending = null
      write(state)
    },
    flush,
  }
}
