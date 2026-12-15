import { strings } from '../../content/strings'

export function TeacherScreen() {
  return (
    <main>
      <h1 tabIndex={-1}>{strings.teacher.title}</h1>
      <p>{strings.teacher.body}</p>
    </main>
  )
}
