import type { Ingredient, Recipe } from './schema'

export const MIN_SERVINGS = 1
export const MAX_SERVINGS = 100

export function clampServings(value: number): number {
  if (!Number.isFinite(value)) return MIN_SERVINGS
  return Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.round(value)))
}

export function scaleFactor(recipe: Pick<Recipe, 'servings'>, servings: number): number {
  return servings / recipe.servings
}

export function scaleIngredient(ingredient: Ingredient, factor: number): Ingredient {
  if (ingredient.amount === null || !ingredient.scalable) return ingredient
  return { ...ingredient, amount: ingredient.amount * factor }
}

/**
 * Scales ingredient amounts only. Steps are passed through untouched, so
 * timers, temperatures and batch counts can never change with servings.
 */
export function scaleRecipe(recipe: Recipe, servings: number): Recipe {
  const factor = scaleFactor(recipe, servings)
  return { ...recipe, servings, ingredients: recipe.ingredients.map((i) => scaleIngredient(i, factor)) }
}
