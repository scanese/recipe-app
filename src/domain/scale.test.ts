import { describe, expect, it } from 'vitest'
import { clampServings, scaleIngredient, scaleRecipe } from './scale'
import { seedRecipe } from './seed'

const recipe = seedRecipe(0)
const amount = (r: typeof recipe, id: string) => r.ingredients.find((i) => i.id === id)!.amount

describe('scaleRecipe', () => {
  it('scales amounts up and down', () => {
    const six = scaleRecipe(recipe, 6)
    expect(amount(six, 'chicken')).toBe(1500)
    expect(amount(six, 'gochujang')).toBe(4.5)
    expect(amount(scaleRecipe(recipe, 1), 'honey')).toBe(2.5)
  })

  it('never changes times, temperatures or batches', () => {
    for (const servings of [1, 3, 8, 100]) {
      expect(scaleRecipe(recipe, servings).steps).toEqual(recipe.steps)
    }
  })

  it('keeps ingredients without an amount, and fixed amounts, unchanged', () => {
    expect(amount(scaleRecipe(recipe, 10), 'oil')).toBeNull()
    const fixed = { ...recipe.ingredients[0], amount: 1000, scalable: false }
    expect(scaleIngredient(fixed, 5).amount).toBe(1000)
  })

  it('does not modify the stored recipe, so repeated changes cannot drift', () => {
    const before = structuredClone(recipe)
    for (let s = 1; s <= 20; s++) scaleRecipe(recipe, s)
    expect(recipe).toEqual(before)
    expect(scaleRecipe(recipe, 2).ingredients).toEqual(recipe.ingredients)
  })
})

it('clamps servings to whole numbers in range', () => {
  expect([0, -3, 2.6, 999, NaN].map(clampServings)).toEqual([1, 1, 3, 100, 1])
})
