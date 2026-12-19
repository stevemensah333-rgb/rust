// The material library's comparative showcase: six surface families across four
// named coverage states, in 3D (canvas masks or Lite vertex tinting, sparse
// bubbles, stylised water) or flat SVG — with one labelled legend that carries the
// same observation meaning in both presentations. Coverage comes from the named
// inputs in surfaceState (sim-style levels and coating scratches), never from
// elapsed time; effects stop dead when the scene is hidden (ticker) or frozen
// (Static toggle / reduced motion).
import { lazy, Suspense, useMemo, useState } from 'react'
import { CubeIcon } from '@phosphor-icons/react/dist/csr/Cube'
import { MapTrifoldIcon } from '@phosphor-icons/react/dist/csr/MapTrifold'
import { strings } from '../../content/strings'
import type { Scratch } from '../../sim/coatings'
import { useReducedMotion } from '../sky/SkyLayer'
import { surfaceParams, type SurfaceInput } from './surfaceState'
import { Materials2D } from './Materials2D'
import type { SceneQuality } from './effects'
import type { MaterialsStats } from './Materials3D'
import './materials.css'

const Materials3D = lazy(() => import('./Materials3D').then((m) => ({ default: m.Materials3D })))

const COVERAGES = [0, 0.35, 0.7, 1] as const
const STATE_LABELS = [
  strings.materials.states.clean,
  strings.materials.states.early,
  strings.materials.states.moderate,
  strings.materials.states.advanced,
] as const

/** Film loss grows with the state: clean intact, heavier states more exposed steel. */
function scratchFor(coverage: number): Scratch | null {
  if (coverage <= 0) return null
  return { widthMm: 1.5 + coverage * 4, areaFraction: Math.min(0.92, coverage * 0.9) }
}

interface FamilyDef {
  id: string
  label: string
  input: (coverage: number) => SurfaceInput
}

const FAMILIES: FamilyDef[] = [
  { id: 'steel', label: strings.materials.families.steel, input: (c) => ({ kind: 'metal', metal: 'Fe', coverage: c }) },
  { id: 'zinc', label: strings.materials.families.zincCoating, input: (c) => ({ kind: 'coated', coating: { kind: 'zinc', scratch: scratchFor(c) }, coverage: c }) },
  { id: 'polymer', label: strings.materials.families.polymer, input: (c) => ({ kind: 'coated', coating: { kind: 'paint', scratch: scratchFor(c) }, coverage: c }) },
  { id: 'aluminium', label: strings.materials.families.aluminium, input: (c) => ({ kind: 'metal', metal: 'Al', coverage: c }) },
  { id: 'silver', label: strings.materials.families.silver, input: (c) => ({ kind: 'metal', metal: 'Ag', coverage: c }) },
  { id: 'copper', label: strings.materials.families.copperDeposit, input: (c) => ({ kind: 'deposit', depositMetal: 'Cu', onMetal: 'Fe', coverage: c }) },
]

export function MaterialsShowcase({ prototype = false }: { prototype?: boolean }) {
  const [mode, setMode] = useState<'3d' | '2d'>('3d')
  const [quality, setQuality] = useState<SceneQuality>('standard')
  const [staticMode, setStaticMode] = useState(false)
  const [failed, setFailed] = useState(false)
  const [stats, setStats] = useState<MaterialsStats | null>(null)
  const reduced = useReducedMotion()
  const frozen = staticMode || reduced

  const grid = useMemo(() => FAMILIES.map((f) => COVERAGES.map((c) => surfaceParams(f.input(c)))), [])
  const show3d = mode === '3d' && !failed

  return (
    <div
      className="materials"
      data-materials-view={show3d ? '3d' : '2d'}
      data-materials-quality={quality}
      data-materials-frozen={frozen || undefined}
      data-materials-geometries={stats?.geometries}
      data-materials-materials={stats?.materials}
      data-materials-meshes={stats?.meshes}
    >
      <div className="materials-toolbar">
        <div className="materials-toggle" role="group" aria-label={strings.materials.modeLabel}>
          <button
            type="button"
            className="materials-mode-btn"
            aria-pressed={show3d}
            disabled={failed || undefined}
            title={failed ? strings.materials.fallbackNotice : undefined}
            onClick={() => setMode('3d')}
          >
            <CubeIcon aria-hidden="true" size={16} /> {strings.materials.use3d}
          </button>
          <button type="button" className="materials-mode-btn" aria-pressed={!show3d} onClick={() => setMode('2d')}>
            <MapTrifoldIcon aria-hidden="true" size={16} /> {strings.materials.use2d}
          </button>
        </div>

        <div className="materials-toggle" role="group" aria-label={strings.materials.qualityLabel}>
          <button
            type="button"
            className="materials-mode-btn"
            aria-pressed={quality === 'lite'}
            disabled={mode === '2d' || undefined}
            onClick={() => setQuality('lite')}
          >
            {strings.materials.lite}
          </button>
          <button
            type="button"
            className="materials-mode-btn"
            aria-pressed={quality === 'standard'}
            disabled={mode === '2d' || undefined}
            onClick={() => setQuality('standard')}
          >
            {strings.materials.standard}
          </button>
        </div>

        <button
          type="button"
          className="materials-static-btn"
          aria-pressed={staticMode}
          onClick={() => setStaticMode((v) => !v)}
        >
          {strings.materials.static}
        </button>
      </div>

      {prototype && <p className="materials-prototype">{strings.materials.prototype}</p>}
      {failed && (
        <p className="materials-fallback" role="status">
          {strings.materials.fallbackNotice}
        </p>
      )}

      <div className="materials-stage">
        {show3d ? (
          <Suspense fallback={<div className="materials-loading" role="status">{strings.materials.loading3d}</div>}>
            <Materials3D grid={grid} quality={quality} frozen={frozen} onFail={() => setFailed(true)} onStats={setStats} />
          </Suspense>
        ) : (
          <Materials2D grid={grid} familyLabels={FAMILIES.map((f) => f.label)} stateLabels={STATE_LABELS} />
        )}
      </div>

      <ul className="materials-legend">
        {FAMILIES.map((family, r) => (
          <li key={family.id} className="materials-legend-family">
            <span className="materials-legend-name">{family.label}</span>
            <ul className="materials-legend-states">
              {COVERAGES.map((coverage, c) => {
                const params = grid[r]![c]!
                const pct = Math.round(coverage * 100)
                return (
                  <li key={c}>
                    <span
                      className="materials-chip"
                      aria-hidden="true"
                      style={{ background: `linear-gradient(90deg, ${params.base} 0 ${100 - pct}%, ${params.patch} ${100 - pct}%)` }}
                    />
                    <span>
                      <strong>{STATE_LABELS[c]}</strong> — {params.label} ({strings.materials.affected(pct)})
                    </span>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
        <li className="materials-legend-family">
          <span className="materials-legend-name">{strings.materials.families.glassBeaker}</span>
          <ul className="materials-legend-states">
            <li>
              <span>{strings.materials.labels.glass}</span>
            </li>
            <li>
              <span>{strings.materials.labels.electrolyte}</span>
            </li>
            <li>
              <span>{frozen ? strings.materials.bubblesStatic : strings.materials.bubbles} {strings.materials.water}</span>
            </li>
          </ul>
        </li>
      </ul>
    </div>
  )
}
