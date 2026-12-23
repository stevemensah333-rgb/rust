import { describe, expect, it } from 'vitest'
import { FIELD_SCAN_RELEASE_GATES, FIELD_SCAN_V1_FP16, type FieldScanReleaseGates, inferenceReleased, openReleaseGates } from './contract'
import { type FieldScanPolicy, type ModelRun, V1_POSITIVE_ONLY_POLICY, decideSuggestion, mayRunModel, policyProblems } from './policy'

// Test-only: every gate open and the policy switched on, so the decision rules
// can be exercised. The shipped gates and policy stay closed (checked below).
const OPEN: FieldScanReleaseGates = Object.fromEntries(Object.keys(FIELD_SCAN_RELEASE_GATES).map((k) => [k, true])) as unknown as FieldScanReleaseGates
const ON: FieldScanPolicy = { ...V1_POSITIVE_ONLY_POLICY, releaseEnabled: true }

const run = (values: ArrayLike<number>, over: Partial<ModelRun> = {}): ModelRun => ({
  modelId: FIELD_SCAN_V1_FP16.id,
  modelVersion: FIELD_SCAN_V1_FP16.version,
  modelSha256: FIELD_SCAN_V1_FP16.model.sha256,
  outputName: 'corrosion_score',
  values,
  ...over,
})

describe('shipping state: no learner sees a model suggestion', () => {
  it('every release gate is closed and the policy is off', () => {
    expect(inferenceReleased()).toBe(false)
    expect(openReleaseGates()).toHaveLength(8)
    expect(V1_POSITIVE_ONLY_POLICY.releaseEnabled).toBe(false)
  })

  it('even a top score is unavailable while closed, and the model may not run', () => {
    expect(decideSuggestion(V1_POSITIVE_ONLY_POLICY, 'yes', run([0.999]))).toEqual({ kind: 'unavailable', reason: 'not-released' })
    expect(decideSuggestion(ON, 'yes', run([0.999]))).toEqual({ kind: 'unavailable', reason: 'not-released' })
    expect(decideSuggestion(V1_POSITIVE_ONLY_POLICY, 'yes', run([0.999]), OPEN)).toEqual({ kind: 'unavailable', reason: 'not-released' })
    expect(mayRunModel(ON, 'yes')).toBe(false)
  })

  it('one closed gate is enough to keep it off', () => {
    const almost = { ...OPEN, explicitOwnerApproval: false }
    expect(inferenceReleased(almost)).toBe(false)
    expect(decideSuggestion(ON, 'yes', run([0.999]), almost).kind).toBe('unavailable')
  })
})

describe('v1 positive-only policy (rules, with test gates open)', () => {
  it('the shipped policy matches the allowlisted model and has no negative class', () => {
    expect(policyProblems(V1_POSITIVE_ONLY_POLICY)).toEqual([])
    expect(V1_POSITIVE_ONLY_POLICY.positiveCutoff).toBe(0.98)
    expect(V1_POSITIVE_ONLY_POLICY.negativeCutoff).toBeNull()
  })

  it('suggests possible corrosion only at or above 0.98, and carries no score', () => {
    expect(decideSuggestion(ON, 'yes', run([0.98]), OPEN)).toEqual({ kind: 'possible-corrosion' })
    expect(decideSuggestion(ON, 'yes', run([1]), OPEN)).toEqual({ kind: 'possible-corrosion' })
    expect(decideSuggestion(ON, 'yes', run(new Float32Array([0.99])), OPEN)).toEqual({ kind: 'possible-corrosion' })
    expect(decideSuggestion(ON, 'yes', run([0.9799999]), OPEN)).toEqual({ kind: 'abstain', reason: 'below-cutoff' })
  })

  it('never says clean or safe: a very low score abstains too', () => {
    for (const s of [0, 0.001, 0.2, 0.5, 0.8, 0.95]) {
      expect(decideSuggestion(ON, 'yes', run([s]), OPEN)).toEqual({ kind: 'abstain', reason: 'below-cutoff' })
    }
  })

  it('abstains unless the learner says the object is metal, and the model may not run', () => {
    for (const metal of ['no', 'unsure'] as const) {
      expect(decideSuggestion(ON, metal, run([0.999]), OPEN)).toEqual({ kind: 'abstain', reason: 'metal-not-confirmed' })
      expect(mayRunModel(ON, metal, OPEN)).toBe(false)
    }
    expect(mayRunModel(ON, 'yes', OPEN)).toBe(true)
  })

  it('abstains on outputs that are not one finite score in [0, 1]', () => {
    const bad: ArrayLike<number>[] = [[], [0.99, 0.99], [Number.NaN], [Number.POSITIVE_INFINITY], [-0.01], [1.01]]
    for (const v of bad) expect(decideSuggestion(ON, 'yes', run(v), OPEN)).toEqual({ kind: 'abstain', reason: 'invalid-output' })
    expect(decideSuggestion(ON, 'yes', null, OPEN)).toEqual({ kind: 'abstain', reason: 'invalid-output' })
  })

  it('refuses a run from another model, version, hash or output', () => {
    for (const over of [{ modelId: 'other' }, { modelVersion: '2' }, { modelSha256: '0'.repeat(64) }, { outputName: 'logits' }]) {
      expect(decideSuggestion(ON, 'yes', run([0.999], over), OPEN)).toEqual({ kind: 'unavailable', reason: 'model-mismatch' })
    }
  })

  it('refuses a policy that is not tied to the allowlisted model or adds a negative class', () => {
    const cases: [Partial<FieldScanPolicy>, string][] = [
      [{ modelVersion: '9.9.9' }, 'model-not-allowlisted'],
      [{ modelSha256: 'f'.repeat(64) }, 'model-hash-mismatch'],
      [{ outputName: 'x' }, 'output-name-mismatch'],
      [{ negativeCutoff: 0.02 as unknown as null }, 'negative-class-not-supported'],
      [{ positiveCutoff: 0.5 }, 'bad-positive-cutoff'],
      [{ positiveCutoff: Number.NaN }, 'bad-positive-cutoff'],
      [{ requiresConfirmedMetal: false as unknown as true }, 'metal-confirmation-required'],
    ]
    for (const [over, problem] of cases) {
      const p = { ...ON, ...over }
      expect(policyProblems(p)).toContain(problem)
      expect(decideSuggestion(p, 'yes', run([0.999]), OPEN)).toEqual({ kind: 'unavailable', reason: 'invalid-policy' })
    }
  })
})

describe('what a learner would read (not shown until release)', () => {
  it('one line per outcome; no numbers, percentages, "safe", "clean" or "no corrosion"', async () => {
    const { suggestionText } = await import('./messages')
    const { strings } = await import('../content/strings')
    const outcomes = [
      decideSuggestion(ON, 'yes', run([0.99]), OPEN),
      decideSuggestion(ON, 'yes', run([0.5]), OPEN),
      decideSuggestion(ON, 'yes', run([Number.NaN]), OPEN),
      decideSuggestion(ON, 'no', run([0.99]), OPEN),
      decideSuggestion(V1_POSITIVE_ONLY_POLICY, 'yes', run([0.99])),
    ]
    const lines = outcomes.map(suggestionText)
    expect(lines).toEqual([
      'Possible corrosion — look for surface changes.',
      'I can’t tell reliably from this image. Use your own observation.',
      'I can’t tell reliably from this image. Use your own observation.',
      'The suggestion only works for things you know are metal. Your own notes still count.',
      'Suggestions are not available. Your own notes still count.',
    ])
    // Lines about the object itself (everything except the demo's own setup
    // and warning text, which is checked below).
    const flat = (v: unknown): string[] =>
      typeof v === 'function' ? [String(v(''))] : typeof v === 'string' ? [v] : typeof v === 'object' && v ? Object.values(v).flatMap(flat) : []
    const objectLines = Object.entries(strings.fieldScanModel).filter(([k]) => !k.startsWith('demo')).flatMap(([, v]) => flat(v))
    for (const line of objectLines) {
      expect(line).not.toMatch(/%|\d|\bsafe\b|\bclean\b|no corrosion|rust-free|probab|confiden/i)
    }
    // The demo's warnings may quote the failed C11 count, and may say only
    // that it never calls something clean or safe. No scores or confidence.
    const demoLines = Object.entries(strings.fieldScanModel).filter(([k]) => k.startsWith('demo')).flatMap(([, v]) => flat(v))
    for (const line of demoLines) {
      expect(line).not.toMatch(/%|no corrosion|rust-free|probab|confiden/i)
      expect(line.replace(/never says something is clean or safe/gi, '')).not.toMatch(/\bsafe\b|\bclean\b/i)
    }
  })
})
