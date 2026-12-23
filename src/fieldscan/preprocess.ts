// Field Scan v1 model input, as plain TypeScript (no DOM).
//
// The v1 contract (fieldscan_v1_contract.json, team archive, 23 Dec 2026)
// says: "EXIF transpose; RGB; bilinear resize 160x160; planar RGB CHW/255;
// model applies ImageNet normalization". Those are Pillow's words
// (ImageOps.exif_transpose, Image.resize(..., BILINEAR)), so this file copies
// Pillow's 8-bit "bilinear" resampler exactly (libImaging/Resample.c): a
// triangle filter whose support widens when shrinking (antialiasing),
// fixed-point weights with 22 fractional bits, horizontal pass first with a
// rounded 8-bit intermediate, then the vertical pass.
//
// ASSUMPTION (release blocker until confirmed from the training notebook):
// training used Pillow's BILINEAR resize. A different resizer (for example
// tensor resizing without antialiasing) would need a different function here.
//
// EXIF orientation and decoding happen in the browser (imageInput.ts) before
// this runs; this file only sees upright RGBA pixels.

export const MODEL_SIDE = 160

const PRECISION_BITS = 32 - 8 - 2

interface Coeffs {
  ksize: number
  bounds: Int32Array // [xmin, count] per output pixel
  weights: Int32Array // fixed-point weights, ksize per output pixel
}

function triangle(x: number): number {
  const a = x < 0 ? -x : x
  return a < 1 ? 1 - a : 0
}

// Resample.c precompute_coeffs + normalize_coeffs_8bpc (bilinear support 1.0).
function precompute(inSize: number, outSize: number): Coeffs {
  const scale = inSize / outSize
  const filterscale = scale < 1 ? 1 : scale
  const support = 1.0 * filterscale
  const ksize = Math.ceil(support) * 2 + 1
  const bounds = new Int32Array(outSize * 2)
  const weights = new Int32Array(outSize * ksize)
  const pre = new Float64Array(ksize)
  const ss = 1.0 / filterscale
  for (let xx = 0; xx < outSize; xx++) {
    const center = (xx + 0.5) * scale
    let xmin = Math.trunc(center - support + 0.5)
    if (xmin < 0) xmin = 0
    let xmax = Math.trunc(center + support + 0.5)
    if (xmax > inSize) xmax = inSize
    xmax -= xmin
    let ww = 0
    for (let x = 0; x < xmax; x++) {
      const w = triangle((x + xmin - center + 0.5) * ss)
      pre[x] = w
      ww += w
    }
    for (let x = 0; x < ksize; x++) {
      const v = x < xmax ? (ww !== 0 ? pre[x]! / ww : pre[x]!) : 0
      weights[xx * ksize + x] = v < 0 ? Math.trunc(-0.5 + v * (1 << PRECISION_BITS)) : Math.trunc(0.5 + v * (1 << PRECISION_BITS))
    }
    bounds[xx * 2] = xmin
    bounds[xx * 2 + 1] = xmax
  }
  return { ksize, bounds, weights }
}

const ROUND = 1 << (PRECISION_BITS - 1)
const MAX_IN = 2 ** (PRECISION_BITS + 8)

function clip8(v: number): number {
  if (v >= MAX_IN) return 255
  if (v <= 0) return 0
  return Math.floor(v / (1 << PRECISION_BITS))
}

/** Packed RGB (3 bytes per pixel, row-major). */
export interface RgbImage {
  width: number
  height: number
  data: Uint8Array
}

/** Drops alpha. Like Pillow's convert('RGB'), colour values are kept as they are. */
export function rgbaToRgb(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): RgbImage {
  if (rgba.length !== width * height * 4) throw new Error('RGBA buffer does not match its size')
  const data = new Uint8Array(width * height * 3)
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    data[j] = rgba[i]!
    data[j + 1] = rgba[i + 1]!
    data[j + 2] = rgba[i + 2]!
  }
  return { width, height, data }
}

function horizontal(src: RgbImage, outW: number): RgbImage {
  const { ksize, bounds, weights } = precompute(src.width, outW)
  const out = new Uint8Array(outW * src.height * 3)
  for (let y = 0; y < src.height; y++) {
    const row = y * src.width * 3
    for (let xx = 0; xx < outW; xx++) {
      const xmin = bounds[xx * 2]!
      const n = bounds[xx * 2 + 1]!
      const k = xx * ksize
      let s0 = ROUND
      let s1 = ROUND
      let s2 = ROUND
      for (let x = 0; x < n; x++) {
        const p = row + (x + xmin) * 3
        const w = weights[k + x]!
        s0 += src.data[p]! * w
        s1 += src.data[p + 1]! * w
        s2 += src.data[p + 2]! * w
      }
      const o = (y * outW + xx) * 3
      out[o] = clip8(s0)
      out[o + 1] = clip8(s1)
      out[o + 2] = clip8(s2)
    }
  }
  return { width: outW, height: src.height, data: out }
}

function vertical(src: RgbImage, outH: number): RgbImage {
  const { ksize, bounds, weights } = precompute(src.height, outH)
  const w3 = src.width * 3
  const out = new Uint8Array(src.width * outH * 3)
  for (let yy = 0; yy < outH; yy++) {
    const ymin = bounds[yy * 2]!
    const n = bounds[yy * 2 + 1]!
    const k = yy * ksize
    for (let x = 0; x < w3; x++) {
      let s = ROUND
      for (let y = 0; y < n; y++) s += src.data[(y + ymin) * w3 + x]! * weights[k + y]!
      out[yy * w3 + x] = clip8(s)
    }
  }
  return { width: src.width, height: outH, data: out }
}

/** Pillow Image.resize((w, h), Image.BILINEAR) for 8-bit RGB. */
export function resizeBilinearLikePillow(src: RgbImage, outW: number, outH: number): RgbImage {
  if (src.data.length !== src.width * src.height * 3) throw new Error('RGB buffer does not match its size')
  if (src.width < 1 || src.height < 1 || outW < 1 || outH < 1) throw new Error('Empty image')
  let img = src
  if (outW !== img.width) img = horizontal(img, outW)
  if (outH !== img.height) img = vertical(img, outH)
  return img === src ? { width: src.width, height: src.height, data: src.data.slice() } : img
}

/** Packed RGB to planar CHW bytes (R plane, then G, then B). */
export function toPlanarChw(img: RgbImage): Uint8Array {
  const plane = img.width * img.height
  const out = new Uint8Array(plane * 3)
  for (let i = 0; i < plane; i++) {
    out[i] = img.data[i * 3]!
    out[plane + i] = img.data[i * 3 + 1]!
    out[2 * plane + i] = img.data[i * 3 + 2]!
  }
  return out
}

/** The v1 input values: CHW bytes divided by 255 (the graph does ImageNet normalisation). */
export function chwToModelInput(chw: Uint8Array): Float32Array {
  const out = new Float32Array(chw.length)
  for (let i = 0; i < chw.length; i++) out[i] = chw[i]! / 255
  return out
}

/** Upright RGBA pixels to the 160 x 160 planar CHW bytes for the v1 model. */
export function preprocessRgbaToChw(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Uint8Array {
  return toPlanarChw(resizeBilinearLikePillow(rgbaToRgb(rgba, width, height), MODEL_SIDE, MODEL_SIDE))
}
