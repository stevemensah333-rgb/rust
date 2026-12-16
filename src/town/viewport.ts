export type ViewportKind = 'full' | 'phone-landscape' | 'phone-portrait'

/** A phone is a viewport whose shorter side is under 500 CSS px. */
export function viewportKind(w: number, h: number): ViewportKind {
  if (Math.min(w, h) >= 500) return 'full'
  return w > h ? 'phone-landscape' : 'phone-portrait'
}
