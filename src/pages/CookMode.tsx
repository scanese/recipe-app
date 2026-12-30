import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { StepTimers } from '../components/StepTimers'
import { FryingSafety, IngredientLine, Missing } from '../components/ui'
import { db } from '../db'
import { localiseStepText } from '../domain/format'
import { clampServings, scaleRecipe } from '../domain/scale'
import { useSettings } from '../state/settings'
import { useTimers } from '../state/timers'
import { StepFacts } from './RecipeDetail'

export function CookMode() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { units } = useSettings()
  const { wakeLock } = useTimers()
  const [extraBatches, setExtraBatches] = useState<Record<string, number>>({})
  const body = useRef<HTMLDivElement>(null)
  const data = useLiveQuery(async () => ({ recipe: await db.recipes.get(id) }), [id])
  const recipe = data?.recipe
  const count = recipe?.steps.length ?? 0
  // The step is in the address, so a reload mid-cooking returns to the same place.
  const wanted = Math.trunc(Number(params.get('step') ?? 1)) || 1
  const index = Math.min(Math.max(wanted, 1), Math.max(count, 1)) - 1

  useEffect(() => { body.current?.scrollTo(0, 0) }, [index])

  if (!data) return null
  if (!recipe || count === 0) return <Missing what="recipe or its steps" />

  const servings = params.has('servings') ? clampServings(Number(params.get('servings'))) : recipe.servings
  const scaled = servings !== recipe.servings
  const step = recipe.steps[index]
  const ingredients = scaleRecipe(recipe, servings).ingredients.filter((i) => step.ingredientIds.includes(i.id))
  const detail = `/recipe/${id}${scaled ? `?servings=${servings}` : ''}`
  const go = (next: number) => setParams({ servings: String(servings), step: String(next + 1) }, { replace: true })
  const last = index === count - 1

  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-2 pt-1">
          <Link to={detail} className="btn-icon" aria-label="Leave cook mode"><Icon name="close" /></Link>
          <p className="flex-1 font-semibold" aria-live="polite">Step {index + 1} of {count}</p>
          <p className="flex items-center gap-1.5 pr-2 text-sm text-muted">
            <Icon name="sun" className="size-4" />
            {wakeLock === 'on' ? 'Screen stays on' : 'Screen may turn off'}
          </p>
        </div>
        <div className="mx-auto flex max-w-2xl gap-1 px-4 pt-1 pb-2" aria-hidden="true">
          {recipe.steps.map((s, i) => <span key={s.id} className={`h-1.5 flex-1 rounded-full ${i <= index ? 'bg-accent' : 'bg-line'}`} />)}
        </div>
        {/* Outside the scrolling area, so it can never be scrolled out of view. */}
        {step.isFrying && <div className="mx-auto max-w-2xl px-4 pb-2"><FryingSafety large /></div>}
      </header>

      <div ref={body} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-4 py-3">
          {step.title && <h1 className="text-3xl leading-tight">{step.title}</h1>}
          <StepFacts step={step} large />
          <p className="mt-3 text-2xl leading-snug whitespace-pre-wrap">{localiseStepText(step.text, units)}</p>
          {servings > recipe.servings && step.batches !== null && (
            <p className="mt-3 rounded-xl bg-tint p-3">You are cooking more than the original recipe. Add batches instead of crowding the pan.</p>
          )}
          <div className="mt-5">
            <StepTimers recipe={recipe} step={step} extraBatches={extraBatches[step.id] ?? 0}
              onAddBatch={() => setExtraBatches((b) => ({ ...b, [step.id]: (b[step.id] ?? 0) + 1 }))} />
          </div>
          {ingredients.length > 0 && (
            <section className="mt-5">
              <h2 className="text-lg text-muted">For this step, {servings} serving{servings === 1 ? '' : 's'}</h2>
              <ul className="divide-y divide-line">
                {ingredients.map((i) => <li key={i.id} className="py-2.5"><IngredientLine ingredient={i} scaled={scaled} large /></li>)}
              </ul>
            </section>
          )}
        </div>
      </div>

      <nav aria-label="Steps" className="shrink-0 border-t border-line bg-bg">
        <div className="mx-auto flex max-w-2xl gap-2 px-4 py-2">
          <button type="button" className="btn min-h-14 flex-1 text-lg" disabled={index === 0} onClick={() => go(index - 1)}>
            <Icon name="back" className="size-5" /> Previous
          </button>
          <button type="button" className="btn btn-primary min-h-14 flex-[1.5] text-lg" onClick={() => (last ? navigate(detail) : go(index + 1))}>
            {last ? 'Finish' : 'Next'} <Icon name={last ? 'check' : 'next'} className="size-5" />
          </button>
        </div>
      </nav>
    </div>
  )
}
