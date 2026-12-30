import type { Recipe } from './schema'

export const newId = () => {
  // randomUUID only exists on https and localhost; fall back when testing over a home network.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function blankRecipe(now = Date.now()): Recipe {
  return {
    id: newId(), title: '', servings: 2, tags: [], ingredients: [], steps: [],
    notes: [], rating: null, createdAt: now, updatedAt: now,
  }
}

/** A copy starts fresh: its own ids, no cooking notes and no rating. */
export function duplicateRecipe(recipe: Recipe, now = Date.now()): Recipe {
  const ids = new Map(recipe.ingredients.map((i) => [i.id, newId()]))
  return {
    ...recipe,
    id: newId(),
    title: `${recipe.title.slice(0, 193)} (copy)`,
    tags: [...recipe.tags],
    ingredients: recipe.ingredients.map((i) => ({ ...i, id: ids.get(i.id)! })),
    steps: recipe.steps.map((s) => ({
      ...s,
      id: newId(),
      ingredientIds: s.ingredientIds.map((ref) => ids.get(ref)!),
    })),
    notes: [],
    rating: null,
    createdAt: now,
    updatedAt: now,
  }
}

const normalise = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').normalize('NFC').toLowerCase()

/** Every search word must appear in the title, tags or ingredients; every chosen tag must match. */
export function filterRecipes(recipes: Recipe[], query: string, tags: string[]): Recipe[] {
  const words = normalise(query).split(/\s+/).filter(Boolean)
  return recipes.filter((recipe) => {
    const own = recipe.tags.map(normalise)
    if (!tags.every((tag) => own.includes(normalise(tag)))) return false
    const haystack = normalise([recipe.title, ...recipe.tags, ...recipe.ingredients.map((i) => i.name)].join(' '))
    return words.every((word) => haystack.includes(word))
  })
}

export function allTags(recipes: Recipe[]): string[] {
  const tags = new Map<string, string>()
  for (const tag of recipes.flatMap((r) => r.tags)) if (!tags.has(normalise(tag))) tags.set(normalise(tag), tag)
  return [...tags.values()].sort((a, b) => a.localeCompare(b))
}

export function groupBy<T extends { group: string }>(items: T[]): Array<{ group: string; items: T[] }> {
  const groups = new Map<string, T[]>()
  for (const item of items) groups.set(item.group, [...(groups.get(item.group) ?? []), item])
  return [...groups].map(([group, list]) => ({ group, items: list }))
}
