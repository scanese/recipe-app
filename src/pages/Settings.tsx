import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { ProductCard } from '../components/ProductCard'
import { ConfirmDialog, PageHeader } from '../components/ui'
import { db, exportAll, importAll, previewImport } from '../db'
import { todayIso } from '../domain/format'
import type { ExportFile } from '../domain/schema'
import { parseExport } from '../domain/transfer'
import { testSound } from '../state/alarm'
import { updateSettings, useSettings } from '../state/settings'

function Choice<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: Array<[T, string]>; onChange: (value: T) => void
}) {
  return (
    <fieldset className="mt-4">
      <legend className="label">{label}</legend>
      <div className="flex gap-1 rounded-xl border border-line bg-surface p-1">
        {options.map(([key, text]) => (
          <label key={key} className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-2 text-center font-semibold has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
            <input type="radio" className="sr-only" name={label} checked={value === key} onChange={() => onChange(key)} />{text}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function Backup() {
  const [pending, setPending] = useState<{ file: ExportFile; preview: Awaited<ReturnType<typeof previewImport>> } | null>(null)
  const [replacing, setReplacing] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; lines: string[] } | null>(null)

  const download = async () => {
    const data = await exportAll()
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `recipes-${todayIso()}.json` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    setMessage({ ok: true, lines: [`Exported ${plural(data.recipes.length, 'recipe')} and ${plural(data.products.length, 'product')}.`] })
  }

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0]
    e.target.value = '' // Lets the same file be chosen again after fixing it.
    if (!chosen) return
    setPending(null)
    setMessage(null)
    try {
      const result = parseExport(await chosen.text())
      if (!result.ok) return setMessage({ ok: false, lines: ['Nothing was imported.', ...result.errors] })
      setPending({ file: result.data, preview: await previewImport(result.data) })
    } catch {
      setMessage({ ok: false, lines: ['The file could not be read. Nothing was imported.'] })
    }
  }

  const run = async (mode: 'merge' | 'replace') => {
    if (!pending) return
    try {
      await importAll(pending.file, mode)
      setMessage({ ok: true, lines: [`Imported ${plural(pending.preview.recipes, 'recipe')} and ${plural(pending.preview.products, 'product')}.`] })
    } catch {
      setMessage({ ok: false, lines: ['The import failed. Your existing recipes were not changed.'] })
    }
    setPending(null)
    setReplacing(false)
  }

  return (
    <section className="mt-8">
      <h2 className="text-2xl">Backup</h2>
      <p className="mt-1 text-muted">Recipes are stored only on this device. Clearing browser data deletes them, so export a copy now and then.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={download}>Export recipes</button>
        <label className="btn has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">Import from file
          <input type="file" accept=".json,application/json" className="sr-only" onChange={choose} />
        </label>
      </div>
      <div role="status">
        {message && (
          <div className={`mt-3 rounded-xl p-3 ${message.ok ? 'bg-tint' : 'bg-danger-tint text-danger'}`}>
            {message.lines.map((l) => <p key={l}>{l}</p>)}
          </div>
        )}
      </div>
      {pending && (
        <div className="card mt-3 p-4">
          <p className="font-semibold">This file has {plural(pending.preview.recipes, 'recipe')} and {plural(pending.preview.products, 'product')}.</p>
          <p className="mt-1 text-muted">
            Merging keeps your other recipes.{' '}
            {pending.preview.recipesOverwritten + pending.preview.productsOverwritten > 0 &&
              `It will overwrite ${plural(pending.preview.recipesOverwritten, 'recipe')} and ${plural(pending.preview.productsOverwritten, 'product')} you already have, including their notes and ratings.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => run('merge')}>Merge</button>
            <button type="button" className="btn text-danger" onClick={() => setReplacing(true)}>Replace everything</button>
            <button type="button" className="btn" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>
      )}
      {replacing && (
        <ConfirmDialog title="Replace all recipes?" confirmLabel="Replace everything" onCancel={() => setReplacing(false)} onConfirm={() => run('replace')}>
          Every recipe, note and product on this device will be deleted and replaced by the file.
        </ConfirmDialog>
      )}
    </section>
  )
}

export function Settings() {
  const { theme, units } = useSettings()
  const products = useLiveQuery(() => db.products.orderBy('name').toArray())
  return (
    <>
      <PageHeader title="Settings" back="/" />
      <div className="mx-auto max-w-2xl p-4 pb-10">
        <h2 className="text-2xl">Display</h2>
        <Choice label="Theme" value={theme} options={[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]} onChange={(v) => updateSettings({ theme: v })} />
        <Choice label="Units" value={units} options={[['metric', 'Metric'], ['us', 'US']]} onChange={(v) => updateSettings({ units: v })} />

        <h2 className="mt-8 text-2xl">Timer sound</h2>
        <p className="mt-1 text-muted">Check your volume before you cook. A locked phone, or another app in front, can delay the sound until you come back.</p>
        <button type="button" className="btn mt-3" onClick={testSound}>Test sound</button>

        <Backup />

        <section className="mt-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl">Products</h2>
            <Link to="/product/new" className="btn"><Icon name="plus" className="size-5" /> Add product</Link>
          </div>
          {products?.map((p) => <ProductCard key={p.id} product={p} />)}
          {products?.length === 0 && <p className="text-muted">Save details of products you buy, then link them to ingredients.</p>}
        </section>
      </div>
    </>
  )
}
