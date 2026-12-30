// The illustrated town map's artwork (V3.1 A05): a top-down drawing of the
// same coast as the 3D world, generated from the shared geography
// (src/ui/world/geo.ts), so the shoreline, lagoon, roads, houses, plants and
// the six places stand in exactly the same spots in both views. SVG in world
// units (x east, z toward the sea, drawn downward). Decorative: the map's
// meaning lives in its pins and the location list, never in this drawing.
//
// Rust colours appear only on corroding steel (pier piles, the hull, the
// bridge), matching the 3D world.
//
// V3.2 Task 8: the same four variants as the 3D world, from the learner's
// evidence (`town`): the pier's legs (rusty, painted, galvanised, or rusty
// with zinc blocks), the shipyard's zinc anode, the workshop's sample display
// and the market's coating stall. The panel says each change in words.
import { memo } from 'react'
import {
  BRIDGE,
  COMPOUNDS,
  gauss,
  HOUSES,
  JETTY,
  LAGOON_TOP,
  lagoonHalfWidth,
  lagoonX,
  LIGHTHOUSE,
  PIER,
  roadPaths,
  ROAD_Z,
  shoreZ,
  SITES,
  smoothPath,
  vegetationSpots,
} from '../world/geo'
import { COLORS as C, RUST } from '../world/palette'
import type { InvestigationLocationId } from '../../content/investigations'
import { DEFAULT_TOWN_VISUAL, type TownVisualState } from '../../town/townLook'

/** A place drawing's props: the town's look (the default town when missing). */
interface PlaceArtProps {
  town?: TownVisualState
}

/** The drawn area (world units); the visible window is always inside it. */
export const ART = { x0: -180, x1: 480, z0: -110, z1: 420 } as const

const deg = (ry: number) => (-ry * 180) / Math.PI
const pts = (list: readonly (readonly [number, number])[]) => list.map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' ')

/** The land outline: everything north of the shore (smaller z), as a closed polygon. */
function landPolygon(offset: number): string {
  const edge: [number, number][] = []
  for (let x = ART.x0; x <= ART.x1; x += 4) edge.push([x, shoreZ(x) + offset])
  return pts([[ART.x0, ART.z0], ...edge, [ART.x1, ART.z0]])
}

/** A band of hills: everything above a wavy contour line. */
function hillBand(base: number, amp: number, period: number, phase: number): string {
  const edge: [number, number][] = []
  for (let x = ART.x0; x <= ART.x1; x += 6) {
    const headland = 14 * gauss(x, 300, 30)
    edge.push([x, base + amp * Math.sin(x / period + phase) + 0.12 * amp * Math.sin(x / 13) + headland])
  }
  return pts([[ART.x0, ART.z0], ...edge, [ART.x1, ART.z0]])
}

/** The lagoon channel from its head to the sea. */
function lagoonPolygon(extra: number): string {
  const left: [number, number][] = []
  const right: [number, number][] = []
  for (let z = LAGOON_TOP + 6; z <= shoreZ(lagoonX(200)) + 12; z += 3) {
    const hw = lagoonHalfWidth(z) + extra
    if (hw <= 0.5) continue
    left.push([lagoonX(z) - hw, z])
    right.push([lagoonX(z) + hw, z])
  }
  return pts([...left, ...right.reverse()])
}

function Roads() {
  const paths = roadPaths()
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {paths.map((p, i) =>
        p.edge ? <polyline key={`e${i}`} points={pts(smoothPath(p.points))} stroke={p.edge} strokeWidth={p.width + 2} /> : null,
      )}
      {paths.map((p, i) => (
        <polyline key={`r${i}`} points={pts(smoothPath(p.points))} stroke={p.color} strokeWidth={p.width} strokeDasharray={p.edge ? undefined : '0'} />
      ))}
      {/* The centre line of the coast road. */}
      <line x1={ART.x0} y1={ROAD_Z} x2={BRIDGE.x - BRIDGE.span / 2 - 3} y2={ROAD_Z} stroke={C.roadLine} strokeWidth={0.6} strokeDasharray="4 5" />
      <line x1={BRIDGE.x + BRIDGE.span / 2 + 3} y1={ROAD_Z} x2={228} y2={ROAD_Z} stroke={C.roadLine} strokeWidth={0.6} strokeDasharray="4 5" />
    </g>
  )
}

function Houses() {
  return (
    <g>
      {HOUSES.map((h, i) => {
        const w = h.o.w ?? 12
        const d = h.o.d ?? 9
        const roof = h.o.roof ?? C.zinc
        return (
          <g key={i} transform={`translate(${h.x} ${h.z}) rotate(${deg(h.ry)})`}>
            <rect x={-w / 2 + 1.2} y={-d / 2 + 1.6} width={w} height={d + 3.6} rx={0.6} fill="#000" opacity={0.14} />
            {h.o.veranda !== false && <rect x={-w / 2} y={d / 2} width={w} height={3.6} fill={h.o.wall ?? C.whitewash} />}
            <rect x={-w / 2 - 0.6} y={-d / 2 - 0.6} width={w + 1.2} height={d + 1.2} rx={0.4} fill={roof} />
            {h.o.hip ? (
              <path d={`M${-w / 2 - 0.6} ${-d / 2 - 0.6} L0 0 L${w / 2 + 0.6} ${-d / 2 - 0.6} M${-w / 2 - 0.6} ${d / 2 + 0.6} L0 0 L${w / 2 + 0.6} ${d / 2 + 0.6}`} stroke="#000" strokeOpacity={0.18} strokeWidth={0.5} fill="none" />
            ) : (
              <line x1={-w / 2 - 0.6} y1={0} x2={w / 2 + 0.6} y2={0} stroke="#000" strokeOpacity={0.2} strokeWidth={0.6} />
            )}
            {h.o.tank !== false && <circle cx={w * 0.25} cy={-d * 0.1} r={1.2} fill="#26292c" />}
          </g>
        )
      })}
      {COMPOUNDS.map(([x, z, ry, wall], i) => (
        <g key={`c${i}`} transform={`translate(${x} ${z}) rotate(${deg(ry)})`}>
          <rect x={-7.25} y={-6.5} width={14.5} height={13} fill={C.dirt} stroke={wall} strokeWidth={0.9} />
          <rect x={-6.75} y={-6.5} width={13.5} height={7} fill={C.zinc} />
          <rect x={2.4} y={1.9} width={2.2} height={2.2} fill={C.timber} />
        </g>
      ))}
    </g>
  )
}

function Plants() {
  const spots = vegetationSpots().filter((p) => p.x > ART.x0 && p.x < ART.x1 && p.z > ART.z0 && p.z < ART.z1)
  return (
    <g>
      {/* Soft shadows first, offset away from the sun (upper left), then crowns. */}
      {spots.map((p, i) =>
        p.kind === 'shrub' ? null : <circle key={`s${i}`} cx={p.x + 1.6 * p.s} cy={p.z + 1.6 * p.s} r={(p.kind === 'tree' ? 4.6 : 3.2) * p.s} fill="#1f3b24" opacity={0.16} />,
      )}
      {spots.map((p, i) => {
        if (p.kind === 'shrub') return <circle key={i} cx={p.x} cy={p.z} r={1.7 * p.s} fill={C.shrub} />
        if (p.kind === 'tree')
          return (
            <g key={i}>
              <circle cx={p.x} cy={p.z} r={4.4 * p.s} fill={C.canopyDark} />
              <circle cx={p.x - 1.1 * p.s} cy={p.z - 1.2 * p.s} r={2.6 * p.s} fill={C.canopy} />
            </g>
          )
        // A palm seen from above: a star of fronds.
        const r = 3.6 * p.s
        const fronds = [0, 1, 2, 3, 4, 5, 6].map((k) => {
          const a = p.ry + (k / 7) * Math.PI * 2
          return `M${p.x.toFixed(1)} ${p.z.toFixed(1)} L${(p.x + Math.cos(a) * r).toFixed(1)} ${(p.z + Math.sin(a) * r).toFixed(1)}`
        })
        return <path key={i} d={fronds.join(' ')} stroke={k2(i) ? C.frond : C.frondDark} strokeWidth={1.3 * p.s} strokeLinecap="round" />
      })}
    </g>
  )
}
const k2 = (i: number) => i % 2 === 0

/** The Rusting Pier and the harbour office (Exp1). */
function Harbour({ town = DEFAULT_TOWN_VISUAL }: PlaceArtProps) {
  const look = town.pier
  // Leg tops: rust, a paint coat or a zinc coat (the same tokens as the 3D legs).
  const legColor = (zz: number, side: number) =>
    look === 'painted' ? C.coatPaint : look === 'galvanised' ? C.galvanized : side < 0 && zz % 20 === 0 ? RUST[2] : RUST[1]
  const s = SITES.harbour
  const { x, z0, z1 } = PIER
  const piles: number[] = []
  for (let zz = z0 + 14; zz <= z1; zz += 10) piles.push(zz)
  return (
    <g>
      <g transform={`translate(${s.x} ${s.z}) rotate(${deg(0.12)})`}>
        <rect x={-7.5} y={-5.5} width={15} height={11} fill={C.concreteDark} />
        <rect x={-7} y={-5} width={14} height={10} fill={C.whitewash} />
        <rect x={-1} y={-4} width={6} height={6} fill={C.roofBlue} />
      </g>
      <rect x={x - 4.5} y={z0} width={9} height={z1 - z0} fill={C.timber} />
      {Array.from({ length: Math.floor((z1 - z0) / 3) }, (_, i) => (
        <line key={i} x1={x - 4.5} x2={x + 4.5} y1={z0 + 3 + i * 3} y2={z0 + 3 + i * 3} stroke={C.timberDark} strokeWidth={0.25} />
      ))}
      <rect x={x - 9} y={z1 - 12} width={18} height={12} fill={C.timber} />
      <rect x={x + 2.8} y={z1 - 8.8} width={4.5} height={3.5} fill={C.paleBlue} />
      {piles.map((zz) => (
        <g key={zz}>
          <circle cx={x - 4.9} cy={zz} r={1.2} fill={legColor(zz, -1)} stroke={C.trim} strokeWidth={0.2} />
          <circle cx={x + 4.9} cy={zz} r={1.2} fill={legColor(zz, 1)} stroke={C.trim} strokeWidth={0.2} />
          {(look === 'anode' || look === 'powered') && (
            <>
              <rect x={x - 7.2} y={zz - 0.8} width={1} height={1.6} fill={C.zincSpark} stroke={C.trim} strokeWidth={0.15} />
              <rect x={x + 6.2} y={zz - 0.8} width={1} height={1.6} fill={C.zincSpark} stroke={C.trim} strokeWidth={0.15} />
            </>
          )}
        </g>
      ))}
      <circle cx={x - 5.5} cy={z1 - 7} r={1.6} fill={C.craneYellow} />
    </g>
  )
}

/** The materials workshop: saw-tooth roof lines and a yard of stock (Exp2). */
function Workshop({ town = DEFAULT_TOWN_VISUAL }: PlaceArtProps) {
  const s = SITES['materials-workshop']
  return (
    <g transform={`translate(${s.x} ${s.z}) rotate(${deg(-0.18)})`}>
      <rect x={-16} y={-12} width={32} height={24} fill={C.concrete} />
      <rect x={-12} y={-9.5} width={24} height={15} fill={C.paleYellow} />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={-12.3} y={-9.5 + i * 3.75} width={24.6} height={2.3} fill={C.zincDark} />
      ))}
      <rect x={-12} y={8.5} width={8} height={1} fill={C.steel} />
      <rect x={-12} y={10} width={8} height={1} fill={C.steelPale} />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={9 + i * 1.6} cy={9.5} r={0.7} fill={i === 1 ? C.shutterBlue : C.tankWhite} />
      ))}
      {town.workshopSamples && (
        // After Exp2: the sample display, a blue tray of metal samples in front of a white board.
        <g data-piece="workshop-display">
          <rect x={-3.3} y={9.7} width={5.4} height={0.5} fill={C.whitewash} stroke={C.trim} strokeWidth={0.15} />
          <rect x={-3.2} y={10} width={5.2} height={2} fill={C.timber} />
          <rect x={-2.9} y={10.25} width={4.6} height={1.5} fill={C.shutterBlue} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={-2.78 + i * 0.8} y={10.6} width={0.36} height={0.8} fill={i % 3 === 0 ? C.steelPale : i % 3 === 1 ? C.steel : C.zincDark} />
          ))}
        </g>
      )}
    </g>
  )
}

/** The shipyard: a hull on the slipway under the gantry crane (Exp3). */
function Shipyard({ town = DEFAULT_TOWN_VISUAL }: PlaceArtProps) {
  const s = SITES.shipyard
  return (
    <g transform={`translate(${s.x} ${s.z}) rotate(${deg(0.05)})`}>
      <rect x={-27} y={-21} width={54} height={26} fill={C.concrete} />
      <rect x={-8} y={0} width={16} height={36} fill={C.concreteDark} />
      <ellipse cx={0} cy={7} rx={5.5} ry={17} fill={C.hullBlue} />
      <ellipse cx={0} cy={7} rx={4.2} ry={13} fill={C.steelDark} />
      <rect x={-3.2} y={-3.8} width={6.4} height={7.5} fill={C.whitewash} />
      <circle cx={-5.2} cy={11} r={1.1} fill={RUST[2]} />
      <circle cx={5.3} cy={6} r={0.9} fill={RUST[1]} />
      {town.shipyardAnode && (
        <g data-piece="shipyard-anode">
          <rect x={4.9} y={1.2} width={0.9} height={3.6} fill={C.zincSpark} stroke={C.trim} strokeWidth={0.15} />
          <rect x={-5.8} y={1.2} width={0.9} height={3.6} fill={C.zincSpark} stroke={C.trim} strokeWidth={0.15} />
        </g>
      )}
      <rect x={-11.7} y={-4.7} width={23.4} height={25.4} fill="none" stroke={C.craneYellow} strokeWidth={1.6} />
      <rect x={-4} y={6} width={4} height={4} fill={C.craneYellow} />
      <rect x={-26} y={-18} width={12} height={12} fill={C.paleBlue} />
      <line x1={-26} y1={-12} x2={-14} y2={-12} stroke="#000" strokeOpacity={0.2} strokeWidth={0.6} />
    </g>
  )
}

/** The market: an open hall with a green roof and umbrellas (Exp4). */
function Market({ town = DEFAULT_TOWN_VISUAL }: PlaceArtProps) {
  const s = SITES.market
  const umbrellas: [number, number, string][] = [[-15, 10, C.canoeYellow], [-6, 12, C.shutterBlue], [4, 11, C.canoeGreen], [14, 10, C.violet]]
  return (
    <g transform={`translate(${s.x} ${s.z}) rotate(${deg(0.08)})`}>
      <rect x={-23} y={-17} width={46} height={34} fill={C.concrete} />
      <rect x={-16.2} y={-11.2} width={32.4} height={16.4} fill={C.roofGreen} />
      <rect x={-12} y={-4.3} width={24} height={2.6} fill={C.whitewash} />
      <line x1={-16.2} y1={-3} x2={16.2} y2={-3} stroke="#000" strokeOpacity={0.25} strokeWidth={0.5} />
      {umbrellas.map(([x, z, c], i) => (
        <circle key={i} cx={x} cy={z} r={3.4} fill={c} />
      ))}
      {town.marketCoatingStall && (
        // After Exp4: the coating demo stall under a white awning, coated and bare pans side by side.
        <g data-piece="market-stall">
          <rect x={6.4} y={13.7} width={7.2} height={3.4} fill={C.whitewash} stroke={C.trim} strokeWidth={0.2} />
          {[0, 1, 2, 3].map((j) => (
            <circle key={j} cx={7.9 + j * 1.4} cy={15.4} r={0.55} fill={j % 2 === 0 ? C.coatPaint : C.steelPale} stroke={C.trim} strokeWidth={0.1} />
          ))}
        </g>
      )}
    </g>
  )
}

/** The restoration studio: a lilac arcaded house with a domed cupola (Exp5). */
function Studio() {
  const s = SITES['restoration-studio']
  return (
    <g transform={`translate(${s.x} ${s.z}) rotate(${deg(-0.1)})`}>
      <rect x={-13} y={-10} width={26} height={20} fill={C.concreteDark} />
      <rect x={-10.5} y={-6.5} width={21} height={13} fill={C.whitewash} />
      <rect x={-10} y={-6} width={20} height={12} fill={C.roofSlate} />
      <path d="M-10 -6 L-4 0 L4 0 L10 -6 M-10 6 L-4 0 M10 6 L4 0" stroke="#000" strokeOpacity={0.22} strokeWidth={0.5} fill="none" />
      <rect x={-10} y={6} width={20} height={3} fill={C.lilac} />
      <circle cx={0} cy={0} r={2.4} fill={C.whitewash} />
      <circle cx={0} cy={0} r={1.6} fill={C.roofSlate} />
      <circle cx={-5} cy={10} r={1.2} fill={C.shrub} />
      <circle cx={5} cy={10} r={1.2} fill={C.shrub} />
    </g>
  )
}

/** The plating facility: a blue-roofed hall, white process tanks and the stack (Exp6). */
function Plating() {
  const s = SITES['plating-facility']
  return (
    <g transform={`translate(${s.x} ${s.z}) rotate(${deg(0.2)})`}>
      <rect x={-22} y={-16} width={44} height={32} fill={C.concrete} />
      <rect x={-15.2} y={-11.2} width={22.4} height={14.4} fill={C.roofBlue} />
      <line x1={-15.2} y1={-4} x2={7.2} y2={-4} stroke="#000" strokeOpacity={0.25} strokeWidth={0.5} />
      <rect x={7.5} y={-11} width={11} height={14} fill={C.concreteDark} />
      {[[10.5, -8], [15.5, -8], [10.5, -1], [15.5, -1]].map(([x, z], i) => (
        <circle key={i} cx={x} cy={z} r={2.1} fill={C.tankWhite} stroke={C.steelDark} strokeWidth={0.3} />
      ))}
      <circle cx={-14} cy={-9} r={1.1} fill={C.steelDark} />
      <rect x={-19} y={5} width={12} height={8} fill={C.concreteDark} />
      <rect x={-17.5} y={6.8} width={3} height={2.4} fill="#6c7f73" />
      <rect x={-12.5} y={6.8} width={3} height={2.4} fill="#6c7f73" />
    </g>
  )
}

/** Scenery: the lagoon bridge, the pipeline and jetty, the lighthouse, the water tower, canoes and the breakwater. */
function Scenery() {
  const half = BRIDGE.span / 2
  const zig: string[] = []
  for (let i = 0; i <= 8; i++) zig.push(`${(BRIDGE.x - half + 4 + (i * (BRIDGE.span - 8)) / 8).toFixed(1)},${(ROAD_Z + (i % 2 ? 3.6 : -3.6)).toFixed(1)}`)
  const breakwater: [number, number][] = []
  for (let i = 0; i < 26; i++) {
    const t = i / 25
    breakwater.push([44 + t * 26, shoreZ(44) + 4 + t * 34])
  }
  const canoes = [C.canoeYellow, C.canoeBlue, C.canoeGreen, C.canoeWhite, C.violet, C.canoeBlue]
  return (
    <g>
      {/* Bridge deck and truss over the lagoon. */}
      <rect x={BRIDGE.x - half} y={ROAD_Z - 5} width={BRIDGE.span} height={10} fill={C.concrete} />
      <rect x={BRIDGE.x - half} y={ROAD_Z - 3.5} width={BRIDGE.span} height={7} fill={C.asphalt} />
      <rect x={BRIDGE.x - half} y={ROAD_Z - 4.9} width={BRIDGE.span} height={0.9} fill={C.steelDark} />
      <rect x={BRIDGE.x - half} y={ROAD_Z + 4} width={BRIDGE.span} height={0.9} fill={C.steelDark} />
      <polyline points={zig.join(' ')} fill="none" stroke={C.steelDark} strokeWidth={0.6} />
      <circle cx={BRIDGE.x - 8} cy={ROAD_Z + 4.5} r={0.9} fill={RUST[1]} />
      <circle cx={BRIDGE.x + 12} cy={ROAD_Z - 4.4} r={0.8} fill={RUST[0]} />
      {/* Pipeline on its sleepers down to the jetty. */}
      <polyline points={pts([[246, 92], [238, 122], [240, 140], [JETTY.x, JETTY.z0]])} fill="none" stroke={C.steelPale} strokeWidth={1.8} strokeLinejoin="round" />
      <rect x={JETTY.x - 3} y={JETTY.z0} width={6} height={JETTY.z1 - JETTY.z0} fill={C.concrete} />
      <line x1={JETTY.x} y1={JETTY.z0} x2={JETTY.x} y2={JETTY.z1 - 4} stroke={C.steelPale} strokeWidth={1.6} />
      <rect x={JETTY.x - 6} y={JETTY.z1 - 7} width={12} height={8} fill={C.concrete} />
      {/* Lighthouse on the headland. */}
      <circle cx={LIGHTHOUSE.x} cy={LIGHTHOUSE.z} r={4.5} fill={C.concreteDark} />
      <circle cx={LIGHTHOUSE.x} cy={LIGHTHOUSE.z} r={3} fill={C.whitewash} stroke={C.trim} strokeWidth={0.8} />
      <circle cx={LIGHTHOUSE.x} cy={LIGHTHOUSE.z} r={1.2} fill={C.lamp} />
      <rect x={LIGHTHOUSE.x - 8.5} y={LIGHTHOUSE.z - 0.5} width={6} height={5} fill={C.roofSlate} />
      {/* Water tower above the market. */}
      <circle cx={116} cy={50} r={4.4} fill={C.steelDark} />
      <circle cx={116} cy={50} r={3.2} fill={C.tankWhite} />
      {/* Canoes pulled up on the fishing beach. */}
      {canoes.map((c, i) => {
        const x = 108 + i * 5.2
        const z = shoreZ(x) - 6 - (i % 2) * 2
        return <ellipse key={i} cx={x} cy={z} rx={1.3} ry={6.5} fill={c} transform={`rotate(${deg(-1.45 + (i % 3) * 0.08) + 90} ${x} ${z})`} />
      })}
      {breakwater.map(([x, z], i) => (
        <circle key={`b${i}`} cx={x} cy={z} r={1.6 + (i % 3) * 0.3} fill={i % 3 === 0 ? C.concreteDark : '#8d8a80'} />
      ))}
    </g>
  )
}

/** The six places' drawings, by location: the same art on the map, the 3D pins' map and the catalogue thumbnails. */
export const PLACE_ART: Record<InvestigationLocationId, (props: PlaceArtProps) => React.JSX.Element> = {
  harbour: Harbour,
  'materials-workshop': Workshop,
  shipyard: Shipyard,
  market: Market,
  'restoration-studio': Studio,
  'plating-facility': Plating,
}

/** Sea, shore, grass, hills, lagoon, surf and roads: the ground every view shares. */
export function Ground({ gradientId }: { gradientId: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.35" stopColor={C.seabedShallow} />
          <stop offset="0.55" stopColor={C.water} />
          <stop offset="1" stopColor={C.seabedDeep} />
        </linearGradient>
      </defs>
      <rect x={ART.x0} y={ART.z0} width={ART.x1 - ART.x0} height={ART.z1 - ART.z0} fill={`url(#${gradientId})`} />
      {/* Shallows and the wet-sand edge. */}
      <polygon points={landPolygon(22)} fill={C.water} opacity={0.55} />
      <polygon points={landPolygon(10)} fill={C.seabedShallow} opacity={0.85} />
      <polygon points={landPolygon(1.5)} fill={C.sandWet} />
      <polygon points={landPolygon(0)} fill={C.sand} />
      {/* Grass inland, then the hills in two darker bands. */}
      <polygon points={landPolygon(-14)} fill={C.grassDry} />
      <polygon points={landPolygon(-30)} fill={C.grass} opacity={0.75} />
      <polygon points={hillBand(64, 6, 31, -1.1)} fill={C.grass} />
      <polygon points={hillBand(40, 9, 47, 0.8)} fill={C.grassLush} />
      <polygon points={hillBand(8, 10, 39, 2)} fill="#4f7a3c" />
      {/* The lagoon: sandy banks, then water. */}
      <polygon points={lagoonPolygon(5)} fill={C.sand} />
      <polygon points={lagoonPolygon(0)} fill={C.water} />
      <polygon points={lagoonPolygon(-4)} fill={C.seabedShallow} opacity={0.35} />
      {/* Surf along the shore. */}
      <polyline points={pts(Array.from({ length: Math.ceil((ART.x1 - ART.x0) / 4) + 1 }, (_, i) => [ART.x0 + i * 4, shoreZ(ART.x0 + i * 4) + 2.4] as [number, number]))} fill="none" stroke={C.foam} strokeWidth={1.4} opacity={0.8} />
      <Roads />
    </g>
  )
}

/** The whole drawing, built once per town look. */
export const MapArt = memo(function MapArt({ town = DEFAULT_TOWN_VISUAL }: PlaceArtProps) {
  return (
    <g data-pier={town.pier} data-shipyard-anode={String(town.shipyardAnode)} data-workshop-display={String(town.workshopSamples)} data-market-stall={String(town.marketCoatingStall)}>
      <Ground gradientId="townmap-sea" />
      <Plants />
      <Houses />
      <Scenery />
      <Harbour town={town} />
      <Workshop town={town} />
      <Shipyard town={town} />
      <Market town={town} />
      <Studio />
      <Plating />
    </g>
  )
})
