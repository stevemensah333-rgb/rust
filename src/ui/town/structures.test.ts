import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { town } from '../../content/town'
import { structureViews } from '../../town/townState'
import { StructureHotspot } from './StructureHotspot'
import { Bridge } from './structures/Bridge'
import { Market } from './structures/Market'
import { Pier } from './structures/Pier'
import { Pipeline } from './structures/Pipeline'
import { Shipyard } from './structures/Shipyard'

const ART = { Shipyard, Bridge, Pipeline, Pier, Market }
const draw = (Art: (p: { level: number }) => unknown, level: number) =>
  renderToStaticMarkup(createElement(Art as (p: { level: number }) => React.JSX.Element, { level }))

describe('the five structures', () => {
  for (const [name, Art] of Object.entries(ART)) {
    it(`${name}: level 0 draws no rust`, () => {
      expect(draw(Art, 0)).not.toContain('var(--rust-')
    })

    it(`${name}: level 0.8 draws rust with texture`, () => {
      const svg = draw(Art, 0.8)
      expect(svg).toContain('var(--rust-')
      // Pits are circles filled with the darkest rust; flakes are outlined with it.
      expect(svg).toMatch(/<circle[^>]*fill="var\(--rust-4\)"|stroke="var\(--rust-4\)"/)
    })
  }

  it("the shipyard's steel hull sits on a slipway; the pipeline shows warning signs; the pier has railings", () => {
    expect(draw(Shipyard, 0.5)).toContain('data-part="slipway"')
    expect(draw(Pipeline, 0.5)).toContain('data-part="warning-sign"')
    expect(draw(Pier, 0.5)).toContain('data-part="railing"')
  })

  it('the pipeline warning signs use no rust colours', () => {
    const signs = draw(Pipeline, 0.8).match(/<g data-part="warning-sign".*?<\/g>/g) ?? []
    expect(signs.length).toBeGreaterThan(0)
    for (const s of signs) expect(s).not.toContain('var(--rust-')
  })
})

describe('StructureHotspot', () => {
  const views = structureViews(town, [])
  const view = (id: string) => views.find((v) => v.structure.id === id)!
  const render = (id: string) =>
    renderToStaticMarkup(
      createElement('svg', null, createElement(StructureHotspot, { view: view(id), onComingSoon: () => {}, onFocusPlace: () => {} })),
    )

  it('the hotspot is a link for playable views and a button for coming-soon ones', () => {
    const ship = render('shipyard')
    expect(ship).toContain('<a')
    expect(ship).toContain('href="#/mission/shipyard"')
    expect(ship).toContain(`aria-label="${view('shipyard').label}"`)
    expect(ship).toContain('data-structure="shipyard"')
    expect(ship).toContain('data-level="0.65"')

    const pier = render('pier')
    expect(pier).toContain('role="button"')
    expect(pier).toContain('aria-disabled="true"')
    expect(pier).toContain('tabindex="0"')
    expect(pier).toContain(`aria-label="${view('pier').label}"`)
    expect(pier).not.toContain('href')
  })

  it('the name sign shows the name, and Coming soon on a locked structure', () => {
    expect(render('bridge')).toContain('>Bridge<')
    const market = render('market')
    expect(market).toContain('>Market<')
    expect(market).toMatch(/> ?Coming soon</)
  })
})
