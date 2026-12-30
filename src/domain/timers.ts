/**
 * Timers store the moment they end, not a countdown. Time left is always worked
 * out from the clock, so suspended or throttled pages cannot make them drift.
 */
export interface Timer {
  id: string
  name: string
  durationMs: number
  /** Set while running; null while paused. */
  endsAt: number | null
  /** Set while paused; null while running. */
  remainingMs: number | null
  createdAt: number
  /** Links a timer to a recipe step and batch, so the step can show it. */
  source: string | null
}

export type TimerState = 'running' | 'paused' | 'finished'

export function createTimer(
  input: { id: string; name: string; seconds: number; source?: string | null },
  now: number,
): Timer {
  const durationMs = input.seconds * 1000
  return {
    id: input.id,
    name: input.name,
    durationMs,
    endsAt: now + durationMs,
    remainingMs: null,
    createdAt: now,
    source: input.source ?? null,
  }
}

export function remainingMs(timer: Timer, now: number): number {
  return Math.max(0, timer.endsAt === null ? (timer.remainingMs ?? 0) : timer.endsAt - now)
}

/** Rounded up, so "0:01" stays until the timer really ends. */
export function remainingSeconds(timer: Timer, now: number): number {
  return Math.ceil(remainingMs(timer, now) / 1000)
}

export function timerState(timer: Timer, now: number): TimerState {
  if (timer.endsAt === null) return 'paused'
  return now >= timer.endsAt ? 'finished' : 'running'
}

export function overdueMs(timer: Timer, now: number): number {
  return timer.endsAt === null ? 0 : Math.max(0, now - timer.endsAt)
}

export function pauseTimer(timer: Timer, now: number): Timer {
  if (timerState(timer, now) !== 'running') return timer
  return { ...timer, endsAt: null, remainingMs: remainingMs(timer, now) }
}

export function resumeTimer(timer: Timer, now: number): Timer {
  if (timer.endsAt !== null) return timer
  return { ...timer, endsAt: now + (timer.remainingMs ?? 0), remainingMs: null }
}

/** Adds time from now if the timer has already finished. */
export function addTime(timer: Timer, ms: number, now: number): Timer {
  const durationMs = timer.durationMs + ms
  if (timer.endsAt === null) return { ...timer, durationMs, remainingMs: (timer.remainingMs ?? 0) + ms }
  return { ...timer, durationMs, endsAt: Math.max(now, timer.endsAt) + ms }
}
