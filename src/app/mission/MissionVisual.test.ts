import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { missions } from '../../content/missions'
import type { FixSelection } from '../../mission/flow'
import { missionVisualAdapterFor } from './MissionVisual'

const shipyard = missions.find((mission) => mission.id === 'shipyard')
if (!shipyard) throw new Error('shipyard mission missing')

const fix: FixSelection = { anodes: null, paint: false }

describe('mission visual adapters', () => {
  it('keeps the Shipyard artwork behind a structure-specific adapter', () => {
    const Visual = missionVisualAdapterFor('shipyard')
    const html = renderToStaticMarkup(
      createElement(Visual, { mission: shipyard, level: 0, fix, title: 'Shipyard preview' }),
    )

    expect(html).toContain('class="boat"')
    expect(html).toContain('aria-label="Shipyard preview"')
  })

  it('does not silently reuse the boat visual for unfinished structures', () => {
    expect(() => missionVisualAdapterFor('bridge')).toThrow('No mission visual adapter')
    expect(() => missionVisualAdapterFor('pipeline')).toThrow('No mission visual adapter')
  })

  it("requires the Shipyard's galvanic partner for its visual", () => {
    const Visual = missionVisualAdapterFor('shipyard')
    const withoutPartner = { ...shipyard, fix: { ...shipyard.fix, galvanicPartner: undefined } }

    expect(() =>
      renderToStaticMarkup(
        createElement(Visual, { mission: withoutPartner, level: 0, fix, title: 'Shipyard preview' }),
      ),
    ).toThrow('The Shipyard visual requires a galvanic partner')
  })
})
