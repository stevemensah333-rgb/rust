import { db, type RustCoastDb } from '../data/db'
import { SCHEMA_VERSION } from '../data/schema'

export const TEACHER_PIN_KEY = 'teacher-pin-sha256'
const TEACHER_UNLOCKED_KEY = 'rust-coast:teacher-unlocked'

function pinMetaHash(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || !('hash' in value)) return null
  const hash = (value as { hash?: unknown }).hash
  return typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash) ? hash : null
}

export function validTeacherPin(pin: string): boolean {
  return /^\d{4}$/.test(pin)
}

export async function hashTeacherPin(pin: string): Promise<string> {
  if (!validTeacherPin(pin)) throw new Error('pinMustBeFourDigits')
  if (!globalThis.crypto?.subtle) throw new Error('pinHashUnavailable')
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(`rust-coast-local-pin:${pin}`))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function teacherPinIsSet(database: RustCoastDb = db): Promise<boolean> {
  const record = await database.meta.get(TEACHER_PIN_KEY)
  return pinMetaHash(record?.value) !== null
}

export async function saveTeacherPin(pin: string, database: RustCoastDb = db): Promise<void> {
  const hash = await hashTeacherPin(pin)
  await database.meta.put({ key: TEACHER_PIN_KEY, value: { hash }, schemaVersion: SCHEMA_VERSION })
  markTeacherUnlocked()
}

export async function verifyTeacherPin(pin: string, database: RustCoastDb = db): Promise<boolean> {
  const record = await database.meta.get(TEACHER_PIN_KEY)
  const storedHash = pinMetaHash(record?.value)
  if (!storedHash || !validTeacherPin(pin)) return false
  return (await hashTeacherPin(pin)) === storedHash
}

export function isTeacherUnlocked(): boolean {
  try {
    return globalThis.sessionStorage?.getItem(TEACHER_UNLOCKED_KEY) === '1'
  } catch {
    return false
  }
}

export function markTeacherUnlocked(): void {
  try {
    globalThis.sessionStorage?.setItem(TEACHER_UNLOCKED_KEY, '1')
  } catch {
    // The current React session still unlocks; another reload will ask for the PIN again.
  }
}

export function lockTeacher(): void {
  try {
    globalThis.sessionStorage?.removeItem(TEACHER_UNLOCKED_KEY)
  } catch {
    // No persistent unlock is kept when sessionStorage is blocked.
  }
}
