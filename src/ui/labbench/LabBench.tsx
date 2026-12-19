// The reusable laboratory bench, composed behind the rendering adapter
// boundary: one bench state (the pure mission model via useLabBench) is
// wrapped once into the BenchPresentationProps snapshot, and exactly one
// presentation adapter renders it at a time — the lazy Three.js close-up or
// the flat drawing — chosen through the accessible quality settings
// (2D / Lite 3D / Standard / budget-gated High). Switching tier mounts a
// fresh presenter and disposes the old one; the bench state, evidence and
// reading live above the presentations and are untouched by the switch.
//
// The tier preference persists (separately from reduced motion). When WebGL
// is unavailable or its context is lost, presentationFor demotes to the
// flat view with a visible notice — the HTML controls below never change.
import { lazy, Suspense, useEffect, useState } from 'react'
import { strings } from '../../content/strings'
import { circuitClosed } from '../../mission/bench'
import { DropletMoment } from '../dropdetail/DropletMoment'
import {
  QUALITY_SETTINGS,
  highPermitted,
  loadTier,
  presentationFor,
  saveTier,
  type FallbackReason,
  type QualityTier,
} from '../render/quality'
import { QualitySettings } from '../render/QualitySettings'
import { Bench2D } from './Bench2D'
import { BenchControls } from './BenchControls'
import { benchPresentationFor } from './benchModel'
import { useLabBench } from './useLabBench'
import type { LabBenchStats } from './labbenchScene'
import './labbench.css'

const Bench3D = lazy(() => import('./Bench3D').then((m) => ({ default: m.Bench3D })))

/** One-shot WebGL2 probe; the context is released immediately after testing. */
function probeWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

export function LabBench({ prototype = false }: { prototype?: boolean }) {
  const bench = useLabBench()
  const [tier, setTier] = useState<QualityTier>(() => loadTier())
  const [webglOk] = useState(probeWebGL2)
  const [failReason, setFailReason] = useState<FallbackReason | null>(null)
  const [stats, setStats] = useState<LabBenchStats | null>(null)

  const decision = presentationFor(tier, { webglAvailable: webglOk, contextLost: failReason === 'context-lost' })
  const show3d = decision.presentation === '3d'
  const presentation = benchPresentationFor(bench.state, bench.inspectId)
  const rt = strings.render

  useEffect(() => {
    saveTier(tier)
  }, [tier])

  const changeTier = (next: QualityTier) => {
    // Choosing a tier again is the retry after a context loss: remount fresh.
    setFailReason(null)
    setTier(next)
  }

  return (
    <div
      className="labbench"
      data-labbench-view={show3d ? '3d' : '2d'}
      data-labbench-quality={tier}
      data-labbench-geometries={stats?.geometries}
      data-labbench-materials={stats?.materials}
      data-labbench-meshes={stats?.meshes}
    >
      <div className="labbench-toolbar">
        <QualitySettings tier={tier} onChange={changeTier} highPermitted={tier === 'high' || highPermitted(stats)} />
        {prototype && <p className="labbench-prototype">{strings.labbench.prototype}</p>}
      </div>

      {decision.reason && (
        <p className="labbench-fallback" role="status">
          {decision.reason === 'context-lost' ? rt.contextLost : rt.webglUnavailable}
        </p>
      )}

      <div className="labbench-stage">
        {show3d ? (
          <Suspense fallback={<div className="labbench-loading" role="status">{strings.labbench.loading3d}</div>}>
            <Bench3D
              key={tier}
              {...presentation}
              quality={QUALITY_SETTINGS[tier]}
              onFail={(reason) => setFailReason(reason)}
              onStats={setStats}
            />
          </Suspense>
        ) : (
          <Bench2D {...presentation} />
        )}
      </div>

      <DropletMoment slots={bench.state.slots} closed={circuitClosed(bench.state)} />

      <BenchControls bench={bench} />
    </div>
  )
}
