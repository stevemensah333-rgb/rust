import { describe, expect, it } from 'vitest'
import { exposedSteelRate, zincCoatingLifeYears } from './coatings'
import { areaFactor } from './galvanic'
import { anodeLifeYears } from './protection'
import { type Scenario, corrosionLevel, simulateSteel } from './simulate'

const sea = { kind: 'seawater', temperatureC: 25 } as const
const fresh = { kind: 'freshWater', temperatureC: 25 } as const
const cut = { widthMm: 1, areaFraction: 0.01 }
const zincAnodes = { kind: 'sacrificial', metal: 'Zn', count: 2, massKg: 5 } as const

const scenario = (over: Partial<Scenario>): Scenario => ({
  environment: sea,
  coating: { kind: 'none' },
  protection: { kind: 'none' },
  steelAreaM2: 10,
  ...over,
})

describe('fast-forward (spec §4/§6: turn the dial; the structure survives or it does not)', () => {
  it('bare steel in 25 °C seawater loses 425 µm in 10 years', () => {
    expect(simulateSteel(scenario({}), 10).lossUm).toBeCloseTo(425, 8)
  })

  it('loses nothing at year 0', () => {
    expect(simulateSteel(scenario({}), 0)).toEqual({ lossUm: 0, coatingGoneAtYears: null, anodesUsedUpAtYears: null })
  })

  it('zinc protects the scratch until the zinc is gone, then the steel rusts', () => {
    const s = scenario({ coating: { kind: 'zinc', scratch: cut } })
    const life = zincCoatingLifeYears({ kind: 'zinc', scratch: cut }, sea)
    expect(simulateSteel(s, life * 0.99).lossUm).toBe(0)
    const out = simulateSteel(s, 30)
    expect(out.coatingGoneAtYears).toBeCloseTo(life, 10)
    expect(out.lossUm).toBeCloseTo(42.5 * (30 - life), 8)
  })

  it('reports no coating end if the zinc outlasts the fast-forward', () => {
    expect(simulateSteel(scenario({ coating: { kind: 'zinc', scratch: cut } }), 5).coatingGoneAtYears).toBeNull()
  })

  it('a tinned, scratched pier rail rusts faster than a bare one over 30 years', () => {
    const tin = simulateSteel(scenario({ coating: { kind: 'tin', scratch: cut } }), 30).lossUm
    const bare = simulateSteel(scenario({}), 30).lossUm
    expect(tin).toBeGreaterThan(bare)
  })

  it('sacrificial anodes keep bare steel at 0 until they are used up, then it rusts', () => {
    const s = scenario({ protection: zincAnodes })
    const life = anodeLifeYears(zincAnodes, 0.7) // 10 m² × 0.070 A/m²
    expect(simulateSteel(s, life * 0.99).lossUm).toBe(0)
    const out = simulateSteel(s, 10)
    expect(out.anodesUsedUpAtYears).toBeCloseTo(life, 10)
    expect(out.lossUm).toBeCloseTo(42.5 * (10 - life), 8)
  })

  it('aluminium anodes protect nothing in fresh water', () => {
    const al = { kind: 'sacrificial', metal: 'Al', count: 2, massKg: 5 } as const
    const withAl = simulateSteel(scenario({ environment: fresh, protection: al }), 20).lossUm
    const without = simulateSteel(scenario({ environment: fresh }), 20).lossUm
    expect(withAl).toBeCloseTo(without, 10)
  })

  it('impressed current protects for the full 50 years and never runs out', () => {
    const out = simulateSteel(scenario({ protection: { kind: 'impressed', currentA: 1 } }), 50)
    expect(out.lossUm).toBe(0)
    expect(out.anodesUsedUpAtYears).toBeNull()
  })

  it('half the needed current halves the loss', () => {
    const half = simulateSteel(scenario({ protection: { kind: 'impressed', currentA: 0.35 } }), 10).lossUm
    expect(half).toBeCloseTo(425 / 2, 8)
  })

  it('loss never decreases and has no jump at a break point', () => {
    // Two break points: zinc coating used up, and anodes used up.
    const s = scenario({ coating: { kind: 'zinc', scratch: { widthMm: 10, areaFraction: 0.01 } }, protection: zincAnodes })
    let previous = 0
    for (let i = 0; i <= 500; i++) {
      const loss = simulateSteel(s, i / 10).lossUm
      expect(loss).toBeGreaterThanOrEqual(previous)
      previous = loss
    }
    const out = simulateSteel(s, 50)
    const eps = 1e-6
    for (const t of [out.coatingGoneAtYears, out.anodesUsedUpAtYears]) {
      expect(t).not.toBeNull()
      const jump = simulateSteel(s, t! + eps).lossUm - simulateSteel(s, t! - eps).lossUm
      expect(jump).toBeLessThan(42.5 * 2 * eps + 1e-9)
    }
  })

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('rejects %s years', (years) => {
    expect(() => simulateSteel(scenario({}), years)).toThrow(RangeError)
  })
})

describe('coatings and cathodic protection together (DNV-RP-B401 current demand)', () => {
  const H = 8760
  const charge = 2 * 5 * 780 * 0.85 // two 5 kg zinc anodes, A·h

  it('a painted pipe with a 0.1% scratch: paint breakdown (f = 0.1 + 0.1·t) sets how long the anodes last', () => {
    const s = 0.001
    const out = simulateSteel(
      scenario({ coating: { kind: 'paint', scratch: { widthMm: 1, areaFraction: s } }, protection: zincAnodes }),
      50,
    )
    // Demand = 10 m² × 0.07 A/m² × (s + (1 − s)(0.1 + 0.1 t)) = c0 + k·t until f reaches 1 at 9 years.
    const c0 = 0.7 * (s + (1 - s) * 0.1)
    const k = 0.7 * (1 - s) * 0.1
    const expected = (-c0 + Math.sqrt(c0 * c0 + 2 * k * (charge / H))) / k
    expect(expected).toBeLessThan(9)
    expect(out.anodesUsedUpAtYears).toBeCloseTo(expected, 8)
    const bareLife = charge / (0.7 * H)
    expect(out.anodesUsedUpAtYears! / bareLife).toBeCloseTo(3.469, 3) // was 1000× when paint never broke down
    expect(out.lossUm).toBeCloseTo(42.5 * (50 - expected), 6)
  })

  it('unscratched zinc plus anodes: anodes supply 0.010 A/m² while the zinc lasts (DNV §6.3.11)', () => {
    const out = simulateSteel(scenario({ coating: { kind: 'zinc', scratch: null }, protection: zincAnodes }), 50)
    const zincLife = zincCoatingLifeYears({ kind: 'zinc', scratch: null }, sea)
    const anodesEnd = charge / (10 * 0.01 * H) // 0.1 A while the zinc lasts
    expect(anodesEnd).toBeLessThan(zincLife)
    expect(out.anodesUsedUpAtYears).toBeCloseTo(anodesEnd, 8)
    expect(out.coatingGoneAtYears).toBeCloseTo(zincLife, 10)
    expect(out.lossUm).toBeCloseTo(42.5 * (50 - zincLife), 6) // the zinc still protects after the anodes are gone
  })

  it('an impressed current sized for new paint falls behind as the paint breaks down', () => {
    const coating = { kind: 'paint', scratch: { widthMm: 1, areaFraction: 0.001 } } as const
    const startDemand = 100 * 0.07 * (0.001 + 0.999 * 0.1)
    const sized = scenario({ steelAreaM2: 100, coating, protection: { kind: 'impressed', currentA: startDemand } })
    const year1 = simulateSteel(sized, 1).lossUm
    expect(year1).toBeGreaterThan(0)
    expect(year1).toBeLessThan(42.5)
    const full = scenario({ steelAreaM2: 100, coating, protection: { kind: 'impressed', currentA: 7 } })
    expect(simulateSteel(full, 50).lossUm).toBeCloseTo(0, 9)
  })

  it.each([0, -1, Number.NaN])('rejects a structure of %s m²', (steelAreaM2) => {
    expect(() => simulateSteel(scenario({ steelAreaM2 }), 1)).toThrow(RangeError)
  })
})

describe('corrosion level (spec §9: each structure has a level from 0 to 1)', () => {
  it('is loss over allowance, clamped to 0–1', () => {
    expect(corrosionLevel(0, 100)).toBe(0)
    expect(corrosionLevel(50, 100)).toBe(0.5)
    expect(corrosionLevel(500, 100)).toBe(1)
  })

  it.each([0, -5, Number.NaN])('rejects allowance %s', (allowance) => {
    expect(() => corrosionLevel(10, allowance)).toThrow(RangeError)
  })
})

describe('a noble partner on the structure (a copper propeller on a steel hull)', () => {
  const propeller = { metal: 'Cu', areaM2: 1 } as const
  const hull = (over: Partial<Scenario>) => scenario({ steelAreaM2: 4, galvanicPartner: propeller, ...over })

  it('a copper propeller speeds up bare hull steel in seawater by the area factor', () => {
    // hull 4 m², Cu 1 m²: 42.5 × (1 + (1/4)^0.5) = 63.75 µm/year
    expect(simulateSteel(hull({}), 10).lossUm).toBeCloseTo(637.5, 8)
  })

  it('the same propeller next to a paint scratch attacks the scratch much harder', () => {
    // scratch 0.001 of 4 m² = 0.004 m²; ratio 250 → capped at 100 → 42.5 × 11
    const coating = { kind: 'paint', scratch: { widthMm: 1, areaFraction: 0.001 } } as const
    expect(simulateSteel(hull({ coating }), 10).lossUm).toBeCloseTo(42.5 * 11 * 10, 8)
  })

  it('an unscratched coating exposes no steel, so the partner has nothing to attack', () => {
    expect(simulateSteel(hull({ coating: { kind: 'paint', scratch: null } }), 10).lossUm).toBe(0)
  })

  it('after a zinc coating is used up, the partner attacks all of the steel', () => {
    const coating = { kind: 'zinc', scratch: null } as const
    const life = zincCoatingLifeYears(coating, sea)
    const out = simulateSteel(hull({ coating }), life + 10)
    expect(out.lossUm).toBeCloseTo(63.75 * 10, 8)
  })

  it('a zinc partner does nothing to the steel (steel is not the anode)', () => {
    const zn = { metal: 'Zn', areaM2: 1 } as const
    expect(simulateSteel(hull({ galvanicPartner: zn }), 10).lossUm).toBeCloseTo(425, 8)
  })

  it('dry air: no partner effect', () => {
    const dry = { kind: 'dryAir', temperatureC: 25 } as const
    const without = simulateSteel(scenario({ environment: dry, steelAreaM2: 4 }), 10).lossUm
    expect(simulateSteel(hull({ environment: dry }), 10).lossUm).toBeCloseTo(without, 10)
  })

  it('anodes protecting the hull also stop the propeller attack while they last', () => {
    const anodes = { kind: 'sacrificial', metal: 'Zn', count: 4, massKg: 20 } as const
    const s = hull({ protection: anodes })
    const out = simulateSteel(s, 30)
    expect(out.anodesUsedUpAtYears).not.toBeNull()
    const gone = out.anodesUsedUpAtYears!
    expect(simulateSteel(s, gone * 0.99).lossUm).toBe(0)
    expect(out.lossUm).toBeCloseTo(63.75 * (30 - gone), 8)
  })

  it('the propeller draws protection current too, so the anodes are used up sooner', () => {
    const anodes = { kind: 'sacrificial', metal: 'Zn', count: 4, massKg: 20 } as const
    const withProp = simulateSteel(hull({ protection: anodes }), 60).anodesUsedUpAtYears!
    const without = simulateSteel(hull({ protection: anodes, galvanicPartner: undefined }), 60).anodesUsedUpAtYears!
    expect(withProp).toBeCloseTo(without * (4 / 5), 8)
  })

  it('under partial protection the partner attacks the unprotected share only', () => {
    // demand = (4 + 1) m² × 0.07 = 0.35 A; 0.175 A protects half
    const protection = { kind: 'impressed', currentA: 0.175 } as const
    expect(simulateSteel(hull({ protection }), 1).lossUm).toBeCloseTo(63.75 * 0.5, 8)
  })

  it('on a scratched tin coating the partner factor multiplies the tin scratch rate', () => {
    const coating = { kind: 'tin', scratch: { widthMm: 1, areaFraction: 0.01 } } as const
    const tinRate = exposedSteelRate(coating, sea)
    expect(tinRate).toBeGreaterThan(42.5)
    // exposed 0.04 m², Cu 1 m²: ratio 25, full strength (Fe–Cu 0.325 V)
    expect(simulateSteel(hull({ coating }), 1).lossUm).toBeCloseTo(tinRate * areaFactor(25, 1), 8)
  })

  it('on a scratched zinc coating wider than the protected width the factor multiplies the zinc scratch rate', () => {
    const coating = { kind: 'zinc', scratch: { widthMm: 10, areaFraction: 0.01 } } as const
    const zincRate = exposedSteelRate(coating, sea)
    expect(zincRate).toBeGreaterThan(0)
    expect(zincRate).toBeLessThan(42.5)
    expect(zincCoatingLifeYears(coating, sea)).toBeGreaterThan(1)
    expect(simulateSteel(hull({ coating }), 1).lossUm).toBeCloseTo(zincRate * areaFactor(25, 1), 8)
  })

  it.each([0, -1, NaN])('rejects a partner area of %s', (areaM2) => {
    expect(() => simulateSteel(hull({ galvanicPartner: { metal: 'Cu', areaM2 } }), 1)).toThrow(RangeError)
  })
})
