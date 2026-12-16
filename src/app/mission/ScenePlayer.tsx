import { useEffect, useId, useRef, useState } from 'react'
import { strings } from '../../content/strings'
import type { Character, DialogueScene } from '../../content/types'
import { Bust } from '../../ui/characters/Bust'
import './scene.css'

interface Props {
  scene: DialogueScene
  character: Character
  onDone: () => void
}

/** A short scene, one line at a time. Nothing here waits on a timer. */
export function ScenePlayer({ scene, character, onDone }: Props) {
  const [index, setIndex] = useState(0)
  const done = useRef(false)
  const nextRef = useRef<HTMLButtonElement>(null)
  const lineId = useId()
  const line = scene.lines[index]
  const last = index === scene.lines.length - 1

  const finish = () => {
    if (done.current) return
    done.current = true
    onDone()
  }
  const advance = () => (last ? finish() : setIndex(index + 1))

  // Keep the latest handlers for the key listener.
  const latest = useRef({ advance, finish })
  latest.current = { advance, finish }

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        latest.current.finish()
        return
      }
      // A focused button or link already turns Enter and Space into a click.
      const target = e.target as HTMLElement | null
      if (target?.closest('button, a, input, textarea, select')) return
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        latest.current.advance()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  if (!line) return null
  return (
    <section className="scene" aria-label={character.name}>
      <div className="scene-stage">
        <div className="scene-bust" key={index}>
          <Bust
            expression={line.expression}
            title={`${character.name}, ${line.expression}`}
            skin={character.skin}
            size={200}
          />
        </div>
        <div className="scene-ground" aria-hidden="true" />
      </div>
      {/* The whole panel is a tap target; the real button inside is the keyboard route. */}
      <div className="scene-panel" onClick={advance}>
        <h1 className="scene-name">{character.name}</h1>
        <p className="scene-role">{character.role}</p>
        <p id={lineId} className="scene-line" aria-live="polite" aria-atomic="true">
          <span key={index}>{line.text}</span>
        </p>
        <div className="scene-dots" aria-hidden="true">
          {scene.lines.map((_, i) => (
            <span key={i} className={i === index ? 'on' : i < index ? 'past' : ''} />
          ))}
        </div>
        <button type="button" className="mission-btn scene-next" ref={nextRef} aria-describedby={lineId}>
          {last ? strings.scene.done : strings.scene.next}
        </button>
      </div>
      {!last && (
        <button type="button" className="mission-btn mission-btn--quiet scene-skip" onClick={finish}>
          {strings.scene.skip}
        </button>
      )}
    </section>
  )
}
