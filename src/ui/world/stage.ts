// The world's stage (A04): staged lighting, sky and the fixed three-quarter
// camera shared by the town view and the landing. Renderer-side (uses a
// canvas for the sky gradient), so it is kept apart from the pure builder.
import * as THREE from 'three'

/** The camera's fixed bearing: from the sea (+x, +z), looking inland and slightly down. */
export const BEARING = new THREE.Vector3(0.74, 0.62, 1).normalize()
/** A narrow lens: enough perspective for depth without distorting the buildings. */
export const FOV = 30

const SKY_TOP = '#7fb6d6'
const SKY_HORIZON = '#e4eef0'
export const HAZE = new THREE.Color('#d9e7ea')

export interface Stage {
  sun: THREE.DirectionalLight
  dispose: () => void
}

/** Lights the scene: a warm late-morning sun with soft shadows, a sky/ground fill and a cool rim. */
export function addLights(scene: THREE.Scene, centre: THREE.Vector3, reach: number, shadowSize = 2048): Stage {
  const hemi = new THREE.HemisphereLight(0xd8ecf4, 0xb8a27e, 1.05)
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.5)
  sun.position.set(centre.x - reach * 0.75, reach * 1.05, centre.z + reach * 0.45)
  sun.target.position.copy(centre)
  sun.castShadow = true
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  const cam = sun.shadow.camera
  cam.left = -reach * 1.05
  cam.right = reach * 1.05
  cam.top = reach * 1.05
  cam.bottom = -reach * 1.05
  cam.near = 1
  cam.far = reach * 4
  cam.updateProjectionMatrix()
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.6
  const rim = new THREE.DirectionalLight(0xbfd8ff, 0.45)
  rim.position.set(centre.x + reach, reach * 0.5, centre.z - reach)
  rim.target.position.copy(centre)
  scene.add(hemi, sun, sun.target, rim, rim.target)
  return {
    sun,
    dispose: () => {
      sun.shadow.map?.dispose()
      scene.remove(hemi, sun, sun.target, rim, rim.target)
    },
  }
}

/** A vertical sky gradient as the background, with matching distance haze. */
export function addSky(scene: THREE.Scene, near: number, far: number): () => void {
  const canvas = document.createElement('canvas')
  canvas.width = 2
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  let tex: THREE.CanvasTexture | null = null
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, SKY_TOP)
    g.addColorStop(0.75, SKY_HORIZON)
    g.addColorStop(1, SKY_HORIZON)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 2, 256)
    tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    scene.background = tex
  } else {
    scene.background = HAZE.clone()
  }
  scene.fog = new THREE.Fog(HAZE, near, far)
  return () => {
    tex?.dispose()
    scene.background = null
    scene.fog = null
  }
}

/**
 * True when WebGL runs on the CPU (no graphics chip or a blocked driver).
 * Those machines get the light world without shadows, so the town stays usable.
 */
export function isSoftwareRenderer(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext()
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)
  } catch {
    return false
  }
}

/** Common renderer settings for the world. */
export function tuneRenderer(renderer: THREE.WebGLRenderer, shadows: boolean): void {
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = shadows
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
}

/** Places a perspective camera so that `half` world units of the target fill half the view height. */
export function aimCamera(camera: THREE.PerspectiveCamera, target: THREE.Vector3, half: number): void {
  const dist = half / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  camera.position.copy(target).addScaledVector(BEARING, dist)
  camera.near = Math.max(1, dist * 0.2)
  camera.far = dist * 6
  camera.lookAt(target)
  camera.updateProjectionMatrix()
}
