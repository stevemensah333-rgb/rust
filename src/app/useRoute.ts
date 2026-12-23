import { useEffect, useState } from 'react'
import { parseChallengeId, parseExperimentId, parseMissionId, parseNotebookId, parseRoute, type Route } from './router'

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

/** The structure id of an old #/mission/<id> or #/notebook/<id> link, otherwise null. */
export function useRetiredRouteId(): string | null {
  const read = () => parseMissionId(window.location.hash) ?? parseNotebookId(window.location.hash)
  const [id, setId] = useState(read)
  useEffect(() => {
    const onChange = () => setId(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return id
}

/** The experiment id when the hash is an experiment route, otherwise null. */
export function useExperimentId(): string | null {
  const [id, setId] = useState(() => parseExperimentId(window.location.hash))
  useEffect(() => {
    const onChange = () => setId(parseExperimentId(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return id
}

/** The town-challenge id when the hash is a challenge route, otherwise null. */
export function useChallengeId(): string | null {
  const [id, setId] = useState(() => parseChallengeId(window.location.hash))
  useEffect(() => {
    const onChange = () => setId(parseChallengeId(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return id
}
