// The town's lab and challenge links (the "lab log"): the three core labframe
// labs and the shipyard's optional town challenge, each marked from recorded
// results only. This is a connection, not a gate: every lab and the challenge
// stay open whether or not anything here is ticked, and mission places keep
// their own Places list untouched. Like Places it is a screen-reader and
// keyboard surface (revealed while focused) on every town layout, so the
// phone cards keep their exact fit; the mentor card's action link is the
// touch path to the challenge.
import { experiments } from '../../content/experiments'
import { strings } from '../../content/strings'
import type { StructureView } from '../../town/townState'
import { sound } from '../../audio/sound'
import { investigationHref } from '../investigationRoute'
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
              <a href={investigationHref(id, 'explore', 'town')} onClick={() => sound.play('click')}>
                {`${exp.title} — ${exp.townLink} (${done ? t.labDone : t.labOpen})`}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
