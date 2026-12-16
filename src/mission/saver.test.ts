import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { missions } from '../content/missions'
import { initialState, type MissionState } from './flow'
import { createMissionSaver } from './saver'

const mission = missions.find((m) => m.id === 'shipyard')!
const at = (over: Partial<MissionState>): MissionState => ({ ...initialState(mission, true), step: 'run', pair: ['Fe', 'Cu'], ...over })

describe('createMissionSaver', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const setup = (initial: MissionState) => {
    const save = vi.fn()
    const markTutorial = vi.fn()
    return { save, markTutorial, saver: createMissionSaver({ initial, save, markTutorial, delayMs: 500 }) }
  }

  it('does not save the state it was given', () => {
    const start = at({})
    const { saver, save } = setup(start)
    saver.push(start)
    expect(save).not.toHaveBeenCalled()
  })

  it('saves a dial drag at most once per 500 ms, with the latest value', () => {
    const start = at({})
    const { saver, save } = setup(start)
    let s = start
    for (let i = 1; i <= 20; i++) {
      s = { ...s, dialYears: i }
      saver.push(s)
      vi.advanceTimersByTime(10)
    }
    expect(save).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0]![0].dialYears).toBe(20)
  })

  it('saves any other change straight away, and takes the pending dial value with it', () => {
    const start = at({})
    const { saver, save } = setup(start)
    const turned = { ...start, dialYears: 5 }
    saver.push(turned)
    const next = { ...turned, step: 'observe' as const }
    saver.push(next)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenLastCalledWith(next)
    vi.advanceTimersByTime(1000)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('flush writes a pending dial value now', () => {
    const start = at({})
    const { saver, save } = setup(start)
    saver.push({ ...start, dialYears: 7 })
    saver.flush()
    expect(save).toHaveBeenCalledTimes(1)
    saver.flush()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('marks the tutorial done once, not on every save', () => {
    const start = at({ tutorialDone: true })
    const { saver, markTutorial } = setup(start)
    let s = start
    for (const step of ['observe', 'explain', 'fix'] as const) {
      s = { ...s, step }
      saver.push(s)
    }
    expect(markTutorial).toHaveBeenCalledTimes(1)
  })
})
