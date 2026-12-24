// Curated examples for Field Scan (V3.1 A15): the clearly labelled
// alternative for a learner who cannot go and look at real objects. Each
// one is a short plain description of an everyday object, saved with the
// 'curated-example' provenance and always shown as a curated example,
// never as the learner's own field record.
//
// Text only: no images, so no asset licence is involved. No scientific
// values, materials claims beyond what the description says, or safety
// judgements. NEEDS EDUCATOR REVIEW (wording and fit to each assignment)
// before release; recorded in docs/archive/development-history.md (V3.1 A15).
import type { FieldObservationTag, FieldTaskId } from './tasks'

export interface CuratedFieldExample {
  id: string
  /** The field task this example answers. */
  taskId: FieldTaskId
  /** What the learner reads, and what is saved as the description. */
  caption: string
  /** Fixed by the example: what it shows. */
  tags: readonly FieldObservationTag[]
}

export const curatedFieldExamples: readonly CuratedFieldExample[] = [
  {
    id: 'curated:seaside-railing',
    taskId: 'field:visible-corrosion',
    caption: 'A steel railing by the sea. Where the paint has worn away there are rough orange-brown patches that flake at the edges.',
    tags: ['visible-corrosion'],
  },
  {
    id: 'curated:painted-gate',
    taskId: 'field:protective-coating',
    caption: 'A painted metal gate. The paint is smooth and covers the metal everywhere except one scratched corner.',
    tags: ['protective-coating'],
  },
  {
    id: 'curated:fence-posts',
    taskId: 'field:coated-vs-uncoated',
    caption: 'Two steel fence posts side by side. The painted one is smooth and even. The bare one has orange-brown rust along its length.',
    tags: ['coated-object', 'uncoated-object'],
  },
]

export function curatedExampleFor(taskId: FieldTaskId): CuratedFieldExample | undefined {
  return curatedFieldExamples.find((e) => e.taskId === taskId)
}
