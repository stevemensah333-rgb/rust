// Experiment 1's main bench: mix four cups, predict once, then move one clock
// and compare the cups side by side. Looks come from the domain through
// compareModel; nothing is recorded until the learner saves the comparison.
//
// Three kinds of information stay visibly apart: the bench drawing (the
// domain's picture of the guide's example), the guide example text (cKit
// teacher guide), and the learner's own notes. The prediction is shown on
// its own, never inside a cup or the table.
import { useEffect, useId, useRef, useState } from 'react'
import type { ExperimentDefinition } from '../../content/types'
import { compareText as c, cupRole, fairTest, guideCups, lookCues, reagents, type ReagentId } from '../../content/exp1Compare'
import { strings } from '../../content/strings'
import { observationValueText } from './format'
import {
  codeAt,
  compareDoNow,
  canReveal,
  cupExampleOpen,
  firstGuideLookMinutes,
  looksForNote,
  missingNotes,
  noteBeforeExample,
  noteLockedByReveal,
  unrevealed,
  mixOf,
  readyMedia,
  type Cup,
  type CompareNotes,
  type CompareRevealed,
} from './compareModel'
import { WoolVessel } from './SteelWoolBench'
import { unsavedCompareKey } from '../../data/unsavedWork'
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
  /** Cups whose 15–20-minute guide example was shown; that locks the cup's note there. */
  revealed: CompareRevealed
}

export const initialCompare: CompareState = {
  step: 'mix',
  cups: [[], [], [], []],
  reagent: 'water',
  choiceId: null,
  lookIndex: 0,
  reached: 0,
  notes: {},
  revealed: {},
}

const key = unsavedCompareKey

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
    const raw = JSON.parse(sessionStorage.getItem(key(profileId)) ?? 'null') as (Omit<CompareState, 'revealed'> & { revealed?: CompareRevealed }) | null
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
      (raw.step === 'mix' || readyMedia(raw.cups) !== null) &&
      // Absent in a comparison kept before the reveal step existed: nothing shown yet.
      (raw.revealed === undefined ||
        (typeof raw.revealed === 'object' &&
          raw.revealed !== null &&
          Object.values(raw.revealed).every((row) => Array.isArray(row) && row.length === 4 && row.every((b) => typeof b === 'boolean'))))
    return ok && raw ? { ...raw, revealed: raw.revealed ?? {} } : initialCompare
  } catch {
    return initialCompare
  }
}

/** The "what to do now" line for the strip above the bench, from the same state the bench shows. */
export function compareStripText(def: ExperimentDefinition, value: CompareState): string {
  const now = compareDoNow(def, value.step, value.reached, value.notes, value.revealed)
  const label = (id: string) => def.looks?.find((l) => l.id === id)?.label ?? id
  switch (now.kind) {
    case 'mix':
      return c.doNow.mix
    case 'predict':
      return c.doNow.predict
    case 'note':
      return c.doNow.note(label(now.lookId))
    case 'reveal':
      return c.doNow.reveal
    case 'move':
      return c.doNow.move(label(now.lookId))
    case 'save':
      return c.doNow.save
  }
}

const liquid = (m: SteelWoolMedium) => (strings.lab.options as Record<string, string>)[m] ?? m
/** Contents in formula form, the liquid first and salt last (H₂O₂ + NaCl). */
const formulas = (cup: Cup) =>
  reagents
    .filter((r) => cup.includes(r.id))
    .sort((a, b) => Number(a.id === 'salt') - Number(b.id === 'salt'))
    .map((r) => r.formula)
    .join(' + ')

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
  onSave: (media: SteelWoolMedium[], choiceId: string, notes: CompareNotes, lastMinutes: number, revealed: CompareRevealed) => void
  say: (text: string) => void
}) {
  const uid = useId().replace(/:/g, '')
  const { step, cups, reagent, choiceId, lookIndex, reached, notes, revealed } = value
  const set = (patch: Partial<CompareState>) => onChange({ ...value, ...patch })
  // Which cup is open for a closer look. Display only: not saved anywhere.
  const [closer, setCloser] = useState<number | null>(null)
  // Opening a close-up moves focus to it; closing returns focus to the cup's button.
  const closerHeadRef = useRef<HTMLHeadingElement>(null)
  const closerButtons = useRef<(HTMLButtonElement | null)[]>([])
  const openedCloser = useRef(false)
  useEffect(() => {
    if (closer !== null && openedCloser.current) closerHeadRef.current?.focus()
    openedCloser.current = false
  }, [closer])
  const openCloser = (i: number) => {
    openedCloser.current = closer !== i
    setCloser(closer === i ? null : i)
  }
  const closeCloser = () => {
    const back = closer
    setCloser(null)
    if (back !== null) closerButtons.current[back]?.focus()
  }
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
  const noteRow = notes[look.id] ?? [null, null, null, null]
  // Time only moves forward: once the clock has passed a look, its notes are read-only (as on the one-cup bench).
  const pastLook = lookIndex < reached
  // Looks where every cup needs the learner's own note: initial, 5 minutes and 15–20 minutes (rules version 2).
  const noteHere = looksForNote(def, look.id)
  const notesDone = (i: number) => !looksForNote(def, looks[i]!.id) || (notes[looks[i]!.id] ?? []).filter((n) => n !== null).length === 4
  const prediction = def.prediction.choices.find((o) => o.id === choiceId)

  const lastMinutes = looks[reached]!.minutes
  const canSave = lastMinutes >= firstGuideLookMinutes(def)
  // A note cleared on an earlier look blocks the save: show the learner where.
  // A cup whose 15–20-minute guide example was not shown yet blocks the save too: the saved note must be the locked one.
  const save = (m: SteelWoolMedium[], choice: string) => {
    const gap = missingNotes(def, notes, lastMinutes)[0]
    const hidden = unrevealed(def, notes, revealed, lastMinutes)[0]
    if (!gap && !hidden) return onSave(m, choice, notes, lastMinutes, revealed)
    const at = looks.findIndex((l) => l.id === (gap ?? hidden)!.lookId)
    set({ lookIndex: at })
    say(gap ? c.stillNeedsNote(gap.cup + 1, looks[at]!.label) : c.stillNeedsReveal(hidden!.cup + 1))
  }
  const toggle = (cup: number, id: ReagentId) => {
    const has = cups[cup]!.includes(id)
    set({ cups: cups.map((x, i) => (i !== cup ? x : has ? x.filter((r) => r !== id) : [...x, id])) })
  }
  const lockedByReveal = (cup: number) => noteLockedByReveal(def, revealed, look.id, cup)
  const setNote = (cup: number, text: string | null) => {
    if (pastLook || lockedByReveal(cup)) return
    set({ notes: { ...notes, [look.id]: noteRow.map((n, i) => (i === cup ? text : n)) } })
  }
  // "Show the guide example": only after the cup's note (or "could not tell"); it locks that note.
  const guideRefs = useRef<(HTMLDivElement | null)[]>([])
  const revealedCup = useRef<number | null>(null)
  useEffect(() => {
    if (revealedCup.current === null) return
    guideRefs.current[revealedCup.current]?.focus()
    revealedCup.current = null
  }, [revealed])
  const reveal = (cup: number) => {
    if (pastLook || !canReveal(def, notes, revealed, look.id, cup)) return say(c.revealNeedsNote(cup + 1))
    const row = revealed[look.id] ?? [false, false, false, false]
    revealedCup.current = cup
    set({ revealed: { ...revealed, [look.id]: row.map((b, i) => (i === cup ? true : b)) } })
  }
  const goTo = (i: number) => {
    if (i > reached && !notesDone(reached)) return say(c.notesNeeded)
    if (i > reached && unrevealed(def, notes, revealed, looks[reached]!.minutes).length > 0) return say(c.revealsNeeded)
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

  /**
   * One look for one cup, each part labelled by where it comes from: the
   * learner's note, the guide example, or both (15–20 minutes: the note comes
   * first, and the guide example stays hidden until it is in).
   */
  const lookRecord = (medium: SteelWoolMedium, cup: number, j: number): { source: string | null; text: string }[] => {
    const l = looks[j]!
    if (j > reached) return [{ source: null, text: c.notYet }]
    const parts: { source: string | null; text: string }[] = []
    if (looksForNote(def, l.id)) {
      const note = notes[l.id]?.[cup]
      parts.push({ source: c.yourNote, text: typeof note === 'string' ? note || c.notedAsUnknown : c.notYet })
    }
    if (!l.noReference) {
      parts.push({
        source: c.guideExample,
        text: cupExampleOpen(def, notes, revealed, l.id, cup) ? observationValueText(codeAt(def, medium, l.minutes) ?? '') : c.exampleAfterNote,
      })
    }
    return parts
  }
  const recordText = (parts: { source: string | null; text: string }[]) =>
    parts.map((p) => (p.source && parts.length > 1 ? `${p.source}: ${p.text}` : p.text)).join(' · ')

  const cupCard = (cup: Cup, i: number) => {
    const m = mixes[i]!
    const medium = m.kind === 'medium' ? m.medium : null
    const code = step === 'watch' && medium ? codeAt(def, medium, look.minutes) : undefined
    const wet = cup.includes('water') || cup.includes('peroxide')
    const vessel = <WoolVessel traits={steelWoolTraits(code)} filled={wet} />
    const exampleOpen = cupExampleOpen(def, notes, revealed, look.id, i)
    const revealHere = noteBeforeExample(def, look.id)
    const locked = lockedByReveal(i)
    const cue = code !== undefined && look.id === 'fifteen-twenty' && medium ? lookCues[medium] : undefined
    const role = medium ? cupRole[medium] : undefined
    const held = formulas(cup)
    return (
      <li key={i} className="fourcup-cup" data-cup={i + 1} data-code={code ?? 'none'} data-open={closer === i || undefined}>
        <div className="fourcup-cup-head">
          <span className="fourcup-badge" aria-hidden="true">
            {i + 1}
          </span>
          <p className="fourcup-cup-title">
            <span className="rc-visually-hidden">{c.cup(i + 1)}: </span>
            {medium ? liquid(medium) : c.cup(i + 1)}
          </p>
        </div>
        <p className="fourcup-contents">
          {held ? c.contents(held) : c.cupEmpty}
          {role && <span className="fourcup-role">{role}</span>}
        </p>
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
        {step === 'mix' && (
          <>
            <p className="fourcup-status">{mixStatus(i)}</p>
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
        {step === 'watch' && noteHere && pastLook && (
          <div className="fourcup-note is-locked">
            <span className="fourcup-source" aria-hidden="true">
              {c.yourNote}
            </span>
            <p>
              <span className="rc-visually-hidden">{c.noteLabel(i + 1, look.label)}: </span>
              {noteRow[i] || c.notedAsUnknown}
            </p>
          </div>
        )}
        {step === 'watch' && noteHere && !pastLook && (
          <label className={locked ? 'fourcup-note is-locked' : 'fourcup-note'}>
            <span className="fourcup-source" aria-hidden="true">
              {c.yourNote}
            </span>
            <span className="rc-visually-hidden">{c.noteLabel(i + 1, look.label)}</span>
            <textarea
              rows={2}
              maxLength={200}
              value={locked ? noteRow[i] || c.notedAsUnknown : (noteRow[i] ?? '')}
              readOnly={locked}
              aria-describedby={locked ? `${uid}-locked-${i}` : undefined}
              placeholder={noteRow[i] === '' ? c.notedAsUnknown : c.notePlaceholder}
              onChange={(e) => setNote(i, e.target.value.trim() === '' ? null : e.target.value)}
            />
          </label>
        )}
        {step === 'watch' && revealHere && !pastLook && locked && (
          <p id={`${uid}-locked-${i}`} className="fourcup-locked-line">
            {c.revealedLocked}
          </p>
        )}
        {step === 'watch' && revealHere && !pastLook && !locked && code !== undefined && (
          <button
            type="button"
            className="labframe-step fourcup-reveal"
            aria-disabled={!canReveal(def, notes, revealed, look.id, i) || undefined}
            onClick={() => reveal(i)}
          >
            {c.revealExample}
            <span className="rc-visually-hidden"> {c.revealFor(i + 1)}</span>
          </button>
        )}
        {/* The guide example comes after the note: at 15–20 minutes it waits for this cup's note (rules version 2). */}
        {step === 'watch' && code !== undefined && (
          <div
            className={exampleOpen ? 'fourcup-look' : 'fourcup-look is-waiting'}
            data-guide={exampleOpen ? 'shown' : 'hidden'}
            tabIndex={-1}
            ref={(el) => {
              guideRefs.current[i] = el
            }}
          >
            <p className="fourcup-source">{c.guideExample}</p>
            <p>{exampleOpen ? observationValueText(code) : c.exampleAfterNote}</p>
            {exampleOpen && cue && <p className="fourcup-cue">{cue}</p>}
          </div>
        )}
        {step === 'watch' && medium && (
          <button
            type="button"
            className="labframe-step fourcup-closer"
            aria-expanded={closer === i}
            aria-controls={`${uid}-closer`}
            ref={(el) => {
              closerButtons.current[i] = el
            }}
            onClick={() => openCloser(i)}
          >
            {c.lookCloser}
            <span className="rc-visually-hidden"> {c.atCup(i + 1)}</span>
          </button>
        )}
      </li>
    )
  }

  const closerMedium = closer !== null && media ? media[closer] : undefined

  return (
    <div className="fourcup" data-step={step}>
      <section className="labframe-bench fourcup-bench" aria-labelledby={`${uid}-bench`}>
        <div className="fourcup-head">
          <div>
            <h2 id={`${uid}-bench`} ref={step === 'predict' ? undefined : headRef} tabIndex={-1}>
              {step === 'watch' ? c.watchTitle : c.mixTitle}
            </h2>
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
          <>
            {prediction && (
              <p className="fourcup-prediction">
                <strong>{c.yourPrediction}:</strong> {prediction.text}. <span>{c.predictionApart}</span>
              </p>
            )}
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
            <details className="fourcup-key">
              <summary>{c.sourceKey}</summary>
              <ul>
                <li>{c.sourceDrawing}</li>
                <li>{c.sourceGuide}</li>
                <li>{c.sourceNote}</li>
              </ul>
            </details>
          </>
        )}

        <ol className="fourcup-grid">{cups.map(cupCard)}</ol>

        {step === 'watch' && closer !== null && closerMedium && (
          <section id={`${uid}-closer`} className="fourcup-detail" aria-labelledby={`${uid}-closer-title`}>
            <div className="fourcup-detail-head">
              <h3 id={`${uid}-closer-title`} ref={closerHeadRef} tabIndex={-1}>
                {c.upClose(closer + 1, liquid(closerMedium))}
              </h3>
              <button type="button" className="labframe-step" onClick={closeCloser}>
                {c.closeLook}
              </button>
            </div>
            <div className="fourcup-detail-body">
              <div className="fourcup-detail-figure">
                <WoolVessel traits={steelWoolTraits(codeAt(def, closerMedium, look.minutes))} />
                <p className="fourcup-source">{strings.lab.lookNow(look.label)}</p>
              </div>
              <dl>
                {looks.map((l, j) => (
                  <div key={l.id}>
                    <dt>{l.label}</dt>
                    {lookRecord(closerMedium, closer, j).map((r, k) => (
                      <dd key={k}>
                        {r.source && <span className="fourcup-source">{r.source}: </span>}
                        {r.text}
                      </dd>
                    ))}
                  </div>
                ))}
              </dl>
            </div>
          </section>
        )}

        {step === 'watch' && noteHere && pastLook && (
          <p className="fourcup-locked">{c.lockedLook(look.label)}</p>
        )}
        {step === 'watch' && noteHere && !pastLook && (
          <div className="fourcup-noref">
            <p>{look.noReference ? c.noReference : c.noteFirst}</p>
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
        {step === 'mix' && (
          <div className="fourcup-fair">
            <p className="fourcup-fair-title">{fairTest.title}</p>
            <ul>
              {fairTest.same.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p>
              <strong>{fairTest.changes}</strong> {c.virtual}
            </p>
          </div>
        )}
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
                      <span className="fourcup-source">
                        {l.noReference ? c.yourNote : looksForNote(def, l.id) ? c.noteThenGuide : c.guideExample}
                      </span>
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
                      <td key={l.id}>{recordText(lookRecord(m, i, j))}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {step === 'mix' && (
        <section className="labframe-panel fourcup-next" aria-label={c.toPredict}>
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
          <h2 id={`${uid}-predict`} ref={headRef} tabIndex={-1}>
            {c.predictTitle}
          </h2>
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
