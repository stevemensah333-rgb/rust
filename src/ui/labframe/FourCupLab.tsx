// Experiment 1's main bench: mix four cups, predict once, then move one clock
// and compare the cups side by side. Looks come from the domain through
// compareModel; nothing is recorded until the learner saves the comparison.
import { useEffect, useId, useRef } from 'react'
import type { ExperimentDefinition } from '../../content/types'
import { compareText as c, guideCups, lookCues, reagents, type ReagentId } from '../../content/exp1Compare'
import { strings } from '../../content/strings'
import { observationValueText } from './format'
import { codeAt, firstGuideLookMinutes, missingNotes, mixOf, readyMedia, type Cup, type CompareNotes } from './compareModel'
import { WoolVessel } from './SteelWoolBench'
import { steelWoolTraits, type SteelWoolMedium } from './steelWoolView'
import './fourCup.css'

export interface CompareState {
  step: 'mix' | 'predict' | 'watch'
  cups: readonly Cup[]
  reagent: ReagentId
  choiceId: string | null
  lookIndex: number
  /** Furthest look reached; earlier looks can be revisited to compare. */
  reached: number
  notes: CompareNotes
}

export const initialCompare: CompareState = {
  step: 'mix',
  cups: [[], [], [], []],
  reagent: 'water',
  choiceId: null,
  lookIndex: 0,
  reached: 0,
  notes: {},
}

const key = (profileId: string) => `rc-exp1-compare:${profileId}`

/** An unfinished comparison survives a reload of this tab. It is not evidence until it is saved. */
export function storeCompare(profileId: string, value: CompareState): void {
  try {
    if (value === initialCompare) sessionStorage.removeItem(key(profileId))
    else sessionStorage.setItem(key(profileId), JSON.stringify(value))
  } catch {
    // Storage blocked: the comparison still works until the page closes.
  }
}

export function loadCompare(profileId: string, lookCount: number): CompareState {
  try {
    const raw = JSON.parse(sessionStorage.getItem(key(profileId)) ?? 'null') as CompareState | null
    const isLook = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < lookCount
    const ok =
      raw !== null &&
      ['mix', 'predict', 'watch'].includes(raw.step) &&
      Array.isArray(raw.cups) &&
      raw.cups.length === 4 &&
      raw.cups.every((cup) => Array.isArray(cup) && cup.every((r) => reagents.some((x) => x.id === r))) &&
      reagents.some((r) => r.id === raw.reagent) &&
      (raw.choiceId === null || typeof raw.choiceId === 'string') &&
      isLook(raw.lookIndex) &&
      isLook(raw.reached) &&
      typeof raw.notes === 'object' &&
      raw.notes !== null &&
      Object.values(raw.notes).every((row) => Array.isArray(row) && row.length === 4 && row.every((n) => n === null || typeof n === 'string')) &&
      (raw.step === 'mix' || readyMedia(raw.cups) !== null)
    return ok ? raw : initialCompare
  } catch {
    return initialCompare
  }
}

export function FourCupLab({
  def,
  value,
  onChange,
  onSave,
  say,
}: {
  def: ExperimentDefinition
  value: CompareState
  onChange: (next: CompareState) => void
  onSave: (media: SteelWoolMedium[], choiceId: string, notes: CompareNotes, lastMinutes: number) => void
  say: (text: string) => void
}) {
  const uid = useId().replace(/:/g, '')
  const { step, cups, reagent, choiceId, lookIndex, reached, notes } = value
  const set = (patch: Partial<CompareState>) => onChange({ ...value, ...patch })
  // Changing step replaces the buttons, so move keyboard focus to the new heading.
  const headRef = useRef<HTMLHeadingElement>(null)
  const lastStep = useRef(step)
  useEffect(() => {
    if (lastStep.current === step) return
    lastStep.current = step
    headRef.current?.focus()
  }, [step])
  const looks = def.looks ?? []
  const look = looks[lookIndex]!
  const mixes = cups.map(mixOf)
  const media = readyMedia(cups)
  const readyCount = new Set(mixes.flatMap((m) => (m.kind === 'medium' ? [m.medium] : []))).size
  const picked = reagents.find((r) => r.id === reagent)!
  const liquid = (m: SteelWoolMedium) => (strings.lab.options as Record<string, string>)[m] ?? m
  const noteRow = notes[look.id] ?? [null, null, null, null]
  const notesDone = (i: number) => looks[i]?.noReference !== true || (notes[looks[i]!.id] ?? []).filter((n) => n !== null).length === 4

  const lastMinutes = looks[reached]!.minutes
  const canSave = lastMinutes >= firstGuideLookMinutes(def)
  // A note cleared on an earlier look blocks the save: show the learner where.
  const save = (m: SteelWoolMedium[], choice: string) => {
    const gap = missingNotes(def, notes, lastMinutes)[0]
    if (!gap) return onSave(m, choice, notes, lastMinutes)
    const at = looks.findIndex((l) => l.id === gap.lookId)
    set({ lookIndex: at })
    say(c.stillNeedsNote(gap.cup + 1, looks[at]!.label))
  }
  const toggle = (cup: number, id: ReagentId) => {
    const has = cups[cup]!.includes(id)
    set({ cups: cups.map((x, i) => (i !== cup ? x : has ? x.filter((r) => r !== id) : [...x, id])) })
  }
  const setNote = (cup: number, text: string | null) =>
    set({ notes: { ...notes, [look.id]: noteRow.map((n, i) => (i === cup ? text : n)) } })
  const goTo = (i: number) => {
    if (i > reached && !notesDone(reached)) return say(c.notesNeeded)
    set({ lookIndex: i, reached: Math.max(reached, i) })
    say(strings.lab.lookNow(looks[i]!.label))
  }

  const mixStatus = (i: number): string => {
    const m = mixes[i]!
    if (m.kind === 'empty') return c.cupEmpty
    if (m.kind === 'dry') return c.cupDry
    if (m.kind === 'not-guide') return c.cupNotGuide
    const twin = mixes.findIndex((o, j) => j < i && o.kind === 'medium' && o.medium === m.medium)
    return twin >= 0 ? c.cupRepeat(twin + 1) : c.cupReady
  }

  const cupCard = (cup: Cup, i: number) => {
    const m = mixes[i]!
    const medium = m.kind === 'medium' ? m.medium : null
    const code = step === 'watch' && medium ? codeAt(def, medium, look.minutes) : undefined
    const wet = cup.includes('water') || cup.includes('peroxide')
    const vessel = <WoolVessel traits={steelWoolTraits(code)} filled={wet} />
    const cue = code !== undefined && look.id === 'fifteen-twenty' && medium ? lookCues[medium] : undefined
    return (
      <li key={i} className="fourcup-cup" data-cup={i + 1} data-code={code ?? 'none'}>
        <p className="fourcup-cup-title">{c.cup(i + 1)}</p>
        {step === 'mix' ? (
          <button
            type="button"
            className="fourcup-pour"
            aria-label={c.pour(i + 1, picked.name, cup.includes(reagent))}
            onClick={() => toggle(i, reagent)}
          >
            {vessel}
          </button>
        ) : (
          <div className="fourcup-pour">{vessel}</div>
        )}
        <p className="labframe-exp1-name">{medium ? liquid(medium) : mixStatus(i)}</p>
        {step === 'mix' && (
          <>
            {medium && <p className="labframe-exp1-status">{mixStatus(i)}</p>}
            <div className="fourcup-chips" role="group" aria-label={c.cup(i + 1)}>
              {reagents.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="fourcup-chip"
                  aria-pressed={cup.includes(r.id)}
                  aria-label={`${r.formula} ${r.name}`}
                  onClick={() => toggle(i, r.id)}
                >
                  {r.formula}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 'watch' && code !== undefined && (
          <>
            <p className="fourcup-look">{observationValueText(code)}</p>
            {cue && <p className="fourcup-cue">{cue}</p>}
          </>
        )}
        {step === 'watch' && look.noReference && (
          <label className="fourcup-note">
            <span className="rc-visually-hidden">{c.noteLabel(i + 1, look.label)}</span>
            <textarea
              rows={2}
              maxLength={200}
              value={noteRow[i] ?? ''}
              placeholder={noteRow[i] === '' ? c.notedAsUnknown : c.notePlaceholder}
              onChange={(e) => setNote(i, e.target.value.trim() === '' ? null : e.target.value)}
            />
          </label>
        )}
      </li>
    )
  }

  return (
    <div className="fourcup" data-step={step}>
      <section className="labframe-bench fourcup-bench" aria-labelledby={`${uid}-bench`}>
        <div className="fourcup-head">
          <div>
            <h2 id={`${uid}-bench`} ref={step === 'predict' ? undefined : headRef} tabIndex={-1}>{step === 'watch' ? c.watchTitle : c.mixTitle}</h2>
            <p className="labframe-panel-hint">{step === 'watch' ? strings.lab.lookNow(look.label) : c.mixHint}</p>
          </div>
          {step === 'mix' && (
            <div className="fourcup-actions">
              <button type="button" className="labframe-step" onClick={() => set({ cups: guideCups })}>
                {c.quickFill}
              </button>
              <button type="button" className="labframe-step" onClick={() => set({ cups: initialCompare.cups })}>
                {c.empty}
              </button>
            </div>
          )}
        </div>

        {step === 'mix' && (
          <div className="fourcup-shelf" role="group" aria-label={c.mixTitle}>
            {reagents.map((r) => (
              <button
                key={r.id}
                type="button"
                className="fourcup-reagent"
                aria-pressed={reagent === r.id}
                onClick={() => set({ reagent: r.id })}
              >
                <strong>{r.formula}</strong>
                <span>
                  {r.name}
                  <small>{r.note}</small>
                </span>
              </button>
            ))}
          </div>
        )}

        {step === 'watch' && (
          <ol className="fourcup-clock" aria-label={c.clock}>
            {looks.map((l, i) => (
              <li key={l.id}>
                <button
                  type="button"
                  aria-current={i === lookIndex ? 'step' : undefined}
                  className={i <= reached ? 'is-reached' : undefined}
                  disabled={i > reached + 1}
                  onClick={() => goTo(i)}
                >
                  {l.label}
                </button>
              </li>
            ))}
          </ol>
        )}

        <ol className="fourcup-grid">{cups.map(cupCard)}</ol>

        {step === 'watch' && look.noReference && (
          <div className="fourcup-noref">
            <p>{c.noReference}</p>
            <button
              type="button"
              className="labframe-step"
              onClick={() => set({ notes: { ...notes, [look.id]: noteRow.map((n) => n ?? '') } })}
            >
              {c.couldNotTell}
            </button>
          </div>
        )}

        {step === 'watch' && (
          <div className="fourcup-actions">
            {reached < looks.length - 1 && (
              <button
                type="button"
                className={looks[reached + 1]!.optional ? 'labframe-step' : 'labframe-primary'}
                onClick={() => goTo(reached + 1)}
              >
                {strings.lab.lookAdvance(looks[reached + 1]!.label)}
              </button>
            )}
            {canSave && media && choiceId && (
              <button type="button" className="labframe-primary" onClick={() => save(media, choiceId)}>
                {c.save}
              </button>
            )}
          </div>
        )}
        {step === 'mix' && <p className="labframe-exp1-note">{c.virtual}</p>}
      </section>

      {step === 'watch' && canSave && media && (
        <section className="labframe-panel" aria-labelledby={`${uid}-table`}>
          <h2 id={`${uid}-table`}>{c.tableTitle}</h2>
          <div className="fourcup-table-wrap" tabIndex={0} role="region" aria-labelledby={`${uid}-table`}>
            <table className="labframe-table">
              <thead>
                <tr>
                  <th scope="col">{c.tableCup}</th>
                  {looks.map((l) => (
                    <th key={l.id} scope="col">
                      {l.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {media.map((m, i) => (
                  <tr key={m}>
                    <th scope="row">
                      {i + 1}. {liquid(m)}
                    </th>
                    {looks.map((l, j) => (
                      <td key={l.id}>
                        {j > reached
                          ? c.notYet
                          : l.noReference
                            ? notes[l.id]?.[i] || c.notedAsUnknown
                            : observationValueText(codeAt(def, m, l.minutes) ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {step === 'mix' && (
        <section className="labframe-panel fourcup-next">
          <p className="labframe-needed" role="status">
            {c.needFour(readyCount)}
          </p>
          <button
            type="button"
            className="labframe-primary"
            onClick={() => (media ? set({ step: 'predict' }) : say(c.needFour(readyCount)))}
          >
            {c.toPredict}
          </button>
        </section>
      )}

      {step === 'predict' && (
        <section className="labframe-panel" aria-labelledby={`${uid}-predict`}>
          <h2 id={`${uid}-predict`} ref={headRef} tabIndex={-1}>{c.predictTitle}</h2>
          <fieldset className="labframe-var">
            <legend>{def.prediction.prompt}</legend>
            <div className="labframe-options">
              {def.prediction.choices.map((o) => (
                <label key={o.id} className="labframe-option">
                  <input
                    type="radio"
                    name={`${uid}-prediction`}
                    checked={choiceId === o.id}
                    onChange={() => set({ choiceId: o.id })}
                  />{' '}
                  {o.text}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="fourcup-actions">
            <button
              type="button"
              className="labframe-primary"
              onClick={() => (choiceId ? set({ step: 'watch' }) : say(strings.lab.predictFirst))}
            >
              {c.start}
            </button>
            <button type="button" className="labframe-step" onClick={() => set({ step: 'mix' })}>
              {c.back}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
