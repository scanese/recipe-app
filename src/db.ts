import Dexie, { type EntityTable } from 'dexie'
import { newId } from './domain/recipes'
import { recipeSchema, type ExportFile, type Product, type Recipe } from './domain/schema'
import { seedProduct, seedRecipe } from './domain/seed'
import type { Timer } from './domain/timers'
import { buildExport } from './domain/transfer'

export class RecipeDb extends Dexie {
  recipes!: EntityTable<Recipe, 'id'>
  products!: EntityTable<Product, 'id'>
  timers!: EntityTable<Timer, 'id'>

  constructor(name = 'recipe-app') {
    super(name)
    this.version(1).stores({ recipes: 'id, title, updatedAt', products: 'id, name', timers: 'id' })
    // Runs only when the database is first created, so a deleted seed recipe stays deleted.
    this.on('populate', (tx) => {
      tx.table('recipes').add(seedRecipe())
      tx.table('products').add(seedProduct)
    })
  }
}

export const db = new RecipeDb()

/** Saves editor changes without touching notes or rating, which are edited elsewhere. */
export async function saveRecipe(draft: Recipe, database = db): Promise<void> {
  const recipe = recipeSchema.parse({ ...draft, updatedAt: Date.now() })
  await database.transaction('rw', database.recipes, async () => {
    const current = await database.recipes.get(recipe.id)
    await database.recipes.put(current ? { ...recipe, notes: current.notes, rating: current.rating } : recipe)
  })
}

export async function addNote(recipeId: string, date: string, text: string, database = db) {
  await database.recipes
    .where('id').equals(recipeId)
    .modify((r) => { r.notes.push({ id: newId(), date, text: text.trim() }) })
}

export async function deleteNote(recipeId: string, noteId: string, database = db) {
  await database.recipes
    .where('id').equals(recipeId)
    .modify((r) => { r.notes = r.notes.filter((n) => n.id !== noteId) })
}

export async function deleteProduct(productId: string, database = db) {
  await database.transaction('rw', database.recipes, database.products, async () => {
    await database.recipes.toCollection().modify((r) => {
      for (const i of r.ingredients) if (i.productId === productId) i.productId = null
    })
    await database.products.delete(productId)
  })
}

export async function exportAll(database = db): Promise<ExportFile> {
  return database.transaction('r', database.recipes, database.products, async () =>
    buildExport(await database.recipes.toArray(), await database.products.toArray()),
  )
}

export async function previewImport(file: ExportFile, database = db) {
  const [recipes, products] = await Promise.all([
    database.recipes.bulkGet(file.recipes.map((r) => r.id)),
    database.products.bulkGet(file.products.map((p) => p.id)),
  ])
  return {
    recipes: file.recipes.length,
    products: file.products.length,
    recipesOverwritten: recipes.filter(Boolean).length,
    productsOverwritten: products.filter(Boolean).length,
  }
}

/** All or nothing: if any write fails, the existing data is left as it was. */
export async function importAll(file: ExportFile, mode: 'merge' | 'replace', database = db) {
  await database.transaction('rw', database.recipes, database.products, async () => {
    if (mode === 'replace') {
      await database.recipes.clear()
      await database.products.clear()
    }
    await database.products.bulkPut(file.products)
    await database.recipes.bulkPut(file.recipes)
  })
}
