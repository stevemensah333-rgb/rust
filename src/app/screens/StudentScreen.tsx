import { strings } from '../../content/strings'

export function StudentScreen() {
  return (
    <main>
      <h1 tabIndex={-1}>{strings.student.title}</h1>
      <p>{strings.student.body}</p>
    </main>
  )
}
