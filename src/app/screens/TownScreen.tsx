// Explore mode opens on the town (design §4, §5, §7). The town is the
// progress map: each structure's rust comes from saved progress, and coming
// back from a solved mission glides to it and peels the rust away, once.
//
// Full screens get the panning scene; phones (shorter side under 500 px) get
// the simplified cards. Both share one status line for "coming soon" and
// "restored". Tab order: heading, the scene, its places, the Look buttons,
// then the Places list.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent, RefObject } from 'react'
import { strings } from '../../content/strings'
import { town } from '../../content/town'
import { PAN_STEP } from '../../town/pan'
import { structureViews, type StructureView } from '../../town/townState'
import { viewportKind, type ViewportKind } from '../../town/viewport'
import { useReducedMotion } from '../../ui/sky/SkyLayer'
import { Ambient } from '../../ui/town/Ambient'
import { TownScene } from '../../ui/town/TownScene'
import { tileToWorld } from '../../ui/town/project'
import { PhoneTown } from '../town/PhoneTown'
import { usePan } from '../town/usePan'
import { useRestore } from '../town/useRestore'
import { restoreTarget, useTownProgress } from '../town/useTownProgress'
import { parseRestored } from '../router'
import '../../ui/town/town.css'

const kindNow = (): ViewportKind => viewportKind(window.innerWidth, window.innerHeight)

function useViewportKind(): ViewportKind {
  const [kind, setKind] = useState(kindNow)
  useEffect(() => {
    const on = () => setKind(kindNow())
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => {
      window.removeEventListener('resize', on)
      window.removeEventListener('orientationchange', on)
    }
  }, [])
  return kind
}

/** Game value: where the first view is centred, in town tiles (the shipyard, pier and market all show at 1366×768). */
const START = tileToWorld(5.5, 6)

/** Game value: one press of a Look button moves two arrow-key steps. */
const LOOK = 2 * PAN_STEP

/** The restore target's world centre, where the view glides. */
const centreOf = (v: StructureView) => tileToWorld(v.structure.tile.x, v.structure.tile.y)

/**
 * Fills the space left under the screen's top edge, so the town fits the window with no page scrollbar.
 * Returns the height for <main>, or undefined on phones (they scroll normally).
 */
function useFillHeight(ref: RefObject<HTMLElement | null>, active: boolean): number | undefined {
  const [height, setHeight] = useState<number | undefined>(undefined)
  useLayoutEffect(() => {
    if (!active) {
      setHeight(undefined)
      return
    }
    const measure = () => {
      const el = ref.current
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY
      const below = parseFloat(getComputedStyle(document.body).marginBottom) || 0
      setHeight(Math.max(0, Math.floor(window.innerHeight - top - below)))
    }
    measure()
    window.addEventListener('resize', measure)
    // Whatever sits above (the nav, a storage warning, an update prompt) can change height or appear later,
    // e.g. when fonts load: watching the parent catches both, and the result settles after one pass.
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    if (ref.current?.parentElement) ro?.observe(ref.current.parentElement)
    for (let el = ref.current?.previousElementSibling; el; el = el.previousElementSibling) ro?.observe(el)
    let live = true
    void document.fonts?.ready.then(() => live && measure())
    return () => {
      live = false
      ro?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [ref, active])
  return height
}

export function TownScreen() {
  const progress = useTownProgress()
  const views = useMemo(() => structureViews(town, progress ?? []), [progress])
  const kind = useViewportKind()
  const reducedMotion = useReducedMotion()
  const [message, setMessage] = useState('')
  // A status line only speaks when its text changes, so clear it and set it on the next frame:
  // tapping the same coming-soon place twice is announced twice.
  const sayFrame = useRef<number | null>(null)
  const say = useCallback((text: string) => {
    if (sayFrame.current !== null) cancelAnimationFrame(sayFrame.current)
    setMessage('')
    sayFrame.current = requestAnimationFrame(() => {
      sayFrame.current = null
      setMessage(text)
    })
  }, [])
  useEffect(() => () => {
    if (sayFrame.current !== null) cancelAnimationFrame(sayFrame.current)
  }, [])
  const mainRef = useRef<HTMLElement>(null)
  const h1Ref = useRef<HTMLHeadingElement>(null)
  const full = kind === 'full'
  const height = useFillHeight(mainRef, full)

  const { offset, viewportRef, bind, panBy, glideTo, draggedRef } = usePan({ world: town.world, reducedMotion, start: START })

  // The hash is read once, when saved progress arrives: only a solved, playable place restores.
  const [hash] = useState(() => window.location.hash)
  // Once the restore has played it never plays again on this visit (not on a resize, a phone switch or a reduced-motion change).
  const [played, setPlayed] = useState(false)
  const found = useMemo(() => (progress === null ? null : restoreTarget(hash, views)), [progress, hash, views])
  const target = played ? null : found

  // As soon as progress is known, drop ?restored= from the address: right away if there is nothing to restore,
  // or as the restore starts. replaceState fires no hashchange, so the route stays put, and neither Back
  // nor a reload replays the restore.
  const loaded = progress !== null
  useEffect(() => {
    if (loaded && parseRestored(window.location.hash) !== null) history.replaceState(null, '', '#/')
  }, [loaded])

  const targetName = target?.name
  const onDone = useCallback(() => {
    if (targetName === undefined) return
    setPlayed(true)
    say(strings.town.restored(targetName))
  }, [targetName, say])
  const restoring = useRestore({ target, reducedMotion, onDone })

  // Glide to the place being restored: when it first appears, or when the scene comes back mid-restore.
  const glideTarget = target && full ? centreOf(target) : null
  const glideX = glideTarget?.x
  const glideY = glideTarget?.y
  useEffect(() => {
    if (glideX !== undefined && glideY !== undefined) glideTo({ x: glideX, y: glideY })
  }, [glideX, glideY, glideTo])

  const onComingSoon = useCallback((v: StructureView) => say(strings.town.comingSoonSaid(v.name)), [say])
  const onFocusPlace = useCallback((p: { x: number; y: number }) => glideTo(p), [glideTo])

  // A switch between the scene and the cards unmounts whatever had focus; keep focus on the page.
  const lastKind = useRef(kind)
  useEffect(() => {
    if (lastKind.current === kind) return
    lastKind.current = kind
    if (document.activeElement === null || document.activeElement === document.body) h1Ref.current?.focus()
  }, [kind])

  // A click that ends a drag must not open a place. Keyboard clicks (detail 0) always go through.
  const onClickCapture = (e: MouseEvent) => {
    if (draggedRef.current && e.detail !== 0) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const ambient = useMemo(() => <Ambient counts={town.ambient} reducedMotion={reducedMotion} />, [reducedMotion])

  return (
    <main ref={mainRef} className="town-screen" style={full && height !== undefined ? { height } : undefined}>
      <h1 ref={h1Ref} tabIndex={-1}>
        {strings.town.title}
      </h1>
      <p className="town-intro">{strings.town.intro}</p>
      {full ? (
        <>
          <div className="town-frame">
            <div
              ref={viewportRef}
              className="town-viewport"
              role="region"
              aria-label={strings.town.pan.region}
              tabIndex={0}
              {...bind}
              onClickCapture={onClickCapture}
              onDragStart={(e) => e.preventDefault()}
              onScroll={(e) => {
                // Belt and braces for browsers without overflow: clip.
                e.currentTarget.scrollTop = 0
                e.currentTarget.scrollLeft = 0
              }}
            >
              {progress !== null && (
                <TownScene views={views} offset={offset} restoring={restoring} onComingSoon={onComingSoon} onFocusPlace={onFocusPlace} ambient={ambient} />
              )}
            </div>
            <button type="button" className="town-look town-look-left" onClick={() => panBy(-LOOK, 0)}>
              {strings.town.pan.left}
            </button>
            <button type="button" className="town-look town-look-right" onClick={() => panBy(LOOK, 0)}>
              {strings.town.pan.right}
            </button>
            <button type="button" className="town-look town-look-up" onClick={() => panBy(0, -LOOK)}>
              {strings.town.pan.up}
            </button>
            <button type="button" className="town-look town-look-down" onClick={() => panBy(0, LOOK)}>
              {strings.town.pan.down}
            </button>
          </div>
          <Places views={views} onComingSoon={onComingSoon} />
        </>
      ) : (
        <PhoneTown views={views} kind={kind} onComingSoon={onComingSoon} />
      )}
      <p role="status" className="town-status">
        {message}
      </p>
    </main>
  )
}

/** Every place as a plain link or button, for keyboard and screen-reader users. */
function Places({ views, onComingSoon }: { views: StructureView[]; onComingSoon: (v: StructureView) => void }) {
  return (
    <div className="town-places">
      <h2 id="town-places">{strings.town.places}</h2>
      <ul aria-labelledby="town-places">
        {views.map((v) =>
          v.status === 'coming-soon' || v.href === null ? (
            <li key={v.structure.id}>
              <button type="button" className="town-place-button" aria-disabled="true" onClick={() => onComingSoon(v)}>
                {v.label}
              </button>
            </li>
          ) : (
            <li key={v.structure.id}>
              <a href={v.href}>{v.label}</a>
            </li>
          ),
        )}
      </ul>
    </div>
  )
}
