// Field Scan rust checker: stale-result rules. Pure.
//
// A check result is ephemeral. It belongs to one learner scope, one task and
// one in-memory photo. If any of those change, the running job is cancelled
// and its result is thrown away. Nothing here is saved: a result never
// becomes part of a field note and never changes a task or official progress.

/** Everything a result depends on. Any change makes an older result stale. */
export function contextKey(scope: string, taskId: string | null, photoId: string): string {
  return JSON.stringify([scope, taskId, photoId])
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
