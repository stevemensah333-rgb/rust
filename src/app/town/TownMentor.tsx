// Engineer Ama over the town (town redesign, 16 December 2026): a small bust and one line about
// what to do next. The line comes from content, chosen by progress (src/town/townState.ts mentorLine).
import type { JSX } from 'react'
import { characters } from '../../content/characters'
import { townMentor } from '../../content/dialogue'
import type { MentorMoment } from '../../town/townState'
import { Bust } from '../../ui/characters/Bust'

const mentor = characters.find((c) => c.id === townMentor.characterId)!

export function TownMentor({ which, size }: { which: MentorMoment; size: number }): JSX.Element {
  return (
    <div className="town-mentor" data-mentor={which}>
      <span className="town-mentor-bust">
        <Bust expression={townMentor.expressions[which]} title={mentor.name} skin={mentor.skin} size={size} />
      </span>
      <p className="town-mentor-line">{townMentor.lines[which]}</p>
    </div>
  )
}
