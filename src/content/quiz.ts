import type { QuizQuestion } from './types'

export const quiz: QuizQuestion[] = [
  {
    id: 'shipyard-why-steel',
    missionId: 'shipyard',
    prompt: 'Why did the steel corrode and not the copper?',
    choices: [
      { id: 'active', text: 'Steel is more active, so it became the anode and lost electrons.' },
      { id: 'strong', text: 'Copper is a stronger metal' },
      { id: 'salt', text: 'Salt water only attacks steel' },
      { id: 'clean', text: 'The copper was cleaner' },
    ],
    correctChoiceId: 'active',
    hint: 'Look at which metal the electrons left in the drop.',
    galvanicPair: null,
  },
  {
    id: 'shipyard-electrons',
    missionId: 'shipyard',
    prompt: 'How do the electrons get from the steel to the copper?',
    choices: [
      { id: 'wire', text: 'Through the metal wire that joins them.' },
      { id: 'water', text: 'Through the salt water' },
      { id: 'air', text: 'Through the air' },
    ],
    correctChoiceId: 'wire',
    hint: 'Ions move in the water. Electrons need metal.',
    galvanicPair: null,
  },
]
