// The atom view's model (design §4 step 5): plain TypeScript, no React or DOM.
// Scene coordinates are 0..1 on both axes; y grows downward. The anode sits
// bottom-left, the cathode bottom-right, the wire runs along the top.
import type { MetalId } from '../../content/types'

export interface Particle {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  /** Seconds alive (ions, hydroxide) or distance travelled along the wire (electrons). */
  age: number
}

export interface AtomModel {
  anode: MetalId
  cathode: MetalId | null
  ions: Particle[]
  electrons: Particle[]
  oxygen: Particle[]
  hydroxide: Particle[]
  counters: { ionsReleased: number; electronsReleased: number; electronsConsumed: number; o2Reduced: number }
  /** Electrons that reached the cathode and are waiting to be used (4 per O2). */
  arrived: number
  rng: number
  nextId: number
  releaseClock: number
}

/** Charge on the ion each metal forms when it dissolves (M → Mⁿ⁺ + ne⁻). */
// Valences from the E° couples table in docs/science-sources.md §1 (Mg²⁺, Al³⁺, Zn²⁺, Fe²⁺, Sn²⁺, Pb²⁺, Cu²⁺)
const CHARGE: Record<MetalId, number> = { Mg: 2, Al: 3, Zn: 2, Fe: 2, Sn: 2, Pb: 2, Cu: 2 }
export const ionCharge = (m: MetalId): number => CHARGE[m]

export const SCENE = {
  surfaceY: 0.7,
  anodeX: [0.06, 0.36] as const,
  cathodeX: [0.64, 0.94] as const,
  wireY: 0.12,
}
const ANODE_TOP = { x: 0.21, y: SCENE.surfaceY }
const CATHODE_TOP = { x: 0.79, y: SCENE.surfaceY }
/** Wire path: up from the anode, across, down to the cathode. */
const PATH: { x: number; y: number }[] = [ANODE_TOP, { x: ANODE_TOP.x, y: SCENE.wireY }, { x: CATHODE_TOP.x, y: SCENE.wireY }, CATHODE_TOP]
const SEGS = PATH.slice(1).map((p, i) => Math.hypot(p.x - PATH[i]!.x, p.y - PATH[i]!.y))
export const WIRE_LENGTH = SEGS.reduce((a, b) => a + b, 0)

// Illustrative animation timings and counts, not measured values.
const WIRE_SPEED = 0.28 // scene units per second
const RELEASE_EVERY_S = 0.9
const ION_LIFE_S = 4
const OH_LIFE_S = 3.5
const O2_COUNT = 5

export function wirePoint(distance: number): { x: number; y: number } {
  let d = Math.max(0, distance)
  for (let i = 0; i < SEGS.length; i++) {
    const len = SEGS[i]!
    if (d <= len) {
      const a = PATH[i]!
      const b = PATH[i + 1]!
      const f = len === 0 ? 0 : d / len
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
    }
    d -= len
  }
  return CATHODE_TOP
}

// mulberry32, with the state kept in the model so a seed fully decides a run.
function rand(m: { rng: number }): number {
  m.rng = (m.rng + 0x6d2b79f5) | 0
  let t = m.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function spawnOxygen(m: AtomModel, nearCathode: boolean): Particle {
  const x = nearCathode ? SCENE.cathodeX[0] + rand(m) * (SCENE.cathodeX[1] - SCENE.cathodeX[0]) : 0.15 + rand(m) * 0.7
  const y = nearCathode ? 0.25 + rand(m) * 0.2 : 0.2 + rand(m) * 0.35
  return { id: m.nextId++, x, y, vx: (rand(m) - 0.5) * 0.04, vy: (rand(m) - 0.5) * 0.03, age: 0 }
}

export function createAtomModel(anode: MetalId, cathode: MetalId | null, seed: number): AtomModel {
  const m: AtomModel = {
    anode,
    cathode,
    ions: [],
    electrons: [],
    oxygen: [],
    hydroxide: [],
    counters: { ionsReleased: 0, electronsReleased: 0, electronsConsumed: 0, o2Reduced: 0 },
    arrived: 0,
    rng: seed | 0,
    nextId: 1,
    releaseClock: 0.3,
  }
  for (let i = 0; i < O2_COUNT; i++) m.oxygen.push(spawnOxygen(m, i % 2 === 0))
  return m
}

const cloneAll = (ps: Particle[]) => ps.map((p) => ({ ...p }))

/** Advance by dtMs. Returns a new model; the input is not changed. */
export function stepAtomModel(prev: AtomModel, dtMs: number): AtomModel {
  // Clamped: never backwards (Firefox's frame time can precede the last one), never a huge jump.
  const dt = Math.min(Math.max(0, dtMs), 100) / 1000
  const m: AtomModel = {
    ...prev,
    ions: cloneAll(prev.ions),
    electrons: cloneAll(prev.electrons),
    oxygen: cloneAll(prev.oxygen),
    hydroxide: cloneAll(prev.hydroxide),
    counters: { ...prev.counters },
  }

  // Open circuit: nothing leaves the metal.
  if (m.cathode !== null) {
    m.releaseClock -= dt
    while (m.releaseClock <= 0) {
      m.releaseClock += RELEASE_EVERY_S * (0.7 + rand(m) * 0.6)
      const n = ionCharge(m.anode)
      m.counters.ionsReleased += 1
      m.counters.electronsReleased += n
      const x = ANODE_TOP.x + (rand(m) - 0.5) * 0.18
      m.ions.push({ id: m.nextId++, x, y: SCENE.surfaceY, vx: (rand(m) - 0.5) * 0.05, vy: -(0.06 + rand(m) * 0.04), age: 0 })
      for (let i = 0; i < n; i++) {
        // Spread the electrons out along the wire so they do not stack.
        m.electrons.push({ id: m.nextId++, x: ANODE_TOP.x, y: ANODE_TOP.y, vx: 0, vy: 0, age: -i * 0.07 })
      }
    }
  }

  for (const p of m.ions) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.age += dt
  }
  m.ions = m.ions.filter((p) => p.age < ION_LIFE_S)

  const keep: Particle[] = []
  for (const e of m.electrons) {
    e.age += WIRE_SPEED * dt
    if (e.age >= WIRE_LENGTH) {
      m.arrived += 1
      continue
    }
    const pt = wirePoint(e.age)
    e.x = pt.x
    e.y = pt.y
    keep.push(e)
  }
  m.electrons = keep

  for (const o of m.oxygen) {
    o.x += o.vx * dt
    o.y += o.vy * dt
    if (o.x < 0.05 || o.x > 0.95) o.vx = -o.vx
    if (o.y < 0.22 || o.y > 0.66) o.vy = -o.vy
    o.age += dt
  }

  // O₂ + 2H₂O + 4e⁻ → 4OH⁻
  while (m.arrived >= 4 && m.oxygen.length > 0) {
    m.arrived -= 4
    m.counters.electronsConsumed += 4
    m.counters.o2Reduced += 1
    let best = 0
    m.oxygen.forEach((o, i) => {
      if (o.x > m.oxygen[best]!.x) best = i
    })
    for (let i = 0; i < 4; i++) {
      m.hydroxide.push({
        id: m.nextId++,
        x: CATHODE_TOP.x + (rand(m) - 0.5) * 0.2,
        y: SCENE.surfaceY - 0.02,
        vx: (rand(m) - 0.5) * 0.06,
        vy: -(0.04 + rand(m) * 0.05),
        age: 0,
      })
    }
    m.oxygen[best] = spawnOxygen(m, true)
  }

  for (const h of m.hydroxide) {
    h.x += h.vx * dt
    h.y += h.vy * dt
    h.age += dt
  }
  m.hydroxide = m.hydroxide.filter((p) => p.age < OH_LIFE_S)

  return m
}
