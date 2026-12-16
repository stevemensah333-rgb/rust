// Generates the rust masks once at build time (design §9: live SVG noise is too
// slow on low-end machines). Deterministic: the same seed always writes the same
// file, so the output is committed and the build only checks it is current.
//
// Each mask is a set of shapes on a 320 × 200 plate. Every shape has a
// `threshold` (0..1): it shows once the corrosion level reaches it. Kinds:
//   patch: a rust stain that spreads and darkens with level
//   pit:   a small dark pit (texture, so meaning never depends on colour alone)
//   flake: a lifted flake, from level 0.6
//   hole:  a hole through the plate, from level 0.85
import { readFileSync, writeFileSync } from 'node:fs'

const OUT = 'src/assets/rust/masks.json'
const W = 320
const H = 200

/** Small seeded PRNG (mulberry32). */
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const r1 = (n) => Math.round(n * 10) / 10

/** A closed, wobbly blob around (cx, cy). */
function blob(rand, cx, cy, radius, points = 9, wobble = 0.35) {
  const pts = []
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2
    const r = radius * (1 - wobble / 2 + rand() * wobble)
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8])
  }
  // Smooth closed path through the points (quadratic curves via midpoints).
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  let d = `M${r1(mid(pts.at(-1), pts[0])[0])} ${r1(mid(pts.at(-1), pts[0])[1])}`
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const m = mid(p, pts[(i + 1) % pts.length])
    d += `Q${r1(p[0])} ${r1(p[1])} ${r1(m[0])} ${r1(m[1])}`
  }
  return d + 'Z'
}

function mask(seed) {
  const rand = rng(seed)
  const shapes = []
  // Rust starts at edges and a few seed spots, then spreads (edges corrode first).
  const seeds = [
    [rand() * W, H - 8], [8, rand() * H], [W - 10, rand() * H], [rand() * W, 10],
    [W * (0.3 + rand() * 0.4), H * (0.3 + rand() * 0.4)],
  ]
  for (const [i, [sx, sy]] of seeds.entries()) {
    const start = 0.02 + i * 0.06 + rand() * 0.05
    for (let k = 0; k < 7; k++) {
      const spread = 6 + k * 9
      const cx = Math.min(W, Math.max(0, sx + (rand() - 0.5) * spread * 2.2))
      const cy = Math.min(H, Math.max(0, sy + (rand() - 0.5) * spread * 1.6))
      shapes.push({ kind: 'patch', threshold: r1(Math.min(0.9, start + k * 0.11) * 100) / 100, d: blob(rand, cx, cy, 10 + k * 4.5) })
    }
  }
  for (let i = 0; i < 70; i++) {
    shapes.push({ kind: 'pit', threshold: r1((0.15 + rand() * 0.8) * 100) / 100, cx: r1(rand() * W), cy: r1(rand() * H), r: r1(0.8 + rand() * 1.8) })
  }
  for (let i = 0; i < 9; i++) {
    const cx = rand() * W
    const cy = rand() * H
    shapes.push({ kind: 'flake', threshold: r1((0.6 + rand() * 0.3) * 100) / 100, d: blob(rand, cx, cy, 5 + rand() * 6, 6, 0.6) })
  }
  for (let i = 0; i < 3; i++) {
    const cx = 30 + rand() * (W - 60)
    const cy = 30 + rand() * (H - 60)
    shapes.push({ kind: 'hole', threshold: r1((0.85 + rand() * 0.12) * 100) / 100, d: blob(rand, cx, cy, 4 + rand() * 4, 7, 0.5) })
  }
  return { seed, width: W, height: H, shapes }
}

const masks = { generatedBy: 'scripts/generate-rust-masks.mjs', masks: [11, 23, 37, 41].map(mask) }
const json = JSON.stringify(masks) + '\n'

if (process.argv.includes('--check')) {
  let current = ''
  try { current = readFileSync(OUT, 'utf8') } catch {}
  if (current !== json) {
    console.error(`generate-rust-masks: ${OUT} is out of date. Run: node scripts/generate-rust-masks.mjs`)
    process.exit(1)
  }
  console.log('generate-rust-masks: masks are current')
} else {
  writeFileSync(OUT, json)
  console.log(`generate-rust-masks: wrote ${OUT} (${json.length} bytes)`)
}
