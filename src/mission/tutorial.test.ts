import { describe, expect, it } from 'vitest'
import { benchReducer, emptyBench } from './bench'
import { furthest, tutorialStep } from './tutorial'

describe('tutorial steps', () => {
  it('start with placing the steel', () => {
    expect(tutorialStep(emptyBench, false)).toBe('place')
    // Another metal does not count, and holding steel is not placing it.
    expect(tutorialStep(benchReducer(emptyBench, { type: 'place', metal: 'Cu', slot: 0 }), false)).toBe('place')
    expect(tutorialStep(benchReducer(emptyBench, { type: 'pick', metal: 'Fe' }), false)).toBe('place')
  })

  it('go on to clipping once steel is in either slot', () => {
    expect(tutorialStep(benchReducer(emptyBench, { type: 'place', metal: 'Fe', slot: 1 }), false)).toBe('clip')
  })

  it('need the clip on the steel, not on another metal', () => {
    let b = benchReducer(emptyBench, { type: 'place', metal: 'Cu', slot: 0 })
    b = benchReducer(b, { type: 'place', metal: 'Fe', slot: 1 })
    b = benchReducer(b, { type: 'clip', slot: 0 })
    expect(tutorialStep(b, false)).toBe('clip')
    b = benchReducer(b, { type: 'clip', slot: 1 })
    expect(tutorialStep(b, false)).toBe('dial')
  })

  it('finish when the dial has turned', () => {
    let b = benchReducer(emptyBench, { type: 'place', metal: 'Fe', slot: 0 })
    b = benchReducer(b, { type: 'clip', slot: 0 })
    expect(tutorialStep(b, true)).toBe('done')
  })

  it('furthest never goes backwards', () => {
    expect(furthest('dial', 'place')).toBe('dial')
    expect(furthest('place', 'clip')).toBe('clip')
  })
})
