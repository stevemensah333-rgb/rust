import { describe, expect, it } from 'vitest'
import { legacyRedirectFor } from './legacyRedirect'

describe('legacyRedirectFor', () => {
  it('sends the old scenery structure routes to the town, selecting the investigation they illustrate', () => {
    expect(legacyRedirectFor('pier')).toEqual({ href: '#/explore', select: 'harbour' })
    expect(legacyRedirectFor('market')).toEqual({ href: '#/explore', select: 'market' })
    expect(legacyRedirectFor('bridge')).toEqual({ href: '#/explore', select: null })
    expect(legacyRedirectFor('pipeline')).toEqual({ href: '#/explore', select: null })
  })

  it('keeps the playable legacy shipyard mission and ignores unknown ids', () => {
    expect(legacyRedirectFor('shipyard')).toBeNull()
    expect(legacyRedirectFor('nope')).toBeNull()
  })
})
