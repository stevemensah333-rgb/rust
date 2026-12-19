// Turns a surface's named params (surfaceState) into Three.js materials.
//
// Two rendering paths, chosen by the scene's quality tier:
// - Standard: a small generated canvas mask (patch blobs, pits, flakes drawn from
//   the same seeded patternBlobs the flat presentation uses) as colour + roughness
//   maps. No external textures; the canvas is drawn once per distinct state and
//   cached.
// - Lite: vertex-colour tinting on subdivided geometry (tintedPlateGeometry) — no
//   textures at all.
//
// Headless environments without a DOM canvas get the same material colours and
// roughness scalars with hasMask=false, so the logic is testable without a browser.
import * as THREE from 'three'
import { patternBlobs, type SurfaceParams } from './surfaceState'

const cache = new Map<string, THREE.MeshStandardMaterial>()

const round2 = (n: number) => Math.round(n * 100) / 100

function cacheKey(p: SurfaceParams, maskSize: number): string {
  return [
    p.kind, p.base, p.patch, p.pit, p.substrate,
    round2(p.coverage), round2(p.pitDensity), round2(p.flake), round2(p.filmCoverage),
    p.seed, maskSize,
  ].join('|')
}

function makeCanvas(size: number): HTMLCanvasElement | null {
  try {
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    return canvas
  } catch {
    return null
  }
}

function drawMaskCanvases(p: SurfaceParams, size: number): { color: HTMLCanvasElement; roughness: HTMLCanvasElement } | null {
  const colorCanvas = makeCanvas(size)
  const roughCanvas = makeCanvas(size)
  if (!colorCanvas || !roughCanvas) return null
  const ctx = colorCanvas.getContext('2d')
  const rctx = roughCanvas.getContext('2d')
  if (!ctx || !rctx) return null

  const blobs = patternBlobs(p)
  const grey = (v: number) => `rgb(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 255)})`

  ctx.fillStyle = p.base
  ctx.fillRect(0, 0, size, size)
  rctx.fillStyle = grey(p.roughness)
  rctx.fillRect(0, 0, size, size)

  const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => {
    c.fillStyle = fill
    c.beginPath()
    c.arc(x * size, y * size, Math.max(1, r * size), 0, Math.PI * 2)
    c.fill()
  }

  // Film breaks first: substrate shows through where the coating is gone.
  for (const hole of blobs.holes) {
    disc(ctx, hole.x, hole.y, hole.r, p.substrate)
    disc(rctx, hole.x, hole.y, hole.r, grey(0.5))
  }
  // Reaction patches; on coated surfaces they grow from the breaks.
  blobs.patches.forEach((patch, i) => {
    let { x, y } = patch
    if (p.film !== null && blobs.holes.length > 0 && i % 5 !== 4) {
      const hole = blobs.holes[(i * 7) % blobs.holes.length]!
      x = (hole.x + (x - 0.5) * hole.r * 1.6 + 1) % 1
      y = (hole.y + (y - 0.5) * hole.r * 1.6 + 1) % 1
    }
    disc(ctx, x, y, patch.r, p.patch)
    disc(rctx, x, y, patch.r, grey(p.patchRoughness))
  })
  for (const pit of blobs.pits) {
    disc(ctx, pit.x, pit.y, pit.r, p.pit)
    disc(rctx, pit.x, pit.y, pit.r, grey(0.97))
  }
  for (const flake of blobs.flakes) {
    for (const [c, fill] of [[ctx, p.patch], [rctx, grey(0.9)]] as const) {
      c.save()
      c.translate(flake.x * size, flake.y * size)
      c.rotate(flake.rot)
      c.fillStyle = fill
      const s = flake.r * size
      c.fillRect(-s, -s * 0.55, s * 2, s * 1.1)
      c.restore()
    }
  }
  return { color: colorCanvas, roughness: roughCanvas }
}

/**
 * The material for a surface state (cached by state + mask size). Transparent
 * kinds (glass, electrolyte) return their translucent materials directly.
 */
export function createSurfaceMaterial(p: SurfaceParams, opts: { maskSize?: number } = {}): THREE.MeshStandardMaterial {
  const maskSize = opts.maskSize ?? 128
  const key = cacheKey(p, maskSize)
  const hit = cache.get(key)
  if (hit) return hit

  let material: THREE.MeshStandardMaterial
  if (p.transparent) {
    material = new THREE.MeshStandardMaterial({
      color: p.base,
      transparent: true,
      opacity: p.opacity,
      roughness: p.roughness,
      metalness: 0,
      side: p.kind === 'glass' ? THREE.DoubleSide : THREE.FrontSide,
      depthWrite: p.kind !== 'glass',
    })
    material.userData.hasMask = false
  } else {
    const canvases = drawMaskCanvases(p, maskSize)
    if (canvases) {
      const map = new THREE.CanvasTexture(canvases.color)
      map.colorSpace = THREE.SRGBColorSpace
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      const roughnessMap = new THREE.CanvasTexture(canvases.roughness)
      roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping
      material = new THREE.MeshStandardMaterial({
        map,
        roughnessMap,
        roughness: 1,
        metalness: p.metalness,
      })
      material.userData.hasMask = true
    } else {
      material = new THREE.MeshStandardMaterial({
        color: p.film ?? p.base,
        roughness: p.roughness,
        metalness: p.metalness,
      })
      material.userData.hasMask = false
    }
  }
  material.userData.paramsKey = key
  cache.set(key, material)
  return material
}

/** Releases every cached mask material (quality-tier switches, unmounts). */
export function disposeSurfaceMaterials(): void {
  for (const m of cache.values()) {
    m.map?.dispose()
    m.roughnessMap?.dispose()
    m.dispose()
  }
  cache.clear()
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function hash3(x: number, y: number, z: number, k: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 91.7) * 43758.5453
  return s - Math.floor(s)
}

/**
 * A subdivided plate geometry tinted per-vertex from the same params: vertices
 * below the coverage share turn to the patch colour (soft edge), rare vertices
 * darken to pits, and film breaks reveal the substrate. The Lite-tier path.
 */
export function tintedPlateGeometry(
  width: number,
  height: number,
  depth: number,
  segments: number,
  p: SurfaceParams,
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth, segments, segments, segments)
  const pos = geo.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  const base = new THREE.Color(p.film ?? p.base)
  const patch = new THREE.Color(p.patch)
  const pit = new THREE.Color(p.pit)
  const substrate = new THREE.Color(p.substrate)
  const col = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    col.copy(base)
    if (p.film !== null && hash3(x, y, z, 2) > p.filmCoverage) col.copy(substrate)
    const v = hash3(x, y, z, 1)
    const mix = p.coverage <= 0 ? 0 : clamp01((p.coverage - v) / 0.2 + 0.5)
    if (mix > 0) col.lerp(patch, mix)
    if (hash3(x, y, z, 3) > 1 - p.pitDensity * 0.22) col.lerp(pit, 0.75)
    colors[i * 3] = col.r
    colors[i * 3 + 1] = col.g
    colors[i * 3 + 2] = col.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

export function createVertexTintedMaterial(p: SurfaceParams): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: p.roughness,
    metalness: p.metalness,
  })
}
