// The town's places (A04). Six official investigation locations, each with
// its own architecture, plus scenery the legacy town structures still point
// at (bridge, pipeline, the pier that is also the Exp1 harbour) and the
// everyday town around them. Original, procedural designs inspired by the
// Ghanaian coast: whitewashed and pastel two-storey shophouses with
// verandas, corrugated zinc roofs with black water tanks, painted fishing
// canoes on the beach, an open market hall, a lagoon crossed by the coast road.
//
// Each builder draws into the shared Kit in its own local frame. Rust is drawn
// only on steel, through `rust()`, so it scales with the place's saved level.
//
// V3.2 Task 8: four places have predefined variants chosen by the learner's
// evidence (`town`, src/town/restoration.ts): the pier's legs (rusty,
// painted, galvanised, or rusty with zinc anodes under the water), the
// shipyard's zinc anode, the workshop's sample display and the market's
// coating demo stall. Variants are drawn into the same merged meshes, so
// they add no draw calls.
import type { InvestigationLocationId } from '../../content/investigations'
import type { TownStructureId } from '../../content/types'
import type { TownVisualState } from '../../town/townLook'
import * as THREE from 'three'
import { COLORS as C, RUST } from './palette'
import type { Kit } from './kit'
import { addPad, BRIDGE, COMPOUNDS, heightAt, HOUSES, type HouseStyle, JETTY, LIGHTHOUSE, PIER, ROAD_Z, SEA_LEVEL, shoreZ, SITES } from './geo'

export { BRIDGE, JETTY, LIGHTHOUSE, PIER, registerPads, ROAD_Z, SITES } from './geo'

export interface PlaceContext {
  kit: Kit
  /** Draws a rust stain on steel for the current structure (skipped when the place is restored). */
  rust: (x: number, y: number, z: number, size: number, tone: 0 | 1 | 2, ry?: number) => void
  /** Sets which legacy structure (if any) owns the rust drawn next. */
  owner: (id: TownStructureId | null) => void
  /** Records a hotspot anchor in world space. */
  anchorLocation: (id: InvestigationLocationId, x: number, y: number, z: number) => void
  anchorStructure: (id: TownStructureId, x: number, y: number, z: number) => void
  /** Collects floating things (boats) for the gentle bob. */
  floater: (kind: 'canoe' | 'boat', x: number, z: number, ry: number, colors: readonly [string, string]) => void
  /** The town's look from the learner's evidence (V3.2 Task 8). */
  town: TownVisualState
  /** Counts a drawn restoration piece (for the world's stats and tests). */
  piece: (name: RestorationPiece) => void
}

/** The restoration pieces a variant can draw (V3.2 Task 8). */
export type RestorationPiece = 'pier-paint' | 'pier-zinc-coat' | 'pier-anode' | 'shipyard-anode' | 'workshop-display' | 'market-stall'

// ---- Shared building parts --------------------------------------------------

/** Black polyethylene water tank on a small stand: on nearly every roof on the coast. */
function waterTank(k: Kit, x: number, y: number, z: number): void {
  k.block(x, y, z, 2.6, 0.6, 2.6, C.concreteDark)
  k.cyl(x, y + 0.6, z, 1.1, 2.4, '#26292c')
  k.cyl(x, y + 3, z, 0.5, 0.3, '#26292c')
}

/**
 * A shophouse: one or two storeys, a ground-floor veranda on posts facing +z,
 * shuttered windows, a zinc roof (gable or hip) and often a water tank.
 */
export function shophouse(k: Kit, x: number, z: number, ry: number, o: HouseStyle = {}): void {
  const w = o.w ?? 12
  const d = o.d ?? 9
  const floors = o.floors ?? 1
  const wall = o.wall ?? C.whitewash
  const roof = o.roof ?? C.zinc
  const shutter = o.shutter ?? C.shutterBlue
  const storey = 4.2
  const y0 = heightAt(x, z)
  k.at(x, y0, z, ry, () => {
    k.block(0, -1.2, 0, w + 0.6, 1.6, d + 0.6, C.concreteDark) // plinth (also buries uneven ground)
    k.block(0, 0.4, 0, w, storey * floors, d, wall)
    // A painted band at the base, like a dado: a common finish on coastal houses.
    k.block(0, 0.4, 0, w + 0.05, 0.9, d + 0.05, C.cream)
    for (let f = 0; f < floors; f++) {
      const wy = 0.4 + f * storey + 2.3
      const count = Math.max(2, Math.round(w / 4))
      k.windows(0, wy, d / 2, count, w / count, 1.3, 1.7, C.window, null)
      // Open shutters either side of each front window.
      const x0 = -((count - 1) * (w / count)) / 2
      for (let i = 0; i < count; i++) {
        const wx = x0 + i * (w / count)
        k.box(wx - 1.05, wy, d / 2 + 0.12, 0.7, 1.8, 0.12, shutter)
        k.box(wx + 1.05, wy, d / 2 + 0.12, 0.7, 1.8, 0.12, shutter)
      }
      k.windows(0, wy, -d / 2 - 0.1, Math.max(1, count - 1), w / count, 1.2, 1.5, C.window, null)
      if (f > 0) k.block(0, 0.4 + f * storey - 0.25, 0, w + 0.3, 0.35, d + 0.3, C.cream) // floor band
    }
    // Door.
    k.box(w * 0.32, 0.4 + 1.3, d / 2 + 0.05, 1.5, 2.6, 0.15, C.timberDark)
    const top = 0.4 + storey * floors
    if (o.veranda !== false) {
      // Veranda: slab, posts and a lean-to roof over the street front.
      k.block(0, 0.4, d / 2 + 1.8, w, 0.3, 3.6, C.concrete)
      for (let i = 0; i <= 3; i++) k.block(-w / 2 + 0.4 + (i * (w - 0.8)) / 3, 0.7, d / 2 + 3.3, 0.35, 3.3, 0.35, C.timber)
      k.shed(0, 4.0, d / 2 + 1.9, w + 0.4, 4.2, 0.7, roof === C.zinc ? C.zincDark : roof)
    }
    if (o.hip) k.hip(0, top, 0, w, d, 3.2, roof)
    else k.gable(0, top, 0, w, d, 3.4, roof)
    if (o.tank !== false) waterTank(k, w * 0.25, top + 0.2, -d * 0.1)
  })
}

/** A small compound house: low walls around a yard, a single-storey block, a shed roof. */
function compound(k: Kit, x: number, z: number, ry: number, wall: string): void {
  const y0 = heightAt(x, z)
  k.at(x, y0, z, ry, () => {
    k.block(0, -1, 0, 15, 1.2, 13, C.concreteDark)
    // Yard wall with a gate gap.
    k.block(-7, 0.2, 0, 0.5, 2, 13, wall)
    k.block(7, 0.2, 0, 0.5, 2, 13, wall)
    k.block(0, 0.2, -6.5, 14.5, 2, 0.5, wall)
    k.block(-4.2, 0.2, 6.5, 6, 2, 0.5, wall)
    k.block(4.2, 0.2, 6.5, 6, 2, 0.5, wall)
    k.block(0, 0.2, -3, 12.5, 3.8, 6, wall)
    k.shed(0, 4.0, -3, 13.5, 7, 1.1, C.zinc)
    k.windows(0, 2.4, 0, 3, 3.6, 1.1, 1.3, C.window)
    k.block(3.5, 0.2, 3, 2.2, 1.2, 2.2, C.timber) // a store box in the yard
  })
}

/** A coconut-palm spot for the instanced palms (registered by the world). */
export type TreeSpot = { x: number; z: number; s: number; ry: number; lean: number }

// ---- The six official locations ---------------------------------------------

/** Exp1 — Harbour waterfront: The Rusting Pier, its harbour-master's office and moorings. */
function harbour(ctx: PlaceContext): void {
  const { kit: k } = ctx
  const s = SITES.harbour
  const y0 = addPad(s.x, s.z, s.r)
  // Harbour-master's office: a whitewashed two-storey block with a lookout.
  k.at(s.x, y0, s.z, 0.12, () => {
    k.block(0, -1.2, 0, 15, 1.6, 11, C.concreteDark)
    k.block(0, 0.4, 0, 14, 8.4, 10, C.whitewash)
    k.block(0, 0.4, 0, 14.05, 1, 10.05, C.paleBlue)
    k.windows(0, 2.8, 5, 3, 4, 1.6, 1.8, C.window, C.shutterBlue)
    k.windows(0, 7, 5, 3, 4, 1.6, 1.8, C.window, C.shutterBlue)
    k.block(0, 8.8, 0, 14.6, 0.5, 10.6, C.cream)
    // Lookout room and mast.
    k.block(2, 9.3, -1, 6, 3.4, 6, C.whitewash)
    k.windows(2, 11, 2, 2, 2.6, 1.8, 1.6, C.window)
    k.hip(2, 12.7, -1, 6, 6, 2, C.roofBlue, 0, 0.5)
    k.beam(-4, 9.3, -2, -4, 19, -2, 0.18, C.steelDark, 'metal')
    k.beam(-4, 18, -2, -1.5, 15.5, -2, 0.06, C.trim)
    k.box(-4, 18.6, -2, 2.2, 0.9, 0.08, '#3f78a6') // a plain signal flag
  })
  // The pier: timber deck on steel piles that are rusting at the waterline.
  ctx.owner('pier')
  const { x, z0, z1 } = PIER
  const deckY = 2.6
  k.at(x, 0, 0, 0, () => {
    k.block(0, deckY, (z0 + z1) / 2, 9, 0.6, z1 - z0, C.timber)
    // Plank joints.
    for (let zz = z0 + 3; zz < z1; zz += 3) k.box(0, deckY + 0.62, zz, 9, 0.04, 0.18, C.timberDark)
    // Railings.
    for (const side of [-4.3, 4.3]) {
      k.bar(side, deckY + 1.8, z0 + 12, side, deckY + 1.8, z1, 0.22, C.timberDark)
      for (let zz = z0 + 12; zz <= z1; zz += 6) k.block(side, deckY + 0.6, zz, 0.25, 1.4, 0.25, C.timberDark)
    }
    // Steel piles, rusting from the splash zone upward, or protected by the
    // learner's pier plan: a paint coat or a zinc coat (old rust gone: the
    // legs are cleaned or new, through the world's rust levels), or zinc
    // blocks under the water (the splash-zone rust stays).
    const look = ctx.town.pier
    const pileColor = look === 'painted' ? C.coatPaint : look === 'galvanised' ? C.galvanized : C.steelDark
    for (let zz = z0 + 14; zz <= z1; zz += 10) {
      // Just outside the deck's edges, so the legs (and the plan) show from above.
      for (const side of [-4.9, 4.9]) {
        k.cyl(side, SEA_LEVEL - 3, zz, 0.7, deckY + 3.4, pileColor, look === 'painted' ? 'matte' : 'metal')
        if (look === 'painted') ctx.piece('pier-paint')
        if (look === 'galvanised') ctx.piece('pier-zinc-coat')
        ctx.rust(side + (side > 0 ? 0.62 : -0.62), SEA_LEVEL + 0.9, zz, 0.8, zz % 20 === 0 ? 2 : 1, side > 0 ? Math.PI / 2 : -Math.PI / 2)
        if (look === 'anode') {
          // A zinc block bolted to the leg under the water, facing the open side.
          // Its top just reaches the surface so it can be seen through the water;
          // it stays below the splash-zone rust, which it cannot protect.
          k.box(side + (side > 0 ? 0.95 : -0.95), SEA_LEVEL - 0.6, zz, 0.6, 1.7, 1.4, C.zincSpark)
          ctx.piece('pier-anode')
        }
      }
    }
    // The crane's rust is not part of the pier plan: it never follows the legs.
    ctx.owner(null)
    // Pier head: wider platform, bollards, a small cargo crane and a shelter.
    k.block(0, deckY, z1 - 6, 18, 0.6, 12, C.timber)
    for (const [bx, bz] of [[-8, z1 - 1], [8, z1 - 1], [-8, z1 - 11], [8, z1 - 11]] as const) k.cyl(bx, deckY + 0.6, bz, 0.5, 0.9, C.trim, 'metal')
    k.block(-5.5, deckY + 0.6, z1 - 7, 3, 1.2, 3, C.steelDark, 0, 'metal')
    k.beam(-5.5, deckY + 1.8, z1 - 7, -5.5, deckY + 9, z1 - 7, 0.35, C.craneYellow, 'metal')
    k.beam(-5.5, deckY + 9, z1 - 7, 1, deckY + 10.5, z1 - 3, 0.28, C.craneYellow, 'metal')
    k.beam(1, deckY + 10.5, z1 - 3, 1, deckY + 5, z1 - 3, 0.05, C.trim)
    ctx.rust(-5.2, deckY + 5, z1 - 6.6, 0.5, 1, 0.4)
    k.block(5, deckY + 0.6, z1 - 7, 4.5, 3, 3.5, C.paleBlue)
    k.shed(5, deckY + 3.6, z1 - 7, 5.4, 4.2, 0.6, C.zincDark)
    // Coiled ropes and crates.
    k.cyl(-1, deckY + 0.6, z1 - 3, 0.9, 0.4, C.cream)
    k.block(2, deckY + 0.6, z1 - 10, 1.8, 1.6, 1.8, C.timberDark, 0.3)
  })
  ctx.anchorLocation('harbour', x, deckY + 14, (z0 + z1) / 2 + 10)
  ctx.anchorStructure('pier', x, deckY + 12, (z0 + z1) / 2 + 10)
  ctx.owner(null)
}

/** Exp2 — Materials workshop: a saw-tooth north-light roof, roller doors and metal stock racks. */
function materialsWorkshop(ctx: PlaceContext): void {
  const { kit: k } = ctx
  const s = SITES['materials-workshop']
  const y0 = addPad(s.x, s.z, s.r)
  k.at(s.x, y0, s.z, -0.18, () => {
    k.block(0, -1.4, 0, 32, 1.8, 24, C.concrete) // yard slab
    k.block(0, 0.4, -2, 24, 7, 15, C.paleYellow)
    k.block(0, 0.4, -2, 24.05, 1.2, 15.05, C.cream)
    // Saw-tooth roof: four teeth, glazed faces toward the back (north light).
    for (let i = 0; i < 4; i++) {
      const tz = -8.5 + i * 3.75 + 1.9
      k.slab(0, 7.4 + 1.25, tz + 0.4, 24.6, 0.3, 4.3, C.zincDark, -0.6, 0, 0, 'metal')
      k.box(0, 8.45, tz - 1.5, 24.4, 2.1, 0.2, C.window, 0, 'glass')
    }
    // Two roller doors and a side door on the yard front.
    k.box(-6, 3, 5.55, 6, 5, 0.2, C.steelPale, 0, 'metal')
    k.box(5, 3, 5.55, 6, 5, 0.2, C.steelPale, 0, 'metal')
    for (let yy = 1; yy < 5.5; yy += 0.6) {
      k.box(-6, 0.4 + yy, 5.7, 6, 0.08, 0.06, C.steelDark)
      k.box(5, 0.4 + yy, 5.7, 6, 0.08, 0.06, C.steelDark)
    }
    k.box(10.6, 1.7, 5.55, 1.4, 2.6, 0.2, C.shutterGreen)
    // A painted sign board (blank: no copied branding).
    k.box(0, 6.6, 5.6, 9, 1.3, 0.2, C.shutterGreen)
    // Extraction fan and a vent stack.
    k.cyl(8, 9.6, -5, 1.1, 1.4, C.steelPale, 'metal')
    k.cyl(-9, 7.4, -7, 0.55, 5, C.steelDark, 'metal')
    // Outdoor rack of metal bars and sheets, and drums.
    k.block(-12, 0.4, 9, 0.4, 3.2, 0.4, C.steelDark, 0, 'metal')
    k.block(-4, 0.4, 9, 0.4, 3.2, 0.4, C.steelDark, 0, 'metal')
    for (let i = 0; i < 4; i++) k.box(-8, 1.2 + i * 0.6, 9, 8.6, 0.25, 0.9, i % 2 ? C.steelPale : C.steel, 0, 'metal')
    k.slab(4, 1.8, 9.5, 4, 3, 0.15, C.steel, -0.25, 0, 0, 'metal')
    k.slab(5, 1.8, 9.8, 4, 3, 0.15, '#b9a07a', -0.25, 0, 0, 'metal') // a sheet of brass-coloured stock
    for (let i = 0; i < 3; i++) k.cyl(9 + i * 1.6, 0.4, 9.5, 0.7, 1.9, i === 1 ? C.shutterBlue : C.tankWhite)
    ctx.rust(-11.6, 2.2, 9.3, 0.4, 2)
    // After Exp2 (Task 8): a display of metal samples in a blue tray, on a
    // table in the yard with a plain white board behind it.
    if (ctx.town.workshopSamples) {
      k.block(-0.6, 0.4, 11, 5.2, 1.3, 2, C.timber)
      k.box(-0.6, 1.85, 11, 4.6, 0.3, 1.5, C.shutterBlue)
      for (let i = 0; i < 6; i++) k.box(-2.6 + i * 0.8, 2.5, 11, 0.36, 1.3, 0.14, i % 3 === 0 ? C.steelPale : i % 3 === 1 ? C.steel : C.zincDark, 0, 'metal')
      for (const px of [-3, 1.8]) k.block(px, 0.4, 9.9, 0.2, 4.6, 0.2, C.timberDark)
      k.box(-0.6, 4, 9.9, 5.4, 2.4, 0.16, C.whitewash)
      ctx.piece('workshop-display')
    }
  })
  ctx.anchorLocation('materials-workshop', s.x, y0 + 17, s.z)
}

/** Exp3 — Shipyard: a steel hull on a slipway under a gantry crane, a fitting shed and the sacrificial anode. */
function shipyard(ctx: PlaceContext): void {
  const { kit: k } = ctx
  const s = SITES.shipyard
  const y0 = addPad(s.x, s.z - 6, s.r)
  ctx.owner('shipyard')
  k.at(s.x, y0, s.z, 0.05, () => {
    // Concrete apron and a slipway running down into the bay.
    k.block(0, -1.4, -8, 54, 1.8, 26, C.concrete)
    k.slab(0, -1.2, 18, 16, 1.2, 36, C.concreteDark, -0.07, 0, 0)
    for (const side of [-5, 5]) k.slab(side, -0.4, 18, 0.6, 0.4, 36, C.steelDark, -0.07, 0, 0, 'metal')
    // Hull on keel blocks, bow toward the sea (+z). Steel, rusting at the waterline.
    for (let i = 0; i < 5; i++) k.block(0, 0.4, -6 + i * 6.5, 3, 2.2, 2.2, C.timberDark)
    k.sphere(0, 6.2, 7, 11, 9, 34, C.hullBlue, 0, 'metal')
    k.sphere(0, 6.4, 7, 11.2, 4.2, 34.2, C.steelPale, 0, 'metal') // boot top band
    k.box(0, 10.4, 7, 8.4, 0.5, 26, C.steelDark, 0, 'metal') // deck
    k.block(0, 10.6, 0, 6.5, 4.5, 7.5, C.whitewash) // wheelhouse
    k.windows(0, 13.4, 3.8, 3, 1.9, 1.3, 1.1, C.window)
    k.block(0, 15.1, 0, 7.2, 0.4, 8.2, C.trim)
    k.cyl(0, 15.5, -2.5, 0.6, 3, C.trim, 'metal')
    ctx.rust(-5.4, 5.6, 2, 1.8, 1, -Math.PI / 2)
    ctx.rust(-5.2, 4.6, 11, 2.2, 2, -Math.PI / 2)
    ctx.rust(5.4, 5.2, 6, 1.9, 1, Math.PI / 2)
    ctx.rust(5.1, 7.6, 14, 1.4, 0, Math.PI / 2)
    ctx.rust(-4.4, 3.6, 18, 1.3, 2, -Math.PI / 2)
    // The sacrificial zinc anodes, only once the learner's shipyard decision
    // chose them (Task 8): a bright block low on each side of the hull, below
    // the waterline, touching the steel.
    if (ctx.town.shipyardAnode) {
      for (const side of [-1, 1]) {
        k.box(side * 5.0, 4.0, 3, 0.6, 1.3, 3.6, C.zincSpark) // matte: reads in the hull's shade
        ctx.piece('shipyard-anode')
      }
    }
    // Gantry crane spanning the slipway.
    const legs: [number, number][] = [[-11, -4], [11, -4], [-11, 20], [11, 20]]
    for (const [lx, lz] of legs) {
      k.block(lx, 0.4, lz, 1.4, 22, 1.4, C.craneYellow, 0, 'metal')
      k.block(lx, 0.4, lz, 2.4, 1.2, 2.4, C.concreteDark)
    }
    for (const lz of [-4, 20]) k.box(0, 22.8, lz, 24, 1.8, 1.8, C.craneYellow, 0, 'metal')
    for (const lx of [-11, 11]) k.box(lx, 22.8, 8, 1.6, 1.6, 25, C.craneYellow, 0, 'metal')
    k.block(-2, 23.7, 8, 4, 2.6, 4, C.craneYellow, 0, 'metal') // trolley
    k.beam(-2, 23.7, 8, -2, 15.5, 8, 0.07, C.trim)
    k.box(-2, 14.6, 8, 6, 1.8, 0.5, C.steel, 0.3, 'metal') // a lifted plate
    ctx.rust(-3, 14.4, 8.35, 0.8, 1)
    // Fitting shed with a zinc roof and stores.
    k.block(-20, 0.4, -12, 12, 7, 12, C.paleBlue)
    k.gable(-20, 7.4, -12, 12, 12, 3.2, C.zinc, Math.PI / 2)
    k.box(-20, 3, -5.95, 6, 5, 0.2, C.steelPale, 0, 'metal')
    k.block(18, 0.4, -12, 3, 3, 3, C.timberDark, 0.3)
    k.cyl(18.5, 0.4, -7, 1, 2.8, C.shutterBlue)
    k.cyl(21, 0.4, -7.5, 1, 2.8, C.tankWhite)
  })
  ctx.anchorLocation('shipyard', s.x, y0 + 31, s.z + 5)
  ctx.anchorStructure('shipyard', s.x, y0 + 31, s.z + 5)
  ctx.owner(null)
}

/** Exp4 — Market: an open hall on columns, stalls with umbrellas and stacks of aluminium cookware. */
function market(ctx: PlaceContext): void {
  const { kit: k } = ctx
  const s = SITES.market
  const y0 = addPad(s.x, s.z, s.r)
  ctx.owner('market')
  k.at(s.x, y0, s.z, 0.08, () => {
    k.block(0, -1.2, 0, 46, 1.6, 34, C.concrete) // paved square
    // The hall: a long roof on slender steel columns, open on all sides.
    const hw = 30
    const hd = 14
    for (let i = 0; i <= 5; i++) {
      for (const zz of [-hd / 2, hd / 2]) k.cyl(-hw / 2 + (i * hw) / 5, 0.4, zz - 3, 0.35, 6.6, C.steelDark, 'metal')
    }
    k.gable(0, 7, -3, hw, hd, 3.6, C.roofGreen, 0, 1.2, 'metal')
    k.box(0, 6.9, -3, hw + 2.4, 0.4, hd + 2.4, C.trim) // eaves board
    // A clerestory along the ridge for light and air.
    k.block(0, 9.6, -3, hw - 6, 1.6, 2.6, C.whitewash)
    k.gable(0, 11.2, -3, hw - 6, 2.6, 0.9, C.roofGreen, 0, 0.4)
    // Stalls under the hall: counters with goods.
    for (let i = 0; i < 4; i++) {
      const sx = -11 + i * 7.3
      k.block(sx, 0.4, -3, 5, 1.4, 3, C.timber)
      // Stacks of aluminium pots and basins (the Poly Coat investigation is about aluminium).
      for (let j = 0; j < 3; j++) {
        k.cyl(sx - 1.5 + j * 1.5, 1.8, -3, 0.62, 0.55, C.steelPale, 'metal')
        k.cyl(sx - 1.5 + j * 1.5, 2.35, -3, 0.52, 0.5, C.steelPale, 'metal')
      }
    }
    // Open-air stalls in front with umbrellas and awnings.
    const umbrellas: [number, number, string][] = [[-15, 10, C.canoeYellow], [-6, 12, C.shutterBlue], [4, 11, C.canoeGreen], [14, 10, C.violet]]
    for (const [ux, uz, col] of umbrellas) {
      k.block(ux, 0.4, uz, 4, 1.2, 2.4, C.timberDark)
      k.beam(ux, 0.4, uz, ux, 5.6, uz, 0.12, C.trim)
      k.cone(ux, 4.8, uz, 3.4, 1.6, col)
      k.lump(ux - 1, 2.1, uz, 1, 0.6, 1, C.canoeGreen, 0.4) // produce
      k.lump(ux + 0.9, 2.1, uz + 0.2, 0.9, 0.55, 0.9, C.paleYellow, 1.1)
    }
    // Basins and bowls on mats.
    for (let i = 0; i < 5; i++) k.cyl(-18 + i * 2.2, 0.45, 15.5, 0.9, 0.35, i % 2 ? C.steelPale : C.shutterBlue, i % 2 ? 'metal' : 'matte')
    ctx.rust(-14.7, 3.4, -9.6, 0.35, 0) // a little rust at the foot of an old column
    // After Exp4 (Task 8): a coating demo stall at the front of the square,
    // under a white awning, with coated and bare aluminium pans side by side.
    if (ctx.town.marketCoatingStall) {
      k.block(10, 0.4, 15.4, 6.4, 1.3, 2.4, C.timber)
      for (const [px, pz] of [[7.2, 14.4], [12.8, 14.4], [7.2, 16.4], [12.8, 16.4]] as const) k.beam(px, 0.4, pz, px, 4.6, pz, 0.1, C.trim)
      k.slab(10, 4.7, 15.4, 7.2, 0.25, 3.4, C.whitewash, -0.18, 0, 0)
      for (let j = 0; j < 4; j++) {
        const coated = j % 2 === 0
        k.cyl(7.9 + j * 1.4, 1.7, 15.4, 0.55, 0.5, coated ? C.coatPaint : C.steelPale, coated ? 'matte' : 'metal')
      }
      ctx.piece('market-stall')
    }
  })
  ctx.anchorLocation('market', s.x, y0 + 18, s.z - 2)
  ctx.anchorStructure('market', s.x, y0 + 18, s.z - 2)
  ctx.owner(null)
}

/** Exp5 — Restoration studio: an old arcaded house with a cupola, restored with care. */
function restorationStudio(ctx: PlaceContext): void {
  const { kit: k } = ctx
  const s = SITES['restoration-studio']
  const y0 = addPad(s.x, s.z, s.r)
  k.at(s.x, y0, s.z, -0.1, () => {
    k.block(0, -1.4, 0, 26, 1.8, 20, C.concreteDark)
    k.block(0, 0.4, 0, 20, 4.6, 12, C.lilac)
    k.block(0, 5, 0, 20, 4.4, 12, C.lilac)
    k.block(0, 4.6, 0, 20.6, 0.5, 12.6, C.whitewash) // string course
    // Ground-floor arcade: arches cut as piers with lintels.
    for (let i = 0; i <= 5; i++) k.block(-10 + i * 4, 0.4, 7.2, 1, 4.2, 1, C.whitewash)
    k.box(0, 4.3, 7.2, 21, 0.7, 1.2, C.whitewash)
    for (let i = 0; i < 5; i++) {
      const ax = -8 + i * 4
      k.sphere(ax, 3.7, 7.2, 3, 1.4, 1.1, C.whitewash) // the arch head
      k.box(ax, 2.2, 6.1, 1.6, 2.8, 0.15, C.window, 0, 'glass') // glazed doors behind
    }
    // Upper balcony with railings and tall shuttered windows.
    k.block(0, 4.6, 7.6, 20, 0.4, 3, C.whitewash)
    for (let i = 0; i <= 20; i++) k.block(-10 + i, 5, 9, 0.15, 1.2, 0.15, C.trim)
    k.box(0, 6.25, 9, 20, 0.18, 0.18, C.trim)
    for (let i = 0; i < 5; i++) {
      k.box(-8 + i * 4, 7.1, 6.05, 1.5, 2.8, 0.15, C.window, 0, 'glass')
      k.box(-8 + i * 4 - 1.05, 7.1, 6.2, 0.7, 2.9, 0.12, C.shutterGreen)
      k.box(-8 + i * 4 + 1.05, 7.1, 6.2, 0.7, 2.9, 0.12, C.shutterGreen)
    }
    k.block(0, 9.4, 0, 21, 0.7, 13, C.whitewash) // cornice
    k.hip(0, 10.1, 0, 20, 12, 3, C.roofSlate, 0, 0.3)
    // Cupola with a small dome: the studio's landmark.
    k.block(0, 12, 0, 4.4, 3.2, 4.4, C.whitewash)
    k.windows(0, 13.6, 2.2, 1, 1, 1.4, 1.6, C.window)
    k.sphere(0, 15.4, 0, 4.4, 3.4, 4.4, C.roofSlate)
    k.cyl(0, 16.8, 0, 0.12, 2, C.trim, 'metal')
    // Front garden: low wall, two neat shrubs, a bench.
    k.block(-7, 0, 11.5, 8, 1.1, 0.5, C.whitewash)
    k.block(7, 0, 11.5, 8, 1.1, 0.5, C.whitewash)
    k.lump(-5, 1, 10, 2.4, 1.6, 1.6, C.shrub, 0.3, true)
    k.lump(5, 1, 10, 2.4, 1.6, 1.6, C.shrub, 1.2, true)
  })
  ctx.anchorLocation('restoration-studio', s.x, y0 + 23, s.z)
}

/** Exp6 — Plating facility: process tanks, a stack, a transformer yard and power lines. */
function platingFacility(ctx: PlaceContext): void {
  const { kit: k } = ctx
  const s = SITES['plating-facility']
  const y0 = addPad(s.x, s.z, s.r)
  k.at(s.x, y0, s.z, 0.2, () => {
    k.block(0, -1.4, 0, 44, 1.8, 32, C.concrete)
    // The plating hall: a tall steel-clad shed with ribbed walls.
    k.block(-4, 0.4, -4, 22, 9, 14, C.steelPale, 0, 'metal')
    for (let i = 0; i <= 22; i += 1.1) k.box(-15 + i, 4.9, 3.05, 0.14, 9, 0.12, C.steel, 0, 'metal')
    k.gable(-4, 9.4, -4, 22, 14, 2.4, C.roofBlue, 0, 0.6, 'metal')
    k.box(-4, 4, 3.1, 6, 7, 0.2, C.shutterBlue)
    k.box(-4, 8.6, 3.2, 10, 0.9, 0.15, C.trim)
    // Process tanks outside on a bund: tall white vats with a walkway.
    k.block(13, 0.4, -4, 11, 0.8, 14, C.concreteDark)
    for (const [tx, tz] of [[10.5, -8], [15.5, -8], [10.5, -1], [15.5, -1]] as const) {
      k.cyl(tx, 1.2, tz, 2.1, 7.5, C.tankWhite, 'metal')
      k.cyl(tx, 8.7, tz, 2.2, 0.35, C.steelDark, 'metal')
    }
    k.block(13, 8.9, -4.5, 9, 0.25, 1.4, C.steelDark, 0, 'metal')
    for (const [ax, az, bx, bz] of [[7, -6, 10.5, -6], [7, -2, 10.5, -2]] as const) k.beam(ax, 6, az, bx, 6, bz, 0.35, C.steel, 'metal')
    // A slim stack with a cap.
    k.cyl(-14, 9.4, -9, 1, 10, C.steelDark, 'metal')
    k.cyl(-14, 19.4, -9, 1.2, 0.5, C.trim, 'metal')
    // Transformer yard behind a fence: the electricity that drives the plating.
    k.block(-13, 0.4, 9, 12, 0.4, 8, C.concreteDark)
    for (const [bx, bz] of [[-16, 8], [-11, 8]] as const) {
      k.block(bx, 0.8, bz, 3, 3.2, 2.4, '#6c7f73', 0, 'metal')
      for (let f = 0; f < 4; f++) k.box(bx - 1.2 + f * 0.8, 2.4, bz + 1.3, 0.12, 2.4, 0.4, '#5a6b61', 0, 'metal')
      k.cyl(bx - 0.8, 4, bz, 0.2, 1.4, C.whitewash)
      k.cyl(bx + 0.8, 4, bz, 0.2, 1.4, C.whitewash)
    }
    for (let i = 0; i <= 6; i++) k.block(-19 + i * 2, 0.8, 13.2, 0.12, 2.2, 0.12, C.steel, 0, 'metal')
    k.box(-13, 3, 13.2, 12, 0.08, 0.08, C.steel, 0, 'metal')
    // A power pole with cross-arms feeding the yard.
    k.cyl(-20, 0.4, 4, 0.3, 12, C.timberDark)
    k.box(-20, 11.6, 4, 4, 0.3, 0.3, C.timberDark)
    ctx.rust(17.6, 2.6, -1, 0.45, 1, Math.PI / 2)
  })
  ctx.anchorLocation('plating-facility', s.x, y0 + 24, s.z)
}

// ---- Scenery the legacy structures point at ----------------------------------

/** The coast road bridge over the lagoon: a steel Warren truss on concrete piers. */
function bridge(ctx: PlaceContext): void {
  const { kit: k } = ctx
  ctx.owner('bridge')
  const { x, z, span } = BRIDGE
  const deckY = 3.4
  k.at(x, 0, z, Math.PI / 2, () => {
    // Local x runs across the lagoon (the bridge is turned to run east–west in world space).
    k.block(0, deckY - 0.5, 0, 10, 0.9, span, C.concrete)
    k.box(0, deckY + 0.42, 0, 7, 0.06, span, C.asphalt)
    for (const zz of [-span / 2 + 2, span / 2 - 2]) k.block(0, -2, zz, 9, deckY + 1.6, 3, C.concreteDark)
    k.block(0, -2, 0, 3, deckY + 1.6, 3, C.concreteDark)
    for (const side of [-4.6, 4.6]) {
      k.bar(side, deckY + 0.4, -span / 2, side, deckY + 0.4, span / 2, 0.55, C.steelDark, 'metal')
      k.bar(side, deckY + 6.4, -span / 2 + 4, side, deckY + 6.4, span / 2 - 4, 0.45, C.steelDark, 'metal')
      const n = 8
      for (let i = 0; i <= n; i++) {
        const zz = -span / 2 + 4 + (i * (span - 8)) / n
        k.bar(side, deckY + 0.4, zz, side, deckY + 6.4, zz, 0.32, C.steelDark, 'metal')
        if (i < n) {
          const z2 = -span / 2 + 4 + ((i + 1) * (span - 8)) / n
          if (i % 2 === 0) k.bar(side, deckY + 0.4, zz, side, deckY + 6.4, z2, 0.26, C.steelDark, 'metal')
          else k.bar(side, deckY + 6.4, zz, side, deckY + 0.4, z2, 0.26, C.steelDark, 'metal')
        }
      }
      k.bar(side, deckY + 0.4, -span / 2, side, deckY + 6.4, -span / 2 + 4, 0.4, C.steelDark, 'metal')
      k.bar(side, deckY + 0.4, span / 2, side, deckY + 6.4, span / 2 - 4, 0.4, C.steelDark, 'metal')
    }
    // Overhead bracing.
    for (let zz = -span / 2 + 6; zz <= span / 2 - 6; zz += 6) k.bar(-4.6, deckY + 6.4, zz, 4.6, deckY + 6.4, zz, 0.22, C.steelDark, 'metal')
    // Rust on the chords themselves (where water sits and paint fails), never in open air.
    for (const [side, y, zz, size, tone] of [[4.6, 0.4, -8, 0.9, 1], [4.6, 6.4, 6, 0.7, 2], [-4.6, 0.4, 12, 1, 0], [-4.6, 0.4, -16, 0.8, 1], [4.6, 0.4, 16, 0.8, 2]] as const) {
      ctx.rust(side + Math.sign(side) * 0.28, deckY + y, zz, size, tone, Math.sign(side) * Math.PI / 2)
    }
  })
  ctx.anchorStructure('bridge', x, deckY + 14, z)
  ctx.owner(null)
}

/** The pipeline: on concrete sleepers from the plating facility down to a loading jetty. */
function pipeline(ctx: PlaceContext): void {
  const { kit: k } = ctx
  ctx.owner('pipeline')
  const path: [number, number][] = [[246, 92], [238, 122], [240, 140], [JETTY.x, JETTY.z0]]
  const pipeY = (x: number, z: number) => Math.max(heightAt(x, z), SEA_LEVEL) + 1.8
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i]!
    const [bx, bz] = path[i + 1]!
    k.beam(ax, pipeY(ax, az), az, bx, pipeY(bx, bz), bz, 0.9, C.steelPale, 'metal')
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 7)
    for (let j = 0; j <= steps; j++) {
      const t = j / steps
      const sx = ax + (bx - ax) * t
      const sz = az + (bz - az) * t
      k.block(sx, heightAt(sx, sz) - 0.6, sz, 2.6, 1.7, 1.4, C.concreteDark, Math.atan2(bx - ax, bz - az))
    }
  }
  // Valve station halfway.
  const vy = heightAt(238, 122)
  k.block(236, vy, 122, 4, 0.5, 4, C.concreteDark)
  k.cyl(236, vy + 0.5, 122, 0.7, 3.2, C.steelDark, 'metal')
  k.add(torus(), C.shutterBlue, rot(236, vy + 4, 122, Math.PI / 2.3), 'metal')
  ctx.rust(239.3, pipeY(239, 135) + 0.2, 135, 1.1, 1, Math.PI / 2)
  ctx.rust(241, pipeY(241, 152) + 0.1, 152, 0.9, 2, Math.PI / 2)
  ctx.rust(242.5, pipeY(242, 105), 105, 0.8, 0, Math.PI / 2)
  // Loading jetty: steel deck on piles out to deeper water.
  const deckY = 2.8
  k.at(JETTY.x, 0, 0, 0, () => {
    k.block(0, deckY, (JETTY.z0 + JETTY.z1) / 2, 6, 0.5, JETTY.z1 - JETTY.z0, C.concrete)
    k.beam(0, deckY + 1.6, JETTY.z0, 0, deckY + 1.6, JETTY.z1 - 4, 0.8, C.steelPale, 'metal')
    for (let zz = JETTY.z0 + 8; zz <= JETTY.z1; zz += 8) {
      for (const side of [-2.4, 2.4]) {
        k.cyl(side, SEA_LEVEL - 3, zz, 0.45, deckY + 3, C.steelDark, 'metal')
        if (zz % 16 === 0) ctx.rust(side + (side > 0 ? 0.42 : -0.42), SEA_LEVEL + 0.8, zz, 0.6, 1, side > 0 ? Math.PI / 2 : -Math.PI / 2)
      }
    }
    k.block(0, deckY, JETTY.z1 - 3, 12, 0.5, 8, C.concrete)
    k.block(3, deckY + 0.5, JETTY.z1 - 3, 2, 3.4, 2, C.steelDark, 0, 'metal')
    k.beam(3, deckY + 3.9, JETTY.z1 - 3, -2, deckY + 6.4, JETTY.z1 - 1, 0.3, C.steelDark, 'metal')
  })
  ctx.anchorStructure('pipeline', 240, 12, 140)
  ctx.owner(null)
}

/** The lighthouse on the headland: a whitewashed tower with dark bands. */
function lighthouse(k: Kit): void {
  const { x, z } = LIGHTHOUSE
  const y0 = addPad(x, z, 8)
  k.at(x, y0, z, 0, () => {
    k.block(0, -1, 0, 9, 1.6, 9, C.concreteDark)
    k.block(-5.5, 0, 2, 6, 3.6, 5, C.whitewash) // keeper's store
    k.gable(-5.5, 3.6, 2, 6, 5, 1.6, C.roofSlate)
    // Tapering tower built from stacked rings, banded in charcoal.
    for (let i = 0; i < 7; i++) {
      const r0 = 3 - i * 0.22
      k.add(ringSection(r0, r0 - 0.22, 3), i % 3 === 2 ? C.trim : C.whitewash, rot(0, 0.6 + i * 3, 0, 0), 'matte')
    }
    k.cyl(0, 21.6, 0, 2.4, 0.5, C.trim, 'metal')
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      k.box(Math.cos(a) * 2.2, 22.6, Math.sin(a) * 2.2, 0.1, 1.2, 0.1, C.trim)
    }
    k.cyl(0, 22.1, 0, 1.3, 2.2, C.lamp, 'glow')
    k.cone(0, 24.3, 0, 1.8, 1.8, C.trim, 'metal')
  })
}

// Small geometry helpers that need their own shapes.
let torusGeo: THREE.TorusGeometry | null = null
function torus(): THREE.BufferGeometry {
  return (torusGeo ??= new THREE.TorusGeometry(1.2, 0.18, 6, 16))
}
const ringCache = new Map<string, THREE.BufferGeometry>()
function ringSection(rBottom: number, rTop: number, h: number): THREE.BufferGeometry {
  const key = `${rBottom}:${rTop}:${h}`
  let g = ringCache.get(key)
  if (!g) ringCache.set(key, (g = new THREE.CylinderGeometry(rTop, rBottom, h, 14).translate(0, h / 2, 0)))
  return g
}
function rot(x: number, y: number, z: number, rx: number): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(1, 1, 1))
}

// ---- The everyday town -------------------------------------------------------

function town(k: Kit): void {
  for (const h of HOUSES) shophouse(k, h.x, h.z, h.ry, h.o)
  for (const [x, z, ry, wall] of COMPOUNDS) compound(k, x, z, ry, wall)
  // A water tower on the hill above the market: a landmark seen from the sea.
  const tx = 116
  const tz = 50
  const ty = heightAt(tx, tz)
  for (const [lx, lz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) k.beam(tx + lx, ty, tz + lz, tx + lx * 0.6, ty + 14, tz + lz * 0.6, 0.35, C.steelDark, 'metal')
  k.cyl(tx, ty + 14, tz, 4.2, 5, C.tankWhite, 'metal')
  k.cone(tx, ty + 19, tz, 4.4, 1.6, C.steelDark, 'metal')
  // Street lamps along the coast road.
  for (let x = -20; x <= 300; x += 38) {
    if (Math.abs(x - BRIDGE.x) < 30) continue
    const z = ROAD_Z - 5.6
    const y = heightAt(x, z)
    k.cyl(x, y, z, 0.14, 5.6, C.steel, 'metal')
    k.box(x, y + 5.6, z + 0.8, 0.22, 0.22, 1.6, C.steel, 0, 'metal')
    k.box(x, y + 5.45, z + 1.4, 0.5, 0.25, 0.7, C.lamp, 0, 'glow')
  }
}

// ---- Boats and the fishing beach ---------------------------------------------

/** Painted fishing canoes pulled up on the beach between the pier and the lagoon. */
function fishingBeach(ctx: PlaceContext): void {
  const styles: [string, string][] = [
    [C.canoeYellow, C.canoeGreen], [C.canoeBlue, C.canoeYellow], [C.canoeGreen, C.canoeWhite],
    [C.canoeWhite, C.canoeBlue], [C.violet, C.canoeYellow], [C.canoeBlue, C.canoeWhite],
  ]
  for (let i = 0; i < 6; i++) {
    const x = 108 + i * 5.2
    const z = shoreZ(x) - 6 - (i % 2) * 2
    canoe(ctx.kit, x, heightAt(x, z) + 0.5, z, -1.45 + (i % 3) * 0.08, styles[i]!)
  }
  // Drying racks with nets beside them.
  for (let i = 0; i < 2; i++) {
    const x = 104 + i * 30
    const z = shoreZ(x) - 14
    const y = heightAt(x, z)
    for (const dx of [-3, 3]) ctx.kit.cyl(x + dx, y, z, 0.15, 2.6, C.timberDark)
    ctx.kit.slab(x, y + 2.2, z, 6.5, 0.12, 2, '#6f8a8f', 0.5, 0, 0)
  }
  // Canoes and a small fishing boat out on the water (these bob).
  ctx.floater('canoe', 66, 196, 0.6, [C.canoeYellow, C.canoeBlue])
  ctx.floater('canoe', 140, 214, 2.3, [C.canoeGreen, C.canoeWhite])
  ctx.floater('boat', 190, 228, -0.4, [C.whitewash, C.canoeBlue])
  ctx.floater('canoe', 222, 196, 1.2, [C.violet, C.canoeYellow])
  ctx.floater('boat', 30, 230, 0.9, [C.canoeWhite, C.canoeGreen])
}

/** A long dugout canoe with painted bands, bow and stern raised. Local x is its length. */
export function canoe(k: Kit, x: number, y: number, z: number, ry: number, [body, band]: readonly [string, string]): void {
  k.at(x, y, z, ry, () => {
    k.sphere(0, 0.5, 0, 13, 2.4, 2.6, body)
    k.sphere(0, 0.9, 0, 12.4, 1.2, 2.66, band)
    k.box(0, 1.15, 0, 10, 0.25, 1.6, C.timberDark) // the open hull seen from above
    k.slab(6.2, 1.4, 0, 1.6, 0.6, 1, body, 0, 0, 0.5) // raised bow
    k.slab(-6.2, 1.4, 0, 1.6, 0.6, 1, body, 0, 0, -0.5)
    k.cyl(1, 1.2, 0, 0.12, 2.6, C.timberDark) // a short mast stub
  })
}

/** A small decked fishing boat with a wheelhouse. */
export function fishingBoat(k: Kit, x: number, y: number, z: number, ry: number, [body, band]: readonly [string, string]): void {
  k.at(x, y, z, ry, () => {
    k.sphere(0, 0.6, 0, 14, 3.2, 5, body)
    k.sphere(0, 1.2, 0, 13.6, 1.2, 5.06, band)
    k.box(0, 1.9, 0, 10, 0.3, 3.6, C.timber)
    k.block(-2.5, 2, 0, 3.4, 2.4, 3, C.whitewash)
    k.box(-2.5, 4.5, 0, 3.8, 0.3, 3.4, C.trim)
    k.windows(-2.5, 3.4, 1.5, 2, 1.4, 0.9, 0.7, C.window)
    k.cyl(2.5, 2, 0, 0.12, 5, C.timberDark)
  })
}

/** Rocks along the headland and the breakwater by the harbour. */
function rocks(k: Kit): void {
  const spots: [number, number, number][] = []
  for (let i = 0; i < 18; i++) {
    const x = 272 + i * 3.4
    spots.push([x, shoreZ(x) + 1 + (i % 3) * 2, 2.2 + (i % 4) * 0.6])
  }
  // Breakwater sheltering the harbour bay, running out from the shipyard side.
  for (let i = 0; i < 26; i++) {
    const t = i / 25
    spots.push([44 + t * 26, shoreZ(44) + 4 + t * 34, 2.6 + (i % 3) * 0.5])
  }
  for (const [x, z, sz] of spots) k.lump(x, Math.max(heightAt(x, z), SEA_LEVEL - 1.2) + sz * 0.25, z, sz * 1.6, sz, sz * 1.4, i3(x) ? C.concreteDark : '#8d8a80', x)
}
const i3 = (x: number) => Math.round(x) % 3 === 0

/** Builds every place into the kit. */
export function buildPlaces(ctx: PlaceContext): void {
  harbour(ctx)
  materialsWorkshop(ctx)
  shipyard(ctx)
  market(ctx)
  restorationStudio(ctx)
  platingFacility(ctx)
  bridge(ctx)
  pipeline(ctx)
  lighthouse(ctx.kit)
  town(ctx.kit)
  fishingBeach(ctx)
  rocks(ctx.kit)
}

/** Rust tone lookup (corrosion only). */
export const rustTone = (tone: 0 | 1 | 2) => RUST[tone]
