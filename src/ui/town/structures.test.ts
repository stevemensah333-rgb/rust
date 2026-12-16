import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { town } from '../../content/town'
import { structureViews } from '../../town/townState'
import { ART as ART_BY_ID, StructureHotspot } from './StructureHotspot'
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

  it('unfixed playable places show leaning warning signs; restored ones take them down', () => {
    for (const Art of [Shipyard, Bridge, Pipeline]) {
      expect(draw(Art, 0.9)).toMatch(/data-part="warning-sign" transform="rotate\(-?\d/)
      expect(draw(Art, 0)).not.toContain('data-part="warning-sign"')
    }
  })

  it('heavy rust weeps streaks that sit inside the steel; clean steel has none', () => {
    for (const Art of [Shipyard, Bridge, Pipeline, Pier, Market]) {
      const svg = draw(Art, 0.95)
      expect(svg).toContain('data-part="streaks"')
      // Every streak group is inside a data-steel group (the "rust only on steel" rule).
      const steel = svg.split('<g data-steel="">').slice(1)
      expect(steel.some((g) => g.includes('data-part="streaks"'))).toBe(true)
      expect(draw(Art, 0)).not.toContain('data-part="streaks"')
    }
  })

  it("the shipyard's deck and bow rust with the hull", () => {
    const hull = draw(Shipyard, 0.9).split('data-part="hull"')[1]!.split('data-part="crane"')[0]!
    expect(hull.split('data-steel=""').length - 1).toBe(4)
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
    expect(ship).toContain('data-level="0.90"')

    const pier = render('pier')
    expect(pier).toContain('role="button"')
    expect(pier).toContain('aria-disabled="true"')
    expect(pier).toContain('tabindex="0"')
    expect(pier).toContain(`aria-label="${view('pier').label}"`)
    expect(pier).not.toContain('href')
  })

  it('the signboard shows earned stars filled and the rest open, and hangs a Coming soon plank on locked places', () => {
    const seeded = structureViews(town, [{ id: 'explore:shipyard', profileId: 'explore', missionId: 'shipyard', status: 'solved', stars: 2, checkpoint: null, predictions: [], updatedAt: 0, schemaVersion: 1 }])
    const ship = renderToStaticMarkup(
      createElement('svg', null, createElement(StructureHotspot, { view: seeded.find((v) => v.structure.id === 'shipyard')!, onComingSoon: () => {}, onFocusPlace: () => {} })),
    )
    expect(ship.match(/data-star="earned"/g)).toHaveLength(2)
    expect(ship.match(/data-star="open"/g)).toHaveLength(1)
    // A coming-soon place has one plank with the name and "Coming soon", and no stars.
    expect(render('pier').match(/town-sign-plaque/g)).toHaveLength(1)
    expect(render('pier')).toMatch(/class="town-sign-line"> ?Coming soon</)
    expect(render('pier')).not.toContain('data-star')
    expect(render('bridge')).not.toContain('town-sign-line')
  })

  it('every signboard stands on the ground beside its place, its plank a short way up', () => {
    for (const [id, { shape }] of Object.entries(ART_BY_ID)) {
      expect(shape.sign[2], id).toBe(0)
      expect(shape.post, id).toBeLessThanOrEqual(12)
    }
  })

  it('draws the zinc gleam only when asked', () => {
    const v = view('shipyard')
    const html = (gleam: boolean) =>
      renderToStaticMarkup(createElement('svg', null, createElement(StructureHotspot, { view: v, onComingSoon: () => {}, onFocusPlace: () => {}, gleam })))
    expect(html(false)).not.toContain('data-gleam')
    expect(html(true)).toContain('data-gleam')
  })

  it('the gleam shines on the steel only: the hull, not the slipway or the crane', () => {
    const { shape } = ART_BY_ID.shipyard
    const v = view('shipyard')
    const html = renderToStaticMarkup(createElement('svg', null, createElement(StructureHotspot, { view: v, onComingSoon: () => {}, onFocusPlace: () => {}, gleam: true })))
    const mask = html.slice(html.indexOf('<mask'), html.indexOf('</mask>'))
    // The hull's four steel faces show the gleam; the wheelhouse and the crane in front are masked off.
    expect(shape.steel).toHaveLength(4)
    expect(mask.match(/fill="#fff"/g)).toHaveLength(4)
    expect(mask.match(/fill="#000"/g)!.length).toBe(shape.front!.length)
    // The slipway (the first three outline shapes) is not steel.
    for (const slip of shape.outline.slice(0, 3)) expect(mask).not.toContain(`points="${slip}"`)
    for (const [id, art] of Object.entries(ART_BY_ID)) expect(art.shape.steel.length, id).toBeGreaterThan(0)
  })

  it('the name sign shows the name, and Coming soon on a locked structure', () => {
    expect(render('bridge')).toContain('>Bridge<')
    const market = render('market')
    expect(market).toContain('>Market<')
    expect(market).toMatch(/> ?Coming soon</)
  })
})
