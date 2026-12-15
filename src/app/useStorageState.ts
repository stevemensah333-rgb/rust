import { useEffect, useState } from 'react'
import { bootData } from '../data/boot'
import type { StorageState } from '../data/storage'

export type StorageStatus = StorageState | 'pending'

/** Boots the data layer once and reports whether storage works. */
export function useStorageState(): StorageStatus {
  const [state, setState] = useState<StorageStatus>('pending')
  useEffect(() => {
    let live = true
    bootData()
      .then((r) => live && setState(r.storage))
      .catch(() => live && setState('unavailable'))
    return () => {
      live = false
    }
  }, [])
  return state
}
