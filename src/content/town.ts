import type { TownSpec } from './types'

// Layout follows the geography in design §5, with the sea along the bottom edge.
// Tiles are isometric (x right-down, y left-down), kept in 0..12 so everything stays inside the world.
// Everything here is a Game value or Story value, never science.
export const town: TownSpec = {
  // Game value: a little larger than a 1366×768 screen, so panning stays gentle.
  world: { w: 1600, h: 900 },
  structures: [
    {
      id: 'shipyard',
      missionId: 'shipyard',
      availability: 'playable',
      unsolvedLevel: 0.9, // Story value: a working hull in harbour water, rusting through
      tile: { x: 2, y: 8 }, // harbour, bottom-left
      setting: 'harbour',
    },
    {
      id: 'bridge',
      missionId: 'bridge',
      availability: 'playable',
      unsolvedLevel: 0.86, // Story value: river-mouth spray on the truss
      tile: { x: 8, y: 4 }, // river mouth, centre-right
      setting: 'river-mouth',
    },
    {
      id: 'pipeline',
      missionId: 'pipeline',
      availability: 'playable',
      unsolvedLevel: 0.92, // Story value: wet shore, the second rustiest
      tile: { x: 11, y: 6 }, // along the shore to a jetty on the right
      setting: 'shore',
    },
    {
      id: 'pier',
      missionId: 'pier',
      availability: 'coming-soon',
      unsolvedLevel: 0.95, // Story value: salt spray makes it the rustiest
      tile: { x: 7, y: 8 }, // beach, bottom-centre
      setting: 'salt-spray',
    },
    {
      id: 'market',
      missionId: 'market',
      availability: 'coming-soon',
      unsolvedLevel: 0.82, // Story value: inland street, the least rust
      tile: { x: 5, y: 5 }, // market street, centre
      setting: 'street',
    },
  ],
  // Game values: sparse so the structures read clearly.
  ambient: { canoes: 3, walkers: 4, gulls: 2 },
  // Game values: resting spots, clear of the five structures. Canoes on the water,
  // walkers on the street and beach, gulls over the sea, waves out past the shore.
  ambientTiles: {
    // Two pulled up on the beach to the right of the pier, one afloat in the bay.
    canoes: [{ x: 8.0, y: 7.3, beached: true }, { x: 8.9, y: 6.7, beached: true }, { x: 9.8, y: 9.6 }],
    walkers: [{ x: 3.6, y: 6.6 }, { x: 6.9, y: 6.55 }, { x: 5.2, y: 8.7 }, { x: 9.8, y: 5.2 }],
    gulls: [{ x: 6, y: 11 }, { x: 11.5, y: 8.5 }],
    waves: [{ x: 1, y: 13 }, { x: 5, y: 12.5 }, { x: 8.5, y: 11.5 }, { x: 11.5, y: 10 }, { x: 14.5, y: 7.5 }],
  },
}
