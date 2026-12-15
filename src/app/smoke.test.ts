import { expect, it } from 'vitest'

it('has IndexedDB in tests', () => {
  expect(typeof indexedDB).toBe('object')
})
