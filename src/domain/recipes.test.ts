import { expect, it } from 'vitest'
import { allTags, duplicateRecipe, filterRecipes } from './recipes'
import { recipeSchema } from './schema'
import { seedRecipe } from './seed'

const chicken = seedRecipe(0)
const soup = { ...seedRecipe(0), id: 's', title: 'Crème de potiron', tags: ['soup', 'korean'], ingredients: [], steps: [] }

it('searches titles, tags and ingredients', () => {
  const find = (q: string, tags: string[] = []) => filterRecipes([chicken, soup], q, tags).map((r) => r.id)
  expect(find('')).toHaveLength(2)
  expect(find('GOCHUJANG')).toEqual([chicken.id])
  expect(find('creme')).toEqual(['s'])
  expect(find('korean fried')).toEqual([chicken.id])
  expect(find('', ['Korean'])).toHaveLength(2)
  expect(find('', ['Korean', 'soup'])).toEqual(['s'])
})

it('lists each tag once, ignoring case', () => {
  expect(allTags([chicken, soup])).toEqual(['chicken', 'fried', 'Korean', 'soup'])
})

it('duplicates with new ids and working step links', () => {
  const copy = duplicateRecipe({ ...chicken, rating: 5, notes: [{ id: 'n', date: '2026-12-29', text: 'Good' }] })
  expect(recipeSchema.safeParse(copy).success).toBe(true)
  expect(copy.id).not.toBe(chicken.id)
  expect(copy.rating).toBeNull()
  expect(copy.notes).toEqual([])
  const honey = copy.ingredients.find((i) => i.name === 'honey')!
  expect(honey.id).not.toBe('honey')
  expect(copy.steps[0].ingredientIds).toContain(honey.id)
})
