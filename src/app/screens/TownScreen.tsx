// Explore mode opens on the town (design §4, §5, §7). The town is the
// progress map: each structure's rust comes from saved progress, and coming
// back from a solved mission glides to it and peels the rust away, once.
//
// Full screens get the panning scene, edge to edge under the top bar; phones
// (shorter side under 500 px) get the simplified cards. Both share one status
// line for "coming soon" and "restored", and Engineer Ama's line about what's
// next. The heading and the Places list are for screen readers (the list shows
// itself when it has keyboard focus). Tab order: the scene, its places, the
// edge arrows, then the Places list.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import type { MouseEvent, RefObject } from 'react'
import { strings } from '../../content/strings'
import { town } from '../../content/town'
import type { TownStructureId } from '../../content/types'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft'
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight'
import { CaretUpIcon } from '@phosphor-icons/react/dist/csr/CaretUp'
import { CubeIcon } from '@phosphor-icons/react/dist/csr/Cube'
import { MapTrifoldIcon } from '@phosphor-icons/react/dist/csr/MapTrifold'
import { sound } from '../../audio/sound'
import { PAN_STEP, type PanRoom } from '../../town/pan'
import { townViewFor } from '../../town/viewMode'
import { mentorMoment, structureViews, type StructureView } from '../../town/townState'
import { viewportKind, type ViewportKind } from '../../town/viewport'
import { useReducedMotion } from '../../ui/sky/SkyLayer'
import { Ambient } from '../../ui/town/Ambient'
import { TownScene } from '../../ui/town/TownScene'
import { tileToWorld } from '../../ui/town/project'
import { PhoneTown } from '../town/PhoneTown'
import { TownLabLog } from '../town/TownLabLog'
import { TownMentor } from '../town/TownMentor'
import { useTownExtras } from '../town/useTownExtras'
import { SHIPYARD_STRUCTURE_ID } from '../../town/challenge'
import { usePan } from '../town/usePan'
import { useRestore } from '../town/useRestore'
import { restoreTarget, useTownProgress } from '../town/useTownProgress'
import { dismissOrientation, orientationWasDismissed } from '../town/firstVisit'
import { parseRestored } from '../router'
import type { DioramaSceneProps, DioramaStats } from '../../ui/diorama/DioramaScene'
import '../../ui/diorama/diorama.css'
import '../../ui/town/town.css'

/** The WebGL diorama, fetched only when a student opens it (the flat map needs no Three.js). */
const DioramaScene = lazy<ComponentType<DioramaSceneProps>>(() =>
  import('../../ui/diorama/DioramaScene')
    .then((m) => ({ default: m.DioramaScene }))
    .catch(() => ({
      // Chunk unreachable (connection lost mid-visit): report it like a
      // WebGL failure so the flat map takes over, instead of blanking.
      default: function DioramaChunkMiss({ onFail }: DioramaSceneProps) {
        useEffect(() => {
          onFail()
        }, [onFail])
        return null
      },
    })),
)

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

/** Game value: the pointer within this many px of the town's edge shows that edge's arrow. */
const EDGE_PX = 96

type Edge = keyof PanRoom

/** The edge arrows: which way each pans, its icon and its name. */
const EDGES: { edge: Edge; dx: number; dy: number; Icon: typeof CaretLeftIcon }[] = [
  { edge: 'left', dx: -PAN_STEP, dy: 0, Icon: CaretLeftIcon },
  { edge: 'right', dx: PAN_STEP, dy: 0, Icon: CaretRightIcon },
  { edge: 'up', dx: 0, dy: -PAN_STEP, Icon: CaretUpIcon },
  { edge: 'down', dx: 0, dy: PAN_STEP, Icon: CaretDownIcon },
]

/** The edge a point is near (the nearest, within EDGE_PX), or null. */
function nearEdge(x: number, y: number, r: DOMRect): Edge | null {
  const d: [Edge, number][] = [['left', x - r.left], ['right', r.right - x], ['up', y - r.top], ['down', r.bottom - y]]
  d.sort((a, b) => a[1] - b[1])
  return d[0]![1] <= EDGE_PX ? d[0]![0] : null
}

/** The restore target's world centre, where the view glides. */
const centreOf = (v: StructureView) => tileToWorld(v.structure.tile.x, v.structure.tile.y)

/**
 * Fills the space left under the top bar (and any warning above), so the town fits the window with no page
 * scrollbar. Returns the height for <main>, or undefined on phones (they scroll normally).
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
      // The phone tab bar reserves the bottom of the body (shell.css), so the town stops above it.
      const body = getComputedStyle(document.body)
      const below = (parseFloat(body.marginBottom) || 0) + (parseFloat(body.paddingBottom) || 0)
      setHeight(Math.max(0, Math.floor(window.innerHeight - top - below)))
    }
    measure()
    window.addEventListener('resize', measure)
    // Whatever sits above (the top bar, a storage warning, an update prompt) can change height or appear later,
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
  // Recorded lab and town-challenge completions (read-only here): they mark
  // the lab log and the shipyard's zinc block, and change nothing else.
  const extras = useTownExtras()
  const views = useMemo(() => structureViews(town, progress ?? [], extras), [progress, extras])
  const [showOrientation, setShowOrientation] = useState(() => !orientationWasDismissed())
  const dismissFirstVisit = useCallback(() => {
    dismissOrientation()
    setShowOrientation(false)
  }, [])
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

  // The town draws as the flat map (default) or the 3D diorama. The diorama fetches
  // Three.js on demand; without WebGL it falls back to the flat map, announced once.
  const [mode, setMode] = useState<'3d' | '2d'>('2d')
  const [dioramaFailed, setDioramaFailed] = useState(false)
  const [dioramaStats, setDioramaStats] = useState<DioramaStats | null>(null)
  const onDioramaFail = useCallback(() => {
    setDioramaFailed(true)
    say(strings.diorama.fallbackNotice)
  }, [say])
  const mainRef = useRef<HTMLElement>(null)
  const h1Ref = useRef<HTMLHeadingElement>(null)
  const full = kind === 'full'
  // One decision for the picked button, the pressed states and the drawing on
  // screen (town/viewMode.ts), so "Flat map" can never show the 3D model.
  const viewDecision = townViewFor(mode, dioramaFailed)
  const showDiorama = full && viewDecision.view === 'diorama' && progress !== null
  const height = useFillHeight(mainRef, full)

  const { offset, viewportRef, bind, panBy, glideTo, draggedRef, room } = usePan({ world: town.world, reducedMotion, start: START })
  const [near, setNear] = useState<Edge | null>(null)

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
    if (loaded && parseRestored(window.location.hash) !== null) history.replaceState(null, '', '#/explore')
  }, [loaded])

  // The zinc gleam sweeps once across the place just restored; under reduced motion there is no sweep.
  const [gleamId, setGleamId] = useState<TownStructureId | null>(null)
  const onGleamDone = useCallback(() => setGleamId(null), [])
  const targetName = target?.name
  const targetId = target?.structure.id
  const onDone = useCallback(() => {
    if (targetName === undefined) return
    setPlayed(true)
    say(strings.town.restored(targetName))
    sound.play('chime')
    if (!reducedMotion && targetId !== undefined) setGleamId(targetId)
  }, [targetName, targetId, say, reducedMotion])
  const restoring = useRestore({ target, reducedMotion, onDone })

  // Glide to the place being restored: when it first appears, or when the scene comes back mid-restore.
  const glideTarget = target && full ? centreOf(target) : null
  const glideX = glideTarget?.x
  const glideY = glideTarget?.y
  useEffect(() => {
    if (glideX !== undefined && glideY !== undefined) glideTo({ x: glideX, y: glideY })
  }, [glideX, glideY, glideTo])

  const onComingSoon = useCallback(
    (v: StructureView) => {
      sound.play('comingSoon')
      say(strings.town.comingSoonSaid(v.name))
    },
    [say],
  )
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

  const shipyardView = views.find((v) => v.structure.id === SHIPYARD_STRUCTURE_ID)
  const mentorAction =
    shipyardView?.challengeHref && !shipyardView.challengeCompleted
      ? { href: shipyardView.challengeHref, label: strings.town.mentorChallengeAction }
      : undefined
  const mentor = showOrientation ? (
    <TownMentor which={mentorMoment(views)} size={full ? 80 : 56} orientation onDismiss={dismissFirstVisit} />
  ) : progress === null ? null : (
    <TownMentor which={mentorMoment(views)} size={full ? 80 : 56} action={mentorAction} />
  )

  return (
    <main ref={mainRef} className={full ? 'town-screen town-full' : 'town-screen town-phone'} data-town-view={showDiorama ? 'diorama' : 'map'} data-town-diorama-geometries={dioramaStats?.geometries} data-town-diorama-materials={dioramaStats?.materials} data-town-diorama-meshes={dioramaStats?.meshes} style={full && height !== undefined ? { height } : undefined}>
      <h1 ref={h1Ref} tabIndex={-1} className="sr-only">
        {strings.town.title}
      </h1>
      {full ? (
        <>
          <div
            className="town-frame"
            data-near={near ?? undefined}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return
              const edge = nearEdge(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())
              if (edge !== near) setNear(edge)
            }}
            onPointerLeave={() => setNear(null)}
          >
            {showDiorama ? (
              <Suspense fallback={<div className="town-diorama-loading" role="status">{strings.diorama.loading}</div>}>
                <DioramaScene
                  views={views}
                  glintId={gleamId}
                  focusId={targetId ?? null}
                  onFail={onDioramaFail}
                  onComingSoon={onComingSoon}
                  onStats={setDioramaStats}
                />
              </Suspense>
            ) : (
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
                  <TownScene
                    views={views}
                    offset={offset}
                    restoring={restoring}
                    onComingSoon={onComingSoon}
                    onFocusPlace={onFocusPlace}
                    ambient={ambient}
                    gleamId={gleamId}
                    onGleamDone={onGleamDone}
                  />
                )}
              </div>
            )}
            <div className="town-mode-toggle" role="group" aria-label={strings.diorama.modeLabel}>
              <button
                type="button"
                className="town-mode-btn"
                aria-pressed={viewDecision.model3dPressed}
                disabled={viewDecision.model3dDisabled || undefined}
                title={dioramaFailed ? strings.diorama.fallbackNotice : undefined}
                onClick={() => setMode('3d')}
              >
                <CubeIcon aria-hidden="true" size={16} /> {strings.diorama.use3d}
              </button>
              <button
                type="button"
                className="town-mode-btn"
                aria-pressed={viewDecision.flatMapPressed}
                onClick={() => setMode('2d')}
              >
                <MapTrifoldIcon aria-hidden="true" size={16} /> {strings.diorama.use2d}
              </button>
            </div>
            {mentor}
            {!showDiorama && EDGES.map(({ edge, dx, dy, Icon }) => (
              <button
                key={edge}
                type="button"
                className={`town-edge town-edge-${edge}`}
                aria-label={strings.town.pan[edge]}
                // At the world's edge the arrow stays focusable (focus is never dropped) but does nothing.
                aria-disabled={room[edge] ? undefined : 'true'}
                onClick={() => {
                  if (room[edge]) panBy(dx, dy)
                }}
              >
                <Icon aria-hidden="true" size={24} weight="bold" />
              </button>
            ))}
          </div>
          <Places views={views} onComingSoon={onComingSoon} />
          <TownLabLog
            views={views}
            labsCompleted={extras.completedLabs}
            className="town-lablog"
            headingId="town-lablog"
          />
        </>
      ) : (
        <>
          {mentor}
          <PhoneTown views={views} kind={kind} labsCompleted={extras.completedLabs} onComingSoon={onComingSoon} />
        </>
      )}
      <p role="status" className="town-status">
        {message}
      </p>
    </main>
  )
}

/** Every place as a plain link or button, for screen-reader users; it shows itself while it has keyboard focus. */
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
              <a href={v.href} onClick={() => sound.play('click')}>
                {v.label}
              </a>
            </li>
          ),
        )}
      </ul>
    </div>
  )
}
