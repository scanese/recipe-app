import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Icon } from '../components/Icon'
import { useUnsavedGuard } from '../components/useUnsavedGuard'
import { Missing, PageHeader } from '../components/ui'
import { db, saveRecipe } from '../db'
import { amountToInput, COMMON_UNITS, formatClock, formatQuantity, parseAmount, parseClock } from '../domain/format'
import { blankRecipe, newId } from '../domain/recipes'
import { describeIssues, recipeSchema, type Ingredient, type Product, type Recipe, type Step } from '../domain/schema'

// Number fields are kept as typed until saving, so "1 1/2" or "3:" is not rewritten mid-edit.
type IngredientDraft = Omit<Ingredient, 'amount'> & { amount: string }
type StepDraft = Omit<Step, 'timerSeconds' | 'temperatureC' | 'batches'> & { timer: string; temperature: string; batches: string }
interface Draft { title: string; servings: string; tags: string; ingredients: IngredientDraft[]; steps: StepDraft[] }

const toDraft = (r: Recipe): Draft => ({
  title: r.title,
  servings: String(r.servings),
  tags: r.tags.join(', '),
  ingredients: r.ingredients.map((i) => ({ ...i, amount: amountToInput(i.amount) })),
  steps: r.steps.map(({ timerSeconds, temperatureC, batches, ...s }) => ({
    ...s,
    timer: timerSeconds === null ? '' : formatClock(timerSeconds),
    temperature: temperatureC === null ? '' : String(temperatureC),
    batches: batches === null ? '' : String(batches),
  })),
})

const blankIngredient = (group = ''): IngredientDraft => ({
  id: newId(), name: '', amount: '', unit: '', group, optional: false, scalable: true, note: '', productId: null,
})
const blankStep = (): StepDraft => ({
  id: newId(), title: '', text: '', ingredientIds: [], timer: '', temperature: '', batches: '', isFrying: false,
})

const numberOrNull = (text: string) => (text.trim() === '' ? null : Number(text.replace(',', '.')))

function fromDraft(draft: Draft, base: Recipe): { recipe: Recipe } | { errors: string[] } {
  const errors: string[] = []
  const ingredients = draft.ingredients
    .filter((i) => i.name.trim() || i.amount.trim() || i.note.trim())
    .map((i, n) => {
      const amount = parseAmount(i.amount)
      if (amount === undefined) errors.push(`Ingredient ${n + 1}: “${i.amount}” is not an amount. Try 1.5 or 1 1/2.`)
      if (!i.name.trim()) errors.push(`Ingredient ${n + 1}: add a name.`)
      return { ...i, amount: amount ?? null }
    })
  const kept = new Set(ingredients.map((i) => i.id))
  const steps = draft.steps
    .filter((s) => s.text.trim() || s.title.trim() || s.timer.trim() || s.temperature.trim())
    .map(({ timer, temperature, batches, ...s }, n) => {
      const timerSeconds = parseClock(timer)
      if (timerSeconds === undefined) errors.push(`Step ${n + 1}: “${timer}” is not a time. Try 6 or 3:30.`)
      if (!s.text.trim()) errors.push(`Step ${n + 1}: add instructions.`)
      return {
        ...s,
        ingredientIds: s.ingredientIds.filter((ref) => kept.has(ref)),
        timerSeconds: timerSeconds ?? null,
        temperatureC: numberOrNull(temperature),
        batches: numberOrNull(batches),
      }
    })
  if (errors.length > 0) return { errors }
  const tags = new Map(draft.tags.split(',').map((t) => t.trim()).filter(Boolean).map((t) => [t.toLowerCase(), t]))
  const result = recipeSchema.safeParse({
    ...base, title: draft.title, servings: numberOrNull(draft.servings), tags: [...tags.values()], ingredients, steps,
  })
  return result.success ? { recipe: result.data } : { errors: describeIssues(result.error) }
}

function move<T>(list: T[], from: number, by: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(from + by, 0, item)
  return next
}

function RowTools({ label, index, count, onMove, onRemove }: {
  label: string; index: number; count: number; onMove: (by: number) => void; onRemove: () => void
}) {
  return (
    <div className="flex items-center">
      <h3 className="flex-1 text-sm text-muted">{label}</h3>
      <button type="button" className="btn-icon" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => onMove(-1)}><Icon name="up" className="size-5" /></button>
      <button type="button" className="btn-icon" aria-label={`Move ${label} down`} disabled={index === count - 1} onClick={() => onMove(1)}><Icon name="down" className="size-5" /></button>
      <button type="button" className="btn-icon" aria-label={`Remove ${label}`} onClick={onRemove}><Icon name="trash" className="size-5" /></button>
    </div>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2">
      <input type="checkbox" className="check" checked={checked} onChange={(e) => onChange(e.target.checked)} /> <span className="min-w-0">{label}</span>
    </label>
  )
}

function EditorForm({ recipe, products, isNew }: { recipe: Recipe; products: Product[]; isNew: boolean }) {
  const navigate = useNavigate()
  const initial = useMemo(() => toDraft(recipe), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<string[]>([])
  const errorBox = useRef<HTMLDivElement>(null)
  const guard = useUnsavedGuard(draft !== initial)
  const back = isNew ? '/' : `/recipe/${recipe.id}`

  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }))
  const setIngredient = (id: string, change: Partial<IngredientDraft>) =>
    setDraft((d) => ({ ...d, ingredients: d.ingredients.map((i) => (i.id === id ? { ...i, ...change } : i)) }))
  const setStep = (id: string, change: Partial<StepDraft>) =>
    setDraft((d) => ({ ...d, steps: d.steps.map((s) => (s.id === id ? { ...s, ...change } : s)) }))

  const showErrors = (list: string[]) => {
    setErrors(list)
    requestAnimationFrame(() => errorBox.current?.focus())
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const result = fromDraft(draft, recipe)
    if ('errors' in result) return showErrors(result.errors)
    try {
      await saveRecipe(result.recipe)
    } catch (error) {
      return showErrors([`Could not save: ${error instanceof Error ? error.message : 'storage error'}`])
    }
    // Asks the browser not to clear recipes when the device runs low on space.
    void navigator.storage?.persist?.().catch(() => {})
    guard.allow()
    navigate(`/recipe/${recipe.id}`, { replace: true })
  }

  const named = draft.ingredients.filter((i) => i.name.trim())
  return (
    <form onSubmit={submit} noValidate>
      <PageHeader title={isNew ? 'New recipe' : 'Edit recipe'} back={back}>
        <button className="btn btn-primary mr-2">Save</button>
      </PageHeader>
      <div className="mx-auto max-w-2xl p-4 pb-10">
        <div ref={errorBox} tabIndex={-1} role="alert" className="scroll-mt-20 outline-none">
          {errors.length > 0 && (
            <div className="mb-4 rounded-xl bg-danger-tint p-3 text-danger">
              <p className="font-bold">Not saved yet</p>
              <ul className="list-disc pl-5">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
            </div>
          )}
        </div>
        <label className="block"><span className="label">Title</span>
          <input className="field" value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <div className="mt-3 flex gap-3">
          <label className="w-24"><span className="label">Servings</span>
            <input className="field" inputMode="numeric" value={draft.servings} onChange={(e) => set({ servings: e.target.value })} />
          </label>
          <label className="min-w-0 flex-1"><span className="label">Tags, separated by commas</span>
            <input className="field" value={draft.tags} onChange={(e) => set({ tags: e.target.value })} />
          </label>
        </div>

        <h2 className="mt-8 text-2xl">Ingredients</h2>
        <p className="text-sm text-muted">Leave the amount empty for things like oil for frying.</p>
        <datalist id="units">{COMMON_UNITS.map((u) => <option key={u} value={u} />)}</datalist>
        <datalist id="groups">{[...new Set(draft.ingredients.map((i) => i.group).filter(Boolean))].map((g) => <option key={g} value={g} />)}</datalist>
        <ul className="mt-3 space-y-3">
          {draft.ingredients.map((i, n) => (
            <li key={i.id} className="card p-3">
              <RowTools label={`Ingredient ${n + 1}`} index={n} count={draft.ingredients.length}
                onMove={(by) => set({ ingredients: move(draft.ingredients, n, by) })}
                onRemove={() => setDraft((d) => ({
                  ...d,
                  ingredients: d.ingredients.filter((x) => x.id !== i.id),
                  steps: d.steps.map((s) => ({ ...s, ingredientIds: s.ingredientIds.filter((ref) => ref !== i.id) })),
                }))} />
              <div className="grid grid-cols-2 gap-2">
                <label className="col-span-2"><span className="label">Name</span><input className="field" value={i.name} onChange={(e) => setIngredient(i.id, { name: e.target.value })} /></label>
                <label><span className="label">Amount</span><input className="field" placeholder="1 1/2" value={i.amount} onChange={(e) => setIngredient(i.id, { amount: e.target.value })} /></label>
                <label><span className="label">Unit</span><input className="field" list="units" autoCapitalize="none" value={i.unit} onChange={(e) => setIngredient(i.id, { unit: e.target.value })} /></label>
                <label><span className="label">Group</span><input className="field" list="groups" placeholder="Sauce" value={i.group} onChange={(e) => setIngredient(i.id, { group: e.target.value })} /></label>
                <label><span className="label">Note</span><input className="field" placeholder="minced" value={i.note} onChange={(e) => setIngredient(i.id, { note: e.target.value })} /></label>
                {products.length > 0 && (
                  <label className="col-span-2"><span className="label">Product</span>
                    <select className="field" value={i.productId ?? ''} onChange={(e) => setIngredient(i.id, { productId: e.target.value || null })}>
                      <option value="">None</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </label>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-x-6">
                <Check label="Optional" checked={i.optional} onChange={(optional) => setIngredient(i.id, { optional })} />
                <Check label="Scale with servings" checked={i.scalable} onChange={(scalable) => setIngredient(i.id, { scalable })} />
              </div>
            </li>
          ))}
        </ul>
        <button type="button" className="btn mt-3 w-full" onClick={() => set({ ingredients: [...draft.ingredients, blankIngredient(draft.ingredients.at(-1)?.group)] })}>
          <Icon name="plus" className="size-5" /> Add ingredient
        </button>

        <h2 className="mt-8 text-2xl">Steps</h2>
        <ul className="mt-3 space-y-3">
          {draft.steps.map((s, n) => (
            <li key={s.id} className="card p-3">
              <RowTools label={`Step ${n + 1}`} index={n} count={draft.steps.length}
                onMove={(by) => set({ steps: move(draft.steps, n, by) })}
                onRemove={() => set({ steps: draft.steps.filter((x) => x.id !== s.id) })} />
              <label className="block"><span className="label">Title</span><input className="field" value={s.title} onChange={(e) => setStep(s.id, { title: e.target.value })} /></label>
              <label className="mt-2 block"><span className="label">Instructions</span><textarea className="field" rows={4} value={s.text} onChange={(e) => setStep(s.id, { text: e.target.value })} /></label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <label><span className="label">Timer (m:ss)</span><input className="field" placeholder="3:30" value={s.timer} onChange={(e) => setStep(s.id, { timer: e.target.value })} /></label>
                <label><span className="label">Temp (°C)</span><input className="field" value={s.temperature} onChange={(e) => setStep(s.id, { temperature: e.target.value })} /></label>
                <label><span className="label">Batches</span><input className="field" inputMode="numeric" value={s.batches} onChange={(e) => setStep(s.id, { batches: e.target.value })} /></label>
              </div>
              <Check label="Frying in hot oil (shows the safety note)" checked={s.isFrying} onChange={(isFrying) => setStep(s.id, { isFrying })} />
              {named.length > 0 && (
                <details>
                  <summary className="flex min-h-11 items-center font-semibold text-accent">Ingredients used here ({s.ingredientIds.length})</summary>
                  {named.map((i) => (
                    <Check key={i.id} checked={s.ingredientIds.includes(i.id)}
                      label={[formatQuantity(parseAmount(i.amount) ?? null, i.unit), i.name].filter(Boolean).join(' ')}
                      onChange={(on) => setStep(s.id, { ingredientIds: on ? [...s.ingredientIds, i.id] : s.ingredientIds.filter((ref) => ref !== i.id) })} />
                  ))}
                </details>
              )}
            </li>
          ))}
        </ul>
        <button type="button" className="btn mt-3 w-full" onClick={() => set({ steps: [...draft.steps, blankStep()] })}>
          <Icon name="plus" className="size-5" /> Add step
        </button>
        <button className="btn btn-primary mt-8 min-h-14 w-full text-lg">Save recipe</button>
      </div>
      {guard.dialog}
    </form>
  )
}

export function RecipeEditor() {
  const { id } = useParams()
  const fresh = useMemo(() => blankRecipe(), [])
  const data = useLiveQuery(async () => ({
    recipe: id ? await db.recipes.get(id) : fresh,
    products: await db.products.orderBy('name').toArray(),
  }), [id])
  if (!data) return null
  if (!data.recipe) return <Missing what="recipe" />
  return <EditorForm key={data.recipe.id} recipe={data.recipe} products={data.products} isNew={!id} />
}
