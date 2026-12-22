// The game's sounds (design §9): synthesised with Web Audio, no files. Sound is opt-in: with no
// saved choice the game starts muted, and one mute button (top bar) turns it on or off for
// everything, saved as a preference in localStorage (not progress). Every cue below is decorative
// decoration over text that already says the same thing, so silence loses nothing. The AudioContext is made
// only after a user gesture (browsers block sound before one), just after it rather than inside it so the
// gesture's own frame stays quick; a context that already exists is resumed inside the gesture. A cue
// asked for between the gesture and the context starting is held and played once it runs, so the first
// tap is heard. Nothing here is ever needed to understand the game, so every failure is silent.
import { synthCue } from './cues'

/** Every sound the game makes. canoe and gulls are for the town's play (they are wired in later). */
export type Cue = 'knock' | 'click' | 'comingSoon' | 'chime' | 'canoe' | 'gulls'

export const MUTE_KEY = 'rust-coast:muted'

/** Game value: the hover knock plays at most once in this many ms, so sweeping the mouse never rattles. */
export const KNOCK_GAP_MS = 250

/** Game value: a cue held while the context starts is played only if it is younger than this, in ms. */
export const HOLD_MS = 2500

/** Game value: the most cues held while the context starts (a tap's slosh and its gulls, say). */
const HOLD_MAX = 3

type StorageGetter = () => Storage | null

/** The saved mute preference. A saved choice wins ('1' muted, '0' on); missing, blocked or
 *  throwing storage reads as muted — sound starts only when the learner turns it on. */
export function readMuted(storage: StorageGetter): boolean {
  try {
    return storage()?.getItem(MUTE_KEY) !== '0'
  } catch {
    return true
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
  /** Plays a cue, if a gesture has unlocked sound and it isn't muted; held briefly while the context starts. */
  play(cue: Cue): void
  /** Call from a user gesture: resumes the AudioContext at once, or makes it just after the gesture. */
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
  /**
   * Runs work just after the current input event, off the gesture's frame (making an AudioContext is slow on
   * low-end machines). Sticky user activation still lets a context made a moment later start.
   */
  defer: (fn: () => void) => void
  /** Runs work after a delay, in ms (spacing out held cues). */
  later: (fn: () => void, ms: number) => void
}

export function createSoundEngine(deps: SoundDeps): SoundEngine {
  let muted = readMuted(deps.storage)
  let gestured = false
  let ctx: AudioContext | null = null
  let noAudio = false
  let lastKnock = -Infinity
  let pending = false
  let held: { cue: Cue; at: number }[] = []
  const listeners = new Set<() => void>()

  const synth = (cue: Cue) => {
    if (!ctx || muted) return
    try {
      deps.synth(ctx, cue)
    } catch {
      /* sound is never needed */
    }
  }

  /** Plays the held cues once the context runs, keeping their spacing; stale ones are dropped. */
  const playHeld = () => {
    const due = held.filter((h) => deps.now() - h.at < HOLD_MS)
    held = []
    const first = due[0]
    if (!first) return
    for (const h of due) {
      if (h.at === first.at) synth(h.cue)
      else deps.later(() => synth(h.cue), h.at - first.at)
    }
  }

  /** Resumes a context that exists, at once: inside a gesture, this is what lets it start. */
  const resume = () => {
    if (!ctx || ctx.state === 'running') return
    try {
      void ctx.resume().then(playHeld, () => {})
    } catch {
      /* sound is never needed */
    }
  }

  const ensureContext = () => {
    if (!gestured || muted || noAudio) return
    try {
      if (!ctx) {
        ctx = deps.makeContext()
        if (!ctx) {
          noAudio = true
          held = []
          return
        }
      }
      if (ctx.state === 'running') playHeld()
      else resume()
    } catch {
      noAudio = true
      held = []
    }
  }

  /** In a gesture: resume the context now if it exists, or make it just after. */
  const wake = () => {
    if (ctx) resume()
    else ensureSoon()
  }

  /** Makes or resumes the context just after the gesture, once however many gestures ask. */
  const ensureSoon = () => {
    if (pending) return
    pending = true
    deps.defer(() => {
      pending = false
      ensureContext()
    })
  }

  return {
    play(cue) {
      if (muted || noAudio) return
      if (cue === 'knock') {
        const t = deps.now()
        if (t - lastKnock < KNOCK_GAP_MS) return
        lastKnock = t
      }
      if (ctx && ctx.state === 'running') return synth(cue)
      // Before any gesture, nothing is held. After one, a cue waits for the context to start (a knock never
      // does: a late hover sound would only confuse).
      if (!gestured || cue === 'knock') return
      if (held.length < HOLD_MAX) held.push({ cue, at: deps.now() })
      if (ctx) resume()
    },
    unlock() {
      gestured = true
      wake()
    },
    ready: () => noAudio || ctx?.state === 'running',
    isMuted: () => muted,
    setMuted(next) {
      if (next === muted) return
      muted = next
      writeMuted(deps.storage, muted)
      if (muted) held = []
      else if (gestured) wake()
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

/**
 * Game value: the longest wait for an idle moment before making the context anyway, in ms. Long enough that a
 * drag started by the first press finishes first (making the context costs one long frame on slow machines);
 * sticky user activation still lets the context start this late.
 */
const IDLE_TIMEOUT_MS = 2000

/** Events that start a press: the press may become a drag, so the context waits until it is let go. */
const PRESS_STARTS = new Set(['pointerdown', 'mousedown', 'touchstart'])

/**
 * After the gesture: once any press in progress is let go, at the next idle moment (bounded), or on the next
 * task where there is no idle callback. Making the context is one long frame on slow machines; this keeps it out
 * of the input frame and out of a drag.
 */
function afterGesture(fn: () => void): void {
  const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
  const idle = () => {
    if (typeof w.requestIdleCallback === 'function') w.requestIdleCallback(fn, { timeout: IDLE_TIMEOUT_MS })
    else window.setTimeout(fn, 0)
  }
  const now = window.event
  if (now && PRESS_STARTS.has(now.type)) {
    const released = () => {
      window.removeEventListener('pointerup', released, true)
      window.removeEventListener('pointercancel', released, true)
      idle()
    }
    window.addEventListener('pointerup', released, true)
    window.addEventListener('pointercancel', released, true)
  } else idle()
}

/** The app's one sound engine. */
export const sound: SoundEngine = createSoundEngine({
  storage: () => window.localStorage,
  makeContext: browserContext,
  synth: synthCue,
  now: () => performance.now(),
  defer: afterGesture,
  later: (fn, ms) => void window.setTimeout(fn, ms),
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
