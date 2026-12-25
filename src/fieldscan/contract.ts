// Field Scan rust checker: the exact, allowlisted model contract and the
// release control (owner decisions, 25 Dec 2026; docs/fieldscan-release.md).
//
// Only FIELD_SCAN_RUST_CHECKER may run. Its files are byte-for-byte copies of
// the supplied development candidate (fieldscan_DEVELOPMENT_optional_assets,
// 25 Dec 2026), committed under public/fieldscan/refit-robust-dev-20261225/
// with the owner's approval and checked against these hashes by
// src/fieldscan/packFiles.test.ts and scripts/check-budgets.mjs.
//
// FIELD_SCAN_V1_FP16 stays here as a historical record only (it failed the
// C11 independent test at its locked 0.98; docs/fieldscan-model-v1.md). It is
// not allowlisted, so it can never be loaded or run.

export interface FieldScanAsset {
  /** Path inside the pack folder (one optional `licences/` level). */
  readonly path: string
  readonly sha256: string
  readonly bytes: number
}

export interface FieldScanModelContract {
  readonly id: string
  readonly version: string
  readonly model: FieldScanAsset
  readonly input: { readonly name: string; readonly dtype: 'float32'; readonly shape: readonly [1, 3, number, number] }
  readonly output: { readonly name: string; readonly semantics: 'uncalibrated-sigmoid-score' }
  readonly preprocessing: {
    readonly exifOrientation: true
    readonly colour: 'rgb'
    readonly resize: 'pillow-bilinear'
    readonly side: number
    readonly layout: 'planar-chw'
    readonly scale: 'divide-by-255'
    readonly normalisation: 'in-graph-imagenet'
  }
  readonly runtime: {
    readonly package: 'onnxruntime-web'
    readonly version: string
    readonly backend: 'wasm'
    readonly threads: 1
    /** 'esm' exports the runtime; 'iife' defines a global `ort` (the UMD build). */
    readonly jsFormat: 'esm' | 'iife'
    readonly files: { readonly js: FieldScanAsset; readonly glue: FieldScanAsset; readonly wasm: FieldScanAsset }
  }
  /** A model score cutoff, locked; not a probability. */
  readonly decision: { readonly threshold: number; readonly locked: true }
  /** The supplied model_manifest.json, pinned by hash (null for the v1 record). */
  readonly manifest: FieldScanAsset | null
  /** Licence and notice files that travel with the runtime. */
  readonly licences: readonly FieldScanAsset[]
}

/** Historical record only: not allowlisted, never loaded. Unchanged from 23 Dec 2026, plus its locked 0.98. */
export const FIELD_SCAN_V1_FP16: FieldScanModelContract = Object.freeze({
  id: 'fieldscan-v1-fp16',
  version: '1.0.0-experimental',
  model: { path: 'fieldscan_v1_weight_fp16.onnx', sha256: '8caffd42c3b39d8ae05e122c97675053c7e17f360f329ccdde3bf4e0fca2ab19', bytes: 1_905_880 },
  input: { name: 'image', dtype: 'float32', shape: [1, 3, 160, 160] as const },
  output: { name: 'corrosion_score', semantics: 'uncalibrated-sigmoid-score' },
  preprocessing: {
    exifOrientation: true,
    colour: 'rgb',
    resize: 'pillow-bilinear',
    side: 160,
    layout: 'planar-chw',
    scale: 'divide-by-255',
    normalisation: 'in-graph-imagenet',
  },
  runtime: {
    package: 'onnxruntime-web',
    version: '1.22.0',
    backend: 'wasm',
    threads: 1,
    jsFormat: 'esm',
    files: {
      js: { path: 'ort.wasm.min.mjs', sha256: '6ef726f355b791129f7ddf3f62e7877a16b9b777abe87004b8ab306e6b9cf265', bytes: 48_259 },
      glue: { path: 'ort-wasm-simd-threaded.mjs', sha256: '30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8', bytes: 20_856 },
      wasm: { path: 'ort-wasm-simd-threaded.wasm', sha256: '71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4', bytes: 11_210_254 },
    },
  },
  decision: { threshold: 0.98, locked: true },
  manifest: null,
  licences: [],
} as const)

/**
 * The rust checker shipped as an optional download (owner decision 2, 25 Dec
 * 2026): same MobileNetV3-Small backbone, FP16 size, preprocessing and
 * runtime as v1, with a refitted head. Values from the supplied
 * model_manifest.json and runtime_package_metadata.json; every hash and size
 * re-measured locally on 25 Dec 2026. The 0.55 cut was chosen on development
 * validation only (docs/fieldscan-release.md §2): it is locked and it is not a
 * probability.
 */
export const FIELD_SCAN_RUST_CHECKER: FieldScanModelContract = Object.freeze({
  id: 'fieldscan-refit-robust-dev',
  version: 'refit-robust-dev-20261225',
  model: { path: 'model.onnx', sha256: '9f54c738b3fa493a14f9cd1566bc28169e6198c4eb771ab81bd96f0dcd8c3563', bytes: 1_905_880 },
  input: { name: 'image', dtype: 'float32', shape: [1, 3, 160, 160] as const },
  output: { name: 'corrosion_score', semantics: 'uncalibrated-sigmoid-score' },
  preprocessing: {
    exifOrientation: true,
    colour: 'rgb',
    resize: 'pillow-bilinear',
    side: 160,
    layout: 'planar-chw',
    scale: 'divide-by-255',
    normalisation: 'in-graph-imagenet',
  },
  runtime: {
    package: 'onnxruntime-web',
    version: '1.22.0',
    backend: 'wasm',
    threads: 1,
    jsFormat: 'iife',
    files: {
      js: { path: 'ort.js', sha256: '65e09376df69107e881b5c34d2d37aed333a366b6d941073ec518168e269b87d', bytes: 48_327 },
      glue: { path: 'ort-wasm-simd-threaded.mjs', sha256: '30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8', bytes: 20_856 },
      wasm: { path: 'ort-wasm-simd-threaded.wasm', sha256: '71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4', bytes: 11_210_254 },
    },
  },
  decision: { threshold: 0.55, locked: true },
  manifest: { path: 'model_manifest.json', sha256: '7eccc7c0b094af54417b6702073958224dc6f8d5f51ab7d5847db9a21f742eee', bytes: 1_351 },
  licences: [
    { path: 'licences/ONNX_Runtime_LICENSE.txt', sha256: '2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c', bytes: 1_073 },
    { path: 'licences/ONNX_Runtime_ThirdPartyNotices.txt', sha256: 'e9e90971a8e75a9a8ac0c6412e29c1202d079998389915aa485f46c816c3b4cc', bytes: 326_866 },
    { path: 'licences/runtime_package_metadata.json', sha256: '702c98d0fea3766a185a2c3bddb99727ce1550a56ffe3f6ca9887cc71e95cc7b', bytes: 1_158 },
  ],
} as const)

/** Only these exact model + runtime combinations may ever be loaded ("do not ship both models"). */
export const ALLOWLISTED_MODELS: readonly FieldScanModelContract[] = [FIELD_SCAN_RUST_CHECKER]

export function isAllowlisted(c: FieldScanModelContract, allowlist: readonly FieldScanModelContract[] = ALLOWLISTED_MODELS): boolean {
  return allowlist.includes(c)
}

/** Same-origin folder the checker is downloaded from (versioned; public/ in the repo). */
export function packFolder(c: FieldScanModelContract): string {
  return `fieldscan/${c.version}/`
}

/** The four files the runtime needs: JS, glue, WASM and weights. */
export function runtimeAssets(c: FieldScanModelContract): FieldScanAsset[] {
  return [c.runtime.files.js, c.runtime.files.glue, c.runtime.files.wasm, c.model]
}

/** Every file in the optional package, in download order: manifest, runtime, weights, licences. */
export function packAssets(c: FieldScanModelContract): FieldScanAsset[] {
  return [...(c.manifest ? [c.manifest] : []), ...runtimeAssets(c), ...c.licences]
}

export function packBytes(c: FieldScanModelContract): number {
  return packAssets(c).reduce((n, a) => n + a.bytes, 0)
}

/**
 * Limit for the whole optional package (owner decision 5, 25 Dec 2026; was a
 * 10 MB target). The 5 MB core budgets and the 500 KB first-screen budget do
 * not change.
 */
export const OPTIONAL_PACK_TARGET_BYTES = 15_000_000

// ---------------------------------------------------------------------------
// Release control (owner decision 6, 25 Dec 2026). Replaces the v1 industrial
// gates. Each technical item is true only with evidence in this repository;
// the owner alone sets ownerApproval. While the checker is not released it is
// a restricted preview: hidden unless the person turns on the preview in Your
// data.

export interface FieldScanRelease {
  readonly technical: {
    /** Committed files match this contract (src/fieldscan/packFiles.test.ts; scripts/check-budgets.mjs on dist/). */
    readonly packIntegrityVerified: boolean
    /** packBytes(contract) <= OPTIONAL_PACK_TARGET_BYTES. Computed, not typed in. */
    readonly packWithinLimit: boolean
    /** CREDITS.md attribution and the runtime licence files (packFiles.test.ts). */
    readonly licensingRecorded: boolean
    /**
     * Real photographs through the app's browser path agree with Python
     * (scripts/fieldscan/parity-check.mjs). FALSE: no licence-clear real
     * photograph was available locally on 25 Dec 2026, so parity was run on
     * the procedural fixtures only (docs/fieldscan-release.md §8).
     */
    readonly realPhotoBrowserParity: boolean
    /**
     * e2e/fieldscan-checker*.spec.ts pass in the full Playwright run. TRUE:
     * 222 / 222 passed locally on Chromium on 25 Dec 2026 (docs/fieldscan-release.md §8).
     */
    readonly integrationE2ePassing: boolean
  }
  /** Only the owner changes this. Never set by an agent or a script. */
  readonly ownerApproval: boolean
}

export const FIELD_SCAN_RELEASE: FieldScanRelease = Object.freeze({
  technical: Object.freeze({
    packIntegrityVerified: true,
    packWithinLimit: packBytes(FIELD_SCAN_RUST_CHECKER) <= OPTIONAL_PACK_TARGET_BYTES,
    licensingRecorded: true,
    realPhotoBrowserParity: false,
    integrationE2ePassing: true,
  }),
  ownerApproval: false,
})

/** Released to everyone: owner approval and every technical check. */
export function releasedForEveryone(r: FieldScanRelease = FIELD_SCAN_RELEASE): boolean {
  return r.ownerApproval === true && Object.values(r.technical).every((v) => v === true)
}

/** Items still open, for docs and the Your data panel's tests. */
export function openReleaseItems(r: FieldScanRelease = FIELD_SCAN_RELEASE): string[] {
  const open = Object.entries(r.technical)
    .filter(([, v]) => v !== true)
    .map(([k]) => k)
  return r.ownerApproval === true ? open : [...open, 'ownerApproval']
}

export type CheckerAccess = 'public' | 'preview' | 'hidden'

/** Who sees the checker: everyone once released; otherwise only a person who turned the preview on. */
export function checkerAccess(previewOn: boolean, r: FieldScanRelease = FIELD_SCAN_RELEASE): CheckerAccess {
  if (releasedForEveryone(r)) return 'public'
  return previewOn ? 'preview' : 'hidden'
}

// ---------------------------------------------------------------------------
// The supplied model_manifest.json. Its bytes are pinned by hash; this check
// also reads it, so a manifest can never introduce another model, runtime,
// threshold or file.

export type ManifestCheck = { ok: true } | { ok: false; reason: string }

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function validateModelManifest(raw: unknown, c: FieldScanModelContract = FIELD_SCAN_RUST_CHECKER): ManifestCheck {
  if (!isAllowlisted(c)) return { ok: false, reason: 'model-not-allowlisted' }
  if (!isRecord(raw)) return { ok: false, reason: 'not-an-object' }
  if (raw.version !== c.version) return { ok: false, reason: 'model-not-allowlisted' }
  if (raw.model !== c.model.path || raw.sha256 !== c.model.sha256) return { ok: false, reason: 'model-mismatch' }
  const input = raw.input
  if (!isRecord(input) || input.name !== c.input.name || input.dtype !== c.input.dtype || JSON.stringify(input.shape) !== JSON.stringify(c.input.shape)) {
    return { ok: false, reason: 'input-mismatch' }
  }
  if (input.color !== 'RGB' || JSON.stringify(input.range) !== '[0,1]' || input.resize !== 'bilinear') return { ok: false, reason: 'input-mismatch' }
  const output = raw.output
  if (!isRecord(output) || output.name !== c.output.name) return { ok: false, reason: 'output-mismatch' }
  if (output.threshold !== c.decision.threshold || output.calibrated_probability !== false) return { ok: false, reason: 'threshold-mismatch' }
  if (raw.runtime !== `${c.runtime.package}@${c.runtime.version}`) return { ok: false, reason: 'runtime-not-allowlisted' }
  const assets = raw.assets
  if (!isRecord(assets)) return { ok: false, reason: 'files-missing' }
  const want = runtimeAssets(c)
  if (Object.keys(assets).length !== want.length) return { ok: false, reason: 'unexpected-file-list' }
  for (const a of want) {
    const got = assets[a.path]
    if (!isRecord(got) || got.bytes !== a.bytes || got.sha256 !== a.sha256) return { ok: false, reason: 'file-does-not-match-allowlist' }
  }
  return { ok: true }
}
