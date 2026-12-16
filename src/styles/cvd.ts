// Colour-vision checks for the palette (design §9): simulate the three
// dichromacies and measure how far apart two colours look.
//
// Simulation: Machado, Oliveira & Fernandes (2009), "A Physiologically-based
// Model for Simulation of Color Vision Deficiency", IEEE TVCG 15(6), severity
// 1.0 matrices, applied to linear sRGB.
// Distance: CIEDE2000 (Sharma, Wu & Dalal 2005, "The CIEDE2000 Color-Difference
// Formula: Implementation Notes"), in CIELAB under D65.
// These are standard colour-science constants, not Rust Coast game values.

export type Vision = 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia'

export const VISIONS: readonly Vision[] = ['normal', 'protanopia', 'deuteranopia', 'tritanopia']

type M3 = readonly [number, number, number, number, number, number, number, number, number]

// Machado et al. 2009, Table 1, severity 1.0.
const MACHADO: Record<Exclude<Vision, 'normal'>, M3> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
}

type RGB = [number, number, number]
type Lab = [number, number, number]

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/** #RRGGBB to linear sRGB, 0..1 (IEC 61966-2-1). */
export function hexToLinear(hex: string): RGB {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  const lin = (c8: number) => {
    const c = c8 / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)]
}

/** Linear sRGB as seen with a colour-vision deficiency (clipped to the gamut). */
export function simulate(rgb: RGB, vision: Vision): RGB {
  if (vision === 'normal') return rgb
  const m = MACHADO[vision]
  const [r, g, b] = rgb
  return [clamp01(m[0] * r + m[1] * g + m[2] * b), clamp01(m[3] * r + m[4] * g + m[5] * b), clamp01(m[6] * r + m[7] * g + m[8] * b)]
}

/** Linear sRGB to CIELAB, D65 white (sRGB matrix from IEC 61966-2-1). */
export function linearToLab([r, g, b]: RGB): Lab {
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  const [fx, fy, fz] = [f(x), f(y), f(z)]
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI

/** CIEDE2000 colour difference (kL = kC = kH = 1). */
export function deltaE2000([L1, a1, b1]: Lab, [L2, a2, b2]: Lab): number {
  const C1 = Math.hypot(a1, b1)
  const C2 = Math.hypot(a2, b2)
  const Cbar = (C1 + C2) / 2
  const G = 0.5 * (1 - Math.sqrt(Cbar ** 7 / (Cbar ** 7 + 25 ** 7)))
  const a1p = (1 + G) * a1
  const a2p = (1 + G) * a2
  const C1p = Math.hypot(a1p, b1)
  const C2p = Math.hypot(a2p, b2)
  const hp = (a: number, b: number) => (a === 0 && b === 0 ? 0 : (deg(Math.atan2(b, a)) + 360) % 360)
  const h1p = hp(a1p, b1)
  const h2p = hp(a2p, b2)
  const dLp = L2 - L1
  const dCp = C2p - C1p
  let dhp = 0
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p
    if (dhp > 180) dhp -= 360
    else if (dhp < -180) dhp += 360
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2))
  const Lbp = (L1 + L2) / 2
  const Cbp = (C1p + C2p) / 2
  let hbp = h1p + h2p
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbp = (h1p + h2p) / 2
    else hbp = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2
  }
  const T = 1 - 0.17 * Math.cos(rad(hbp - 30)) + 0.24 * Math.cos(rad(2 * hbp)) + 0.32 * Math.cos(rad(3 * hbp + 6)) - 0.2 * Math.cos(rad(4 * hbp - 63))
  const dTheta = 30 * Math.exp(-(((hbp - 275) / 25) ** 2))
  const Rc = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7))
  const Sl = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2)
  const Sc = 1 + 0.045 * Cbp
  const Sh = 1 + 0.015 * Cbp * T
  const Rt = -Math.sin(rad(2 * dTheta)) * Rc
  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh))
}

/** CIELAB hue angle in degrees (0..360), normal vision. */
export function labHue(hex: string): number {
  const [, a, b] = linearToLab(hexToLinear(hex))
  return (deg(Math.atan2(b, a)) + 360) % 360
}

/** The shortest gap between two colours' CIELAB hues, in degrees (0..180). */
export function hueGap(a: string, b: string): number {
  const d = Math.abs(labHue(a) - labHue(b)) % 360
  return d > 180 ? 360 - d : d
}

/** How different two colours look (CIEDE2000) to someone with this vision. */
export function cvdDistance(a: string, b: string, vision: Vision): number {
  return deltaE2000(linearToLab(simulate(hexToLinear(a), vision)), linearToLab(simulate(hexToLinear(b), vision)))
}

/** The smallest difference between two colours over normal vision and the three dichromacies. */
export function worstDistance(a: string, b: string): { vision: Vision; dE: number } {
  return VISIONS.map((vision) => ({ vision, dE: cvdDistance(a, b, vision) })).reduce((w, d) => (d.dE < w.dE ? d : w))
}
