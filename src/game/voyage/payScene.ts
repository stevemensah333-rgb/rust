// Payday, shared by the games that end with one: the engineer hands over an
// envelope and coins hop to the intern. The room behind is drawn by the game.
import type { KAPLAYCtx } from 'kaplay'
import { C } from './art'

export function drawPay(
  k: KAPLAYCtx,
  col: (h: string) => ReturnType<KAPLAYCtx['rgb']>,
  l: { id: 'wide' | 'tall'; w: number; h: number },
  boss: { who: string; shirt: string; skin: string },
  age: number,
  t: number,
  still: boolean,
): void {
  const v2 = (x: number, y: number) => k.vec2(x, y)
  const wide = l.id === 'wide'
  const size = wide ? 3.7 : 2.7
  const base = l.h * (wide ? 0.97 : 0.95)
  const gap = wide ? 196 : 118
  const x = l.w / 2
  const cheer = still ? 0 : Math.abs(Math.sin(t * 4)) * 12
  const both = [[boss.who, x - gap, 0], ['intern', x + gap, cheer]] as const
  for (const [who, at, hop] of both) {
    k.drawEllipse({ pos: v2(at, base), radiusX: 26 * size, radiusY: 4 * size, color: col(C.ink), opacity: 0.3 })
    k.drawSprite({ sprite: who, pos: v2(at, base - hop), anchor: 'bot', width: 60 * size, height: 110 * size })
  }
  const give = still ? 1 : Math.min(1, age / 1.4)
  const ease = 1 - (1 - give) ** 3
  const from = x - gap + 24 * size
  const ex = from + (x + gap - 30 * size - from) * ease
  const ey = base - 46 * size - Math.sin(ease * Math.PI) * 20
  const es = wide ? 1.35 : 0.8
  // An arm for each, so the envelope is held and not floating.
  for (const [sx, tone, skin] of [[x - gap + 15 * size, boss.shirt, boss.skin], [x + gap - 15 * size, '#6a4fa3', '#6A4532']] as const) {
    const hand = v2(sx < x ? Math.min(ex - 40 * es, sx + 34 * size) : Math.max(ex + 40 * es, sx - 24 * size), ey + 18 * es)
    const shoulder = v2(sx, base - 44 * size)
    k.drawLine({ p1: shoulder, p2: hand, width: 9 * size * 0.7 + 6, color: col(C.ink) })
    k.drawLine({ p1: shoulder, p2: hand, width: 9 * size * 0.7, color: col(tone) })
    k.drawCircle({ pos: hand, radius: 4.6 * size, color: col(skin), outline: { width: 3, color: col(C.ink) } })
  }
  k.drawSprite({ sprite: 'envelope', pos: v2(ex, ey), anchor: 'center', width: 120 * es, height: 80 * es })
  for (let j = 0; j < 9; j++) {
    const p = still ? 0.2 + (j % 5) * 0.14 : Math.max(0, age - 1.3 - j * 0.12) / 1.5
    if (p <= 0 || (p >= 1 && !still)) continue
    const spread = (j - 4) * (wide ? 42 : 21)
    k.drawSprite({ sprite: 'coin', pos: v2(ex + spread * p, ey - 40 * es - Math.sin(Math.min(1, p) * Math.PI) * (wide ? 170 : 130)), anchor: 'center', width: 44 * es, height: 44 * es, angle: spread * p, opacity: still ? 1 : Math.min(1, (1 - p) * 4) })
  }
}
