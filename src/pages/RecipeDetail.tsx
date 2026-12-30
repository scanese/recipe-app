import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { ProductCard } from '../components/ProductCard'
import { ConfirmDialog, FryingSafety, IngredientLine, Missing, PageHeader, Stars } from '../components/ui'
import { addNote, db, deleteNote } from '../db'
import { formatClock, formatDate, formatTemperature, localiseStepText, todayIso } from '../domain/format'
import { duplicateRecipe, groupBy } from '../domain/recipes'
import { clampServings, MAX_SERVINGS, MIN_SERVINGS, scaleRecipe } from '../domain/scale'
import type { Recipe } from '../domain/schema'
import { useSettings } from '../state/settings'

function Notes({ recipe }: { recipe: Recipe }) {
  const [text, setText] = useState('')
  const [date, setDate] = useState(() => todayIso())
  const [removing, setRemoving] = useState<string | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || !date) return
    await addNote(recipe.id, date, text)
    setText('')
    setDate(todayIso())
  }
  const notes = [...recipe.notes].reverse().sort((a, b) => b.date.localeCompare(a.date))
  return (
    <section className="mt-8">
      <h2 className="text-2xl">Cooking notes</h2>
      <Stars rating={recipe.rating} onRate={(rating) => db.recipes.update(recipe.id, { rating })} />
      <form onSubmit={submit} className="mt-2 space-y-2">
        <label className="block"><span className="label">What would you change next time?</span>
          <textarea className="field" rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="flex items-end gap-2">
          <label className="flex-1"><span className="label">Date cooked</span>
            <input type="date" className="field" required value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <button className="btn btn-primary" disabled={!text.trim()}>Add note</button>
        </div>
      </form>
      <ul className="mt-4 divide-y divide-line">
        {notes.map((n) => (
          <li key={n.id} className="flex items-start gap-2 py-2">
            <div className="min-w-0 flex-1 py-1">
              <p className="text-sm font-semibold text-muted">{formatDate(n.date)}</p>
              <p className="break-words whitespace-pre-wrap">{n.text}</p>
            </div>
            <button type="button" className="btn-icon text-muted" aria-label={`Delete note from ${formatDate(n.date)}`} onClick={() => setRemoving(n.id)}>
              <Icon name="trash" className="size-5" />
            </button>
          </li>
        ))}
      </ul>
      {removing && (
        <ConfirmDialog title="Delete this note?" confirmLabel="Delete note" onCancel={() => setRemoving(null)}
          onConfirm={() => { void deleteNote(recipe.id, removing); setRemoving(null) }}>This cannot be undone.</ConfirmDialog>
      )}
    </section>
  )
}

export function RecipeDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { units } = useSettings()
  const [deleting, setDeleting] = useState(false)
  const data = useLiveQuery(async () => {
    const recipe = await db.recipes.get(id)
    const ids = [...new Set(recipe?.ingredients.flatMap((i) => i.productId ?? []) ?? [])]
    return { recipe, products: (await db.products.bulkGet(ids)).filter((p) => p !== undefined) }
  }, [id])

  if (!data) return null
  const { recipe, products } = data
  if (!recipe) return <Missing what="recipe" />

  const servings = params.has('servings') ? clampServings(Number(params.get('servings'))) : recipe.servings
  const scaled = servings !== recipe.servings
  const view = scaleRecipe(recipe, servings)
  const setServings = (n: number) => {
    const next = clampServings(n)
    setParams(next === recipe.servings ? {} : { servings: String(next) }, { replace: true })
  }
  const duplicate = async () => {
    const copy = duplicateRecipe(recipe)
    await db.recipes.add(copy)
    navigate(`/recipe/${copy.id}/edit`)
  }

  return (
    <>
      <PageHeader title="Recipe" back="/">
        <Link to={`/recipe/${id}/edit`} className="btn mr-2">Edit</Link>
      </PageHeader>
      <article className="mx-auto max-w-2xl p-4 pb-10">
        <h2 className="text-3xl leading-tight">{recipe.title}</h2>
        {recipe.tags.length > 0 && <p className="mt-1 text-muted">{recipe.tags.join(', ')}</p>}

        {recipe.steps.length > 0 && (
          <Link to={`/recipe/${id}/cook?servings=${servings}`} className="btn btn-primary mt-4 min-h-14 w-full text-lg">
            <Icon name="play" className="size-5" /> Start cooking
          </Link>
        )}

        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl">Ingredients</h2>
            <div role="group" aria-label="Servings" className="flex items-center rounded-xl border border-line bg-surface">
              <button type="button" className="btn-icon" aria-label="Fewer servings" disabled={servings <= MIN_SERVINGS} onClick={() => setServings(servings - 1)}><Icon name="minus" className="size-5" /></button>
              <span aria-live="polite" className="min-w-20 text-center font-semibold tabular-nums">{servings} serving{servings === 1 ? '' : 's'}</span>
              <button type="button" className="btn-icon" aria-label="More servings" disabled={servings >= MAX_SERVINGS} onClick={() => setServings(servings + 1)}><Icon name="plus" className="size-5" /></button>
            </div>
          </div>
          {scaled && (
            <p className="mt-2 text-sm text-muted">
              Scaled from {recipe.servings}. Times and temperatures stay the same.{' '}
              <button type="button" className="-my-3 py-3 font-semibold text-accent underline" onClick={() => setServings(recipe.servings)}>Reset</button>
            </p>
          )}
          {groupBy(view.ingredients).map(({ group, items }) => (
            <div key={group} className="mt-4">
              {group && <h3 className="text-lg">{group}</h3>}
              <ul className="mt-1 divide-y divide-line">
                {items.map((i) => <li key={i.id} className="py-2.5"><IngredientLine ingredient={i} scaled={scaled} /></li>)}
              </ul>
            </div>
          ))}
          {recipe.ingredients.length === 0 && <p className="mt-2 text-muted">No ingredients yet.</p>}
        </section>

        <section className="mt-8">
          <h2 className="text-2xl">Steps</h2>
          {servings > recipe.servings && recipe.steps.some((s) => s.batches !== null) && (
            <p className="mt-2 rounded-xl bg-tint p-3 text-sm">You are cooking more than the original recipe. Cook in more batches instead of crowding the pan.</p>
          )}
          <ol className="mt-2 divide-y divide-line">
            {recipe.steps.map((s, n) => (
              <li key={s.id} className="flex gap-3 py-4">
                <span className="w-7 shrink-0 font-display text-2xl leading-none font-bold text-accent">{n + 1}</span>
                <div className="min-w-0 flex-1">
                  {s.title && <h3 className="leading-snug">{s.title}</h3>}
                  <p className="whitespace-pre-wrap">{localiseStepText(s.text, units)}</p>
                  <StepFacts step={s} />
                  {s.isFrying && <div className="mt-2"><FryingSafety /></div>}
                </div>
              </li>
            ))}
          </ol>
          {recipe.steps.length === 0 && <p className="mt-2 text-muted">No steps yet.</p>}
        </section>

        {products.length > 0 && (
          <section className="mt-8 space-y-3">
            <h2 className="text-2xl">Products</h2>
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </section>
        )}

        <Notes recipe={recipe} />

        <div className="mt-8 flex flex-wrap gap-2 border-t border-line pt-4">
          <button type="button" className="btn" onClick={duplicate}>Duplicate</button>
          <button type="button" className="btn text-danger" onClick={() => setDeleting(true)}>Delete recipe</button>
        </div>
      </article>
      {deleting && (
        <ConfirmDialog title="Delete this recipe?" confirmLabel="Delete recipe" onCancel={() => setDeleting(false)}
          onConfirm={async () => { await db.recipes.delete(id); navigate('/', { replace: true }) }}>
          “{recipe.title}” and its cooking notes will be removed. This cannot be undone.
        </ConfirmDialog>
      )}
    </>
  )
}

export function StepFacts({ step, large = false }: { step: Recipe['steps'][number]; large?: boolean }) {
  const { units } = useSettings()
  const facts = [
    step.temperatureC !== null && formatTemperature(step.temperatureC, units),
    step.timerSeconds !== null && `${formatClock(step.timerSeconds)} ${step.batches !== null && step.batches > 1 ? 'per batch' : 'timer'}`,
    step.batches !== null && `${step.batches} batch${step.batches === 1 ? '' : 'es'}`,
  ].filter(Boolean)
  if (facts.length === 0) return null
  return <p className={`mt-1 font-semibold tabular-nums ${large ? 'text-xl' : 'text-sm text-muted'}`}>{facts.join(' · ')}</p>
}
