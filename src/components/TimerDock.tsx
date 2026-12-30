import { useState, type FormEvent } from 'react'
import { formatClock, parseClock } from '../domain/format'
import { addTime, overdueMs, pauseTimer, remainingSeconds, resumeTimer, timerState, type Timer } from '../domain/timers'
import { changeTimer, removeTimer, startTimer, useTimers } from '../state/timers'
import { Icon } from './Icon'

function TimerRow({ timer, now }: { timer: Timer; now: number }) {
  const state = timerState(timer, now)
  const finished = state === 'finished'
  return (
    <li className={`flex items-center gap-1 rounded-xl py-1 pr-1 pl-3 ${finished ? 'ringing bg-timer text-on-timer' : 'bg-bg'}`}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{timer.name}</p>
        <p className="text-sm tabular-nums">
          {finished ? `Done ${formatClock(overdueMs(timer, now) / 1000)} ago` : (
            <span className="font-display text-xl font-bold">
              {formatClock(remainingSeconds(timer, now))}
              {state === 'paused' && <span className="text-sm font-normal"> paused</span>}
            </span>
          )}
        </p>
      </div>
      <button type="button" className="min-h-11 rounded-lg px-2 text-sm font-semibold" aria-label={`Add 1 minute to ${timer.name}`}
        onClick={() => changeTimer(timer.id, (t, at) => addTime(t, 60_000, at))}>+1 min</button>
      {finished ? (
        <button type="button" className="min-h-11 rounded-lg bg-on-timer px-4 font-bold text-timer" aria-label={`Stop ${timer.name}`}
          onClick={() => removeTimer(timer.id)}>Stop</button>
      ) : (
        <>
          <button type="button" className="btn-icon" aria-label={`${state === 'paused' ? 'Resume' : 'Pause'} ${timer.name}`}
            onClick={() => changeTimer(timer.id, state === 'paused' ? resumeTimer : pauseTimer)}>
            <Icon name={state === 'paused' ? 'play' : 'pause'} className="size-5" />
          </button>
          <button type="button" className="btn-icon" aria-label={`Cancel ${timer.name}`} onClick={() => removeTimer(timer.id)}>
            <Icon name="close" className="size-5" />
          </button>
        </>
      )}
    </li>
  )
}

function NewTimer({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('')
  const [time, setTime] = useState('')
  const [error, setError] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const seconds = parseClock(time)
    if (!seconds) return setError(true)
    void startTimer(name.trim() || 'Timer', seconds)
    onDone()
  }
  return (
    <form onSubmit={submit} className="pb-2">
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1"><span className="label">Timer name</span>
          <input className="field" value={name} maxLength={100} placeholder="Rice" onChange={(e) => setName(e.target.value)} autoFocus />
        </label>
        <label className="w-24"><span className="label">Min or m:ss</span>
          <input className="field" value={time} placeholder="3:30" aria-invalid={error} onChange={(e) => { setTime(e.target.value); setError(false) }} />
        </label>
        <button className="btn btn-primary">Start</button>
      </div>
      {error && <p role="alert" className="mt-1 text-sm text-danger">Enter minutes, such as 6, or a time such as 3:30.</p>}
    </form>
  )
}

export function TimerDock() {
  const { timers, now } = useTimers()
  const [adding, setAdding] = useState(false)
  const finished = timers.filter((t) => timerState(t, now) === 'finished')
  // Finished first, then whichever ends soonest.
  const ordered = [...timers].sort((a, b) => remainingSeconds(a, now) - remainingSeconds(b, now))
  return (
    <section aria-label="Timers" className="shrink-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-2xl px-3 py-1.5">
        {adding && <NewTimer onDone={() => setAdding(false)} />}
        {timers.length > 0 && (
          <ul className="flex max-h-[30dvh] flex-col gap-1.5 overflow-y-auto py-1">
            {ordered.map((t) => <TimerRow key={t.id} timer={t} now={now} />)}
          </ul>
        )}
        <button type="button" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-muted"
          aria-expanded={adding} onClick={() => setAdding(!adding)}>
          <Icon name={adding ? 'close' : 'timer'} className="size-5" /> {adding ? 'Close' : 'New timer'}
        </button>
        <p role="status" className="sr-only">{finished.map((t) => `${t.name} is done.`).join(' ')}</p>
      </div>
    </section>
  )
}
