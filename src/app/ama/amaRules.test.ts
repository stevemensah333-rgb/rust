import { describe, expect, it } from 'vitest'
import { amaForFieldScan, amaForFieldSuggestion } from './amaRules'

describe('Ama in Field Scan (A16): deterministic, on request, from reviewed text only', () => {
  it('Field Scan: safety first, and it never claims what a photo shows', () => {
    expect(amaForFieldScan(1).ruleId).toBe('field-scan:1')
    expect(amaForFieldScan(1).text).toMatch(/safe/i)
    expect(amaForFieldScan(3).maxLevel).toBe(3)
    for (let level = 1; level <= 3; level++) expect(amaForFieldScan(level).text).not.toMatch(/galvanic corrosion is|this is rust|unsafe structure/i)
  })

  it('after an experimental AI suggestion: look for yourself first, you may disagree, and no verdict about the object', () => {
    expect(amaForFieldSuggestion(1).ruleId).toBe('field-suggestion:1')
    expect(amaForFieldSuggestion(1).text).toMatch(/look for yourself/i)
    expect(amaForFieldSuggestion(2).text).toMatch(/can be wrong/i)
    expect(amaForFieldSuggestion(2).text).toMatch(/your own words/i)
    expect(amaForFieldSuggestion(9).level).toBe(3)
    for (let level = 1; level <= 3; level++) {
      expect(amaForFieldSuggestion(level).text).not.toMatch(/%|\d|\bsafe\b|\bclean\b|severe|severity|structur|this is rust|caused by/i)
    }
  })
})
