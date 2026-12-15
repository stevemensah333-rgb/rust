import { strings } from '../content/strings'

export function StorageWarning() {
  return <p role="alert">{strings.storage.unavailable}</p>
}
