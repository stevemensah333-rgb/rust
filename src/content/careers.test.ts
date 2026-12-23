import { describe, expect, it } from 'vitest'
import { CAREER_BY_EXPERIMENT, CAREER_LINK_BY_EXPERIMENT, careerForExperiment, careerLinkForExperiment, careers } from './careers'

describe('career cards', () => {
  it('gives every mapped lab a real card and a short link line', () => {
    for (const [experimentId, careerId] of Object.entries(CAREER_BY_EXPERIMENT)) {
      expect(careers.some((c) => c.id === careerId)).toBe(true)
      expect(careerForExperiment(experimentId)).toBeDefined()
      const line = careerLinkForExperiment(experimentId)
      expect(line, experimentId).toBeTruthy()
      expect(line!.length).toBeLessThan(240)
    }
    expect(Object.keys(CAREER_LINK_BY_EXPERIMENT).sort()).toEqual(Object.keys(CAREER_BY_EXPERIMENT).sort())
  })

  it('has no card for the quick-silver lab by design', () => {
    expect(careerForExperiment('quick-silver')).toBeUndefined()
  })
})
