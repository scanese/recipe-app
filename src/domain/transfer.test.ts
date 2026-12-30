import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addNote, deleteProduct, exportAll, importAll, previewImport, RecipeDb, saveRecipe } from '../db'
import { seedProduct, seedRecipe } from './seed'
import { buildExport, parseExport } from './transfer'

const file = () => buildExport([seedRecipe(1)], [seedProduct])
const parse = (value: unknown) => parseExport(JSON.stringify(value))

describe('parseExport', () => {
  it('round-trips without losing anything', () => {
    const original = file()
    expect(parse(original)).toEqual({ ok: true, data: original })
  })

  it.each([
    ['broken JSON', '{"format":'],
    ['another file', '{"hello":1}'],
    ['null', 'null'],
    ['a newer version', JSON.stringify({ ...file(), version: 2 })],
  ])('rejects %s with a message', (_, json) => {
    const result = parseExport(json)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors[0]).toMatch(/\w/)
  })

  it('rejects bad values and says where', () => {
    const bad = file()
    bad.recipes[0].ingredients[2].amount = -5
    const result = parse(bad)
    expect(result).toMatchObject({ ok: false })
    if (!result.ok) expect(result.errors[0]).toContain('recipes #1 ingredients #3 amount')
  })

  it('rejects broken links between steps, ingredients and products', () => {
    const step = file()
    step.recipes[0].steps[0].ingredientIds.push('ghost')
    expect(parse(step).ok).toBe(false)
    expect(parse({ ...file(), products: [] }).ok).toBe(false)
  })

  it('rejects unsafe links', () => {
    expect(parse({ ...file(), products: [{ ...seedProduct, url: 'javascript:alert(1)' }] }).ok).toBe(false)
  })
})

describe('database', () => {
  let db: RecipeDb
  beforeEach(() => { db = new RecipeDb(`test-${Math.random()}`) })
  afterEach(() => db.delete())

  it('starts with the seed recipe and does not bring it back once deleted', async () => {
    expect(await db.recipes.count()).toBe(1)
    await db.recipes.clear()
    db.close()
    await db.open()
    expect(await db.recipes.count()).toBe(0)
  })

  it('moves everything to another device, notes and rating included', async () => {
    await addNote('recipe-korean-fried-chicken', '2026-12-29', 'Less sugar next time', db)
    await db.recipes.update('recipe-korean-fried-chicken', { rating: 4 })
    const parsed = parseExport(JSON.stringify(await exportAll(db)))
    if (!parsed.ok) throw new Error(parsed.errors.join())
    const other = new RecipeDb(`other-${Math.random()}`)
    await importAll(parsed.data, 'replace', other)
    expect(await other.recipes.toArray()).toEqual(await db.recipes.toArray())
    expect(await other.products.toArray()).toEqual(await db.products.toArray())
    await other.delete()
  })

  it('merge keeps other recipes; replace removes them', async () => {
    const incoming = buildExport([{ ...seedRecipe(1), id: 'new', title: 'New' }], [seedProduct])
    expect(await previewImport(incoming, db)).toEqual({
      recipes: 1, products: 1, recipesOverwritten: 0, productsOverwritten: 1,
    })
    await importAll(incoming, 'merge', db)
    expect(await db.recipes.count()).toBe(2)
    await importAll(incoming, 'replace', db)
    expect((await db.recipes.toArray()).map((r) => r.id)).toEqual(['new'])
  })

  it('leaves existing data alone if an import fails halfway', async () => {
    const broken = buildExport([{ title: 'no id' } as never], [])
    await expect(importAll(broken, 'replace', db)).rejects.toThrow()
    expect(await db.recipes.count()).toBe(1)
    expect(await db.products.count()).toBe(1)
  })

  it('keeps notes added elsewhere when an open editor saves', async () => {
    const draft = (await db.recipes.toArray())[0]
    await addNote(draft.id, '2026-12-29', 'Great', db)
    await saveRecipe({ ...draft, title: 'Renamed' }, db)
    expect(await db.recipes.get(draft.id)).toMatchObject({ title: 'Renamed', notes: [{ text: 'Great' }] })
  })

  it('unlinks a deleted product from recipes, so exports stay valid', async () => {
    await deleteProduct(seedProduct.id, db)
    expect(parse(await exportAll(db)).ok).toBe(true)
  })
})
