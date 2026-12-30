// What imported results show for one class: the progress table (one row per
// student and assigned lab) and the per-lab evidence. The sample dashboard
// uses the same two pieces, so it always looks like the real one.
import { useMemo } from 'react'
import { strings } from '../../content/strings'
import { experimentTitle, experiments } from '../../content/experiments'
import { experimentDefs } from '../../content/experimentDefs'
import type { ExperimentResult, ResultData } from '../../classroom/contracts'
import { experimentEvidenceSummaries } from '../../classroom/evidence'
import { followUpOf, type FollowUp } from '../../classroom/followUp'

const t = strings.teacher

/** A student's status in one lab, from their latest result file. */
function labStatusOf(record: ExperimentResult | undefined): string {
  if (!record) return t.noResult
  if (record.mastered) return t.labStatus.mastered
  return record.completed ? t.labStatus.completed : t.labStatus.attempted
}

function followUpLabel(f: FollowUp): string {
  const l = t.followUp
  switch (f.kind) {
    case 'no-file': return l.noFile
    case 'evidence-missing': return l.evidenceMissing(f.met, f.required)
    case 'explanation-unfinished': return l.explanationUnfinished
    case 'not-finished': return l.notFinished
    case 'wrong-first-try': return l.wrongFirstTry(f.count)
    case 'retries': return l.retries
    case 'all-right-first-try': return l.allRight
    case 'finished': return l.finished
  }
}

function predictionOutcomeLabel(grade: ExperimentResult['predictionGrade']): string {
  if (grade === 'correct') return t.predRight
  if (grade === 'incorrect') return t.predWrong
  if (grade === 'ungraded') return t.predUngraded
  return t.predNotRecorded
}

export function ProgressTable({ classroom, submissions }: { classroom: { nicknames: readonly string[]; experimentIds: readonly string[] }; submissions: readonly ResultData[] }) {
  const latestByStudentLab = useMemo(() => {
    const map = new Map<string, ExperimentResult>()
    for (const submission of submissions) {
      for (const exp of submission.experiments) map.set(`${submission.nickname.toLocaleLowerCase()}:${exp.experimentId}`, exp)
    }
    return map
  }, [submissions])
  return (
    <div className="coast-table-wrap" role="region" aria-label={t.tableCaption} tabIndex={0}>
      <table className="coast-table">
        <caption className="sr-only">{t.tableCaption}</caption>
        <thead><tr><th scope="col">{t.studentColumn}</th><th scope="col">{t.investigationColumn}</th><th scope="col">{t.statusColumn}</th><th scope="col">{t.followUpColumn}</th><th scope="col">{t.firstPredictionColumn}</th></tr></thead>
        <tbody>
          {classroom.nicknames.flatMap((nickname) => classroom.experimentIds.map((id) => {
            const record = latestByStudentLab.get(`${nickname.toLocaleLowerCase()}:${id}`)
            const followUp = followUpOf(record)
            return <tr key={`${nickname}:${id}`} data-follow-up={followUp.kind}><th scope="row">{nickname}</th><td>{experimentTitle(id)}</td><td>{labStatusOf(record)}</td><td>{followUpLabel(followUp)}</td><td>{record ? predictionOutcomeLabel(record.predictionGrade) : '—'}</td></tr>
          }))}
        </tbody>
      </table>
    </div>
  )
}

export function LabEvidence({ submissions }: { submissions: readonly ResultData[] }) {
  const experimentRows = useMemo(() => {
    const rows: { key: string; nickname: string; experimentTitle: string; completed: boolean; attempts: number; reflection?: string; firstTryAll?: boolean; predictionText: string; misses: number }[] = []
    for (const submission of submissions) {
      for (const exp of submission.experiments) {
        const catalogue = experiments.find((d) => d.id === exp.experimentId)
        const def = experimentDefs.find((d) => d.experimentId === exp.experimentId)
        if (!catalogue || !def) continue
        const outcome = predictionOutcomeLabel(exp.predictionGrade)
        const choiceText = exp.predictionChoice
          ? def.prediction.choices.find((c) => c.id === exp.predictionChoice)?.text
          : undefined
        rows.push({
          key: `${submission.nickname}:${exp.experimentId}`,
          nickname: submission.nickname,
          experimentTitle: catalogue.title,
          completed: exp.completed,
          attempts: exp.explanationAttempts,
          reflection: exp.reflection,
          firstTryAll: exp.explanationFirstTryAll,
          predictionText: choiceText ? `${outcome}; ${t.predChoice(choiceText)}` : outcome,
          misses: exp.firstTryMisses && exp.firstTryMisses.length > 0 ? exp.firstTryMisses.length : 0,
        })
      }
    }
    return rows
  }, [submissions])

  const evidenceSummaries = useMemo(() => experimentEvidenceSummaries(submissions), [submissions])
  return (
    <section className="coast-card coast-card--sand" aria-labelledby="teacher-experiments-title">
      <h2 id="teacher-experiments-title">{t.experimentsTitle}</h2>
      <p>{t.experimentsIntro}</p>
      {experimentRows.length > 0 ? (
        <>
          {evidenceSummaries.map((evidence) => {
            const catalogue = experiments.find((d) => d.id === evidence.experimentId)
            const def = experimentDefs.find((d) => d.experimentId === evidence.experimentId)
            if (!catalogue || !def) return null
            const showOlderNote =
              evidence.prediction.notRecorded > 0 ||
              evidence.explanation.firstTryNotRecorded > 0 ||
              (evidence.explanation.hadFirstTryMiss > 0 && evidence.explanation.missDetailLearners === 0)
            return (
              <div key={evidence.experimentId}>
                <h3>{catalogue.title}</h3>
                <div className="coast-table-wrap" role="region" aria-label={t.evidenceCaption(catalogue.title)} tabIndex={0}>
                  <table className="coast-table">
                    <caption className="sr-only">{t.evidenceCaption(catalogue.title)}</caption>
                    <thead><tr><th scope="col">{t.measureColumn}</th><th scope="col">{t.countColumn}</th></tr></thead>
                    <tbody>
                      <tr><th scope="row">{t.evidenceLearners}</th><td>{evidence.evidenceLearners}</td></tr>
                      <tr><th scope="row">{t.evidenceCompleted}</th><td>{evidence.completed}</td></tr>
                      <tr><th scope="row">{t.evidencePredictionRight}</th><td>{evidence.prediction.correct}</td></tr>
                      <tr><th scope="row">{t.evidencePredictionWrong}</th><td>{evidence.prediction.incorrect}</td></tr>
                      <tr><th scope="row">{t.evidencePredictionUngraded}</th><td>{evidence.prediction.ungraded}</td></tr>
                      {evidence.prediction.notRecorded > 0 && <tr><th scope="row">{t.evidencePredictionNotRecorded}</th><td>{evidence.prediction.notRecorded}</td></tr>}
                      {evidence.completed > 0 && <tr><th scope="row">{t.explanationFirstTryAllRow}</th><td>{evidence.explanation.firstTryAll}</td></tr>}
                      {evidence.completed > 0 && <tr><th scope="row">{t.explanationHadMissRow}</th><td>{evidence.explanation.hadFirstTryMiss}</td></tr>}
                      {evidence.explanation.firstTryNotRecorded > 0 && <tr><th scope="row">{t.explanationUnrecordedRow}</th><td>{evidence.explanation.firstTryNotRecorded}</td></tr>}
                      <tr><th scope="row">{t.evidenceAttemptsTotal}</th><td>{evidence.explanation.attemptsTotal}</td></tr>
                    </tbody>
                  </table>
                </div>
                {evidence.predictionChoices.length > 0 && (
                  <>
                    <h4>{t.choicesTitle}</h4>
                    <div className="coast-table-wrap" role="region" aria-label={t.choicesCaption(catalogue.title)} tabIndex={0}>
                      <table className="coast-table">
                        <caption className="sr-only">{t.choicesCaption(catalogue.title)}</caption>
                        <thead><tr><th scope="col">{t.choiceColumn}</th><th scope="col">{t.learnersColumn}</th><th scope="col">{t.rightFirstTryColumn}</th></tr></thead>
                        <tbody>
                          {evidence.predictionChoices.map((choice) => (
                            <tr key={choice.choiceId}>
                              <th scope="row">{def.prediction.choices.find((c) => c.id === choice.choiceId)?.text ?? choice.choiceId}</th>
                              <td>{choice.count}</td>
                              <td>{choice.correctFirstTry}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
                {evidence.explanation.missesByItem.length > 0 && (
                  <>
                    <h4>{t.missesTitle}</h4>
                    <div className="coast-table-wrap" role="region" aria-label={t.missesCaption(catalogue.title)} tabIndex={0}>
                      <table className="coast-table">
                        <caption className="sr-only">{t.missesCaption(catalogue.title)}</caption>
                        <thead><tr><th scope="col">{t.itemColumn}</th><th scope="col">{t.learnersColumn}</th></tr></thead>
                        <tbody>
                          {evidence.explanation.missesByItem.map((miss) => (
                            <tr key={miss.itemId}>
                              <th scope="row">{def.explanation.find((item) => item.id === miss.itemId)?.prompt ?? miss.itemId}</th>
                              <td>{miss.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
                {showOlderNote && <p className="coast-help">{t.experimentOlderNote}</p>}
                {evidence.reflections.length > 0 && (
                  <>
                    <h4>{t.reflectionsTitle}</h4>
                    <ul className="coast-list">
                      {evidence.reflections.map((reflection) => (
                        <li key={`${reflection.nickname}:${reflection.text}`}><strong>{reflection.nickname}</strong> — “{reflection.text}”</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )
          })}
          <h3>{t.experimentRowsTitle}</h3>
          <ul className="coast-list">
            {experimentRows.map((row) => (
              <li key={row.key}>
                <strong>{row.nickname}</strong> — {row.experimentTitle} ({row.completed ? t.experimentCompleted : t.experimentInProgress}; {t.experimentAttempts(row.attempts)})
                {row.firstTryAll !== undefined ? <> · {row.firstTryAll ? t.experimentFirstTryAll : t.experimentFirstTryNotAll}</> : null}
                {` · ${row.predictionText}`}
                {row.misses > 0 ? <> · {t.missesSummary(row.misses)}</> : null}
                {row.reflection ? <> · {t.experimentReflection(row.reflection)}</> : null}
              </li>
            ))}
          </ul>
        </>
      ) : <p>{t.experimentsEmpty}</p>}
    </section>
  )
}
