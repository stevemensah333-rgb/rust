// The bench builder is pure Three.js construction (no renderer), so the reusable
// components' contract is testable headlessly: every inventory item has a part,
// the counts stay compact, and the model state (placed / held / clipped / valid
// contact) drives positions, visibility and lead materials deterministically.
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { emptyBench, type BenchState } from '../../mission/bench'
import { BENCH_METALS } from './benchModel'
import { buildLabBench } from './labbenchScene'

const withState = (patch: Partial<BenchState>): BenchState => ({ ...emptyBench, ...patch })

describe('buildLabBench', () => {
  it('builds every inventory item as its own reusable part', () => {
    const build = buildLabBench()
    for (const m of BENCH_METALS) expect(build.items.has(m), m).toBe(true)
    expect(build.items.has('battery')).toBe(true)
    expect(build.items.has('coated')).toBe(true)
    expect(build.screenMesh.name).toBe('voltmeter-screen')
    build.dispose()
  })

  it('stays compact: shared geometries and cached materials', () => {
    const build = buildLabBench()
    expect(build.stats.geometries).toBeLessThanOrEqual(14)
    expect(build.stats.materials).toBeLessThanOrEqual(46)
    expect(build.stats.meshes).toBeGreaterThan(60)
    build.dispose()
  })

  it('rests strips in the tray, hides leads and the ring when idle', () => {
    const build = buildLabBench()
    build.setState(emptyBench, null)
    build.update(0, true)
    expect(build.leads.left.visible).toBe(false)
    expect(build.leads.right.visible).toBe(false)
    expect(build.ring.visible).toBe(false)
    const zn = build.items.get('Zn')!
    expect(zn.position.y).toBeCloseTo(2.2)
    build.dispose()
  })

  it('stands a placed strip in its beaker and lifts a held one to the hand', () => {
    const build = buildLabBench()
    build.setState(withState({ slots: ['Fe', null], clips: [false, false] }), null)
    build.update(0, true)
    expect(build.items.get('Fe')!.position.x).toBeCloseTo(-25)
    expect(build.items.get('Fe')!.position.y).toBeCloseTo(1)
    build.setState(withState({ held: 'Cu' }), null)
    build.update(0, true)
    expect(build.items.get('Cu')!.position.y).toBeCloseTo(11)
    expect(build.ring.visible).toBe(true)
    build.dispose()
  })

  it('shows clipped leads, then the live material and glow on valid contact', () => {
    const build = buildLabBench()
    const placed: BenchState = { slots: ['Fe', 'Cu'], clips: [false, false], held: null }
    build.setState(placed, null)
    expect(build.leads.left.visible).toBe(false)

    const clipped: BenchState = { ...placed, clips: [true, true] }
    build.setState(clipped, null)
    expect(build.leads.left.visible).toBe(true)
    expect(build.jaws.right.visible).toBe(true)
    const live = build.leads.left.material as THREE.MeshStandardMaterial
    expect(live.emissive.getHex()).toBe(0x3fe0c5)

    build.setState({ ...clipped, clips: [true, false] }, null)
    expect(build.leads.left.material).not.toBe(live)
    build.dispose()
  })

  it('rebuilds cleanly after disposal (toggle away and back)', () => {
    const first = buildLabBench()
    first.dispose()
    const second = buildLabBench()
    second.setState(withState({ slots: ['Zn', 'Sn'], clips: [true, true], held: null }), null)
    second.update(0, true)
    expect(second.items.get('Sn')!.position.x).toBeCloseTo(25)
    second.dispose()
  })
})
