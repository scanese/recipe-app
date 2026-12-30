import { formatClock } from '../domain/format'
import type { Recipe, Step } from '../domain/schema'
import { remainingSeconds, timerState } from '../domain/timers'
import { startTimer, useTimers } from '../state/timers'
import { Icon } from './Icon'

/** One start button per batch. Once started, the button shows that batch's time. */
export function StepTimers({ recipe, step, extraBatches, onAddBatch }: {
  recipe: Recipe; step: Step; extraBatches: number; onAddBatch: () => void
}) {
  const { timers, now } = useTimers()
  if (step.timerSeconds === null) return null
  const seconds = step.timerSeconds
  const total = (step.batches ?? 1) + extraBatches
  const title = step.title || recipe.title
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: total }, (_, i) => {
        const source = `${recipe.id}:${step.id}:${i + 1}`
        const timer = timers.find((t) => t.source === source)
        const label = total > 1 ? `Batch ${i + 1}` : 'Start timer'
        const status = timer && (timerState(timer, now) === 'finished' ? 'Done' : formatClock(remainingSeconds(timer, now)))
        return (
          <button key={source} type="button" disabled={timer !== undefined}
            className="inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-timer px-4 text-lg font-bold whitespace-nowrap text-on-timer tabular-nums active:opacity-85 disabled:bg-tint disabled:text-ink"
            onClick={() => startTimer(total > 1 ? `${title}, batch ${i + 1}` : title, seconds, source)}>
            <Icon name="timer" className="size-5" /> {label} {status ?? formatClock(seconds)}
          </button>
        )
      })}
      {step.batches !== null && (
        <button type="button" className="btn min-h-14" onClick={onAddBatch}><Icon name="plus" className="size-5" /> Batch</button>
      )}
    </div>
  )
}
