import { describe, expect, it, vi } from 'vitest'
import { HOLD_MS, KNOCK_GAP_MS, MUTE_KEY, type Cue, createSoundEngine, readMuted, writeMuted } from './sound'

/** A storage that keeps values in memory, like localStorage. */
function memoryStorage(): Storage {
  const m = new Map<string, string>()
  return {
    get length() { return m.size },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  }
}

/** A storage whose every call throws, as in a private window or with site data blocked. */
const throwingStorage = new Proxy({} as Storage, {
  get() {
    throw new Error('blocked')
  },
})

/** A fake AudioContext: enough for the engine to resume it (it then runs) and hand it to a cue. */
function fakeContext() {
  const ctx = {
    state: 'suspended' as AudioContextState,
    currentTime: 0,
    destination: {},
    resume: vi.fn(() => {
      ctx.state = 'running'
      return Promise.resolve()
    }),
  }
  return ctx
}

/** Lets resolved promises (a context's resume) run their callbacks. */
const settle = () => new Promise<void>((r) => setTimeout(r, 0))

function setup(opts: { storage?: () => Storage | null; now?: () => number; defer?: (fn: () => void) => void } = {}) {
  const ctx = fakeContext()
  const makeContext = vi.fn(() => ctx as unknown as AudioContext)
  const played: Cue[] = []
  const synth = vi.fn((_ctx: AudioContext, cue: Cue) => {
    played.push(cue)
  })
  let t = 0
  const later: { ms: number; fn: () => void }[] = []
  // Default: an explicit saved "on", so cue behaviour is exercised; the muted-by-default
  // preference itself is covered by the readMuted tests below.
  const seeded = memoryStorage()
  seeded.setItem(MUTE_KEY, '0')
  const engine = createSoundEngine({
    storage: opts.storage ?? (() => seeded),
    makeContext,
    synth,
    now: opts.now ?? (() => t),
    // Run deferred work at once, unless a test holds it to look inside the gesture.
    defer: opts.defer ?? ((fn) => fn()),
    later: (fn, ms) => void later.push({ fn, ms }),
  })
  return { engine, ctx, makeContext, played, later, advance: (ms: number) => (t += ms) }
}

describe('mute preference', () => {
  it('reads muted when nothing is saved (sound is opt-in), and reads back what was saved', () => {
    const s = memoryStorage()
    expect(readMuted(() => s)).toBe(true)
    writeMuted(() => s, true)
    expect(s.getItem(MUTE_KEY)).toBe('1')
    expect(readMuted(() => s)).toBe(true)
    writeMuted(() => s, false)
    expect(readMuted(() => s)).toBe(false)
  })

  it('never throws when storage is missing or blocked; it reads as muted', () => {
    expect(readMuted(() => null)).toBe(true)
    expect(readMuted(() => throwingStorage)).toBe(true)
    expect(readMuted(() => { throw new Error('no localStorage') })).toBe(true)
    expect(() => writeMuted(() => throwingStorage, true)).not.toThrow()
    expect(() => writeMuted(() => { throw new Error('no localStorage') }, true)).not.toThrow()
  })

  it('the engine starts with the saved state, saves each change and tells subscribers', () => {
    const s = memoryStorage()
    s.setItem(MUTE_KEY, '1')
    const { engine } = setup({ storage: () => s })
    expect(engine.isMuted()).toBe(true)
    const heard = vi.fn()
    const off = engine.subscribe(heard)
    engine.setMuted(false)
    expect(engine.isMuted()).toBe(false)
    expect(s.getItem(MUTE_KEY)).toBe('0')
    expect(heard).toHaveBeenCalledTimes(1)
    off()
    engine.setMuted(true)
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('with blocked storage, mute still works for this visit', () => {
    const { engine } = setup({ storage: () => throwingStorage })
    // Blocked storage reads as the muted default; toggling still works for this visit.
    expect(engine.isMuted()).toBe(true)
    engine.setMuted(false)
    expect(engine.isMuted()).toBe(false)
    engine.setMuted(true)
    expect(engine.isMuted()).toBe(true)
  })
})

describe('the audio context', () => {
  it('is never created before a user gesture: play is silent until unlock', () => {
    const { engine, makeContext, played } = setup()
    engine.play('click')
    engine.play('chime')
    expect(makeContext).not.toHaveBeenCalled()
    expect(played).toEqual([])
  })

  it('is not created inside the gesture itself, but just after it', async () => {
    const queue: (() => void)[] = []
    const { engine, makeContext, played } = setup({ defer: (fn) => void queue.push(fn) })
    engine.unlock()
    engine.unlock()
    expect(makeContext).not.toHaveBeenCalled()
    // Repeated gestures before the deferred work runs schedule it once.
    expect(queue).toHaveLength(1)
    queue.shift()!()
    expect(makeContext).toHaveBeenCalledTimes(1)
    await settle()
    engine.play('click')
    expect(played).toEqual(['click'])
  })

  it('holds the cue that woke the sound and plays it once the context runs, keeping the spacing of the next', async () => {
    const queue: (() => void)[] = []
    const { engine, played, later, advance } = setup({ defer: (fn) => void queue.push(fn) })
    // The first tap on a canoe: the gesture unlocks, then the slosh and, a moment later, the gulls.
    engine.unlock()
    engine.play('canoe')
    advance(160)
    engine.play('gulls')
    expect(played).toEqual([])
    queue.shift()!()
    await settle()
    expect(played).toEqual(['canoe'])
    expect(later.map((l) => l.ms)).toEqual([160])
    later.shift()!.fn()
    expect(played).toEqual(['canoe', 'gulls'])
  })

  it('plays the click on unmute, though the context is made only after it', async () => {
    const s = memoryStorage()
    s.setItem(MUTE_KEY, '1')
    const queue: (() => void)[] = []
    const { engine, makeContext, played } = setup({ storage: () => s, defer: (fn) => void queue.push(fn) })
    engine.unlock()
    queue.splice(0).forEach((fn) => fn())
    // Muted: no context is made.
    expect(makeContext).not.toHaveBeenCalled()
    engine.setMuted(false)
    engine.play('click')
    queue.splice(0).forEach((fn) => fn())
    await settle()
    expect(played).toEqual(['click'])
  })

  it('holds nothing before a gesture, never holds a knock, and drops a held cue that has gone stale', async () => {
    const queue: (() => void)[] = []
    const { engine, played, advance } = setup({ defer: (fn) => void queue.push(fn) })
    engine.play('chime')
    engine.unlock()
    engine.play('knock')
    engine.play('click')
    advance(HOLD_MS)
    queue.shift()!()
    await settle()
    expect(played).toEqual([])
  })

  it('resumes a context that already exists inside the gesture itself, not later', () => {
    const queue: (() => void)[] = []
    const { engine, ctx, played } = setup({ defer: (fn) => void queue.push(fn) })
    engine.unlock()
    queue.shift()!()
    // The browser suspends it (a phone call, say); the next gesture must resume it there and then.
    ctx.state = 'suspended'
    ctx.resume.mockClear()
    engine.unlock()
    expect(ctx.resume).toHaveBeenCalledTimes(1)
    expect(queue).toHaveLength(0)
    expect(played).toEqual([])
  })

  it('is created once on the first gesture, resumed, and then cues play', () => {
    const { engine, makeContext, ctx, played } = setup()
    engine.unlock()
    engine.unlock()
    expect(makeContext).toHaveBeenCalledTimes(1)
    expect(ctx.resume).toHaveBeenCalled()
    engine.play('click')
    expect(played).toEqual(['click'])
  })

  it('stays silent when muted, and plays again once unmuted', () => {
    const { engine, played } = setup()
    engine.unlock()
    engine.setMuted(true)
    engine.play('chime')
    expect(played).toEqual([])
    engine.setMuted(false)
    engine.play('chime')
    expect(played).toEqual(['chime'])
  })

  it('a browser without Web Audio stays silent and never throws', () => {
    const engine = createSoundEngine({ storage: () => null, makeContext: () => null, synth: vi.fn(), now: () => 0, defer: (fn) => fn(), later: (fn) => fn() })
    expect(() => {
      engine.unlock()
      engine.play('click')
    }).not.toThrow()
  })

  it('a cue that throws is swallowed: sound is never needed', () => {
    const engine = createSoundEngine({
      storage: () => null,
      makeContext: () => fakeContext() as unknown as AudioContext,
      defer: (fn) => fn(),
      later: (fn) => fn(),
      synth: () => {
        throw new Error('bad node')
      },
      now: () => 0,
    })
    engine.unlock()
    expect(() => engine.play('click')).not.toThrow()
  })
})

describe('the knock', () => {
  it(`plays at most once every ${KNOCK_GAP_MS} ms; other cues are not held back`, () => {
    const { engine, played, advance } = setup()
    engine.unlock()
    engine.play('knock')
    advance(100)
    engine.play('knock')
    engine.play('click')
    advance(KNOCK_GAP_MS - 101)
    engine.play('knock')
    advance(1)
    engine.play('knock')
    expect(played).toEqual(['knock', 'click', 'knock'])
  })
})
