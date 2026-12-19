// The inside-the-drop diagram must only ever show what the experiment model
// says: the sim's anode/cathode call, electrons anode → cathode through the
// metallic pathway, ions through the electrolyte (positive towards the
// cathode, negative towards the anode) — and honest no-cell states.
import { describe, expect, it } from 'vitest'
import { FLOWS, anodeEquation, dropletDiagram, flowActive } from './dropletModel'

describe('dropletDiagram roles come from the galvanic model', () => {
  it('steel with copper: steel is the anode, whichever side it stands on', () => {
    const a = dropletDiagram(['Fe', 'Cu'], true)
    const b = dropletDiagram(['Cu', 'Fe'], true)
    expect(a).toMatchObject({ kind: 'cell', anode: 'Fe', cathode: 'Cu' })
    expect(b).toMatchObject({ kind: 'cell', anode: 'Fe', cathode: 'Cu' })
  })

  it('the more active metal is always the anode', () => {
    expect(dropletDiagram(['Mg', 'Zn'], true)).toMatchObject({ kind: 'cell', anode: 'Mg', cathode: 'Zn' })
    expect(dropletDiagram(['Zn', 'Fe'], true)).toMatchObject({ kind: 'cell', anode: 'Zn', cathode: 'Fe' })
    expect(dropletDiagram(['Fe', 'Cu'], true)).toMatchObject({ kind: 'cell', anode: 'Fe', cathode: 'Cu' })
  })

  it('a disputed pair is flagged unconfirmed (lead/copper: midpoints put copper active)', () => {
    const d = dropletDiagram(['Pb', 'Cu'], true)
    expect(d).toMatchObject({ kind: 'cell', anode: 'Cu', cathode: 'Pb', unconfirmed: true })
  })
})

describe('honest no-cell states', () => {
  it('needs a metal in each beaker', () => {
    expect(dropletDiagram([null, null], false)).toEqual({ kind: 'empty' })
    expect(dropletDiagram(['Fe', null], false)).toEqual({ kind: 'empty' })
    expect(dropletDiagram([null, 'Cu'], false)).toEqual({ kind: 'empty' })
  })

  it('the same metal at both ends is no anode/cathode pair', () => {
    expect(dropletDiagram(['Cu', 'Cu'], true)).toMatchObject({ kind: 'same-metal', metal: 'Cu' })
  })

  it('tin/copper is too close to call (below the 50 mV threshold)', () => {
    const d = dropletDiagram(['Sn', 'Cu'], true)
    expect(d.kind).toBe('too-close')
    if (d.kind === 'too-close') {
      expect(d.nominalV).toBeLessThan(0.05)
      expect(d.unconfirmed).toBe(true)
    }
  })

  it('without electrolyte the cell cannot run', () => {
    expect(dropletDiagram(['Fe', 'Cu'], true, false)).toMatchObject({ kind: 'dry', pair: ['Fe', 'Cu'] })
  })
})

describe('anode half-equations', () => {
  it('divalent metals lose two electrons', () => {
    expect(anodeEquation('Fe')).toBe('Fe → Fe²⁺ + 2e⁻')
    expect(anodeEquation('Cu')).toBe('Cu → Cu²⁺ + 2e⁻')
    expect(anodeEquation('Mg')).toBe('Mg → Mg²⁺ + 2e⁻')
    expect(anodeEquation('Zn')).toBe('Zn → Zn²⁺ + 2e⁻')
  })

  it('aluminium loses three', () => {
    expect(anodeEquation('Al')).toBe('Al → Al³⁺ + 3e⁻')
  })
})

describe('flow directions', () => {
  it('electrons: anode to cathode, through the metallic pathway only', () => {
    const e = FLOWS.find((f) => f.carriers === 'electrons')
    expect(e).toMatchObject({ path: 'metallic', from: 'anode', to: 'cathode' })
  })

  it('positive ions travel through the electrolyte towards the cathode', () => {
    const p = FLOWS.find((f) => f.carriers === 'positive ions')
    expect(p).toMatchObject({ path: 'electrolyte', from: 'anode', to: 'cathode' })
  })

  it('negative ions travel through the electrolyte towards the anode', () => {
    const n = FLOWS.find((f) => f.carriers === 'negative ions')
    expect(n).toMatchObject({ path: 'electrolyte', from: 'cathode', to: 'anode' })
  })

  it('flow runs only in a closed cell', () => {
    expect(flowActive(dropletDiagram(['Fe', 'Cu'], true))).toBe(true)
    expect(flowActive(dropletDiagram(['Fe', 'Cu'], false))).toBe(false)
    expect(flowActive(dropletDiagram(['Cu', 'Cu'], true))).toBe(false)
    expect(flowActive(dropletDiagram(['Fe', 'Cu'], true, false))).toBe(false)
  })
})
