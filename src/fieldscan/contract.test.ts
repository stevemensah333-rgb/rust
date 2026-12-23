import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FIELD_CLASSIFICATION_ENABLED, FIELD_PHOTO_ATTACHMENTS_ENABLED } from '../tasks/fieldObservation'
import { FIELD_SCAN_V1_FP16, OPTIONAL_PACK_TARGET_BYTES, manifestFor, packBytes, validatePackManifest } from './contract'

describe('v1 model contract', () => {
  it('pins the verified FP16 model, its I/O and the runtime', () => {
    expect(FIELD_SCAN_V1_FP16.model).toEqual({ path: 'fieldscan_v1_weight_fp16.onnx', sha256: '8caffd42c3b39d8ae05e122c97675053c7e17f360f329ccdde3bf4e0fca2ab19', bytes: 1_905_880 })
    expect(FIELD_SCAN_V1_FP16.input).toEqual({ name: 'image', dtype: 'float32', shape: [1, 3, 160, 160] })
    expect(FIELD_SCAN_V1_FP16.output.name).toBe('corrosion_score')
    expect(FIELD_SCAN_V1_FP16.output.semantics).toBe('uncalibrated-sigmoid-score')
    expect(FIELD_SCAN_V1_FP16.runtime.version).toBe('1.22.0')
    expect(FIELD_SCAN_V1_FP16.runtime.threads).toBe(1)
  })

  it('records the honest pack size: over the 10 MB target', () => {
    expect(packBytes(FIELD_SCAN_V1_FP16)).toBe(13_185_249)
    expect(packBytes(FIELD_SCAN_V1_FP16)).toBeGreaterThan(OPTIONAL_PACK_TARGET_BYTES)
  })

  it('C08 saving slots stay locked: a suggestion is never saved', () => {
    expect(FIELD_PHOTO_ATTACHMENTS_ENABLED).toBe(false)
    expect(FIELD_CLASSIFICATION_ENABLED).toBe(false)
  })
})

describe('pack manifest', () => {
  const good = () => JSON.parse(JSON.stringify(manifestFor(FIELD_SCAN_V1_FP16)))

  it('accepts exactly the allowlisted files', () => {
    const r = validatePackManifest(good())
    expect(r.ok).toBe(true)
  })

  it('refuses anything that is not the allowlisted model and runtime', () => {
    const cases: [(m: ReturnType<typeof good>) => void, string][] = [
      [(m) => (m.manifestVersion = 2), 'unsupported-manifest-version'],
      [(m) => (m.modelId = 'fieldscan-v2-fp16'), 'model-not-allowlisted'],
      [(m) => (m.modelVersion = '1.0.1'), 'model-not-allowlisted'],
      [(m) => (m.runtime.version = '1.23.0'), 'runtime-not-allowlisted'],
      [(m) => m.files.pop(), 'unexpected-file-list'],
      [(m) => m.files.push({ ...m.files[0] }), 'unexpected-file-list'],
      [(m) => (m.files[0].path = '../ort.wasm.min.mjs'), 'unsafe-path'],
      [(m) => (m.files[0].path = 'https:evil.mjs'), 'unsafe-path'],
      [(m) => (m.files[0].path = 'other.mjs'), 'unexpected-file-list'],
      [(m) => (m.files[3].sha256 = 'a'.repeat(64)), 'file-does-not-match-allowlist'],
      [(m) => (m.files[3].bytes = 1), 'file-does-not-match-allowlist'],
      [(m) => (m.files[3].sha256 = 'XYZ'), 'bad-hash'],
      [(m) => (m.files[1] = m.files[0]), 'duplicate-file'],
    ]
    for (const [mutate, reason] of cases) {
      const m = good()
      mutate(m)
      expect(validatePackManifest(m)).toEqual({ ok: false, reason })
    }
    expect(validatePackManifest(null)).toEqual({ ok: false, reason: 'not-an-object' })
    expect(validatePackManifest([])).toEqual({ ok: false, reason: 'not-an-object' })
  })
})

describe('the optional model never reaches the core app', () => {
  function walk(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]))
  }
  it('only the Field Scan demo UI and Your data use src/fieldscan, and the engine is never imported statically', () => {
    const app = walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes(`${join('src', 'fieldscan')}`))
    const users = app.filter((f) => /from ['"][./]*(?:\.\.\/)*fieldscan\//.test(readFileSync(f, 'utf8')))
    expect(users.sort()).toEqual(
      [join('src', 'app', 'fieldscan', 'DemoPackPanel.tsx'), join('src', 'app', 'fieldscan', 'DemoSuggestion.tsx'), join('src', 'app', 'screens', 'DataScreen.tsx'), join('src', 'app', 'screens', 'FieldScanScreen.tsx')].sort(),
    )
    // The runtime adapter and engine only ever arrive by a dynamic import(), after opt-in and Ask.
    const staticEngine = app.filter((f) => /^import (?!type)[^\n]*from ['"][^'"]*fieldscan\/(ortEngine|demoEngine|pipeline)['"]/m.test(readFileSync(f, 'utf8')))
    expect(staticEngine).toEqual([])
  })
  it('no model weights, runtime WASM or archives are in the repository tree', () => {
    const tracked = [...walk('src'), ...walk('public'), ...walk('e2e'), ...walk('scripts')]
    expect(tracked.filter((f) => /\.(onnx|wasm|zip|ort)$/i.test(f))).toEqual([])
  })
})
