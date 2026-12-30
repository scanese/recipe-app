import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { db } from '../db'
import { newId } from '../domain/recipes'
import { createTimer, timerState, type Timer } from '../domain/timers'
import { startAlarm, stopAlarm, unlockAudio } from './alarm'
import { useWakeLock, type WakeLockState } from './useWakeLock'

interface TimersValue {
  timers: Timer[]
  now: number
  wakeLock: WakeLockState
}

const TimersContext = createContext<TimersValue>({ timers: [], now: 0, wakeLock: 'off' })
export const useTimers = () => useContext(TimersContext)

export async function startTimer(name: string, seconds: number, source: string | null = null) {
  unlockAudio()
  const timer = createTimer({ id: newId(), name, seconds, source }, Date.now())
  await db.transaction('rw', db.timers, async () => {
    // A double tap must not start the same batch twice.
    if (source !== null && (await db.timers.toArray()).some((t) => t.source === source)) return
    await db.timers.add(timer)
  })
}

export async function changeTimer(id: string, change: (timer: Timer, now: number) => Timer) {
  await db.transaction('rw', db.timers, async () => {
    const timer = await db.timers.get(id)
    if (timer) await db.timers.put(change(timer, Date.now()))
  })
}

export const removeTimer = (id: string) => db.timers.delete(id)

export function TimersProvider({ children }: { children: ReactNode }) {
  const timers = useLiveQuery(async () => (await db.timers.toArray()).sort((a, b) => a.createdAt - b.createdAt), [], [])
  const [now, setNow] = useState(Date.now)
  const active = timers.some((t) => t.endsAt !== null)
  const clock = Math.max(now, ...timers.map((t) => t.createdAt))
  const ringing = timers.some((t) => timerState(t, clock) === 'finished')
  const cooking = useLocation().pathname.endsWith('/cook')
  const wakeLock = useWakeLock(cooking || active)

  // The interval only refreshes the display. Time left always comes from the clock.
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('pageshow', refresh)
    window.addEventListener('focus', refresh)
    const interval = active ? setInterval(refresh, 250) : undefined
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('pageshow', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [active, timers])

  useEffect(() => {
    if (!ringing) return
    startAlarm()
    return stopAlarm
  }, [ringing])

  useEffect(() => {
    document.addEventListener('click', unlockAudio)
    return () => document.removeEventListener('click', unlockAudio)
  }, [])

  return <TimersContext value={{ timers, now: clock, wakeLock }}>{children}</TimersContext>
}
