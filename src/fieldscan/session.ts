// Field Scan suggestion session: consent, scope and stale-result rules. Pure.
//
// A suggestion is ephemeral. It is tied to one learner scope, one task, one
// in-memory photo and the consent given for it. If any of those change, the
// running job is cancelled and its result is thrown away. Nothing here is
// saved: a suggestion never becomes part of a field note and never changes a
// task or official progress (FIELD_CLASSIFICATION_ENABLED stays false).

import { FIELD_SCAN_RELEASE_GATES, type FieldScanReleaseGates } from './contract'
import { type FieldScanPolicy, type MetalAnswer, mayRunModel } from './policy'

export interface SuggestionContext {
  /** Learner scope ('explore' or a class profile id). */
  scope: string
  taskId: string
  /** In-memory id for the chosen photo; null when no photo is chosen. */
  photoId: string | null
  metal: MetalAnswer | null
  /** Learner read that the photo is processed on this device only. */
  localProcessingAgreed: boolean
  /** Learner agreed to download the optional pack (only needed if not installed). */
  packDownloadAgreed: boolean
}

export type SuggestionBlocker =
  | 'not-released'
  | 'no-photo'
  | 'metal-not-confirmed'
  | 'needs-local-processing-consent'
  | 'needs-download-consent'

/** Why the learner cannot ask yet; empty means the explicit Ask action may run. */
export function suggestionBlockers(
  ctx: SuggestionContext,
  policy: FieldScanPolicy,
  packInstalled: boolean,
  gates: FieldScanReleaseGates = FIELD_SCAN_RELEASE_GATES,
): SuggestionBlocker[] {
  if (!mayRunModel(policy, 'yes', gates)) return ['not-released']
  const out: SuggestionBlocker[] = []
  if (!ctx.photoId) out.push('no-photo')
  if (ctx.metal !== 'yes') out.push('metal-not-confirmed')
  if (!ctx.localProcessingAgreed) out.push('needs-local-processing-consent')
  if (!packInstalled && !ctx.packDownloadAgreed) out.push('needs-download-consent')
  return out
}

/** Everything a result depends on. Any change makes an older result stale. */
export function contextKey(ctx: SuggestionContext): string {
  return JSON.stringify([ctx.scope, ctx.taskId, ctx.photoId, ctx.metal, ctx.localProcessingAgreed])
}

export interface ScanJob {
  readonly id: number
  readonly key: string
  readonly signal: AbortSignal
}

/**
 * At most one job runs. Starting a new one, cancelling, or a context change
 * aborts the old job; accept() lets a result through only if it belongs to
 * the current job and the context has not changed since it started.
 */
export function createScanJobs() {
  let seq = 0
  let current: { id: number; key: string; ctrl: AbortController } | null = null
  return {
    start(key: string): ScanJob {
      current?.ctrl.abort()
      const ctrl = new AbortController()
      current = { id: ++seq, key, ctrl }
      return { id: current.id, key, signal: ctrl.signal }
    },
    cancel(): void {
      current?.ctrl.abort()
      current = null
    },
    /** Call whenever the context may have changed; aborts a job for an old context. */
    contextChanged(key: string): void {
      if (current && current.key !== key) {
        current.ctrl.abort()
        current = null
      }
    },
    accept(job: ScanJob, keyNow: string): boolean {
      const ok = current !== null && current.id === job.id && current.key === keyNow && !job.signal.aborted
      if (ok) current = null
      return ok
    },
    get running(): boolean {
      return current !== null
    },
  }
}
