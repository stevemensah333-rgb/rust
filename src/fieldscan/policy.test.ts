// The rust checker's decision rule and its wording (owner decisions, 25 Dec 2026).
import { describe, expect, it } from 'vitest'
import { strings } from '../content/strings'
import { decideOutcome } from './policy'

describe('three outcomes at the locked 0.55 cut', () => {
  it('boundaries: 0.5499 is no obvious corrosion; 0.55 is possible corrosion', () => {
    expect(decideOutcome([0.5499])).toEqual({ kind: 'no-obvious-corrosion' })
    expect(decideOutcome([0.55])).toEqual({ kind: 'possible-corrosion' })
    expect(decideOutcome(new Float32Array([0.55]))).toEqual({ kind: 'possible-corrosion' })
    expect(decideOutcome(new Float32Array([0.5499]))).toEqual({ kind: 'no-obvious-corrosion' })
    expect(decideOutcome([0])).toEqual({ kind: 'no-obvious-corrosion' })
    expect(decideOutcome([1])).toEqual({ kind: 'possible-corrosion' })
  })

  it('invalid output is never guessed: NaN, out of range, wrong length or missing', () => {
    for (const bad of [[Number.NaN], [-0.1], [1.1], [Number.POSITIVE_INFINITY], [], [0.9, 0.9]]) {
      expect(decideOutcome(bad)).toEqual({ kind: 'unsuitable', reason: 'invalid-output' })
    }
    expect(decideOutcome(null)).toEqual({ kind: 'unsuitable', reason: 'invalid-output' })
    expect(decideOutcome(undefined)).toEqual({ kind: 'unsuitable', reason: 'invalid-output' })
    expect(decideOutcome(['0.9' as unknown as number])).toEqual({ kind: 'unsuitable', reason: 'invalid-output' })
  })

  it('an outcome carries no number', () => {
    for (const v of [0, 0.3, 0.55, 0.99]) expect(Object.values(decideOutcome([v])).every((x) => typeof x !== 'number')).toBe(true)
  })
})

describe('rust checker wording', () => {
  const t = strings.fieldScanChecker
  it('uses the owner-approved outcome lines', () => {
    expect(t.outcomes.possible).toBe('Possible corrosion detected')
    expect(t.outcomes.none).toBe('No obvious corrosion detected. Try another photo.')
    expect(t.outcomes.unsuitable).toBe('We couldn\u2019t check this photo. Try another one.')
    expect(t.outcomes.noneNext).toMatch(/does not mean the metal has no rust/)
    expect(t.outcomes.noneNext).toMatch(/closer|brighter/)
    expect(t.outcomes.possibleNext).toMatch(/cannot tell you if the metal is safe/)
    expect(t.download('13.5')).toBe('Download the rust checker (13.5 MB)')
  })

  it('never a score, probability, "clean", "no corrosion" or "diagnosis"; "safe" only to say it cannot tell', () => {
    const flat = (v: unknown): string[] =>
      typeof v === 'function' ? [String(v('1', '2'))] : typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(flat) : typeof v === 'object' && v ? Object.values(v).flatMap(flat) : []
    const outcomeLines = flat(t.outcomes)
    for (const line of outcomeLines) {
      expect(line).not.toMatch(/%|\d|probab|confiden|score/i)
    }
    for (const line of flat(t)) {
      expect(line).not.toMatch(/\bclean\b|no corrosion|rust-free|diagnos|probab|confiden|\bscore\b/i)
      expect(line.replace(/cannot tell you if the metal is safe|not an inspection or safety tool/gi, '')).not.toMatch(/\bsafe\b|safety/i)
    }
  })
})
