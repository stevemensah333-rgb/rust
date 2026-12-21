// The town's lab and challenge links (the "lab log"): the three core labframe
// labs and the shipyard's optional town challenge, each marked from recorded
// results only. This is a connection, not a gate: every lab and the challenge
// stay open whether or not anything here is ticked, and mission places keep
// their own Places list untouched. Rendered for keyboard and screen-reader
// users on the full town (revealed on focus, like Places) and plainly on
// phones, where the cards are the town's working surface.
import { experiments } from '../../content/experiments'
import { strings } from '../../content/strings'
import type { StructureView } from '../../town/townState'
import { sound } from '../../audio/sound'
import { experimentHref } from '../router'
import { CORE_TOWN_LAB_IDS } from './useTownExtras'

export function TownLabLog({
  views,
  labsCompleted,
  className,
  headingId,
}: {
  views: readonly StructureView[]
  labsCompleted: ReadonlySet<string>
  className: string
  headingId: string
}) {
  const t = strings.town.labLog
  const shipyard = views.find((v) => v.challengeHref)
  return (
    <nav className={className} aria-label={t.navLabel}>
      <h2 id={headingId}>{t.title}</h2>
      <ul aria-labelledby={headingId}>
        {shipyard?.challengeHref && (
          <li>
            <a href={shipyard.challengeHref} onClick={() => sound.play('click')}>
              {shipyard.challengeCompleted ? t.challengeDone : t.challengeOpen}
            </a>
          </li>
        )}
        {CORE_TOWN_LAB_IDS.map((id) => {
          const exp = experiments.find((e) => e.id === id)
          if (!exp) return null
          const done = labsCompleted.has(id)
          return (
            <li key={id}>
              <a href={experimentHref(id)} onClick={() => sound.play('click')}>
                {`${exp.title} — ${exp.townLink} (${done ? t.labDone : t.labOpen})`}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
