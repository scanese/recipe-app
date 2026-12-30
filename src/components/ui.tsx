import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Ingredient } from '../domain/schema'
import { formatQuantity } from '../domain/format'
import { useSettings } from '../state/settings'
import { Icon } from './Icon'

export function PageHeader({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex min-h-14 max-w-2xl items-center gap-1 px-2">
        {back !== undefined && (
          <Link to={back} className="btn-icon" aria-label="Back"><Icon name="back" /></Link>
        )}
        <h1 className="min-w-0 flex-1 truncate px-2 text-xl">{title}</h1>
        {children}
      </div>
    </header>
  )
}

export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel, danger = true }: {
  title: string
  children?: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  danger?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onCancel() }}
      className="card m-auto w-[min(26rem,calc(100vw-2rem))] p-5 text-ink backdrop:bg-black/60">
      <h2 id={titleId} className="text-xl">{title}</h2>
      <div className="mt-2 text-muted">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  )
}

/** Same wording wherever hot oil is involved, so it is always recognised. */
export function FryingSafety({ large = false }: { large?: boolean }) {
  return (
    <div role="note" aria-label="Hot oil safety"
      className={`flex gap-3 rounded-xl bg-danger-tint p-3 font-semibold text-danger ${large ? 'text-base leading-snug' : 'text-sm'}`}>
      <Icon name="warning" className="mt-0.5 size-5" />
      <p>Never put water on hot oil. If it catches fire, turn off the heat and cover the pan with a lid.</p>
    </div>
  )
}

/** Expects an ingredient whose amount has already been scaled. */
export function IngredientLine({ ingredient, scaled, large = false }: { ingredient: Ingredient; scaled: boolean; large?: boolean }) {
  const { units } = useSettings()
  const quantity = formatQuantity(ingredient.amount, ingredient.unit, units)
  const extras = [
    ingredient.note,
    ingredient.optional && 'optional',
    scaled && !ingredient.scalable && 'not scaled, use your judgement',
  ].filter(Boolean).join(', ')
  return (
    <span className={`flex gap-3 ${large ? 'text-xl' : ''}`}>
      {quantity && <span className={`shrink-0 font-bold tabular-nums ${large ? 'w-32' : 'w-28'}`}>{quantity}</span>}
      <span className="min-w-0">
        {ingredient.name}
        {extras && <span className="text-muted"> ({extras})</span>}
      </span>
    </span>
  )
}

export function Stars({ rating, onRate }: { rating: number | null; onRate: (rating: number | null) => void }) {
  return (
    <div role="group" aria-label="Rating" className="-ml-2 flex items-center">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" className="size-11 text-3xl leading-none" aria-pressed={rating === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onRate(rating === n ? null : n)}>
          <span className={rating !== null && n <= rating ? 'text-accent' : 'text-control'}>
            {rating !== null && n <= rating ? '★' : '☆'}
          </span>
        </button>
      ))}
      <span className="ml-2 text-sm text-muted">{rating === null ? 'Not rated yet' : `${rating} of 5`}</span>
    </div>
  )
}

export function Missing({ what }: { what: string }) {
  return (
    <>
      <PageHeader title="Not found" back="/" />
      <p className="mx-auto max-w-2xl p-4">This {what} does not exist. It may have been deleted.</p>
    </>
  )
}
