import { useCallback, useSyncExternalStore } from 'react'
import { type Cue, sound } from './sound'

/** The mute state (re-renders on change), a toggle, and play. */
export function useSound(): { muted: boolean; toggleMuted: () => void; play: (cue: Cue) => void } {
  const muted = useSyncExternalStore(sound.subscribe, sound.isMuted, sound.isMuted)
  const toggleMuted = useCallback(() => sound.setMuted(!sound.isMuted()), [])
  const play = useCallback((cue: Cue) => sound.play(cue), [])
  return { muted, toggleMuted, play }
}
