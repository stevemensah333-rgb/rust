// Evidence for the release control's technical items packIntegrityVerified
// and licensingRecorded (src/fieldscan/contract.ts): the committed package is
// byte-for-byte what the contract allowlists, nothing else is in its folder,
// and its attribution and licence files are present.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FIELD_SCAN_RUST_CHECKER, OPTIONAL_PACK_TARGET_BYTES, packAssets, packFolder } from './contract'

const DIR = join('public', packFolder(FIELD_SCAN_RUST_CHECKER))

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]))
}

describe('committed rust checker package', () => {
  it('holds exactly the allowlisted files, each matching its size and SHA-256', () => {
    const onDisk = walk(DIR)
      .map((f) => relative(DIR, f).split('\\').join('/'))
      .sort()
    expect(onDisk).toEqual(packAssets(FIELD_SCAN_RUST_CHECKER).map((a) => a.path).sort())
    for (const a of packAssets(FIELD_SCAN_RUST_CHECKER)) {
      const bytes = readFileSync(join(DIR, a.path))
      expect(bytes.length, a.path).toBe(a.bytes)
      expect(createHash('sha256').update(bytes).digest('hex'), a.path).toBe(a.sha256)
    }
  })

  it('measures 13,515,765 bytes on disk, within the 15,000,000-byte limit', () => {
    const total = walk(DIR).reduce((n, f) => n + statSync(f).size, 0)
    expect(total).toBe(13_515_765)
    expect(total).toBeLessThanOrEqual(OPTIONAL_PACK_TARGET_BYTES)
  })

  it('the runtime JS is the unmodified ONNX Runtime Web 1.22.0 IIFE build', () => {
    const js = readFileSync(join(DIR, 'ort.js'), 'utf8')
    expect(js).toContain('ONNX Runtime Web v1.22.0')
    expect(js).toMatch(/"use strict";var ort=\(\(\)=>\{/)
  })

  it('licences and attribution are recorded (CREDITS.md and licences/)', () => {
    expect(readFileSync(join(DIR, 'licences/ONNX_Runtime_LICENSE.txt'), 'utf8')).toContain('MIT License')
    const meta = JSON.parse(readFileSync(join(DIR, 'licences/runtime_package_metadata.json'), 'utf8'))
    expect(meta).toMatchObject({ name: 'onnxruntime-web', version: '1.22.0', license: 'MIT' })
    const credits = readFileSync('CREDITS.md', 'utf8')
    for (const needle of [
      'refit-robust-dev-20261225',
      '10.7294/16624663.v2',
      'Development of Open-source Collaborative Structural Inspection Datasets',
      '10.5281/zenodo.21719370',
      '10.5281/zenodo.8219163',
      '10.5281/zenodo.2545611',
      '10.5281/zenodo.19367415',
      'ONNX Runtime Web 1.22.0',
      'ImageNet-pretrained MobileNetV3-Small',
    ]) {
      expect(credits, needle).toContain(needle)
    }
  })
})
