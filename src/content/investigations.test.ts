import { describe, expect, it } from 'vitest'
import { experimentDefs } from './experimentDefs'
import { experiments } from './experiments'
import {
  investigationAt,
  investigationFor,
  investigationLocations,
  investigations,
  isOfficialExperimentId,
  retiredTownRoutes,
  locationFor,
  OFFICIAL_EXPERIMENT_IDS,
} from './investigations'
import { lessonPlans } from './lessonPlans'

describe('canonical investigation registry (C02)', () => {
  it('has exactly the six existing official IDs, in official number order', () => {
    expect(investigations.map((i) => i.experimentId)).toEqual([...OFFICIAL_EXPERIMENT_IDS])
    expect(investigations.map((i) => i.number)).toEqual([1, 2, 3, 4, 5, 6])
    // Existing IDs, not new ones: the catalogue already uses these exact IDs and numbers.
    expect(experiments.map((e) => [e.id, e.number])).toEqual(investigations.map((i) => [i.experimentId, i.number]))
  })

  it('maps the proposal §3.3 locations one-to-one', () => {
    expect(Object.fromEntries(investigations.map((i) => [i.locationId, i.number]))).toEqual({
      harbour: 1,
      'materials-workshop': 2,
      shipyard: 3,
      market: 4,
      'restoration-studio': 5,
      'plating-facility': 6,
    })
    expect(new Set(investigations.map((i) => i.locationId)).size).toBe(6)
    expect(investigationLocations.map((l) => l.id).sort()).toEqual(investigations.map((i) => i.locationId).sort())
    for (const loc of investigationLocations) expect(investigationAt(loc.id).locationId).toBe(loc.id)
  })

  it('references an existing lab definition, assessment and lesson plan for every investigation', () => {
    for (const inv of investigations) {
      const def = experimentDefs.find((d) => d.experimentId === inv.experimentId)
      expect(def, inv.experimentId).toBeDefined()
      expect(def!.explanation.length, `${inv.experimentId} assessment items`).toBeGreaterThan(0)
      expect(lessonPlans.some((p) => p.experimentId === inv.experimentId), `${inv.experimentId} lesson plan`).toBe(true)
    }
  })

  it('keeps briefings short and free of numbers, so they never pre-display a reading', () => {
    const withBriefing = investigations.filter((i) => i.briefing)
    expect(withBriefing.map((i) => i.experimentId)).toContain('fruit-juice-objective')
    for (const inv of withBriefing) {
      expect(inv.briefing!.length, inv.experimentId).toBeLessThanOrEqual(260)
      expect(inv.briefing!, inv.experimentId).not.toMatch(/\d/)
      expect(inv.briefing!.toLowerCase(), inv.experimentId).not.toMatch(/anode|cathode|volt/)
    }
  })

  it('keeps the catalogue town line in step with the registry location', () => {
    for (const inv of investigations) {
      const exp = experiments.find((e) => e.id === inv.experimentId)!
      const word = locationFor(inv.locationId).name.split(' ')[0]!.toLowerCase()
      expect(exp.townLink.toLowerCase(), inv.experimentId).toContain(word)
    }
  })

  it('names The Rusting Pier as Exp1 context only, with no other invented titles', () => {
    expect(investigationFor('corrosion-exposure')?.contextTitle).toBe('The Rusting Pier')
    expect(investigations.filter((i) => i.contextTitle !== undefined)).toHaveLength(1)
  })

  it('lists the old town routes, none of which is an official investigation', () => {
    expect(Object.keys(retiredTownRoutes).sort()).toEqual(['bridge', 'market', 'pier', 'pipeline', 'shipyard'])
    for (const id of Object.keys(retiredTownRoutes)) expect(isOfficialExperimentId(id)).toBe(false)
    for (const entry of Object.values(retiredTownRoutes)) {
      if (entry.contextFor) expect(isOfficialExperimentId(entry.contextFor)).toBe(true)
    }
  })

  it('rejects unknown and legacy IDs as official', () => {
    expect(isOfficialExperimentId('shipyard')).toBe(false)
    expect(isOfficialExperimentId('Corrosion-Exposure')).toBe(false)
    expect(isOfficialExperimentId('poly-coat')).toBe(true)
  })
})
