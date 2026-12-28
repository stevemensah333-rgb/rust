// The picture plus the real controls on top of it. KAPLAY draws; every tap
// target and label here is HTML, placed from the same layout numbers, so
// keyboard and screen-reader users get the same game. If WebGL is missing the
// controls stay and only the picture is lost.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { voyageText as t } from '../../content/exp1Voyage'
import { LAYOUTS, type StageLayout } from './layout'
import type { StageView } from './engine'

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
}

const query = (q: string) => (cb: () => void) => {
  const m = window.matchMedia(q)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
const useMedia = (q: string) => useSyncExternalStore(query(q), () => window.matchMedia(q).matches)

export function useStageLayout(): StageLayout {
  return useMedia('(max-width: 44rem)') ? LAYOUTS.tall : LAYOUTS.wide
}

export function Stage({
  view,
  layout,
  spots,
  spotsLabel,
  children,
}: {
  view: Omit<StageView, 'layout' | 'still'>
  layout: StageLayout
  spots: readonly Spot[]
  spotsLabel: string
  children?: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<{ update: (v: StageView) => void; release: () => void } | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'none'>('loading')
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const full: StageView = { ...view, layout: layout.id, still }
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
  const { scene, onDocked } = view
  const docked = useRef(onDocked)
  docked.current = onDocked
  useEffect(() => {
    if (status !== 'none' || scene !== 'dock') return
    docked.current?.()
  }, [status, scene])

  return (
    <div className="voyage-stage" data-scene={view.scene} data-status={status} style={{ aspectRatio: `${layout.w} / ${layout.h}` }}>
      <div ref={box} className="voyage-picture" aria-hidden="true" />
      {status !== 'ready' && <p className="voyage-stage-note" role="status">{status === 'loading' ? t.loading : t.noGraphics}</p>}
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
                {s.note && <span>{s.note}</span>}
              </span>
            )
            return (
              <li key={s.key} style={style} data-state={s.state}>
                {s.onTap ? (
                  <button type="button" aria-label={s.label} onClick={s.onTap}>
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
