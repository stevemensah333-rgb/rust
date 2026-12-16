import { forwardRef, useEffect, useRef, useState } from 'react'
import { strings } from '../../content/strings'

interface Props {
  /** Volts, or null while the circuit is open. */
  reading: number | null
}

/** The shown value must move by this much (in hundredths of a volt) before a screen reader hears it. */
const ANNOUNCE_STEP_CENTIVOLTS = 5

/** What a screen reader hears, or null to stay quiet. Only the last announced value counts. */
export function announcement(lastAnnounced: number | null, reading: number | null): string | null {
  if (reading === null) return lastAnnounced === null ? null : strings.bench.announceOpen
  const moved = lastAnnounced === null || Math.abs(Math.round((reading - lastAnnounced) * 100)) >= ANNOUNCE_STEP_CENTIVOLTS
  return moved ? strings.bench.announceReading(reading.toFixed(2)) : null
}

/** A readout to 0.01 V. The jacks are where the wires end; Bench measures them. */
export const Voltmeter = forwardRef<HTMLDivElement, Props & { jackRefs?: [React.Ref<HTMLSpanElement>, React.Ref<HTMLSpanElement>] }>(
  function Voltmeter({ reading, jackRefs }, ref) {
    const last = useRef<number | null>(null)
    const [message, setMessage] = useState('')

    useEffect(() => {
      const say = announcement(last.current, reading)
      if (say === null) return
      last.current = reading
      setMessage(say)
    }, [reading])

    return (
      <div className="voltmeter" ref={ref}>
        <p className="voltmeter-label">{strings.bench.voltmeter}</p>
        <p className="voltmeter-screen">
          <span className="voltmeter-value" data-testid="voltage">
            {reading === null ? strings.bench.noValue : reading.toFixed(2)}
          </span>
          <span className="voltmeter-unit" aria-hidden="true">
            {strings.bench.volts}
          </span>
          {reading === null && <span className="sr-only">{strings.bench.noReading}</span>}
        </p>
        <p className="voltmeter-state">{reading === null ? strings.bench.open : strings.bench.closed}</p>
        <div className="voltmeter-jacks" aria-hidden="true">
          <span className="jack" ref={jackRefs?.[0]} />
          <span className="jack" ref={jackRefs?.[1]} />
        </div>
        <div className="sr-only" role="status" aria-live="polite">
          {message}
        </div>
      </div>
    )
  },
)
