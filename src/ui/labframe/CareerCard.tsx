// The career card the character hands over (design §7): what they do, what they studied, one real fact, and where it comes from.
import { strings } from '../../content/strings'
import type { CareerCard as Career, Character } from '../../content/types'
import { Bust } from '../characters/Bust'
import './career.css'

/** A readable text label for a source link: the site and the path, without the scheme. */
const label = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '')

export function CareerCard({ career, character, link }: { career: Career; character: Character; link?: string }) {
  const t = strings.career
  return (
    <section className="career" aria-label={t.cardLabel(career.role)}>
      <div className="career-head">
        <Bust expression="happy" title={`${character.name}, happy`} skin={character.skin} size={96} />
        <div>
          <h2 className="career-role">{career.role}</h2>
          <p className="career-name">{character.name}</p>
        </div>
      </div>
      {link && <p className="career-link">{link}</p>}
      <dl className="career-body">
        <div>
          <dt>{t.dayToDay}</dt>
          <dd>{career.dayToDay}</dd>
        </div>
        <div>
          <dt>{t.studied}</dt>
          <dd>{career.studied}</dd>
        </div>
      </dl>
      <div className="career-fact">
        <h3>{t.fact}</h3>
        <p>{career.fact}</p>
      </div>
      <div className="career-sources">
        <h3>{t.sources}</h3>
        <ul>
          {career.sources.map((url) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noopener noreferrer">
                {label(url)}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
