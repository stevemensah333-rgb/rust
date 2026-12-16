// The game's sounds (design §9): synthesised with Web Audio, no files. Soft and low by default; one
// mute for everything, saved as a preference in localStorage (not progress). The AudioContext is made
// only after a user gesture (browsers block sound before one), and nothing here is ever needed to
// understand the game, so every failure is silent.
import { synthCue } from './cues'

/** Every sound the game makes. canoe and gulls are for the town's play (they are wired in later). */
export type Cue = 'knock' | 'click' | 'comingSoon' | 'chime' | 'canoe' | 'gulls'

export const MUTE_KEY = 'rust-coast:muted'

/** Game value: the hover knock plays at most once in this many ms, so sweeping the mouse never rattles. */
export const KNOCK_GAP_MS = 250

type StorageGetter = () => Storage | null

/** The saved mute preference. Missing, blocked or throwing storage reads as not muted. */
export function readMuted(storage: StorageGetter): boolean {
  try {
    return storage()?.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

/** Saves the mute preference; a blocked store just means it lasts for this visit only. */
export function writeMuted(storage: StorageGetter, muted: boolean): void {
  try {
    storage()?.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    /* storage blocked: the preference lasts for this visit only */
  }
}

export interface SoundEngine {
  /** Plays a cue, if a gesture has unlocked sound and it isn't muted. */
  play(cue: Cue): void
  /** Call from a user gesture: makes (or resumes) the AudioContext. */
  unlock(): void
  /** True once the AudioContext is running (or there is none to make). */
  ready(): boolean
  isMuted(): boolean
  setMuted(muted: boolean): void
  subscribe(listener: () => void): () => void
}

export interface SoundDeps {
  storage: StorageGetter
  /** Makes an AudioContext, or null where Web Audio is missing. Only ever called from unlock(). */
  makeContext: () => AudioContext | null
  synth: (ctx: AudioContext, cue: Cue) => void
  now: () => number
}

export function createSoundEngine(deps: SoundDeps): SoundEngine {
  let muted = readMuted(deps.storage)
  let gestured = false
  let ctx: AudioContext | null = null
  let noAudio = false
  let lastKnock = -Infinity
  const listeners = new Set<() => void>()

  const ensureContext = () => {
    if (!gestured || muted || noAudio) return
    try {
      if (!ctx) {
        ctx = deps.makeContext()
        if (!ctx) {
          noAudio = true
          return
        }
      }
      if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    } catch {
      noAudio = true
    }
  }

  return {
    play(cue) {
      if (muted || !ctx) return
      if (cue === 'knock') {
        const t = deps.now()
        if (t - lastKnock < KNOCK_GAP_MS) return
        lastKnock = t
      }
      try {
        deps.synth(ctx, cue)
      } catch {
        /* sound is never needed */
      }
    },
    unlock() {
      gestured = true
      ensureContext()
    },
    ready: () => noAudio || ctx?.state === 'running',
    isMuted: () => muted,
    setMuted(next) {
      if (next === muted) return
      muted = next
      writeMuted(deps.storage, muted)
      ensureContext()
      for (const l of listeners) l()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

function browserContext(): AudioContext | null {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  const Ctor = w.AudioContext ?? w.webkitAudioContext
  return Ctor ? new Ctor() : null
}

/** The app's one sound engine. */
export const sound: SoundEngine = createSoundEngine({
  storage: () => window.localStorage,
  makeContext: browserContext,
  synth: synthCue,
  now: () => performance.now(),
})

/** Events that count as a user gesture for audio in current browsers. */
const GESTURES = ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click'] as const

/** Unlocks sound on the first user gesture, and keeps trying until the context is running. Returns a cleanup. */
export function unlockOnGesture(engine: SoundEngine = sound): () => void {
  const off = () => {
    for (const g of GESTURES) window.removeEventListener(g, on, true)
  }
  const on = () => {
    engine.unlock()
    if (engine.ready()) off()
  }
  for (const g of GESTURES) window.addEventListener(g, on, true)
  return off
}
