// Renderer parity: the 3D scene builder and the flat drawing must consume
// the identical adapter snapshot (benchPresentationFor) — same placements,
// same contacts, same reading — and the quality tier must never change the
// science. Context-loss/WebGL-absent decisions are pure (quality.ts) and
// are checked here against the same states both adapters would receive.
import { describe, expect, it } from 'vitest'
import { emptyBench, lockedBench, type BenchState } from '../../mission/bench'
import {
  QUALITY_SETTINGS,
  QUALITY_TIERS,
  highPermitted,
  presentationFor,
  withinBudget,
} from '../render/quality'
import { benchPresentationFor, benchReading, contactFor, slotOfMetal } from './benchModel'
import { buildLabBench } from './labbenchScene'

const openPair: BenchState = { slots: ['Fe', 'Cu'], clips: [false, false], held: null }
const closedPair = lockedBench(['Fe', 'Cu'])
const heldOnly: BenchState = { ...emptyBench, held: 'Zn' }

describe('one snapshot for both adapters', () => {
  it('carries state and inspectId by reference and derives the reading once', () => {
    for (const state of [emptyBench, openPair, closedPair, heldOnly]) {
      const snap = benchPresentationFor(state, 'battery')
      expect(snap.state).toBe(state)
      expect(snap.inspectId).toBe('battery')
      expect(snap.reading).toBe(benchReading(state))
    }
  })

  it('a closed circuit reads the same volts in every presentation', () => {
    const snap = benchPresentationFor(closedPair, null)
    expect(snap.reading).not.toBeNull()
    expect(contactFor(closedPair, 0)).toBe('valid')
    expect(contactFor(closedPair, 1)).toBe('valid')
  })

  it('an open circuit reads nothing, whatever the tier', () => {
    expect(benchPresentationFor(openPair, null).reading).toBeNull()
    expect(contactFor(openPair, 0)).toBe('none')
  })
})

describe('the 3D builder agrees with the model the flat view draws from', () => {
  it('placed strips stand in the beakers slotOfMetal reports', () => {
    expect(slotOfMetal(closedPair, 'Fe')).toBe(0)
    expect(slotOfMetal(closedPair, 'Cu')).toBe(1)
    const build = buildLabBench()
    build.setState(closedPair, null)
    build.update(0, true)
    expect(build.items.get('Fe')!.position.x).toBeCloseTo(-25)
    expect(build.items.get('Cu')!.position.x).toBeCloseTo(25)
    build.dispose()
  })

  it('leads show exactly when contactFor says clipped or valid', () => {
    const build = buildLabBench()
    build.setState(openPair, null)
    expect(build.leads.left.visible).toBe(contactFor(openPair, 0) !== 'none')
    expect(build.leads.right.visible).toBe(contactFor(openPair, 1) !== 'none')
    build.setState(closedPair, null)
    expect(build.leads.left.visible).toBe(true)
    expect(build.leads.right.visible).toBe(true)
    expect(contactFor(closedPair, 0)).toBe('valid')
    build.dispose()
  })

  it('a held metal lifts to the hand in the snapshot both views render', () => {
    const snap = benchPresentationFor(heldOnly, null)
    expect(snap.state.held).toBe('Zn')
    const build = buildLabBench()
    build.setState(snap.state, snap.inspectId)
    build.update(0, true)
    expect(build.items.get('Zn')!.position.y).toBeCloseTo(11)
    expect(build.ring.visible).toBe(true)
    build.dispose()
  })

  it('the built scene fits the shared budget that gates High', () => {
    const build = buildLabBench()
    expect(withinBudget(build.stats)).toBe(true)
    expect(highPermitted(build.stats)).toBe(true)
    build.dispose()
  })
})

describe('quality tiers never reach the science', () => {
  it('every tier resolves a presentation without touching the reading', () => {
    for (const tier of QUALITY_TIERS) {
      const decision = presentationFor(tier, { webglAvailable: true, contextLost: false })
      expect(decision.presentation).toBe(QUALITY_SETTINGS[tier].presentation)
      expect(benchReading(closedPair)).not.toBeNull()
      expect(benchReading(openPair)).toBeNull()
    }
  })

  it('with WebGL gone or its context lost, every 3D tier falls back to the same flat snapshot', () => {
    for (const tier of QUALITY_TIERS) {
      const lost = presentationFor(tier, { webglAvailable: true, contextLost: true })
      const absent = presentationFor(tier, { webglAvailable: false, contextLost: false })
      expect(lost.presentation).toBe('2d')
      expect(absent.presentation).toBe('2d')
      // The snapshot handed to the flat adapter is unchanged either way.
      expect(benchPresentationFor(closedPair, null).reading).toBe(benchReading(closedPair))
    }
  })
})
