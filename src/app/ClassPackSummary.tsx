// What a class pack holds, or what it would change in a class already on this
// device, shown before anything is loaded (Notebook and Teacher page).
import { experimentTitle } from '../content/experiments'
import { strings } from '../content/strings'
import type { ClassPackData } from '../classroom/contracts'
import type { ClassPackChange } from '../classroom/service'

const t = strings.classroom

export function ClassPackSummary({ pack, change }: { pack: ClassPackData; change: ClassPackChange }) {
  const labs = (ids: string[]) => ids.map(experimentTitle).join(', ')
  if (change.result !== 'updated') return <p>{labs(pack.experimentIds)}</p>
  return (
    <>
      <p>{t.updateIntro}</p>
      <ul className="coast-list">
        {change.labsAdded.length > 0 && <li>{t.labsAdded(labs(change.labsAdded))}</li>}
        {change.labsRemoved.length > 0 && <li>{t.labsRemoved(labs(change.labsRemoved))}</li>}
        {change.namesAdded.length > 0 && <li>{t.namesAdded(change.namesAdded.join(', '))}</li>}
        {change.hints !== null && <li>{change.hints ? t.hintsNowOn : t.hintsNowOff}</li>}
      </ul>
    </>
  )
}
