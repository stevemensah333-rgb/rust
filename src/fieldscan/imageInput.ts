// Safe still-image input for the (future) Field Scan model.
//
// checkImageBytes is pure: it identifies the format from the file's own bytes
// (not its name or claimed type), reads the pixel size from the header and
// applies the limits before anything is decoded. decodeUprightRgba is browser
// code: it decodes with EXIF orientation applied and no colour-profile
// conversion (Pillow ignores ICC profiles too), copies the pixels and frees
// the decoded bitmap. Nothing is stored and no metadata is kept.

export type ImageFormat = 'jpeg' | 'png' | 'webp'

/** Largest file accepted for a suggestion (bytes). A size limit, not a science value. */
export const MAX_IMAGE_BYTES = 12 * 1024 * 1024
/** Largest decoded picture (pixels), so a phone photo fits but memory stays bounded. */
export const MAX_IMAGE_PIXELS = 24_000_000
export const MAX_IMAGE_SIDE = 8192

export type ImageCheck =
  | { ok: true; format: ImageFormat; width: number; height: number }
  | { ok: false; reason: 'empty' | 'too-large-file' | 'unsupported-format' | 'unreadable-header' | 'too-many-pixels' }

/** Byte at i, or 0 past the end (headers are length-checked separately). */
const at = (b: Uint8Array, i: number): number => b[i] ?? 0

function u16be(b: Uint8Array, i: number) {
  return (at(b, i) << 8) | at(b, i + 1)
}
function u32be(b: Uint8Array, i: number) {
  return ((at(b, i) << 24) >>> 0) + (at(b, i + 1) << 16) + (at(b, i + 2) << 8) + at(b, i + 3)
}
function u24le(b: Uint8Array, i: number) {
  return at(b, i) | (at(b, i + 1) << 8) | (at(b, i + 2) << 16)
}

function sniff(b: Uint8Array): ImageFormat | null {
  if (b.length >= 3 && at(b, 0) === 0xff && at(b, 1) === 0xd8 && at(b, 2) === 0xff) return 'jpeg'
  if (b.length >= 8 && at(b, 0) === 0x89 && at(b, 1) === 0x50 && at(b, 2) === 0x4e && at(b, 3) === 0x47 && at(b, 4) === 0x0d && at(b, 5) === 0x0a && at(b, 6) === 0x1a && at(b, 7) === 0x0a) return 'png'
  if (b.length >= 12 && at(b, 0) === 0x52 && at(b, 1) === 0x49 && at(b, 2) === 0x46 && at(b, 3) === 0x46 && at(b, 8) === 0x57 && at(b, 9) === 0x45 && at(b, 10) === 0x42 && at(b, 11) === 0x50) return 'webp'
  return null
}

function pngSize(b: Uint8Array): [number, number] | null {
  // IHDR is always the first chunk.
  if (b.length < 24 || String.fromCharCode(at(b, 12), at(b, 13), at(b, 14), at(b, 15)) !== 'IHDR') return null
  return [u32be(b, 16), u32be(b, 20)]
}

function jpegSize(b: Uint8Array): [number, number] | null {
  let i = 2
  while (i + 4 <= b.length) {
    if (at(b, i) !== 0xff) return null
    let marker = at(b, i + 1)
    while (marker === 0xff && i + 2 < b.length) {
      i++
      marker = at(b, i + 1)
    }
    i += 2
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (marker === 0xd9 || marker === 0xda) return null
    if (i + 2 > b.length) return null
    const len = u16be(b, i)
    if (len < 2) return null
    // SOF0..SOF15 except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (i + 7 > b.length) return null
      return [u16be(b, i + 5), u16be(b, i + 3)]
    }
    i += len
  }
  return null
}

function webpSize(b: Uint8Array): [number, number] | null {
  if (b.length < 30) return null
  const chunk = String.fromCharCode(at(b, 12), at(b, 13), at(b, 14), at(b, 15))
  if (chunk === 'VP8X') return [u24le(b, 24) + 1, u24le(b, 27) + 1]
  if (chunk === 'VP8 ') {
    if (at(b, 23) !== 0x9d || at(b, 24) !== 0x01 || at(b, 25) !== 0x2a) return null
    return [(at(b, 26) | (at(b, 27) << 8)) & 0x3fff, (at(b, 28) | (at(b, 29) << 8)) & 0x3fff]
  }
  if (chunk === 'VP8L') {
    if (at(b, 20) !== 0x2f) return null
    const bits = at(b, 21) | (at(b, 22) << 8) | (at(b, 23) << 16) | (at(b, 24) << 24)
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]
  }
  return null
}

/** Checks a file's own bytes before any decoding. */
export function checkImageBytes(bytes: Uint8Array): ImageCheck {
  if (bytes.length === 0) return { ok: false, reason: 'empty' }
  if (bytes.length > MAX_IMAGE_BYTES) return { ok: false, reason: 'too-large-file' }
  const format = sniff(bytes)
  if (!format) return { ok: false, reason: 'unsupported-format' }
  const size = format === 'png' ? pngSize(bytes) : format === 'jpeg' ? jpegSize(bytes) : webpSize(bytes)
  if (!size || size[0] < 1 || size[1] < 1) return { ok: false, reason: 'unreadable-header' }
  const [width, height] = size
  if (width > MAX_IMAGE_SIDE || height > MAX_IMAGE_SIDE || width * height > MAX_IMAGE_PIXELS) return { ok: false, reason: 'too-many-pixels' }
  return { ok: true, format, width, height }
}

export type DecodeResult =
  | { ok: true; width: number; height: number; rgba: Uint8ClampedArray }
  | { ok: false; reason: Extract<ImageCheck, { ok: false }>['reason'] | 'decode-failed' }

const MIME: Record<ImageFormat, string> = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

/**
 * Browser only. Decodes an allowed still image upright (EXIF orientation
 * applied), without colour-profile conversion, and returns a copy of its
 * RGBA pixels. The decoded bitmap and canvas are released before returning.
 */
export async function decodeUprightRgba(bytes: Uint8Array, signal?: AbortSignal): Promise<DecodeResult> {
  const check = checkImageBytes(bytes)
  if (!check.ok) return check
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const blob = new Blob([copy.buffer], { type: MIME[check.format] })
  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image', colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    if (signal?.aborted) return { ok: false, reason: 'decode-failed' }
    const { width, height } = bitmap
    // EXIF can swap the sides; the header check covered the stored size.
    if (width < 1 || height < 1 || width * height > MAX_IMAGE_PIXELS) return { ok: false, reason: 'too-many-pixels' }
    const canvas: OffscreenCanvas | HTMLCanvasElement =
      typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height })
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null
    if (!ctx) return { ok: false, reason: 'decode-failed' }
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(bitmap, 0, 0)
    const rgba = ctx.getImageData(0, 0, width, height).data
    canvas.width = 0
    canvas.height = 0
    return { ok: true, width, height, rgba }
  } catch {
    return { ok: false, reason: 'decode-failed' }
  } finally {
    bitmap?.close()
  }
}
