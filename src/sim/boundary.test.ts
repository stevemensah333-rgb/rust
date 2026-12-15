import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

it('src/sim never imports React, the DOM or browser storage', () => {
  const dir = 'src/sim'
  const offenders = readdirSync(dir)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .filter((f) =>
      /from ['"](react|react-dom|dexie|motion)|\b(window|document|localStorage|indexedDB|navigator)\b/.test(
        readFileSync(join(dir, f), 'utf8'),
      ),
    )
  expect(offenders).toEqual([])
})
