// The bench's functional controls as plain accessible HTML — the inventory, the two
// beaker slots, the clip wires and the voltmeter observation. Both presentations
// (3D and flat) render this same control set over the same model, and picking an
// item then a target works identically with mouse, touch or keyboard: no dragging
// is ever required. The reading text and status wording mirror the mission bench
// (strings.bench), so the two benches speak the same language.
import { useEffect, useRef, useState } from 'react'
import { strings } from '../../content/strings'
import { circuitClosed } from '../../mission/bench'
import {
  INVENTORY, METAL_HEX, itemLabel, itemVisualState, metalName, sideName, sideWord, slotOfMetal,
  type BenchItemId, type BenchSlotId,
} from './benchModel'
import type { LabBenchApi } from './useLabBench'

/** Announce a new reading only once it has moved by this much (mirrors Voltmeter.tsx). */
const ANNOUNCE_STEP_CENTIVOLTS = 5

function Swatch({ id }: { id: BenchItemId }) {
  if (id === 'battery') return <span className="labbench-swatch labbench-swatch-battery" aria-hidden="true" />
  if (id === 'coated') return <span className="labbench-swatch labbench-swatch-coated" aria-hidden="true" />
  return <span className="labbench-swatch" style={{ background: METAL_HEX[id].mid }} aria-hidden="true" />
}

export function BenchControls({ bench }: { bench: LabBenchApi }) {
  const { state, dispatch, inspectId, pickMetal, inspect, reading, reset } = bench
  const closed = circuitClosed(state)

  // The voltmeter announcement, throttled like the mission bench's.
  const [voltsText, setVoltsText] = useState('')
  const lastReading = useRef<number | null>(null)
  useEffect(() => {
    const last = lastReading.current
    if (reading === null) {
      if (last !== null) setVoltsText(strings.bench.announceOpen)
    } else if (last === null || Math.abs(Math.round((reading - last) * 100)) >= ANNOUNCE_STEP_CENTIVOLTS) {
      setVoltsText(strings.bench.announceReading(reading.toFixed(2)))
    }
    lastReading.current = reading
  }, [reading])

  const inspectDesc =
    inspectId === 'battery' ? strings.labbench.batteryDesc : inspectId === 'coated' ? strings.labbench.coatedDesc : null
  const statusText = inspectDesc ?? (state.held !== null ? strings.bench.holding(metalName(state.held)) : voltsText)

  const onItem = (id: BenchItemId) => {
    if (id === 'battery' || id === 'coated') {
      inspect(id)
      return
    }
    const slot = slotOfMetal(state, id)
    if (slot !== null) {
      dispatch({ type: 'remove', slot })
      return
    }
    pickMetal(id)
  }

  const onSlot = (slot: BenchSlotId) => {
    if (state.held !== null) dispatch({ type: 'drop', slot })
    else if (state.slots[slot] !== null) dispatch({ type: 'remove', slot })
  }

  return (
    <div className="labbench-controls">
      <div className="labbench-group">
        <h3 className="labbench-group-title">{strings.labbench.inventory}</h3>
        <ul className="labbench-inventory">
          {INVENTORY.map((item) => {
            const visual = itemVisualState(state, inspectId, item.id)
            const metalId = item.kind === 'metal' ? item.id : null
            const placedSlot = metalId !== null ? slotOfMetal(state, metalId) : null
            const label =
              placedSlot !== null && metalId !== null
                ? `${metalName(metalId)}. ${strings.labbench.inBeaker(sideName(placedSlot))}`
                : itemLabel(item.id)
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`labbench-item is-${visual}`}
                  aria-label={label}
                  aria-pressed={visual === 'selected' || visual === 'inspecting' ? true : undefined}
                  aria-disabled={visual === 'placed' ? 'true' : undefined}
                  onClick={() => onItem(item.id)}
                >
                  <Swatch id={item.id} />
                  <span className="labbench-item-name">{itemLabel(item.id)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="labbench-group">
        <h3 className="labbench-group-title">{strings.labbench.leftBeaker} / {strings.labbench.rightBeaker}</h3>
        <div className="labbench-slots">
          {([0, 1] as const).map((slot) => {
            const metal = state.slots[slot]
            const filled = metal !== null
            const canDrop = state.held !== null
            return (
              <div key={slot} className="labbench-slot-wrap">
                <button
                  type="button"
                  className={`labbench-slot${filled ? ' is-filled' : ''}`}
                  aria-label={strings.bench.slot(sideName(slot), filled ? metalName(metal) : null)}
                  aria-disabled={!filled && !canDrop ? 'true' : undefined}
                  onClick={() => onSlot(slot)}
                >
                  {filled && <Swatch id={metal} />}
                  <span>{slot === 0 ? strings.labbench.leftBeaker : strings.labbench.rightBeaker}</span>
                  <span className="labbench-slot-metal">{filled ? metalName(metal) : strings.bench.empty}</span>
                </button>
                <button
                  type="button"
                  className="labbench-clip"
                  aria-label={state.clips[slot] ? strings.bench.clipped(sideWord(slot)) : strings.bench.clip(sideWord(slot))}
                  aria-pressed={state.clips[slot] ? true : undefined}
                  aria-disabled={!filled ? 'true' : undefined}
                  onClick={() => dispatch({ type: state.clips[slot] ? 'unclip' : 'clip', slot })}
                >
                  {state.clips[slot] ? strings.bench.clipped(sideWord(slot)) : strings.bench.clip(sideWord(slot))}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      <div className="labbench-group labbench-observe">
        <h3 className="labbench-group-title">{strings.bench.voltmeter}</h3>
        <p className="labbench-reading">
          <span className="labbench-reading-value">{reading === null ? strings.bench.noValue : reading.toFixed(2)}</span>{' '}
          <span>{strings.bench.volts}</span>
          {reading === null && <span className="sr-only">{strings.bench.noReading}</span>}
        </p>
        <p className={`labbench-circuit${closed ? ' is-closed' : ''}`}>{closed ? strings.bench.closed : strings.bench.open}</p>
        <p className="labbench-status" role="status">
          {statusText}
        </p>
        <button type="button" className="labbench-reset" onClick={reset}>
          {strings.reset.button}
        </button>
      </div>

      <p className="labbench-hint">{strings.labbench.hint}</p>
    </div>
  )
}
