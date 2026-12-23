import { describe, expect, it } from 'vitest'
import { afterMeasure, decideRender, measuredMedian, medianFrame, type DeviceSignals } from './renderMode'

const laptop: DeviceSignals = { webgl: true, softwareRenderer: false, deviceMemory: 8, cores: 8, saveData: false, coarsePointer: false, viewport: 'full' }

describe('decideRender', () => {
  it('prefers full 3D on a capable laptop', () => {
    expect(decideRender(laptop, null, false)).toEqual({ offer3d: true, render: '3d', lite: false, capable: true })
  })

  it('never treats WebGL alone as enough: a software renderer gets the map by default', () => {
    const d = decideRender({ ...laptop, softwareRenderer: true }, null, false)
    expect(d).toMatchObject({ offer3d: true, render: '2d', capable: false, lite: true })
  })

  it('keeps 3D off by default on weak or data-saving devices, but still offers it', () => {
    for (const s of [{ deviceMemory: 2 }, { cores: 2 }, { saveData: true }]) {
      expect(decideRender({ ...laptop, ...s }, null, false)).toMatchObject({ offer3d: true, render: '2d', capable: false })
    }
    expect(decideRender({ ...laptop, deviceMemory: 4 }, null, false)).toMatchObject({ render: '3d', lite: true })
  })

  it('remembers a device that measured slow', () => {
    expect(decideRender(laptop, null, true)).toMatchObject({ render: '2d', capable: false, lite: true })
  })

  it('portrait phones get the illustrated map and are not offered 3D, even if chosen before', () => {
    expect(decideRender({ ...laptop, viewport: 'phone-portrait', coarsePointer: true }, '3d', false)).toMatchObject({ offer3d: false, render: '2d' })
  })

  it('landscape phones and touch tablets are offered light 3D, map by default', () => {
    for (const viewport of ['phone-landscape', 'full'] as const) {
      const d = decideRender({ ...laptop, viewport, coarsePointer: true }, null, false)
      expect(d).toMatchObject({ offer3d: true, render: '2d', lite: true })
      expect(decideRender({ ...laptop, viewport, coarsePointer: true }, '3d', false).render).toBe('3d')
    }
  })

  it("the learner's choice wins wherever 3D is offered", () => {
    expect(decideRender(laptop, '2d', false).render).toBe('2d')
    expect(decideRender({ ...laptop, softwareRenderer: true }, '3d', false).render).toBe('3d')
  })

  it('without WebGL there is only the map', () => {
    expect(decideRender({ ...laptop, webgl: false }, '3d', false)).toMatchObject({ offer3d: false, render: '2d' })
  })
})

describe('frame measurement', () => {
  it('takes the median after warm-up and needs enough frames', () => {
    expect(medianFrame([500, 500, ...Array(20).fill(16.7)], 2)).toBeCloseTo(16.7)
    expect(medianFrame([16, 16, 16])).toBeNull()
  })

  it('falls back only when slow and 3D was not the learner’s choice', () => {
    expect(afterMeasure(16.7, false)).toBe('keep')
    expect(afterMeasure(null, false)).toBe('keep')
    expect(afterMeasure(80, false)).toBe('fall-back')
    expect(afterMeasure(80, true)).toBe('keep')
  })
})

describe('measuredMedian', () => {
  it('uses the usual warm-up when there were plenty of frames', () => {
    expect(measuredMedian([...Array(10).fill(500), ...Array(60).fill(16)])).toBe(16)
  })
  it('measures a device too slow to give 20 frames in time on what it gave', () => {
    expect(measuredMedian([900, 700, 400, 420, 410, 430])).toBe(420)
    expect(afterMeasure(measuredMedian([900, 700, 400, 420, 410, 430]), false)).toBe('fall-back')
    expect(measuredMedian([400, 400, 400])).toBeNull()
  })
})
