// Skippable career cards: which real-work cards the learner has hidden, kept
// as a small localStorage preference (never progress, never backed up — like
// the sound mute). Missing, malformed or blocked storage reads as "nothing
// hidden", so a card simply shows again on a fresh/blocked device.

export const CAREER_DISMISS_KEY = 'rust-coast:dismissed-careers:v1'

function store(explicit?: Storage | null): Storage | null {
  try {
    return explicit ?? globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function readDismissedCareers(explicit?: Storage | null): string[] {
  try {
    const raw = store(explicit)?.getItem(CAREER_DISMISS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

export function isCareerDismissed(careerId: string, explicit?: Storage | null): boolean {
  return readDismissedCareers(explicit).includes(careerId)
}

export function dismissCareer(careerId: string, explicit?: Storage | null): void {
  try {
    const ids = new Set(readDismissedCareers(explicit))
    ids.add(careerId)
    store(explicit)?.setItem(CAREER_DISMISS_KEY, JSON.stringify([...ids]))
  } catch {
    /* storage blocked: the card just reappears next visit */
  }
}
