// V3.2 G04: which achievements (and rank) to announce, compared with what
// this device already announced for the learner. A UI preference only: never
// evidence, never a grant, never backed up.
import { describe, expect, it } from 'vitest'
import type { AchievementId } from '../content/achievements'
import { ranks } from '../content/ranks'
import { announceDiff, sanitiseAnnounced, type AnnouncedRecord } from './announce'

const rank = (id: string) => ranks.find((r) => r.id === id)!
const set = (...ids: AchievementId[]) => new Set<AchievementId>(ids)
const record = (achievements: AchievementId[], rankId = 'coastal-observer'): AnnouncedRecord => ({ version: 1, achievements, rank: rankId })

describe('announceDiff', () => {
  it('first load (nothing stored) records the earned set silently: no toast for old work', () => {
    const d = announceDiff(null, set('corrosion-detective', 'keen-observer'), rank('junior-investigator'))
    expect(d.achievements).toEqual([])
    expect(d.rank).toBeNull()
    expect(d.next).toEqual(record(['keen-observer', 'corrosion-detective'], 'junior-investigator'))
  })

  it('first load with no evidence stores an empty set at the first rank', () => {
    const d = announceDiff(null, set(), rank('coastal-observer'))
    expect(d).toEqual({ achievements: [], rank: null, next: record([]) })
  })

  it('announces only achievements that are new since the stored set, in display order', () => {
    const d = announceDiff(record(['keen-observer']), set('scientific-thinker', 'keen-observer', 'corrosion-detective'), rank('coastal-observer'))
    expect(d.achievements).toEqual(['corrosion-detective', 'scientific-thinker'])
    expect(d.next.achievements).toEqual(['keen-observer', 'corrosion-detective', 'scientific-thinker'])
  })

  it('announces a higher rank once, then never again for the same rank', () => {
    const first = announceDiff(record([]), set('corrosion-detective'), rank('junior-investigator'))
    expect(first.rank?.id).toBe('junior-investigator')
    expect(first.achievements).toEqual(['corrosion-detective'])
    const again = announceDiff(first.next, set('corrosion-detective'), rank('junior-investigator'))
    expect(again.achievements).toEqual([])
    expect(again.rank).toBeNull()
    expect(again.next).toEqual(first.next)
  })

  it('is idempotent: repeating with the stored result announces nothing (reload)', () => {
    const earned = set('keen-observer', 'corrosion-detective', 'field-researcher')
    const a = announceDiff(record(['keen-observer']), earned, rank('junior-investigator'))
    const b = announceDiff(a.next, earned, rank('junior-investigator'))
    expect(b.achievements).toEqual([])
    expect(b.rank).toBeNull()
  })

  it('never re-announces after evidence goes away and comes back (restore an older backup, then a newer one)', () => {
    const announced = announceDiff(record([]), set('corrosion-detective'), rank('junior-investigator')).next
    const older = announceDiff(announced, set(), rank('coastal-observer'))
    expect(older.achievements).toEqual([])
    expect(older.rank).toBeNull()
    // The stored set only grows; the highest announced rank is kept.
    expect(older.next).toEqual(announced)
    const newer = announceDiff(older.next, set('corrosion-detective'), rank('junior-investigator'))
    expect(newer.achievements).toEqual([])
    expect(newer.rank).toBeNull()
  })

  it('a restore that brings achievements new to this device announces them once', () => {
    const stored = record(['keen-observer'], 'junior-investigator')
    const d = announceDiff(stored, set('keen-observer', 'metal-master', 'circuit-explorer'), rank('materials-explorer'))
    expect(d.achievements).toEqual(['metal-master', 'circuit-explorer'])
    expect(d.rank?.id).toBe('materials-explorer')
    expect(announceDiff(d.next, set('keen-observer', 'metal-master', 'circuit-explorer'), rank('materials-explorer')).achievements).toEqual([])
  })

  it('does not change its inputs', () => {
    const stored = record(['keen-observer'])
    const earned = set('keen-observer', 'metal-master')
    announceDiff(stored, earned, rank('junior-investigator'))
    expect(stored).toEqual(record(['keen-observer']))
    expect([...earned]).toEqual(['keen-observer', 'metal-master'])
  })
})

describe('sanitiseAnnounced', () => {
  it('keeps a valid record, in display order, without duplicates or unknown ids', () => {
    expect(sanitiseAnnounced({ version: 1, achievements: ['metal-master', 'keen-observer', 'metal-master', 'made-up'], rank: 'harbour-detective' })).toEqual(
      record(['keen-observer', 'metal-master'], 'harbour-detective'),
    )
  })

  it('treats a missing or damaged record as nothing stored (so it re-seeds silently)', () => {
    expect(sanitiseAnnounced(undefined)).toBeNull()
    expect(sanitiseAnnounced(null)).toBeNull()
    expect(sanitiseAnnounced('x')).toBeNull()
    expect(sanitiseAnnounced({ version: 1, achievements: 'keen-observer', rank: 'coastal-observer' })).toBeNull()
    expect(sanitiseAnnounced({ version: 1, achievements: [], rank: 'not-a-rank' })).toBeNull()
    expect(sanitiseAnnounced({ version: 2, achievements: [], rank: 'coastal-observer' })).toBeNull()
  })
})
