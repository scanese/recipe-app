import { useEffect, useState } from 'react'

export type WakeLockState = 'off' | 'on' | 'unavailable'

/** Keeps the screen on while `wanted`. Browsers drop the lock when hidden, so it is taken again on return. */
export function useWakeLock(wanted: boolean): WakeLockState {
  const [state, setState] = useState<WakeLockState>('off')

  useEffect(() => {
    if (!wanted) {
      setState('off')
      return
    }
    if (!('wakeLock' in navigator)) {
      setState('unavailable')
      return
    }
    let lock: WakeLockSentinel | null = null
    let pending = false
    let cancelled = false

    const acquire = async () => {
      if (pending || document.visibilityState !== 'visible' || (lock && !lock.released)) return
      pending = true
      try {
        const next = await navigator.wakeLock.request('screen')
        if (cancelled) {
          void next.release()
          return
        }
        lock = next
        setState('on')
        next.addEventListener('release', () => {
          if (!cancelled) setState('off')
        })
      } catch {
        if (!cancelled) setState('unavailable') // For example, battery saver is on.
      } finally {
        pending = false
      }
    }

    void acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release()
    }
  }, [wanted])

  return state
}
