import { describe, expect, it } from 'vitest'
import { CAREER_DISMISS_KEY, dismissCareer, isCareerDismissed, readDismissedCareers } from './careerDismiss'

function memoryStorage(): Storage {
  const m = new Map<string, string>()
  return {
    get length() {
      return m.size
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  }
}

describe('dismissed career cards', () => {
  it('starts with nothing hidden and remembers dismissals', () => {
    const s = memoryStorage()
    expect(readDismissedCareers(s)).toEqual([])
    expect(isCareerDismissed('marine-engineer', s)).toBe(false)
    dismissCareer('marine-engineer', s)
    expect(isCareerDismissed('marine-engineer', s)).toBe(true)
    expect(isCareerDismissed('poly-coat', s)).toBe(false)
    dismissCareer('poly-coat', s)
    expect(readDismissedCareers(s)).toEqual(['marine-engineer', 'poly-coat'])
    // Dismissing twice keeps one entry.
    dismissCareer('marine-engineer', s)
    expect(readDismissedCareers(s)).toHaveLength(2)
  })

  it('reads malformed or missing storage as nothing hidden, never throws', () => {
    const s = memoryStorage()
    s.setItem(CAREER_DISMISS_KEY, 'not json')
    expect(readDismissedCareers(s)).toEqual([])
    s.setItem(CAREER_DISMISS_KEY, JSON.stringify([1, 'ok', null]))
    expect(readDismissedCareers(s)).toEqual(['ok'])
    expect(readDismissedCareers(null)).toEqual([])
    expect(() => dismissCareer('x', null)).not.toThrow()
  })
})
