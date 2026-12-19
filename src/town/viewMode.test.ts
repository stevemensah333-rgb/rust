import { describe, expect, it } from 'vitest'
import { townViewFor } from './viewMode'

describe('townViewFor: the picked button and the town on screen always agree', () => {
  it('Flat map picked (the default) shows the flat map with Flat map pressed', () => {
    expect(townViewFor('2d', false)).toEqual({
      view: 'map',
      flatMapPressed: true,
      model3dPressed: false,
      model3dDisabled: false,
    })
  })

  it('3D model picked shows the 3D model with 3D model pressed', () => {
    expect(townViewFor('3d', false)).toEqual({
      view: 'diorama',
      flatMapPressed: false,
      model3dPressed: true,
      model3dDisabled: false,
    })
  })

  it('after a 3D failure the flat map shows and is pressed, and 3D model is disabled', () => {
    for (const mode of ['2d', '3d'] as const) {
      expect(townViewFor(mode, true)).toEqual({
        view: 'map',
        flatMapPressed: true,
        model3dPressed: false,
        model3dDisabled: true,
      })
    }
  })

  it('exactly one button is pressed in every state', () => {
    for (const mode of ['2d', '3d'] as const) {
      for (const failed of [false, true]) {
        const d = townViewFor(mode, failed)
        expect(d.flatMapPressed !== d.model3dPressed).toBe(true)
      }
    }
  })
})
