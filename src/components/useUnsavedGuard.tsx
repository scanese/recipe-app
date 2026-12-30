import { useEffect, useRef } from 'react'
import { useBlocker } from 'react-router'
import { ConfirmDialog } from './ui'

/** Asks before leaving a form with changes. Call `allow` just before leaving after a save. */
export function useUnsavedGuard(dirty: boolean) {
  const allowed = useRef(false)
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    dirty && !allowed.current && currentLocation.pathname !== nextLocation.pathname)

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { if (!allowed.current) e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const dialog = blocker.state === 'blocked' && (
    <ConfirmDialog title="Discard your changes?" confirmLabel="Discard" onCancel={() => blocker.reset()} onConfirm={() => blocker.proceed()}>
      You have changes that are not saved.
    </ConfirmDialog>
  )
  return { dialog, allow: () => { allowed.current = true } }
}
