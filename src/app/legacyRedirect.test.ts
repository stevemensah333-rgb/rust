import { describe, expect, it } from 'vitest'
import { legacyRedirectFor } from './legacyRedirect'

describe('legacyRedirectFor', () => {
  it('sends the old scenery structure routes to the town, selecting the investigation they illustrate', () => {
    expect(legacyRedirectFor('pier')).toEqual({ href: '#/explore', select: 'harbour' })
    expect(legacyRedirectFor('market')).toEqual({ href: '#/explore', select: 'market' })
    expect(legacyRedirectFor('bridge')).toEqual({ href: '#/explore', select: null })
    expect(legacyRedirectFor('pipeline')).toEqual({ href: '#/explore', select: null })
  })

  it('sends the retired shipyard mission to the shipyard place, and unknown ids to the hub', () => {
    expect(legacyRedirectFor('shipyard')).toEqual({ href: '#/explore', select: 'shipyard' })
    expect(legacyRedirectFor('nope')).toEqual({ href: '#/explore', select: null })
  })
})
