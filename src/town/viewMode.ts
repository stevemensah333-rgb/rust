// Which town drawing is on screen: the flat map or the 3D model. Pure
// TypeScript, no React or DOM. This one decision drives the rendered view,
// both toggle buttons' pressed states and the screen's data attribute, so
// the button a learner picks always matches the town they see. When the 3D
// model has failed, the flat map is shown and pressed, and the 3D button is
// disabled — whatever the learner last picked.

export type TownViewMode = '2d' | '3d'

export interface TownViewDecision {
  /** The town drawing on screen: 'map' is the flat map, 'diorama' the 3D model. */
  view: 'map' | 'diorama'
  flatMapPressed: boolean
  model3dPressed: boolean
  model3dDisabled: boolean
}

/** The one place that maps a picked mode (and a possible 3D failure) to a view. */
export function townViewFor(mode: TownViewMode, dioramaFailed: boolean): TownViewDecision {
  if (dioramaFailed) {
    return { view: 'map', flatMapPressed: true, model3dPressed: false, model3dDisabled: true }
  }
  return mode === '3d'
    ? { view: 'diorama', flatMapPressed: false, model3dPressed: true, model3dDisabled: false }
    : { view: 'map', flatMapPressed: true, model3dPressed: false, model3dDisabled: false }
}
