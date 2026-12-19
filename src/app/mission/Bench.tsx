// The lab bench (design §5, §9): a tray of kit metals, a beaker of salt water with two slots, a clip
// on each metal, and a voltmeter. Three ways to build the same circuit: drag, tap-tap, or keyboard.
import { type Dispatch, type ReactNode, type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import masks from '../../assets/rust/masks.json'
import { strings } from '../../content/strings'
import type { MetalId, Mission } from '../../content/types'
import { type BenchAction, type BenchState, benchPair, circuitClosed } from '../../mission/bench'
import { stripLevels } from '../../mission/rust'
import { voltmeterReading } from '../../sim'
import { IsoBlock } from '../../ui/iso/IsoBlock'
import { RustPlate } from '../../ui/rust/RustPlate'
import type { RustMask } from '../../ui/rust/rustStage'
import { DropletMoment } from '../../ui/dropdetail/DropletMoment'
import { KIT, METAL_TONES } from './metalTones'
import { Voltmeter } from './Voltmeter'
import './bench.css'

type Slot = 0 | 1
const MASKS = masks.masks as RustMask[]

/** The strip standing in the water, in iso px before projection. */
const STRIP = { w: 30, d: 12, h: 118 }
const COS = Math.cos(Math.PI / 6)
const SIN = Math.sin(Math.PI / 6)
const PAD = 6 // IsoBlock's padding when outlined

/** The front-left face of a strip as a box and a clip polygon, in the px of IsoBlock's own svg. */
function leftFace({ w, d, h }: typeof STRIP) {
  const minX = -d * COS - PAD
  const minY = -h - PAD
  const pts = [
    [-d * COS, d * SIN - h],
    [(w - d) * COS, (w + d) * SIN - h],
    [(w - d) * COS, (w + d) * SIN],
    [-d * COS, d * SIN],
  ].map(([x, y]) => [x! - minX, y! - minY] as const)
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)]
  const width = Math.max(...xs) - x0
  const height = Math.max(...ys) - y0
  const polygon = `polygon(${pts.map(([x, y]) => `${(x - x0).toFixed(1)}px ${(y - y0).toFixed(1)}px`).join(', ')})`
  return { x: x0, y: y0, width, height, polygon }
}
const FACE = leftFace(STRIP)

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const name = (m: MetalId) => strings.bench.metals[m]

interface Props {
  mission: Mission
  bench: BenchState
  dispatch: Dispatch<BenchAction>
  /** How long the strips have been in the water. The time dial moves it. */
  years: number
  /** The sky behind the bench, when the mission is running. */
  sky?: ReactNode
  /** Controls shown right under the stage (the time dial). */
  controls?: ReactNode
  /** The tutorial step that is pointing at part of the bench, if any. */
  coach?: 'place' | 'clip' | 'dial'
  /** After setup the bench only shows the experiment: no tray, no taking metals out, no clips to toggle. */
  readOnly?: boolean
}

export function Bench({ mission, bench, dispatch, years, sky, controls, coach, readOnly = false }: Props) {
  const closed = circuitClosed(bench)
  const pair = benchPair(bench)
  const [a, b] = pair ?? [null, null]

  // ---- The voltmeter reading: fresh every 600 ms while the circuit is closed ----
  const [live, setLive] = useState<number | null>(null)
  useEffect(() => {
    if (!closed || a === null || b === null) return
    const tick = () => setLive(voltmeterReading(a, b, Math.random))
    tick()
    const id = setInterval(tick, 600)
    return () => {
      clearInterval(id)
      setLive(null) // so an old value never shows when the circuit closes again
    }
  }, [closed, a, b])
  const reading = closed ? live : null

  // ---- Rust on each strip: rate × years, so removing a clip never makes it disappear ----
  const levels = stripLevels({ mission, slots: bench.slots, closed, years })

  // ---- Escape puts down what you are holding ----
  const held = bench.held
  useEffect(() => {
    if (held === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch({ type: 'cancel' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [held, dispatch])

  // ---- Dragging with pointer events (mouse, pen and touch) ----
  const [drag, setDrag] = useState<{ metal: MetalId; x: number; y: number; over: Slot | null } | null>(null)
  const justDragged = useRef(0)
  const slotAt = (x: number, y: number): Slot | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot]')
    return el ? (Number(el.dataset.slot) as Slot) : null
  }
  const onTrayDown = (e: ReactPointerEvent, metal: MetalId) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const [sx, sy] = [e.clientX, e.clientY]
    let started = false
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
    const move = (ev: PointerEvent) => {
      if (!started && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return
      started = true
      setDrag({ metal, x: ev.clientX, y: ev.clientY, over: slotAt(ev.clientX, ev.clientY) })
    }
    const up = (ev: PointerEvent) => {
      stop()
      if (!started) return
      justDragged.current = performance.now() // the click that follows a drag is not a tap
      const slot = slotAt(ev.clientX, ev.clientY)
      if (slot !== null) dispatch({ type: 'place', metal, slot })
      setDrag(null)
    }
    const cancel = () => {
      stop()
      setDrag(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  // ---- Wires: curved paths from each clip to a jack on the voltmeter ----
  const stageRef = useRef<HTMLDivElement>(null)
  const clipRefs = useRef<(HTMLElement | null)[]>([null, null])
  const jackRefs = useRef<(HTMLSpanElement | null)[]>([null, null])
  const meterRef = useRef<HTMLDivElement>(null)
  const [wires, setWires] = useState<(string | null)[]>([null, null])
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const measure = () => {
      const s = stage.getBoundingClientRect()
      const m = meterRef.current?.getBoundingClientRect()
      const centre = (el: Element | null) => {
        const r = el?.getBoundingClientRect()
        return r ? ([r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top] as const) : null
      }
      setWires(
        ([0, 1] as const).map((i) => {
          const from = centre(clipRefs.current[i] ?? null)
          const to = centre(jackRefs.current[i] ?? null)
          if (!bench.clips[i] || !from || !to || !m) return null
          // Jacks on the meter's left edge take the wire from the side; jacks on its bottom edge from below.
          const side = to[0] - (m.left - s.left) < m.width * 0.25
          const c2 = side ? [to[0] - 90, to[1]] : [to[0], to[1] + 70]
          const rise = side ? 50 : 80
          return `M ${from[0]} ${from[1]} C ${from[0]} ${from[1] - rise}, ${c2[0]} ${c2[1]}, ${to[0]} ${to[1]}`
        }),
      )
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [bench.clips, bench.slots])

  const onSlot = (slot: Slot) => {
    if (held !== null) dispatch({ type: 'drop', slot })
    else if (bench.slots[slot] !== null) dispatch({ type: 'remove', slot })
  }

  return (
    <section className="bench" aria-label={strings.bench.title} data-coach={coach} data-readonly={readOnly || undefined}>
      {!readOnly && (
      <div className="bench-tray">
        <h2 className="bench-tray-title">{strings.bench.tray}</h2>
        <ul className="bench-tray-list">
          {KIT.map((m) => (
            <li key={m}>
              <button
                type="button"
                className="metal-btn"
                aria-label={cap(name(m))}
                aria-pressed={held === m}
                data-coach-target={m === 'Fe' ? 'place' : undefined}
                onPointerDown={(e) => onTrayDown(e, m)}
                onClick={() => {
                  if (performance.now() - justDragged.current < 80) return
                  dispatch({ type: 'pick', metal: m })
                }}
              >
                <span aria-hidden="true" className="metal-swatch">
                  <IsoBlock w={14} d={8} h={24} tones={METAL_TONES[m]} title={name(m)} />
                </span>
                <span aria-hidden="true" className="metal-name">
                  {cap(name(m))}
                </span>
                {/* The symbol is drawn from data-symbol, so the button's visible text is just the name its label says. */}
                <span aria-hidden="true" className="metal-symbol" data-symbol={m} />
              </button>
            </li>
          ))}
        </ul>
        <p className="bench-hint" role="status">
          {held ? strings.bench.holding(name(held)) : strings.bench.trayHint}
        </p>
      </div>
      )}

      <div className="bench-stage" ref={stageRef}>
        {sky}
        <Voltmeter reading={reading} ref={meterRef} jackRefs={[(el) => void (jackRefs.current[0] = el), (el) => void (jackRefs.current[1] = el)]} />

        <div className="bench-water">
          <div className="beaker" aria-hidden="true" />
          {([0, 1] as const).map((i) => {
            const metal = bench.slots[i]
            const side = strings.bench.sides[i]
            const level = levels[i]
            const mask = MASKS[i % MASKS.length]!
            const slotInner = (
              <>
            <span className="strip" aria-hidden="true">
              {metal ? (
                <span className="strip-iso">
                  <IsoBlock {...STRIP} tones={METAL_TONES[metal]} outlined title={name(metal)} />
                  {metal === 'Cu' && (
                    <span
                      className="strip-brushed"
                      style={{ left: FACE.x, top: FACE.y, width: FACE.width, height: FACE.height, clipPath: FACE.polygon }}
                    />
                  )}
                  {level > 0 && (
                    <span
                      className="strip-rust"
                      style={{ left: FACE.x, top: FACE.y, width: FACE.width, height: FACE.height, clipPath: FACE.polygon }}
                    >
                      <span
                        className="strip-rust-fit"
                        style={{ width: FACE.width, transform: `scaleY(${(FACE.height / (FACE.width * (mask.height / mask.width))).toFixed(3)})` }}
                      >
                        <RustPlate mask={mask} level={level} title="" width={FACE.width} bare />
                      </span>
                    </span>
                  )}
                </span>
              ) : (
                <span className="strip-ghost" />
              )}
            </span>
            <span className="slot-caption">{metal ? cap(name(metal)) : strings.bench.empty}</span>
            {metal && level > 0 && (
              <span className="sr-only">{strings.bench.rustNote(name(metal), Math.round(level * 100))}</span>
            )}
              </>
            )
            return (
              <div className="slot-col" key={i}>
                {readOnly ? (
                  <span
                    className="clip-btn"
                    ref={(el) => void (clipRefs.current[i] = el)}
                    role="img"
                    data-on
                    aria-label={strings.bench.clipped(i === 0 ? 'left' : 'right')}
                  >
                    <span aria-hidden="true" className="clip-jaws" />
                  </span>
                ) : (
                  <button
                    type="button"
                    className="clip-btn"
                    ref={(el) => void (clipRefs.current[i] = el)}
                    aria-label={strings.bench.clip(i === 0 ? 'left' : 'right')}
                    aria-pressed={bench.clips[i]}
                    data-coach-target={metal === 'Fe' ? 'clip' : undefined}
                    disabled={metal === null}
                    onClick={() => dispatch({ type: bench.clips[i] ? 'unclip' : 'clip', slot: i })}
                  >
                    <span aria-hidden="true" className="clip-jaws" />
                  </button>
                )}
                {readOnly ? (
                  <div className="slot-btn" role="group" data-slot={i} aria-label={strings.bench.slot(side, metal ? name(metal) : null)}>
                  {slotInner}
                  </div>
                ) : (
                  <button
                    type="button"
                    className="slot-btn"
                    data-slot={i}
                    data-over={drag?.over === i || undefined}
                    data-ready={held !== null || undefined}
                    data-coach-target={metal === null ? 'place' : undefined}
                    aria-label={strings.bench.slot(side, metal ? name(metal) : null)}
                    onClick={() => onSlot(i)}
                  >
                  {slotInner}
                  </button>
                )}
              </div>
            )
          })}
          <div className="water-front" aria-hidden="true" />
          <span className="water-label" aria-hidden="true">
            {strings.bench.water}
          </span>
        </div>

        <svg className="bench-wires" aria-hidden="true">
          {wires.map((d, i) =>
            d ? (
              <g key={i} fill="none" strokeLinecap="round">
                <path d={d} stroke="var(--ink)" strokeWidth="9" />
                <path d={d} stroke={i === 0 ? 'var(--paper)' : 'var(--spray)'} strokeWidth="4" />
              </g>
            ) : null,
          )}
        </svg>
      </div>

      {controls && <div className="bench-controls">{controls}</div>}

      <DropletMoment slots={bench.slots} closed={closed} />

      {drag && (
        <div className="drag-ghost" aria-hidden="true" style={{ left: drag.x, top: drag.y }}>
          <IsoBlock w={22} d={10} h={70} tones={METAL_TONES[drag.metal]} outlined title={name(drag.metal)} />
        </div>
      )}
    </section>
  )
}
