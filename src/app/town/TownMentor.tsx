// Engineer Ama over the town (town redesign, 16 December 2026): a progress line or, on a first visit,
// a small in-world orientation. Both reuse the same mentor surface and character art.
import type { JSX } from 'react'
import { strings } from '../../content/strings'
import { characters } from '../../content/characters'
import { townMentor } from '../../content/dialogue'
import type { MentorMoment } from '../../town/townState'
import { Bust } from '../../ui/characters/Bust'
import { sound } from '../../audio/sound'

const mentor = characters.find((c) => c.id === townMentor.characterId)!

export function TownMentor({
  which,
  size,
  orientation = false,
  onDismiss,
  action,
}: {
  which: MentorMoment
  size: number
  orientation?: boolean
  onDismiss?: () => void
  /** An optional way onward under the line (e.g. the shipyard town challenge). */
  action?: { href: string; label: string }
}): JSX.Element {
  if (orientation) {
    return (
      <div className="town-mentor town-mentor-orientation" data-mentor="orientation">
        <span className="town-mentor-bust">
          <Bust expression="happy" title={mentor.name} skin={mentor.skin} size={size} />
        </span>
        <section className="town-orientation-card" aria-labelledby="town-orientation-heading">
          <h2 id="town-orientation-heading">{strings.town.orientation.heading}</h2>
          <p>{strings.town.orientation.body}</p>
          <div className="town-orientation-actions">
            <a
              className="town-orientation-action town-orientation-start"
              href="#/mission/shipyard"
              onClick={() => {
                onDismiss?.()
                sound.play('click')
              }}
            >
              {strings.town.orientation.start}
            </a>
            <button
              className="town-orientation-action town-orientation-explore"
              type="button"
              onClick={() => {
                onDismiss?.()
                sound.play('click')
              }}
            >
              {strings.town.orientation.explore}
            </button>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="town-mentor" data-mentor={which}>
      <span className="town-mentor-bust">
        <Bust expression={townMentor.expressions[which]} title={mentor.name} skin={mentor.skin} size={size} />
      </span>
      <div className="town-mentor-text">
        <p className="town-mentor-line">{townMentor.lines[which]}</p>
        {action && (
          <a className="town-mentor-action" href={action.href} onClick={() => sound.play('click')}>
            {action.label}
          </a>
        )}
      </div>
    </div>
  )
}
