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

/** The mission id when the hash is a mission route, otherwise null. */
export function useMissionId(): string | null {
  const [id, setId] = useState(() => parseMissionId(window.location.hash))
  useEffect(() => {
    const onChange = () => setId(parseMissionId(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return id
}

/** The mission id when the hash is a notebook route, otherwise null. */
export function useNotebookId(): string | null {
  const [id, setId] = useState(() => parseNotebookId(window.location.hash))
  useEffect(() => {
    const onChange = () => setId(parseNotebookId(window.location.hash))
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
