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
// How the map draws is decided per device (src/town/renderMode.ts): 3D on a
// capable desktop or laptop, light 3D where it is offered but modest, and the
// illustrated map on portrait phones, without WebGL, or when 3D measured slow.
// The learner's own choice is remembered.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type RefObject } from 'react'
import { CubeIcon } from '@phosphor-icons/react/dist/csr/Cube'
import { MapTrifoldIcon } from '@phosphor-icons/react/dist/csr/MapTrifold'
import { strings } from '../../content/strings'
import type { InvestigationLocationId } from '../../content/investigations'
import { sound } from '../../audio/sound'
import { afterMeasure, decideRender, type TownRender } from '../../town/renderMode'
import { hubModel, initialSelection, type HubLocation, type HubModel } from '../../town/hub'
import { readSelected, writeSelected } from '../town/townSelection'
import { viewportKind, type ViewportKind } from '../../town/viewport'
import { IllustratedMap } from '../../ui/townmap/IllustratedMap'
import { readDeviceSignals, readMarkedSlow, readTownPreference, writeMarkedSlow, writeTownPreference } from '../town/deviceSignals'
import { deviceWideDefaults } from '../../ui/render/quality'
import { endingText } from '../../content/ending'
import { endingHref, routeHref } from '../router'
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

type HubState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; model: HubModel }

/** The learner's real hub model (explore scope). A failed load shows no progress at all, never a guess. */
function useHubModel(storage: ReturnType<typeof useStorageState>): HubState {
  const [state, setState] = useState<HubState>({ status: 'loading' })
  useEffect(() => {
    if (storage === 'pending') return
    let live = true
    import('../../data/tasks')
      .then((data) => data.loadTaskProjection('explore'))
      .then((projection) => hubModel(projection))
      .then((model) => live && setState({ status: 'ready', model }))
      .catch(() => live && setState({ status: 'failed' }))
    return () => {
      live = false
    }
  }, [storage])
  return state
}

export function TownScreen({ storage }: { storage: ReturnType<typeof useStorageState> }) {
  const hub = useHubModel(storage)
  const model = hub.status === 'ready' ? hub.model : null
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

  // ?restored= belonged to the old town's restore animation; drop it quietly.
  useEffect(() => {
    if (window.location.hash.includes('?')) history.replaceState(null, '', routeHref('explore'))
  }, [])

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
            />
          </Suspense>
        ) : (
          <IllustratedMap locations={model.locations} selectedId={selected?.locationId ?? null} onSelect={onPinSelect} label={s.mapLabel} />
        )}
        {decision.offer3d && kind === 'full' && modeSwitch}
        {showDiorama && decision.lite && <p className="th-lite-note">{s.lite3d}</p>}
        {!showDiorama && model !== null && <p className="th-map-hint" aria-hidden="true">{s.mapHint}</p>}
      </div>

      <div className="th-panel">
        <header className="th-head">
          <h1 tabIndex={-1}>{strings.town.title}</h1>
          {model && <Progress done={model.official.completed} total={model.official.total} />}
          {allDone && <a className="mission-btn mission-btn--quiet th-ending" href={endingHref()}>{endingText.play}</a>}
        </header>

        {decision.offer3d && kind !== 'full' && modeSwitch}

        {selected && <SelectedPlace location={selected} />}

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
                      {t.status[loc.status]}
                      {loc.isObjective && <span className="th-row-next">{s.objective}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <a className="th-all" href={routeHref('tasks')}>
              {s.allTasks}
            </a>
            {!allDone && <p className="th-ending">{endingText.locked}</p>}
          </section>
        )}
        {hub.status === 'failed' && (
          <a className="th-all" href={routeHref('tasks')}>
            {s.allTasks}
          </a>
        )}
      </div>

      <p role="status" className="th-status">
        {message}
      </p>
    </main>
  )
}

/** Genuine progress: one segment per official investigation, filled only by canonical completion. */
function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div className="th-progress">
      <p>{t.officialProgress(done, total)}</p>
      <div className="th-progress-bar" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} data-filled={i < done || undefined} />
        ))}
      </div>
    </div>
  )
}

/** The selected place: where it is, what it asks, how far the learner got, and its one action. */
function SelectedPlace({ location }: { location: HubLocation }) {
  const { place, title, contextTitle, question, status, statusLabel, next, actionLabel, href, isObjective, applications } = location
  return (
    <section className="th-selected" aria-labelledby="th-selected-title" data-status={status} data-location={location.locationId}>
      <h2 className="sr-only">{s.selectedTitle}</h2>
      <p className="th-selected-place">
        {place}
        {isObjective && <span className="th-selected-next">{s.objective}</span>}
      </p>
      <h3 id="th-selected-title" className="th-selected-title">
        {contextTitle ?? title}
      </h3>
      {contextTitle && <p className="th-selected-official">{title}</p>}
      <p className="th-selected-question">{question}</p>
      <p className="th-selected-status" data-status={status}>
        <span>{status === 'done' ? s.statusDone : statusLabel}</span>
        {next && <span className="th-selected-step">{next}</span>}
      </p>
      <a className="mission-btn mission-btn--primary th-go" href={href} onClick={() => sound.play('click')}>
        {actionLabel}
      </a>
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
