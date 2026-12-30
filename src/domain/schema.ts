import { z } from 'zod'

const id = z.string().min(1).max(100)
const text = (max: number) => z.string().trim().max(max)
const isoDate = z.iso.date('Use a date like 2026-12-29')

/** Only web links: an imported file must not be able to smuggle in `javascript:` URLs. */
const webUrl = z
  .url({ protocol: /^https?$/, error: 'Use a full link starting with https://' })
  .max(2000)

export const ingredientSchema = z.object({
  id,
  name: text(200).min(1, 'Every ingredient needs a name'),
  /** null means "no set amount", such as oil for frying. */
  amount: z.number().positive('Amounts must be above zero').max(1_000_000).nullable().default(null),
  unit: text(20).default(''),
  group: text(100).default(''),
  optional: z.boolean().default(false),
  /** false keeps the amount fixed when servings change. */
  scalable: z.boolean().default(true),
  note: text(500).default(''),
  productId: id.nullable().default(null),
})

export const stepSchema = z.object({
  id,
  title: text(200).default(''),
  text: text(5000).min(1, 'Every step needs instructions'),
  ingredientIds: z.array(id).max(200).default([]),
  timerSeconds: z.number().int().positive('Timers must be above zero').max(604_800).nullable().default(null),
  temperatureC: z.number().min(-50).max(1000).nullable().default(null),
  batches: z.number().int().min(1, 'Batches must be 1 or more').max(50).nullable().default(null),
  /** Shows the hot-oil safety note. */
  isFrying: z.boolean().default(false),
})

export const cookingNoteSchema = z.object({
  id,
  date: isoDate,
  text: text(5000).min(1),
})

const duplicates = (ids: string[]) => ids.filter((value, i) => ids.indexOf(value) !== i)

export const recipeSchema = z
  .object({
    id,
    title: text(200).min(1, 'Give the recipe a title'),
    servings: z.number().int('Servings must be a whole number').min(1, 'Servings must be 1 or more').max(100),
    tags: z.array(text(50).min(1)).max(50).default([]),
    ingredients: z.array(ingredientSchema).max(300).default([]),
    steps: z.array(stepSchema).max(200).default([]),
    notes: z.array(cookingNoteSchema).max(5000).default([]),
    rating: z.number().int().min(1).max(5).nullable().default(null),
    createdAt: z.number().nonnegative(),
    updatedAt: z.number().nonnegative(),
  })
  .superRefine((recipe, ctx) => {
    const ingredientIds = new Set(recipe.ingredients.map((i) => i.id))
    recipe.steps.forEach((step, i) => {
      for (const ref of step.ingredientIds) {
        if (!ingredientIds.has(ref)) {
          ctx.addIssue({
            code: 'custom',
            path: ['steps', i, 'ingredientIds'],
            message: `Step uses an ingredient that is not in the recipe (${ref})`,
          })
        }
      }
    })
    for (const key of ['ingredients', 'steps', 'notes'] as const) {
      if (duplicates(recipe[key].map((item) => item.id)).length > 0) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'Two entries share the same id' })
      }
    }
  })

export const productSchema = z.object({
  id,
  name: text(200).min(1, 'Give the product a name'),
  originalName: text(200).default(''),
  brand: text(200).default(''),
  size: text(50).default(''),
  shop: text(200).default(''),
  url: z.union([z.literal(''), webUrl]).default(''),
  price: z.number().nonnegative().max(1_000_000).nullable().default(null),
  currency: z.string().regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code such as EUR').default('EUR'),
  availability: z.enum(['unknown', 'in-stock', 'sold-out']).default('unknown'),
  dateChecked: isoDate.nullable().default(null),
  usageNote: text(2000).default(''),
  allergenNote: text(2000).default(''),
})

export const EXPORT_FORMAT = 'recipe-app-export'
export const EXPORT_VERSION = 1

export const exportSchema = z
  .object({
    format: z.literal(EXPORT_FORMAT),
    version: z.literal(EXPORT_VERSION),
    exportedAt: z.iso.datetime(),
    recipes: z.array(recipeSchema),
    products: z.array(productSchema),
  })
  .superRefine((file, ctx) => {
    const productIds = new Set(file.products.map((p) => p.id))
    if (productIds.size !== file.products.length) {
      ctx.addIssue({ code: 'custom', path: ['products'], message: 'Two products share the same id' })
    }
    if (duplicates(file.recipes.map((r) => r.id)).length > 0) {
      ctx.addIssue({ code: 'custom', path: ['recipes'], message: 'Two recipes share the same id' })
    }
    file.recipes.forEach((recipe, r) =>
      recipe.ingredients.forEach((ingredient, i) => {
        if (ingredient.productId !== null && !productIds.has(ingredient.productId)) {
          ctx.addIssue({
            code: 'custom',
            path: ['recipes', r, 'ingredients', i, 'productId'],
            message: 'Ingredient links to a product that is not in the file',
          })
        }
      }),
    )
  })

export type Ingredient = z.infer<typeof ingredientSchema>
export type Step = z.infer<typeof stepSchema>
export type CookingNote = z.infer<typeof cookingNoteSchema>
export type Recipe = z.infer<typeof recipeSchema>
export type Product = z.infer<typeof productSchema>
export type ExportFile = z.infer<typeof exportSchema>

export function describeIssues(error: z.ZodError, limit = 5): string[] {
  const lines = error.issues.map((issue) => {
    const where = issue.path
      .map((part) => (typeof part === 'number' ? `#${part + 1}` : String(part)))
      .join(' ')
    return where ? `${where}: ${issue.message}` : issue.message
  })
  return lines.length > limit
    ? [...lines.slice(0, limit), `…and ${lines.length - limit} more`]
    : lines
}
