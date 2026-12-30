// The class's hint setting for the games. A teacher can switch hints off for a
// class (the class pack carries it); an independent learner always has them.
// Only the extra "Hint:" lines go: the feedback on an answer always stays.
import { createContext, useContext } from 'react'

export const HintsContext = createContext(true)

/** Returns " Hint: …" for the end of a feedback line, or nothing when hints are off or there is none. */
export function useHint(label: string): (hint: string | undefined) => string {
  const on = useContext(HintsContext)
  return (hint) => (on && hint ? ` ${label}: ${hint}` : '')
}
