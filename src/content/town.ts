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
      unsolvedLevel: 0.65, // Story value
      tile: { x: 2, y: 8 }, // harbour, bottom-left
      setting: 'harbour',
    },
    {
      id: 'bridge',
      missionId: 'bridge',
      availability: 'playable',
      unsolvedLevel: 0.55, // Story value
      tile: { x: 8, y: 4 }, // river mouth, centre-right
      setting: 'river-mouth',
    },
    {
      id: 'pipeline',
      missionId: 'pipeline',
      availability: 'playable',
      unsolvedLevel: 0.7, // Story value
      tile: { x: 11, y: 6 }, // along the shore to a jetty on the right
      setting: 'shore',
    },
    {
      id: 'pier',
      missionId: 'pier',
      availability: 'coming-soon',
      unsolvedLevel: 0.8, // Story value: salt spray makes it the rustiest
      tile: { x: 7, y: 8 }, // beach, bottom-centre
      setting: 'salt-spray',
    },
    {
      id: 'market',
      missionId: 'market',
      availability: 'coming-soon',
      unsolvedLevel: 0.35, // Story value: inland street, the least rust
      tile: { x: 5, y: 5 }, // market street, centre
      setting: 'street',
    },
  ],
  // Game values: sparse so the structures read clearly.
  ambient: { canoes: 3, walkers: 4, gulls: 2 },
}
