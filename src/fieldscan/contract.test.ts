import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FIELD_CLASSIFICATION_ENABLED, FIELD_PHOTO_ATTACHMENTS_ENABLED } from '../tasks/fieldObservation'
import {
  ALLOWLISTED_MODELS,
  FIELD_SCAN_RELEASE,
  FIELD_SCAN_RUST_CHECKER,
  FIELD_SCAN_V1_FP16,
  type FieldScanRelease,
  OPTIONAL_PACK_TARGET_BYTES,
  checkerAccess,
  isAllowlisted,
  openReleaseItems,
  packAssets,
  packBytes,
  packFolder,
  releasedForEveryone,
  validateModelManifest,
} from './contract'

const PACK_DIR = join('public', packFolder(FIELD_SCAN_RUST_CHECKER))

describe('rust checker contract (owner decision 2, 25 Dec 2026)', () => {
  it('pins the supplied development candidate, its I/O, runtime and locked 0.55 cut', () => {
    const c = FIELD_SCAN_RUST_CHECKER
    expect(c.version).toBe('refit-robust-dev-20261225')
    expect(c.model).toEqual({ path: 'model.onnx', sha256: '9f54c738b3fa493a14f9cd1566bc28169e6198c4eb771ab81bd96f0dcd8c3563', bytes: 1_905_880 })
    expect(c.input).toEqual({ name: 'image', dtype: 'float32', shape: [1, 3, 160, 160] })
    expect(c.output).toEqual({ name: 'corrosion_score', semantics: 'uncalibrated-sigmoid-score' })
    expect(c.decision).toEqual({ threshold: 0.55, locked: true })
    expect(c.runtime).toMatchObject({ package: 'onnxruntime-web', version: '1.22.0', backend: 'wasm', threads: 1, jsFormat: 'iife' })
    expect(c.preprocessing).toMatchObject({ exifOrientation: true, colour: 'rgb', resize: 'pillow-bilinear', side: 160, layout: 'planar-chw', scale: 'divide-by-255' })
    expect(packFolder(c)).toBe('fieldscan/refit-robust-dev-20261225/')
  })

  it('the whole optional package is 13,515,765 bytes, inside the 15,000,000-byte limit', () => {
    expect(OPTIONAL_PACK_TARGET_BYTES).toBe(15_000_000)
    expect(packAssets(FIELD_SCAN_RUST_CHECKER)).toHaveLength(8)
    expect(packBytes(FIELD_SCAN_RUST_CHECKER)).toBe(13_515_765)
    expect(packBytes(FIELD_SCAN_RUST_CHECKER)).toBeLessThanOrEqual(OPTIONAL_PACK_TARGET_BYTES)
  })

  it('v1 is kept as a record (with its 0.98) but can no longer run: only the candidate is allowlisted', () => {
    expect(FIELD_SCAN_V1_FP16.model.sha256).toBe('8caffd42c3b39d8ae05e122c97675053c7e17f360f329ccdde3bf4e0fca2ab19')
    expect(FIELD_SCAN_V1_FP16.decision.threshold).toBe(0.98)
    expect(ALLOWLISTED_MODELS).toEqual([FIELD_SCAN_RUST_CHECKER])
    expect(isAllowlisted(FIELD_SCAN_V1_FP16)).toBe(false)
    expect(isAllowlisted({ ...FIELD_SCAN_RUST_CHECKER })).toBe(false) // a look-alike copy is not the allowlisted object
    expect(validateModelManifest({}, FIELD_SCAN_V1_FP16)).toEqual({ ok: false, reason: 'model-not-allowlisted' })
  })

  it('saving slots stay locked: a check result is never saved', () => {
    expect(FIELD_PHOTO_ATTACHMENTS_ENABLED).toBe(false)
    expect(FIELD_CLASSIFICATION_ENABLED).toBe(false)
  })
})

describe('the supplied model_manifest.json', () => {
  const good = () => JSON.parse(readFileSync(join(PACK_DIR, 'model_manifest.json'), 'utf8'))

  it('the committed manifest matches the contract', () => {
    expect(validateModelManifest(good())).toEqual({ ok: true })
  })

  it('refuses another model, runtime, threshold, input or file list', () => {
    const cases: [(m: ReturnType<typeof good>) => void, string][] = [
      [(m) => (m.version = 'refit-robust-dev-20261226'), 'model-not-allowlisted'],
      [(m) => (m.sha256 = '8caffd42c3b39d8ae05e122c97675053c7e17f360f329ccdde3bf4e0fca2ab19'), 'model-mismatch'],
      [(m) => (m.model = 'other.onnx'), 'model-mismatch'],
      [(m) => (m.input.shape = [1, 3, 224, 224]), 'input-mismatch'],
      [(m) => (m.input.range = [0, 255]), 'input-mismatch'],
      [(m) => (m.input.resize = 'nearest'), 'input-mismatch'],
      [(m) => (m.output.name = 'logits'), 'output-mismatch'],
      [(m) => (m.output.threshold = 0.5), 'threshold-mismatch'],
      [(m) => (m.output.calibrated_probability = true), 'threshold-mismatch'],
      [(m) => (m.runtime = 'onnxruntime-web@1.23.0'), 'runtime-not-allowlisted'],
      [(m) => delete m.assets['ort.js'], 'unexpected-file-list'],
      [(m) => (m.assets['evil.js'] = { bytes: 1, sha256: 'a'.repeat(64) }), 'unexpected-file-list'],
      [(m) => (m.assets['model.onnx'].sha256 = 'a'.repeat(64)), 'file-does-not-match-allowlist'],
      [(m) => (m.assets['ort-wasm-simd-threaded.wasm'].bytes = 1), 'file-does-not-match-allowlist'],
    ]
    for (const [mutate, reason] of cases) {
      const m = good()
      mutate(m)
      expect(validateModelManifest(m)).toEqual({ ok: false, reason })
    }
    expect(validateModelManifest(null)).toEqual({ ok: false, reason: 'not-an-object' })
    expect(validateModelManifest([])).toEqual({ ok: false, reason: 'not-an-object' })
  })
})

describe('release control (owner decision 6): a restricted preview until the owner approves', () => {
  it('ownerApproval stays false; only the owner changes it', () => {
    expect(FIELD_SCAN_RELEASE.ownerApproval).toBe(false)
    expect(releasedForEveryone()).toBe(false)
    expect(openReleaseItems()).toContain('ownerApproval')
  })

  it('the checker is hidden unless the preview switch is on', () => {
    expect(checkerAccess(false)).toBe('hidden')
    expect(checkerAccess(true)).toBe('preview')
  })

  it('technical checks are honest: pack size is computed, real-photo parity is still open', () => {
    expect(FIELD_SCAN_RELEASE.technical.packWithinLimit).toBe(true)
    expect(FIELD_SCAN_RELEASE.technical.packIntegrityVerified).toBe(true)
    expect(FIELD_SCAN_RELEASE.technical.licensingRecorded).toBe(true)
    expect(FIELD_SCAN_RELEASE.technical.realPhotoBrowserParity).toBe(false)
    expect(FIELD_SCAN_RELEASE.technical.integrationE2ePassing).toBe(true)
    expect(openReleaseItems()).toEqual(['realPhotoBrowserParity', 'ownerApproval'])
  })

  it('released for everyone only with owner approval and every technical check', () => {
    const all = (approval: boolean, parity: boolean): FieldScanRelease => ({
      technical: { packIntegrityVerified: true, packWithinLimit: true, licensingRecorded: true, realPhotoBrowserParity: parity, integrationE2ePassing: true },
      ownerApproval: approval,
    })
    expect(checkerAccess(false, all(true, true))).toBe('public')
    expect(checkerAccess(false, all(true, false))).toBe('hidden')
    expect(checkerAccess(true, all(true, false))).toBe('preview')
    expect(checkerAccess(false, all(false, true))).toBe('hidden')
    expect(openReleaseItems(all(true, true))).toEqual([])
  })

  it('the source never sets ownerApproval to true', () => {
    const src = readFileSync('src/fieldscan/contract.ts', 'utf8')
    expect(src).toMatch(/^ {2}ownerApproval: false,$/m)
    expect(src).not.toMatch(/ownerApproval:\s*true/)
  })
})

describe('the optional model never reaches the core app', () => {
  function walk(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]))
  }
  it('only the Field Scan checker UI and Your data use src/fieldscan, and the engine is never imported statically', () => {
    const app = walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes(`${join('src', 'fieldscan')}`))
    const users = app.filter((f) => /from ['"][./]*(?:\.\.\/)*fieldscan\//.test(readFileSync(f, 'utf8')))
    expect(users.sort()).toEqual(
      [join('src', 'app', 'fieldscan', 'CheckerPanel.tsx'), join('src', 'app', 'fieldscan', 'RustChecker.tsx'), join('src', 'app', 'fieldscan', 'RustCheckerSwitch.tsx'), join('src', 'app', 'screens', 'DataScreen.tsx'), join('src', 'app', 'screens', 'FieldScanScreen.tsx')].sort(),
    )
    // The runtime adapter, worker client and pipeline only ever arrive by a dynamic import(), after Check.
    const staticEngine = app.filter((f) => /^import (?!type)[^\n]*from ['"][^'"]*fieldscan\/(ortEngine|checkerClient|checker\.worker|pipeline)['"]/m.test(readFileSync(f, 'utf8')))
    expect(staticEngine).toEqual([])
  })

  it('the only model weights and WASM in the tree are the one approved package', () => {
    const tracked = [...walk('src'), ...walk('public'), ...walk('e2e'), ...walk('scripts')]
    const binaries = tracked.filter((f) => /\.(onnx|wasm|zip|ort)$/i.test(f))
    expect(binaries.sort()).toEqual([join(PACK_DIR, 'model.onnx'), join(PACK_DIR, 'ort-wasm-simd-threaded.wasm')].sort())
  })
})
