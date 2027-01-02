// The picture plus the real controls on top of it. KAPLAY draws; every tap
// target and label here is HTML, placed from the same layout numbers, so
// keyboard and screen-reader users get the same game. If WebGL is missing the
// controls stay and only the picture is lost.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { voyageText as t } from '../../content/exp1Voyage'
import { LAYOUTS, type StageLayout } from './layout'
import type { AnyView } from './engine'

type Bare<T> = T extends AnyView ? Omit<T, 'layout' | 'still'> : never
/** The parts of a layout this frame needs, so each game can bring its own. */
export type Frame = Pick<StageLayout, 'id' | 'w' | 'h'>

export interface Spot {
  key: string
  /** Bottom-centre or centre, in world units. */
  x: number
  y: number
  w: number
  h: number
  label: string
  title: string
  note?: string
  state?: 'done' | 'picked' | undefined
  onTap?: (() => void) | undefined
  /** Words for what the picture shows here; seen by screen readers, and by everyone when nothing can be drawn. */
  sight?: string | undefined
  /** Makes the button draggable under this id. */
  drag?: string | undefined
  /** Accepts a dragged item under this id. */
  drop?: string | undefined
}

const query = (q: string) => (cb: () => void) => {
  const m = window.matchMedia(q)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
export const useMedia = (q: string) => useSyncExternalStore(query(q), () => window.matchMedia(q).matches)

export function useStageLayout(): StageLayout {
  return useMedia('(max-width: 71.99rem)') ? LAYOUTS.tall : LAYOUTS.wide
}

export function Stage({
  view,
  layout,
  spots,
  spotsLabel,
  loading = t.loading,
  noGraphics = t.noGraphics,
  dragStart,
  children,
}: {
  view: Bare<AnyView>
  layout: Frame
  spots: readonly Spot[]
  spotsLabel: string
  loading?: string
  noGraphics?: string
  dragStart?: ((e: ReactPointerEvent<HTMLElement>, id: string) => void) | undefined
  children?: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<{ update: (v: AnyView) => void; release: () => void } | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'none'>('loading')
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const full = { ...view, layout: layout.id, still } as AnyView
  const latest = useRef(full)
  latest.current = full

  useEffect(() => {
    let live = true
    void import('./engine')
      .then((m) => {
        if (!live || !box.current) return
        stage.current = m.mountStage(box.current)
        stage.current.update(latest.current)
        setStatus('ready')
      })
      .catch(() => {
        if (live) setStatus('none')
      })
    return () => {
      live = false
      stage.current?.release()
      stage.current = null
    }
  }, [])
  useEffect(() => {
    stage.current?.update(latest.current)
  })

  // Without a picture the ship still has to arrive.
  const { scene } = view
  const onDocked = 'onDocked' in view ? view.onDocked : undefined
  const docked = useRef(onDocked)
  docked.current = onDocked
  useEffect(() => {
    if (status !== 'none' || scene !== 'dock') return
    docked.current?.()
  }, [status, scene])

  return (
    <div className="voyage-stage" data-scene={view.scene} data-status={status} style={{ aspectRatio: `${layout.w} / ${layout.h}` }}>
      <div ref={box} className="voyage-picture" aria-hidden="true" />
      {status !== 'ready' && <p className="voyage-stage-note" role="status">{status === 'loading' ? loading : noGraphics}</p>}
      {spots.length > 0 && (
        <ul className="voyage-spots" aria-label={spotsLabel}>
          {spots.map((s) => {
            const style = {
              left: `${((s.x - s.w / 2) / layout.w) * 100}%`,
              top: `${(s.y / layout.h) * 100}%`,
              width: `${(s.w / layout.w) * 100}%`,
              height: `${(s.h / layout.h) * 100}%`,
            } as CSSProperties
            const inner = (
              <span className="voyage-tag">
                <strong>{s.title}</strong>{' '}
                {s.note && <span>{s.note}</span>}{' '}
                {s.sight && <span className="stage-sight">{s.sight}</span>}
              </span>
            )
            return (
              <li key={s.key} style={style} data-state={s.state} data-drop={s.drop}>
                {s.onTap ? (
                  <button type="button" aria-label={s.label} onClick={s.onTap} data-drag={s.drag} onPointerDown={s.drag && dragStart ? (e) => dragStart(e, s.drag!) : undefined}>
                    {inner}
                  </button>
                ) : (
                  <div>{inner}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {children}
    </div>
  )
}
