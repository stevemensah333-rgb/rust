import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../data/db'
import { isTeacherUnlocked, lockTeacher, saveTeacherPin, teacherPinIsSet, validTeacherPin, verifyTeacherPin } from './pin'

beforeEach(async () => {
  const session = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => session.get(key) ?? null,
    setItem: (key: string, value: string) => { session.set(key, value) },
    removeItem: (key: string) => { session.delete(key) },
  })
  lockTeacher()
  await db.delete()
  await db.open()
})

afterEach(() => vi.unstubAllGlobals())

describe('teacher PIN mode', () => {
  it('accepts four digits only', () => {
    expect(validTeacherPin('1234')).toBe(true)
    for (const pin of ['123', '12345', '12a4', '', '１２３４']) expect(validTeacherPin(pin)).toBe(false)
  })

  it('stores a local hash, unlocks this session, and verifies without keeping the PIN', async () => {
    expect(await teacherPinIsSet()).toBe(false)
    await saveTeacherPin('2468')
    expect(await teacherPinIsSet()).toBe(true)
    expect(isTeacherUnlocked()).toBe(true)
    const stored = await db.meta.get('teacher-pin-sha256')
    expect(JSON.stringify(stored)).not.toContain('2468')
    expect(await verifyTeacherPin('2468')).toBe(true)
    expect(await verifyTeacherPin('1111')).toBe(false)
    lockTeacher()
    expect(isTeacherUnlocked()).toBe(false)
  })
})
