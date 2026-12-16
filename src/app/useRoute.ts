import { useEffect, useState } from 'react'
import { parseMissionId, parseRoute, type Route } from './router'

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
