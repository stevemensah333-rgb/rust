// The career card on a game's finish screen: the real job tied to the lab's
// science (src/content/careers.ts), what they do, what they studied, one fact
// and where it comes from. Exp5 has no card by design (careers.ts), so this
// renders nothing for it. It saves nothing and never changes progress.
import { careerForExperiment, careerLinkForExperiment } from '../content/careers'
import { strings } from '../content/strings'
import './career.css'

/** A readable text label for a source link: the site and the path, without the scheme. */
const label = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '')

export function CareerCard({ experimentId }: { experimentId: string }) {
  const career = careerForExperiment(experimentId)
  if (!career) return null
  const link = careerLinkForExperiment(experimentId)
  const t = strings.career
  return (
    <section className="game-career" aria-label={t.cardLabel(career.role)}>
      <p className="game-career-kicker">{t.heading}</p>
      <h3 className="game-career-role">{career.role}</h3>
      {link && <p>{link}</p>}
      <dl className="game-career-body">
        <div>
          <dt>{t.dayToDay}</dt>
          <dd>{career.dayToDay}</dd>
        </div>
        <div>
          <dt>{t.studied}</dt>
          <dd>{career.studied}</dd>
        </div>
      </dl>
      <div className="game-career-fact">
        <h4>{t.fact}</h4>
        <p>{career.fact}</p>
      </div>
      <div className="game-career-sources">
        <h4>{t.sources}</h4>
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
