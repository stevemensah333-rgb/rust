// Field Scan optional model: the exact, allowlisted v1 contract and the
// release gates. Experimental only. Nothing here downloads or runs a model;
// see policy.ts for decisions and packLoader.ts for the (gated) pack path.
//
// Sources (team archive, 23 Dec 2026; not committed): fieldscan_v1_contract.json,
// v1_guided_experimental_contract.json and Rust_Coast_Field_Scan_v1_Integration_Handoff.md.
// Model SHA-256 and size re-verified locally from rust_coast_fieldscan_v1_experimental.zip
// on 23 Dec 2026. Runtime hashes are of the onnxruntime-web 1.22.0 npm package
// (MIT), measured the same day. Weights and runtime are NOT in this repository.

export interface FieldScanAsset {
  /** File name inside the pack folder. */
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
    readonly files: { readonly js: FieldScanAsset; readonly glue: FieldScanAsset; readonly wasm: FieldScanAsset }
  }
}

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
    files: {
      js: { path: 'ort.wasm.min.mjs', sha256: '6ef726f355b791129f7ddf3f62e7877a16b9b777abe87004b8ab306e6b9cf265', bytes: 48_259 },
      glue: { path: 'ort-wasm-simd-threaded.mjs', sha256: '30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8', bytes: 20_856 },
      wasm: { path: 'ort-wasm-simd-threaded.wasm', sha256: '71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4', bytes: 11_210_254 },
    },
  },
} as const)

/** Only these exact model + runtime combinations may ever be loaded. */
export const ALLOWLISTED_MODELS: readonly FieldScanModelContract[] = [FIELD_SCAN_V1_FP16]

export function packAssets(c: FieldScanModelContract): FieldScanAsset[] {
  return [c.runtime.files.js, c.runtime.files.glue, c.runtime.files.wasm, c.model]
}

export function packBytes(c: FieldScanModelContract): number {
  return packAssets(c).reduce((n, a) => n + a.bytes, 0)
}

/** Target for the whole optional pack (weights + runtime JS + WASM); docs/product-spec.md §9.2. */
export const OPTIONAL_PACK_TARGET_BYTES = 10_000_000

/**
 * Release checklist from the v1 handoff (§3). Every item must be true, by a
 * reviewed code change, before any learner sees a model suggestion.
 */
export const FIELD_SCAN_RELEASE_GATES = Object.freeze({
  independentLockedEvaluation: false,
  rightsAndAttributionCleared: false,
  packSizeWithinApprovedLimit: false,
  realPhotoBrowserParity: false,
  physicalLowEndAndroid: false,
  educatorReviewedWording: false,
  ciGreenWithoutRegression: false,
  explicitOwnerApproval: false,
})

export type FieldScanReleaseGates = { readonly [K in keyof typeof FIELD_SCAN_RELEASE_GATES]: boolean }

export function inferenceReleased(gates: FieldScanReleaseGates = FIELD_SCAN_RELEASE_GATES): boolean {
  return Object.values(gates).every((v) => v === true)
}

export function openReleaseGates(gates: FieldScanReleaseGates = FIELD_SCAN_RELEASE_GATES): string[] {
  return Object.entries(gates)
    .filter(([, v]) => v !== true)
    .map(([k]) => k)
}

// ---------------------------------------------------------------------------
// Pack manifest: the small JSON file that sits next to the pack's files.

export const PACK_MANIFEST_VERSION = 1

export interface FieldScanPackManifest {
  manifestVersion: 1
  modelId: string
  modelVersion: string
  runtime: { package: string; version: string }
  files: FieldScanAsset[]
}

export type ManifestCheck =
  | { ok: true; manifest: FieldScanPackManifest; contract: FieldScanModelContract }
  | { ok: false; reason: string }

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/
const HEX64 = /^[0-9a-f]{64}$/

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/**
 * Accepts a manifest only if it names an allowlisted model and runtime and
 * lists exactly that contract's files with the same hashes and sizes. A
 * manifest cannot introduce a new model, runtime, file or path.
 */
export function validatePackManifest(raw: unknown, allowlist: readonly FieldScanModelContract[] = ALLOWLISTED_MODELS): ManifestCheck {
  if (!isRecord(raw)) return { ok: false, reason: 'not-an-object' }
  if (raw.manifestVersion !== PACK_MANIFEST_VERSION) return { ok: false, reason: 'unsupported-manifest-version' }
  const contract = allowlist.find((c) => c.id === raw.modelId && c.version === raw.modelVersion)
  if (!contract) return { ok: false, reason: 'model-not-allowlisted' }
  const rt = raw.runtime
  if (!isRecord(rt) || rt.package !== contract.runtime.package || rt.version !== contract.runtime.version) return { ok: false, reason: 'runtime-not-allowlisted' }
  if (!Array.isArray(raw.files)) return { ok: false, reason: 'files-missing' }
  const expected = packAssets(contract)
  if (raw.files.length !== expected.length) return { ok: false, reason: 'unexpected-file-list' }
  const seen = new Set<string>()
  for (const f of raw.files) {
    if (!isRecord(f) || typeof f.path !== 'string' || typeof f.sha256 !== 'string' || typeof f.bytes !== 'number') return { ok: false, reason: 'bad-file-entry' }
    if (!SAFE_NAME.test(f.path) || f.path.includes('..')) return { ok: false, reason: 'unsafe-path' }
    if (!HEX64.test(f.sha256)) return { ok: false, reason: 'bad-hash' }
    if (seen.has(f.path)) return { ok: false, reason: 'duplicate-file' }
    seen.add(f.path)
    const want = expected.find((e) => e.path === f.path)
    if (!want) return { ok: false, reason: 'unexpected-file-list' }
    if (want.sha256 !== f.sha256 || want.bytes !== f.bytes) return { ok: false, reason: 'file-does-not-match-allowlist' }
  }
  return {
    ok: true,
    contract,
    manifest: {
      manifestVersion: 1,
      modelId: contract.id,
      modelVersion: contract.version,
      runtime: { package: contract.runtime.package, version: contract.runtime.version },
      files: expected.map((a) => ({ ...a })),
    },
  }
}

/** The manifest a correct pack for this contract carries (used by the pack script). */
export function manifestFor(c: FieldScanModelContract): FieldScanPackManifest {
  return {
    manifestVersion: 1,
    modelId: c.id,
    modelVersion: c.version,
    runtime: { package: c.runtime.package, version: c.runtime.version },
    files: packAssets(c).map((a) => ({ ...a })),
  }
}
