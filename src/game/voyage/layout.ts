// Where things stand in the scene, in world units. The canvas art and the real
// HTML buttons on top of it both read these numbers, so they always line up.
export interface StageLayout {
  id: 'wide' | 'tall'
  w: number
  h: number
  /** Porthole opening. */
  win: { x: number; y: number; w: number; h: number }
  /** Bottom centre and scale of each cup. */
  cups: readonly { x: number; y: number }[]
  cupScale: number
  /** Centre of each crew member. */
  crew: readonly { x: number; y: number }[]
  crewScale: number
  tableY: number
}

/** Left-to-right order on the bench, so electrons run anode → metal → cathode. */
export const CREW_ORDER = ['anode', 'metallic', 'cathode', 'electrolyte'] as const
export const crewPlace = (id: string) => CREW_ORDER.indexOf(id as (typeof CREW_ORDER)[number])
export const CREW_BOX = { w: 200, h: 220 }

export const CUP_W = 170
export const CUP_H = 196

export const LAYOUTS: Readonly<Record<StageLayout['id'], StageLayout>> = {
  wide: {
    id: 'wide',
    w: 1280,
    h: 600,
    win: { x: 210, y: 28, w: 860, h: 140 },
    cups: [{ x: 385, y: 482 }, { x: 625, y: 482 }, { x: 865, y: 482 }, { x: 1105, y: 482 }],
    cupScale: 1,
    crew: [{ x: 220, y: 372 }, { x: 500, y: 372 }, { x: 780, y: 372 }, { x: 1060, y: 372 }],
    crewScale: 1,
    tableY: 452,
  },
  tall: {
    id: 'tall',
    w: 440,
    h: 690,
    win: { x: 40, y: 22, w: 360, h: 92 },
    cups: [{ x: 118, y: 332 }, { x: 322, y: 332 }, { x: 118, y: 584 }, { x: 322, y: 584 }],
    cupScale: 0.86,
    crew: [{ x: 122, y: 238 }, { x: 318, y: 238 }, { x: 318, y: 470 }, { x: 122, y: 470 }],
    crewScale: 0.8,
    tableY: 578,
  },
}
