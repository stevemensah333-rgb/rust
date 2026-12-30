// Per-student save for the Experiment 4 market game, kept like the
// other games: game progress and rewards only.
import type { ExperimentDefinition } from '../content/types'
import { validMarketRecord, type MarketRecord } from '../game/market/marketModel'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

export const MARKET_KEY_PREFIX = 'market:'
export const marketKey = (profileId: string) => `${MARKET_KEY_PREFIX}${profileId}`
export const readMarket = (value: unknown, def: ExperimentDefinition) => validMarketRecord(value, def.explanation.length)

export async function loadMarket(profileId: string, def: ExperimentDefinition, database: RustCoastDb = db): Promise<MarketRecord | null> {
  try {
    const row = await database.meta.get(marketKey(profileId))
    return row ? readMarket(row.value, def) : null
  } catch {
    return null
  }
}

let queue: Promise<unknown> = Promise.resolve()
/** Saves run in order, so a quick second save cannot be overtaken by the first. */
export function saveMarket(profileId: string, record: MarketRecord, database: RustCoastDb = db): Promise<void> {
  const run = queue.catch(() => undefined).then(async () => {
    await database.meta.put({ key: marketKey(profileId), value: record, schemaVersion: SCHEMA_VERSION })
  })
  queue = run
  return run
}
