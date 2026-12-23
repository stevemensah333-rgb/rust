import { describe, expect, it } from 'vitest'
import { experimentDefs } from '../../content/experimentDefs'
import { BENCH_OWNED_VARIABLES, setupPanelOffers } from './benchContract'

describe('bench renderer contract', () => {
  it('names only real experiments and real variables as bench-owned', () => {
    for (const [experimentId, varIds] of Object.entries(BENCH_OWNED_VARIABLES)) {
      const def = experimentDefs.find((d) => d.experimentId === experimentId)
      expect(def, experimentId).toBeDefined()
      for (const varId of varIds) {
        expect(def!.variables.map((v) => v.id), `${experimentId}.${varId}`).toContain(varId)
      }
    }
  })

  it('never offers a bench-owned choice twice, and keeps every other variable in the set-up panel', () => {
    expect(setupPanelOffers('corrosion-exposure', 'medium')).toBe(false)
    expect(setupPanelOffers('poly-coat', 'environment')).toBe(false)
    expect(setupPanelOffers('fruit-juice-objective', 'metalA')).toBe(true)
    expect(setupPanelOffers('unknown-lab', 'anything')).toBe(true)
  })
})
