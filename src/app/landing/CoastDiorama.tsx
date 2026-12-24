// Chooses between the 3D miniature and its 2D illustration. In 3D the bundled
// still (CoastPoster, a render of the same scene) is on screen at once and
// stays until the lazy 3D chunk has drawn its first frame; the 3D scene never
// blocks the headline or navigation, and the visitor's choice is remembered
// on this device. Reduced motion still gets a still 3D frame. The 2D view,
// no WebGL, or losing WebGL at any point shows the SVG illustration.
//
// The scene waits until local storage has reported in and the browser is idle:
// building it and compiling its shaders is one long main-thread task (seconds
// on software WebGL), and it must never hold up Load saved progress.
import { Suspense, lazy, useEffect, useState, type ComponentType } from 'react'
import { strings } from '../../content/strings'
import { useReducedMotion } from '../../ui/useReducedMotion'
import { CoastFallback } from './CoastFallback'
import { CoastPoster } from './CoastPoster'
import { deviceWideDefaults } from '../../ui/render/quality'
import { probeWebgl } from '../town/deviceSignals'
import type { CoastScene3DProps } from './CoastScene3D'

const CoastScene3D = lazy<ComponentType<CoastScene3DProps>>(() =>
  import('./CoastScene3D').catch(() => ({
    // The chunk never arrived (connection lost during a first visit):
    // show the illustration and tell the parent, instead of letting the
    // rejection blank the whole landing page.
    default: function CoastSceneChunkMiss({ onFail }: CoastScene3DProps) {
      useEffect(() => {
        onFail()
      }, [onFail])
      return <CoastFallback />
    },
  })),
)

const VIEW_KEY = 'rust-coast:landing-view'
type ViewMode = '3d' | '2d'


function initialMode(): ViewMode {
  try {
    const saved = localStorage.getItem(VIEW_KEY)
    if (saved === '2d' || saved === '3d') return saved
  } catch {
    // Storage may be blocked; the default below still applies.
  }
  // "2D (flat)" chosen in Your data: start with the illustration (C10).
  if (deviceWideDefaults().flat) return '2d'
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number }).connection
  const nav = navigator as Navigator & { deviceMemory?: number }
  if (conn?.saveData || (nav.deviceMemory !== undefined && nav.deviceMemory <= 2)) return '2d'
  // C10: like the town, start flat when WebGL runs on the CPU (measured: one
  // ~750 ms main-thread task to build the scene on SwiftShader). A visitor's
  // own 3D choice above still wins.
  const gl = probeWebgl()
  return gl.webgl && gl.softwareRenderer !== true ? '3d' : '2d'
}

/** True once `ready` holds and the browser has had an idle moment. */
function useIdleAfter(ready: boolean): boolean {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    if (!ready || idle) return
    const w = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setIdle(true), { timeout: 1200 })
      return () => w.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(() => setIdle(true), 150)
    return () => window.clearTimeout(id)
  }, [ready, idle])
  return idle
}

export function CoastDiorama({ ready = true }: { ready?: boolean }) {
  const reducedMotion = useReducedMotion()
  const [mode, setMode] = useState<ViewMode>(initialMode)
  const [failed, setFailed] = useState(false)
  const [drawn, setDrawn] = useState(false)
  const settled = useIdleAfter(ready)
  const show3d = mode === '3d' && !failed
  const t = strings.landing

  const choose = (next: ViewMode) => {
    setMode(next)
    setFailed(false)
    setDrawn(false)
    try {
      localStorage.setItem(VIEW_KEY, next)
    } catch {
      // A choice that cannot be remembered still applies for this visit.
    }
  }

  return (
    <figure className="diorama">
      <div className="diorama-stage">
        <div className="diorama-scene" data-view={show3d ? '3d' : '2d'} role="img" aria-label={`${t.captionTitle}. ${t.captionBody}`}>
          {show3d ? (
            <>
              {!drawn && <CoastPoster />}
              {settled && (
                <Suspense fallback={null}>
                  <CoastScene3D animated={!reducedMotion} onFail={() => setFailed(true)} onReady={() => setDrawn(true)} />
                </Suspense>
              )}
            </>
          ) : (
            <CoastFallback />
          )}
        </div>
        <div className="diorama-toggle" role="group" aria-label={t.viewLabel}>
          <button type="button" aria-pressed={show3d} onClick={() => choose('3d')}>
            {t.view3d}
          </button>
          <button type="button" aria-pressed={!show3d} onClick={() => choose('2d')}>
            {t.view2d}
          </button>
        </div>
      </div>
      {/* The scene is decoration with a text equivalent; the caption is for assistive tech only. */}
      <figcaption className="rc-visually-hidden">
        {t.captionTitle}. {t.captionBody} {t.viewHelp}
      </figcaption>
    </figure>
  )
}
