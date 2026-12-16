import { describe, expect, it } from 'vitest'
import { viewportKind } from './viewport'

describe('viewportKind', () => {
  it.each([
    [1366, 768, 'full'],
    [1024, 768, 'full'],
    [768, 1024, 'full'],
    [844, 390, 'phone-landscape'],
    [390, 844, 'phone-portrait'],
    [499, 900, 'phone-portrait'],
    [500, 900, 'full'],
  ])('%i×%i is %s', (w, h, kind) => {
    expect(viewportKind(w, h)).toBe(kind)
  })
})
