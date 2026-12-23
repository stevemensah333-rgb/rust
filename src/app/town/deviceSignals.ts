// Device signals for the town's render decision (src/town/renderMode.ts), and
// the remembered choices. Browser-only; every read is guarded, so blocked
// storage or a missing API simply means "unknown".
import type { DeviceSignals, TownRender } from '../../town/renderMode'
import type { ViewportKind } from '../../town/viewport'

const VIEW_KEY = 'rust-coast:town-view'
const SLOW_KEY = 'rust-coast:town-3d-slow'

let probed: { webgl: boolean; softwareRenderer: boolean | null } | null = null

/** Checks WebGL once per page: is it there, and is it running on the CPU? The probe context is released at once. */
export function probeWebgl(): { webgl: boolean; softwareRenderer: boolean | null } {
  if (probed) return probed
  try {
    const canvas = document.createElement('canvas')
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null
    if (!gl) return (probed = { webgl: false, softwareRenderer: null })
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    probed = { webgl: true, softwareRenderer: name ? /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) : null }
  } catch {
    probed = { webgl: false, softwareRenderer: null }
  }
  return probed
}

export function readDeviceSignals(viewport: ViewportKind): DeviceSignals {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  return {
    ...probeWebgl(),
    deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    cores: typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0 ? nav.hardwareConcurrency : null,
    saveData: nav.connection?.saveData === true,
    coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? false,
    viewport,
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // A choice that cannot be remembered still applies for this visit.
  }
}

/** The learner's own choice of town view, if they made one. */
export function readTownPreference(): TownRender | null {
  const v = read(VIEW_KEY)
  return v === '3d' || v === '2d' ? v : null
}
export function writeTownPreference(view: TownRender): void {
  write(VIEW_KEY, view)
}

/** True once this device measured the 3D town as slow; choosing 3D again clears it. */
export function readMarkedSlow(): boolean {
  return read(SLOW_KEY) === '1'
}
export function writeMarkedSlow(slow: boolean): void {
  write(SLOW_KEY, slow ? '1' : null)
}
