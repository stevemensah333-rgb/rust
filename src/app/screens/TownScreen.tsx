// Explore: the town hub (V3.1 A05). Six official investigations, each at its
// place on one coast: the harbour's Rusting Pier, the materials workshop, the
// shipyard, the market, the restoration studio and the plating facility.
//
// One map (the 3D model or the illustrated map, never both), one selected
// place with its one action, and the same six places as a plain list. Every
// status and link comes from the C16 task projection (src/town/hub.ts): the
// pins open the same saved attempt as Tasks and the catalogue, and nothing
// here keeps its own score, stars or completion.
//
// V3.2: the six places are stops on one expedition route, drawn in both maps.
// A stop is Locked until the one before it is complete, but the lock is only
// on the map: a locked pin can still be selected, and its panel says which
// stop to finish first and still offers the same lab. The hub follows the
// active learner (a class learner's own town via ?profile=), and labs the
// teacher assigned are always open on the route.
//
// How the map draws is decided per device (src/town/renderMode.ts): 3D on a
// capable desktop or laptop, light 3D where it is offered but modest, and the
// illustrated map on portrait phones, without WebGL, or when 3D measured slow.
// The learner's own choice is remembered.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type RefObject } from 'react'
import { CubeIcon } from '@phosphor-icons/react/dist/csr/Cube'
import { MapTrifoldIcon } from '@phosphor-icons/react/dist/csr/MapTrifold'
import { strings } from '../../content/strings'
import type { InvestigationLocationId } from '../../content/investigations'
import { rankForCompleted } from '../../content/ranks'
import { sound } from '../../audio/sound'
import { afterMeasure, decideRender, type TownRender } from '../../town/renderMode'
import { hubModel, initialSelection, type HubLocation, type HubModel } from '../../town/hub'
import type { TownVisualState } from '../../town/townLook'
import { readSelected, writeSelected } from '../town/townSelection'
import { viewportKind, type ViewportKind } from '../../town/viewport'
import { IllustratedMap } from '../../ui/townmap/IllustratedMap'
import { readDeviceSignals, readMarkedSlow, readTownPreference, writeMarkedSlow, writeTownPreference } from '../town/deviceSignals'
import { deviceWideDefaults } from '../../ui/render/quality'
import { endingText } from '../../content/ending'
import { endingHref, parseRoute, parseTownProfileId, tasksHref, townHref } from '../router'
import { RouteGlyph, routeStateSr } from '../../ui/townmap/LocationPin'
import type { useStorageState } from '../useStorageState'
import type { DioramaPerf, DioramaSceneProps, DioramaStats } from '../../ui/diorama/DioramaScene'
import '../../ui/diorama/diorama.css'
import '../../ui/townmap/townhub.css'

const s = strings.townHub
const t = strings.tasks

/** The WebGL town, fetched only when it is drawn (the illustrated map needs no Three.js). */
const DioramaScene = lazy<ComponentType<DioramaSceneProps>>(() =>
  import('../../ui/diorama/DioramaScene')
    .then((m) => ({ default: m.DioramaScene }))
    .catch(() => ({
      // Chunk unreachable (connection lost mid-visit): report it like a
      // WebGL failure so the illustrated map takes over, instead of blanking.
      default: function DioramaChunkMiss({ onFail }: DioramaSceneProps) {
        useEffect(() => {
          onFail()
        }, [onFail])
        return null
      },
    })),
)

type Layout = 'side' | 'stack'

interface Viewport {
  kind: ViewportKind
  layout: Layout
}

/** Map beside the panel on wide or landscape screens; map, then panel, on portrait phones. */
function readViewport(): Viewport {
  const w = window.innerWidth
  const h = window.innerHeight
  return { kind: viewportKind(w, h), layout: w >= 900 || (w > h && w >= 640) ? 'side' : 'stack' }
}

function useViewport(): Viewport {
  const [vp, setVp] = useState(readViewport)
  useEffect(() => {
    const on = () =>
      setVp((prev) => {
        const next = readViewport()
        return next.kind === prev.kind && next.layout === prev.layout ? prev : next
      })
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => {
      window.removeEventListener('resize', on)
      window.removeEventListener('orientationchange', on)
    }
  }, [])
  return vp
}

/**
 * Fills the space left under the top bar (and any warning above), so the side-by-side hub fits the window.
 * Returns the height for <main>, or undefined when the page should scroll normally.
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
      // The phone tab bar reserves the bottom of the body (shell.css), so the hub stops above it.
      const body = getComputedStyle(document.body)
      const below = (parseFloat(body.marginBottom) || 0) + (parseFloat(body.paddingBottom) || 0)
      setHeight(Math.max(240, Math.floor(window.innerHeight - top - below)))
    }
    measure()
    window.addEventListener('resize', measure)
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

type HubState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; model: HubModel; visual: TownVisualState; games: { points: number; stars: number } }

/**
 * The learner the town shows: the independent learner, or a class learner
 * from `#/explore?profile=…`. Only a town hash changes it: leaving the town
 * (for Tasks, a lab…) must not switch the learner on the way out.
 */
function useTownScope(): string {
  const [scope, setScope] = useState(() => parseTownProfileId(window.location.hash))
  useEffect(() => {
    const on = () => {
      if (parseRoute(window.location.hash) === 'explore') setScope(parseTownProfileId(window.location.hash))
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return scope
}

/**
 * The learner's real hub model, in their own scope. A class learner's
 * assigned labs are always open on the route (teacher override). A failed
 * load shows no progress at all, never a guess. The town's look (V3.2 Task 8)
 * is worked out from the same evidence on every load and never stored.
 */
function useHubModel(storage: ReturnType<typeof useStorageState>, scope: string): HubState {
  const [state, setState] = useState<HubState>({ status: 'loading' })
  useEffect(() => {
    if (storage === 'pending') return
    let live = true
    setState({ status: 'loading' })
    // Loaded with the data layer, not on the first screen.
    Promise.all([import('../../data/tasks'), import('../../town/restoration'), import('../../data/ending')])
      .then(([data, restoration, ending]) =>
        Promise.all([data.loadTaskView(scope), data.loadAssignedExperimentIds(scope), ending.loadGameTotals(scope)]).then(([{ evidence, projection }, assignedIds, games]) => {
          const visual = restoration.townVisualState(evidence)
          return { model: hubModel(projection, { assignedIds, visual }), visual, games }
        }),
      )
      .then((ready) => live && setState({ status: 'ready', ...ready }))
      .catch(() => live && setState({ status: 'failed' }))
    return () => {
      live = false
    }
  }, [storage, scope])
  return state
}

export function TownScreen({ storage }: { storage: ReturnType<typeof useStorageState> }) {
  const scope = useTownScope()
  const hub = useHubModel(storage, scope)
  const model = hub.status === 'ready' ? hub.model : null
  const visual = hub.status === 'ready' ? hub.visual : null
  const allDone = model !== null && model.official.completed === model.official.total
  const { kind, layout } = useViewport()
  const mainRef = useRef<HTMLElement>(null)
  const height = useFillHeight(mainRef, layout === 'side')

  // One status line: it speaks only when its text changes, so clear it and set it on the next frame.
  const [message, setMessage] = useState('')
  const sayFrame = useRef<number | null>(null)
  const say = useCallback((text: string) => {
    if (sayFrame.current !== null) cancelAnimationFrame(sayFrame.current)
    setMessage('')
    sayFrame.current = requestAnimationFrame(() => {
      sayFrame.current = null
      setMessage(text)
    })
  }, [])
  useEffect(
    () => () => {
      if (sayFrame.current !== null) cancelAnimationFrame(sayFrame.current)
    },
    [],
  )

  // ?restored= belonged to the old town's restore animation; drop it (and any
  // other stray parameter) quietly, keeping only a class learner's profile.
  useEffect(() => {
    if (parseRoute(window.location.hash) !== 'explore') return
    const clean = townHref(parseTownProfileId(window.location.hash))
    if (window.location.hash !== clean) history.replaceState(null, '', clean)
  }, [scope])

  // Rendering: device signals, the learner's remembered choice, and a slow mark from an earlier measurement.
  const signals = useMemo(() => readDeviceSignals(kind), [kind])
  const [displayDefaults] = useState(deviceWideDefaults)
  // A town choice wins; otherwise "2D (flat)" in Your data means the map.
  const [preference, setPreference] = useState<TownRender | null>(() => readTownPreference() ?? (displayDefaults.flat ? '2d' : null))
  const [markedSlow, setMarkedSlow] = useState(readMarkedSlow)
  const [failed3d, setFailed3d] = useState(false)
  const decided = decideRender(signals, preference, markedSlow)
  const decision = displayDefaults.lite ? { ...decided, lite: true } : decided
  const render: TownRender = failed3d ? '2d' : decision.render
  const [stats, setStats] = useState<DioramaStats | null>(null)
  const [perf, setPerf] = useState<DioramaPerf | null>(null)

  const choose = (view: TownRender) => {
    writeTownPreference(view)
    setPreference(view)
    if (view === '3d') {
      // Choosing 3D again is the learner's call: forget an earlier slow mark and any failure.
      writeMarkedSlow(false)
      setMarkedSlow(false)
      setFailed3d(false)
    }
  }
  const onFail = useCallback(() => {
    setFailed3d(true)
    say(strings.diorama.fallbackNotice)
  }, [say])
  const onPerf = useCallback(
    (p: DioramaPerf) => {
      setPerf(p)
      if (afterMeasure(p.medianMs, preference === '3d') === 'fall-back') {
        writeMarkedSlow(true)
        setMarkedSlow(true)
        say(s.slow3d)
      }
    },
    [preference, say],
  )

  // Selection: remembered in this tab, else the current objective.
  const [selectedId, setSelectedId] = useState<InvestigationLocationId | null>(readSelected)
  const selected = model ? (model.locations.find((l) => l.locationId === selectedId) ?? model.locations.find((l) => l.locationId === initialSelection(model))!) : null
  const [focus, setFocus] = useState<{ id: InvestigationLocationId; key: number } | null>(null)
  const select = useCallback(
    (id: InvestigationLocationId, glide: boolean) => {
      setSelectedId(id)
      writeSelected(id)
      sound.play('click')
      if (glide) setFocus((f) => ({ id, key: (f?.key ?? 0) + 1 }))
      const loc = model?.locations.find((l) => l.locationId === id)
      if (loc) say(s.selected(loc.place))
    },
    [model, say],
  )
  const onPinSelect = useCallback((id: InvestigationLocationId) => select(id, false), [select])
  const onGoTo = useCallback((id: InvestigationLocationId) => select(id, true), [select])

  const showDiorama = render === '3d' && model !== null
  const portraitPhone = kind === 'phone-portrait'
  const modeSwitch = (
    <div className="town-mode-toggle th-mode" role="group" aria-label={strings.diorama.modeLabel}>
      <button type="button" className="town-mode-btn" aria-pressed={render === '3d'} onClick={() => choose('3d')}>
        <CubeIcon aria-hidden="true" size={16} /> {strings.diorama.use3d}
      </button>
      <button type="button" className="town-mode-btn" aria-pressed={render === '2d'} onClick={() => choose('2d')}>
        <MapTrifoldIcon aria-hidden="true" size={16} /> {strings.diorama.use2d}
      </button>
    </div>
  )

  return (
    <main
      ref={mainRef}
      className="th"
      data-layout={layout}
      data-town-view={showDiorama ? 'diorama' : 'map'}
      data-town-lite={showDiorama && decision.lite ? '' : undefined}
      data-town-diorama-geometries={stats?.geometries}
      data-town-diorama-materials={stats?.materials}
      data-town-diorama-meshes={stats?.meshes}
      data-town-frame-ms={perf?.medianMs ?? undefined}
      data-town-ready-ms={perf?.readyMs}
      data-town-pier={visual?.pier}
      data-town-shipyard-anode={visual ? String(visual.shipyardAnode) : undefined}
      data-town-workshop-display={visual ? String(visual.workshopSamples) : undefined}
      data-town-market-stall={visual ? String(visual.marketCoatingStall) : undefined}
      style={height !== undefined ? { height } : undefined}
    >
      <div className="th-stage">
        {model === null ? (
          <div className="th-stage-wait" role={hub.status === 'failed' ? 'alert' : 'status'}>
            {hub.status === 'failed' ? s.failed : s.loading}
          </div>
        ) : showDiorama ? (
          <Suspense fallback={<div className="town-diorama-loading" role="status">{strings.diorama.loading}</div>}>
            <DioramaScene
              locations={model.locations}
              selectedId={selected?.locationId ?? null}
              onSelect={onPinSelect}
              focus={focus}
              lite={decision.lite}
              onFail={onFail}
              onStats={setStats}
              onPerf={onPerf}
              town={visual ?? undefined}
            />
          </Suspense>
        ) : (
          <IllustratedMap locations={model.locations} selectedId={selected?.locationId ?? null} onSelect={onPinSelect} label={s.mapLabel} town={visual ?? undefined} />
        )}
        {decision.offer3d && kind === 'full' && modeSwitch}
        {showDiorama && decision.lite && <p className="th-lite-note">{s.lite3d}</p>}
        {!showDiorama && model !== null && <p className="th-map-hint" aria-hidden="true">{s.mapHint}</p>}
        {model !== null && <RouteKey />}
      </div>

      <div className="th-panel">
        <header className="th-head">
          <h1 tabIndex={-1}>{strings.town.title}</h1>
          {model && hub.status === 'ready' && <Progress done={model.official.completed} total={model.official.total} games={hub.games} />}
          {allDone && <a className="mission-btn mission-btn--quiet th-ending" href={endingHref(scope)}>{endingText.play}</a>}
        </header>

        {decision.offer3d && kind !== 'full' && modeSwitch}

        {selected && model && <SelectedPlace location={selected} locations={model.locations} onGoTo={onGoTo} />}

        {portraitPhone && signals.webgl && <p className="th-turn">{s.turnFor3d}</p>}

        {model && (
          <section className="th-list" aria-labelledby="th-list-title">
            <h2 id="th-list-title">{s.listTitle}</h2>
            <ol>
              {model.locations.map((loc) => (
                <li key={loc.locationId}>
                  <button
                    type="button"
                    className="th-row"
                    data-status={loc.status}
                    data-route-state={loc.routeState}
                    aria-pressed={loc.locationId === selected?.locationId}
                    onClick={() => select(loc.locationId, true)}
                  >
                    <span className="th-row-num" aria-hidden="true">
                      {loc.number}
                    </span>
                    <span className="th-row-text">
                      <span className="th-row-place">
                        <span className="sr-only">{loc.number}. </span>
                        {loc.contextTitle ?? loc.place}
                      </span>
                      <span className="th-row-title">{loc.title}</span>
                    </span>
                    <span className="th-row-status">
                      <span className="th-row-state">
                        <RouteGlyph state={loc.routeState} />
                        <span aria-hidden="true">{s.routeState[loc.routeState]}</span>
                        <span className="sr-only">{routeStateSr(loc)}</span>
                      </span>
                      {loc.isNext && <span className="th-row-next">{s.nextStop}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <a className="th-all" href={tasksHref(scope)}>
              {s.allTasks}
            </a>
            {!allDone && <p className="th-ending">{endingText.locked}</p>}
          </section>
        )}
        {hub.status === 'failed' && (
          <a className="th-all" href={tasksHref(scope)}>
            {s.allTasks}
          </a>
        )}
        <p className="th-model-caption">{s.modelCaption}</p>
      </div>

      <p role="status" className="th-status">
        {message}
      </p>
    </main>
  )
}

/**
 * Genuine progress: one segment per official investigation, filled only by
 * canonical completion. The rank under it is read from the same count (V3.2
 * G05), never stored.
 */
function Progress({ done, total, games }: { done: number; total: number; games: { points: number; stars: number } }) {
  return (
    <div className="th-progress">
      <p>{t.officialProgress(done, total)}</p>
      <div className="th-progress-bar" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} data-filled={i < done || undefined} />
        ))}
      </div>
      <p className="th-rank" data-testid="hub-rank">
        {strings.progression.rankLine(rankForCompleted(done).title)}
      </p>
      {games.points > 0 && <p className="th-rank" data-testid="hub-game-total">{strings.progression.gameTotal(games.points, games.stars, total * 3)}</p>}
    </div>
  )
}

/** The map key for the route lines (decorative: every pin and row also says its state in words). */
function RouteKey() {
  return (
    <p className="th-route-key" aria-hidden="true">
      <span className="th-route-key-item">
        <span className="th-route-swatch" data-walked="true" />
        {s.legendWalked}
      </span>
      <span className="th-route-key-item">
        <span className="th-route-swatch" data-walked="false" />
        {s.legendAhead}
      </span>
    </p>
  )
}

/**
 * The selected place: where it is, what it asks, how far the learner got, and
 * its one action. A locked stop's one action is to go to the stop before it;
 * the same lab is still offered as a quieter link (the lock is map-only).
 */
function SelectedPlace({ location, locations, onGoTo }: { location: HubLocation; locations: readonly HubLocation[]; onGoTo: (id: InvestigationLocationId) => void }) {
  const { place, number, title, contextTitle, question, status, statusLabel, next, actionLabel, href, routeState, isNext, lockedBy, applications, townChange } = location
  const previous = lockedBy ? locations.find((l) => l.experimentId === lockedBy) : undefined
  const locked = routeState === 'locked' && previous !== undefined
  // After "Go to stop N" the panel shows that stop: keep keyboard focus on its main action, not lost on the page.
  const primaryRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null)
  const focusAfterGo = useRef(false)
  useEffect(() => {
    if (!focusAfterGo.current) return
    focusAfterGo.current = false
    primaryRef.current?.focus()
  }, [location.locationId])
  return (
    <section className="th-selected" aria-labelledby="th-selected-title" data-status={status} data-route-state={routeState} data-location={location.locationId}>
      <h2 className="sr-only">{s.selectedTitle}</h2>
      <p className="th-selected-place">
        {place}
        <span className="th-selected-stop">{s.stopOf(number, locations.length)}</span>
        {isNext && <span className="th-selected-next">{s.nextStop}</span>}
      </p>
      <h3 id="th-selected-title" className="th-selected-title">
        {contextTitle ?? title}
      </h3>
      {contextTitle && <p className="th-selected-official">{title}</p>}
      <p className="th-selected-question">{question}</p>
      <p className="th-selected-status" data-status={status}>
        <span className="th-selected-state">
          <RouteGlyph state={routeState} size={14} />
          {routeState === 'locked' ? s.routeState.locked : status === 'done' ? s.statusDone : statusLabel}
        </span>
        {routeState === 'mastered' && <span className="th-selected-step">{s.masteredNote}</span>}
        {next && <span className="th-selected-step">{next}</span>}
      </p>
      {townChange && (
        <p className="th-town-change" data-testid="town-change">
          {townChange}
        </p>
      )}
      {locked ? (
        <>
          <p className="th-locked">
            <strong>{s.lockedReason(previous.number, previous.place)}</strong> {s.lockedNote}
          </p>
          <button
            ref={(el) => {
              primaryRef.current = el
            }}
            type="button"
            className="mission-btn mission-btn--primary th-go"
            onClick={() => {
              focusAfterGo.current = true
              onGoTo(previous.locationId)
            }}
          >
            {s.goToPrevious(previous.number)}
          </button>
          <a className="mission-btn mission-btn--quiet th-go-anyway" href={href} onClick={() => sound.play('click')}>
            {s.startAnyway}
          </a>
        </>
      ) : (
        <a
          ref={(el) => {
            primaryRef.current = el
          }}
          className="mission-btn mission-btn--primary th-go"
          href={href}
          onClick={() => sound.play('click')}
        >
          {actionLabel}
        </a>
      )}
      {applications.map((app) => (
        <div key={app.title} className="th-app">
          <p className="th-app-kicker">{s.optionalTitle}</p>
          <p className="th-app-title">{app.title}</p>
          <p className="th-app-status">{app.statusLabel}</p>
          <p className="th-app-brief">{app.brief}</p>
          <p className="th-app-note">{app.note}</p>
          {app.href ? (
            <a className="mission-btn mission-btn--quiet th-app-go" href={app.href}>
              {app.actionLabel}
            </a>
          ) : null}
        </div>
      ))}
    </section>
  )
}
