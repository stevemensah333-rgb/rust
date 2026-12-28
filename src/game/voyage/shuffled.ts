import type { ExplanationItemDef } from '../../content/types'

/** A fixed, per-question order that does not follow the answer key. */
export function shuffled(item: ExplanationItemDef) {
  const weight = (id: string) => [...`${item.id}/${id}`].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7)
  return [...item.choices].sort((a, b) => weight(a.id) - weight(b.id))
}
