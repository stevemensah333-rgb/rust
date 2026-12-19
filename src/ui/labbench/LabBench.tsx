// The reusable laboratory bench, composed: a presentation stage (3D close-up or
// flat drawing) over one shared set of accessible controls, all driven by the
// mission bench model. Mount it anywhere a bench is needed:
//
//   <LabBench />            — prototype note hidden (mission-ready)
//   <LabBench prototype />  — labelled prototype presentation (style guide)
//
// The 3D view loads Three.js lazily and falls back to the flat bench, announced
// once, if WebGL is unavailable. Scene counts are reported as data attributes on
// the wrapper (data-labbench-geometries/materials/meshes) once built.
import { lazy, Suspense, useState } from 'react'
import { CubeIcon } from '@phosphor-icons/react/dist/csr/Cube'
import { MapTrifoldIcon } from '@phosphor-icons/react/dist/csr/MapTrifold'
import { strings } from '../../content/strings'
import { DropletMoment } from '../dropdetail/DropletMoment'
import { circuitClosed } from '../../mission/bench'
import { Bench2D } from './Bench2D'
import { BenchControls } from './BenchControls'
import { useLabBench } from './useLabBench'
import type { LabBenchStats } from './labbenchScene'
import './labbench.css'

const Bench3D = lazy(() => import('./Bench3D').then((m) => ({ default: m.Bench3D })))

export function LabBench({ prototype = false }: { prototype?: boolean }) {
  const bench = useLabBench()
  const [mode, setMode] = useState<'3d' | '2d'>('3d')
  const [failed, setFailed] = useState(false)
  const [stats, setStats] = useState<LabBenchStats | null>(null)
  const show3d = mode === '3d' && !failed

  return (
    <div
      className="labbench"
      data-labbench-view={show3d ? '3d' : '2d'}
      data-labbench-geometries={stats?.geometries}
      data-labbench-materials={stats?.materials}
      data-labbench-meshes={stats?.meshes}
    >
      <div className="labbench-toolbar">
        <div className="labbench-mode-toggle" role="group" aria-label={strings.labbench.modeLabel}>
          <button
            type="button"
            className="labbench-mode-btn"
            aria-pressed={show3d}
            disabled={failed || undefined}
            title={failed ? strings.labbench.fallbackNotice : undefined}
            onClick={() => setMode('3d')}
          >
            <CubeIcon aria-hidden="true" size={16} /> {strings.labbench.use3d}
          </button>
          <button type="button" className="labbench-mode-btn" aria-pressed={!show3d} onClick={() => setMode('2d')}>
            <MapTrifoldIcon aria-hidden="true" size={16} /> {strings.labbench.use2d}
          </button>
        </div>
        {prototype && <p className="labbench-prototype">{strings.labbench.prototype}</p>}
      </div>

      {failed && (
        <p className="labbench-fallback" role="status">
          {strings.labbench.fallbackNotice}
        </p>
      )}

      <div className="labbench-stage">
        {show3d ? (
          <Suspense fallback={<div className="labbench-loading" role="status">{strings.labbench.loading3d}</div>}>
            <Bench3D
              state={bench.state}
              inspectId={bench.inspectId}
              reading={bench.reading}
              onFail={() => setFailed(true)}
              onStats={setStats}
            />
          </Suspense>
        ) : (
          <Bench2D bench={bench} />
        )}
      </div>

      <DropletMoment slots={bench.state.slots} closed={circuitClosed(bench.state)} />

      <BenchControls bench={bench} />
    </div>
  )
}
