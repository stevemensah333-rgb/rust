import type { DialogueScene } from './types'

export const dialogue: DialogueScene[] = [
  {
    id: 'shipyard-brief',
    characterId: 'marine-engineer',
    lines: [
      { text: 'My new propeller is copper. Three months in the water and the steel next to it is already pitted.', expression: 'worried' },
      { text: "Two metals, one sea. Something's going on, and I need to know what before I lose the boat.", expression: 'thinking' },
      { text: "Can you test it on the bench? Steel, copper, salt water. Tell me which one's paying for this.", expression: 'neutral' },
    ],
  },
  {
    id: 'shipyard-success',
    characterId: 'marine-engineer',
    lines: [
      { text: "Twenty years and the hull's still sound.", expression: 'happy' },
      {
        text: "The anodes gave themselves up so the steel didn't have to. Real ships use paint as well as anodes. You'll try paint at the bridge.",
        expression: 'happy',
      },
      { text: 'Here, take my card. Engineers like you keep boats like mine afloat.', expression: 'neutral' },
    ],
  },
  {
    id: 'shipyard-failure',
    characterId: 'marine-engineer',
    lines: [
      { text: "Huh. That hull didn't make it.", expression: 'surprised' },
      { text: "Something was still eating the steel. Let's go back to the bench and look again.", expression: 'thinking' },
    ],
  },
]
