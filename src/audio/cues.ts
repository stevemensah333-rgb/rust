// The sound cues, synthesised in code (design §9: no sound files; the direction for the town, 16 December 2026).
// Every value here is a Game value: chosen by ear, not science. All levels are low; the master gain keeps
// the whole game quiet, and the chime is the one bright sound, as zinc spark is the one bright colour.
import type { Cue } from './sound'

/** Game value: the master volume, low by default. */
const MASTER = 0.18

const masters = new WeakMap<AudioContext, GainNode>()

function master(ctx: AudioContext): GainNode {
  let g = masters.get(ctx)
  if (!g) {
    g = ctx.createGain()
    g.gain.value = MASTER
    g.connect(ctx.destination)
    masters.set(ctx, g)
  }
  return g
}

/** A short pitched tone with a fast attack and an exponential fall. */
function tone(ctx: AudioContext, out: AudioNode, o: { at: number; type: OscillatorType; from: number; to?: number; peak: number; decay: number }) {
  const osc = ctx.createOscillator()
  const env = ctx.createGain()
  osc.type = o.type
  osc.frequency.setValueAtTime(o.from, o.at)
  if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(o.to, o.at + o.decay * 0.6)
  env.gain.setValueAtTime(0.0001, o.at)
  env.gain.exponentialRampToValueAtTime(o.peak, o.at + 0.005)
  env.gain.exponentialRampToValueAtTime(0.0001, o.at + o.decay)
  osc.connect(env).connect(out)
  osc.start(o.at)
  osc.stop(o.at + o.decay + 0.02)
}

/** A burst of white noise through a filter: water, wood grain. */
function noise(ctx: AudioContext, out: AudioNode, o: { at: number; dur: number; type: BiquadFilterType; freq: number; freqTo?: number; q: number; peak: number }) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * o.dur))
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buf
  const filter = ctx.createBiquadFilter()
  filter.type = o.type
  filter.Q.value = o.q
  filter.frequency.setValueAtTime(o.freq, o.at)
  if (o.freqTo !== undefined) filter.frequency.exponentialRampToValueAtTime(o.freqTo, o.at + o.dur)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, o.at)
  env.gain.exponentialRampToValueAtTime(o.peak, o.at + o.dur * 0.25)
  env.gain.exponentialRampToValueAtTime(0.0001, o.at + o.dur)
  src.connect(filter).connect(env).connect(out)
  src.start(o.at)
  src.stop(o.at + o.dur + 0.02)
}

/** A quiet wooden knock: a low tone that drops fast, with a tick of filtered noise. */
function knock(ctx: AudioContext, out: AudioNode, at: number, peak: number) {
  tone(ctx, out, { at, type: 'triangle', from: 220, to: 140, peak, decay: 0.09 })
  noise(ctx, out, { at, dur: 0.03, type: 'bandpass', freq: 1800, q: 2, peak: peak * 0.4 })
}

export function synthCue(ctx: AudioContext, cue: Cue): void {
  const out = master(ctx)
  const t = ctx.currentTime + 0.01
  switch (cue) {
    case 'knock':
      knock(ctx, out, t, 0.35)
      return
    case 'click':
      tone(ctx, out, { at: t, type: 'triangle', from: 1100, to: 700, peak: 0.3, decay: 0.05 })
      return
    case 'comingSoon': {
      // Muted: the same knock, lower and through a low-pass, twice.
      const soft = ctx.createBiquadFilter()
      soft.type = 'lowpass'
      soft.frequency.value = 700
      soft.connect(out)
      knock(ctx, soft, t, 0.3)
      knock(ctx, soft, t + 0.13, 0.25)
      return
    }
    case 'chime':
      // Two bright notes, a fourth apart, ringing out.
      tone(ctx, out, { at: t, type: 'sine', from: 1318.5, peak: 0.45, decay: 0.9 })
      tone(ctx, out, { at: t, type: 'sine', from: 2637, peak: 0.08, decay: 0.5 })
      tone(ctx, out, { at: t + 0.14, type: 'sine', from: 1760, peak: 0.45, decay: 1.2 })
      tone(ctx, out, { at: t + 0.14, type: 'sine', from: 3520, peak: 0.08, decay: 0.6 })
      return
    case 'canoe':
      // A small slosh: band-passed noise sweeping down.
      noise(ctx, out, { at: t, dur: 0.45, type: 'bandpass', freq: 900, freqTo: 300, q: 1.2, peak: 0.5 })
      return
    case 'gulls':
      // A short two-note call, each note sliding down.
      tone(ctx, out, { at: t, type: 'sine', from: 1500, to: 1150, peak: 0.2, decay: 0.16 })
      tone(ctx, out, { at: t + 0.22, type: 'sine', from: 1400, to: 1000, peak: 0.2, decay: 0.2 })
      return
  }
}
