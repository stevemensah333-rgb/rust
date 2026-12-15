import { strings } from '../../content/strings'

export function ExploreScreen() {
  return (
    <main>
      <h1 tabIndex={-1}>{strings.explore.title}</h1>
      <p>{strings.explore.body}</p>
    </main>
  )
}
