// Experiment 3 apparatus controls (V3.1 A08). The fruit cell's three set-up
// choices sit with the bench instead of in a form below it: a rack of sample
// strips, the meter clips and the lead arrangement. Each control dispatches
// the same domain 'setVariable' action the generic set-up panel used, so the
// session, its evidence and completion are unchanged. Nothing here computes
// or shows a reading: the meter only reads after a trial runs (the domain
// records it), and released clips are described as "no reading", never 0 V.
// Native radios and a checkbox keep tap, Tab/arrow keys and screen readers
// working; nothing needs dragging.
import { useId } from 'react'
import { strings } from '../../content/strings'
import type { ApparatusValue, ExperimentAction, ExperimentSessionState } from '../../sim/experiment'
import type { ExperimentDefinition } from '../../content/types'

const t = strings.lab

const SAMPLE_VAR = 'sampleStrip'
const CLIPS_VAR = 'clipsAttached'
const LEADS_VAR = 'leadOrientation'

/** Element symbols for the rack tiles. Glass is not a metal and shows none. */
const SYMBOL: Readonly<Record<string, string>> = { Mg: 'Mg', Al: 'Al', Zn: 'Zn', Fe: 'Fe', Sn: 'Sn', Pb: 'Pb', Cu: 'Cu' }

interface Props {
  def: ExperimentDefinition
  state: ExperimentSessionState
  dispatch: (action: ExperimentAction) => boolean
  /** The frame's display label for one option value (shared with the evidence tables). */
  optionLabel: (varId: string, value: ApparatusValue) => string
}

export function FruitCellControls({ def, state, dispatch, optionLabel }: Props) {
  const uid = useId().replace(/:/g, '')
  const sampleVar = def.variables.find((v) => v.id === SAMPLE_VAR)
  const clipsVar = def.variables.find((v) => v.id === CLIPS_VAR)
  const leadsVar = def.variables.find((v) => v.id === LEADS_VAR)
  if (!sampleVar || !clipsVar || !leadsVar) return null
  const sample = state.apparatus[SAMPLE_VAR]
  const clips = state.apparatus[CLIPS_VAR] === true
  const leads = state.apparatus[LEADS_VAR]
  const set = (id: string, value: ApparatusValue | null) => dispatch({ type: 'setVariable', id, value })

  return (
    <div className="labframe-fruit-controls" data-testid="fruit-cell-controls">
      <fieldset className="labframe-var labframe-fruit-rack">
        <legend>{sampleVar.label}</legend>
        <p className="labframe-var-note">{t.fruitRackNote}</p>
        <div className="labframe-fruit-strips">
          {(sampleVar.options ?? []).map((opt) => (
            <label key={opt} className="labframe-fruit-strip" data-strip={opt}>
              <input type="radio" name={`${uid}-strip`} value={opt} checked={sample === opt} onChange={() => set(SAMPLE_VAR, opt)} />
              <span className="labframe-fruit-symbol" aria-hidden="true" data-glass={opt === 'glass' || undefined}>
                {SYMBOL[opt] ?? ''}
              </span>
              <span className="labframe-fruit-name">{optionLabel(SAMPLE_VAR, opt)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="labframe-var labframe-fruit-meter">
        <legend>{t.fruitMeterTitle}</legend>
        <label className="labframe-fruit-clips" data-on={clips || undefined}>
          <input type="checkbox" checked={clips} onChange={(e) => set(CLIPS_VAR, e.target.checked)} />
          <span>{clipsVar.label}</span>
        </label>
        <p className="labframe-var-note" aria-live="polite">
          {clips ? t.fruitClipsOn : t.fruitClipsOff}
        </p>
      </fieldset>

      <fieldset className="labframe-var labframe-fruit-leads">
        <legend>{leadsVar.label}</legend>
        <p className="labframe-var-note">{t.fruitLeadsNote}</p>
        <div className="labframe-fruit-lead-options">
          {(leadsVar.options ?? []).map((opt) => (
            <label key={opt} className="labframe-fruit-lead" data-leads={opt}>
              <input type="radio" name={`${uid}-leads`} value={opt} checked={leads === opt} onChange={() => set(LEADS_VAR, opt)} />
              <span className="labframe-fruit-lead-clips" aria-hidden="true">
                <span className={`labframe-fruit-clip labframe-fruit-clip--${opt === 'reversed' ? 'red' : 'black'}`} />
                <span className="labframe-fruit-clip-on">{t.fruitClipOnSample}</span>
                <span className={`labframe-fruit-clip labframe-fruit-clip--${opt === 'reversed' ? 'black' : 'red'}`} />
                <span className="labframe-fruit-clip-on">{t.fruitClipOnCopper}</span>
              </span>
              <span className="labframe-fruit-name">{optionLabel(LEADS_VAR, opt)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
