import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useUnsavedGuard } from '../components/useUnsavedGuard'
import { ConfirmDialog, Missing, PageHeader } from '../components/ui'
import { db, deleteProduct } from '../db'
import { todayIso } from '../domain/format'
import { newId } from '../domain/recipes'
import { describeIssues, productSchema, type Product } from '../domain/schema'

type TextKey = 'name' | 'originalName' | 'brand' | 'size' | 'shop' | 'url' | 'currency' | 'usageNote' | 'allergenNote'

function ProductForm({ product, isNew }: { product: Product; isNew: boolean }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState(product)
  const [price, setPrice] = useState(product.price === null ? '' : String(product.price))
  const [dirty, setDirty] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [deleting, setDeleting] = useState(false)
  const guard = useUnsavedGuard(dirty)
  const leave = () => {
    guard.allow()
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/settings', { replace: true })
  }
  const set = (change: Partial<Product>) => { setDirty(true); setDraft((d) => ({ ...d, ...change })) }
  const text = (key: TextKey, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block"><span className="label">{label}</span>
      <input className="field" {...props} value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  )
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const result = productSchema.safeParse({
      ...draft,
      url: draft.url.trim(),
      currency: draft.currency.trim().toUpperCase(),
      price: price.trim() === '' ? null : Number(price.replace(',', '.')),
    })
    if (!result.success) return setErrors(describeIssues(result.error))
    await db.products.put(result.data)
    leave()
  }
  return (
    <form onSubmit={submit} noValidate>
      <PageHeader title={isNew ? 'New product' : 'Edit product'} back="/settings">
        <button className="btn btn-primary mr-2">Save</button>
      </PageHeader>
      <div className="mx-auto max-w-2xl space-y-3 p-4 pb-10">
        <div role="alert">
          {errors.length > 0 && <ul className="rounded-xl bg-danger-tint p-3 text-danger">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
        {text('name', 'Name')}
        {text('originalName', 'Original name')}
        <div className="grid grid-cols-2 gap-3">{text('brand', 'Brand')}{text('size', 'Pack size', { placeholder: '1 kg' })}</div>
        {text('shop', 'Where to buy')}
        {text('url', 'Link', { type: 'url', placeholder: 'https://' })}
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="label">Price</span>
            <input className="field" inputMode="decimal" value={price} onChange={(e) => { setDirty(true); setPrice(e.target.value) }} />
          </label>
          {text('currency', 'Currency', { maxLength: 3, autoCapitalize: 'characters' })}
          <label className="block"><span className="label">Stock</span>
            <select className="field" value={draft.availability} onChange={(e) => set({ availability: e.target.value as Product['availability'] })}>
              <option value="unknown">Not known</option><option value="in-stock">In stock</option><option value="sold-out">Sold out</option>
            </select>
          </label>
          <label className="block"><span className="label">Date checked</span>
            <input type="date" className="field" value={draft.dateChecked ?? ''} onChange={(e) => set({ dateChecked: e.target.value || null })} />
          </label>
        </div>
        <button type="button" className="btn" onClick={() => set({ dateChecked: todayIso() })}>Checked today</button>
        {(['usageNote', 'allergenNote'] as const).map((key) => (
          <label key={key} className="block"><span className="label">{key === 'usageNote' ? 'Usage note' : 'Allergens'}</span>
            <textarea className="field" rows={3} value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} />
          </label>
        ))}
        {!isNew && <button type="button" className="btn text-danger" onClick={() => setDeleting(true)}>Delete product</button>}
      </div>
      {guard.dialog}
      {deleting && (
        <ConfirmDialog title="Delete this product?" confirmLabel="Delete product" onCancel={() => setDeleting(false)}
          onConfirm={async () => { await deleteProduct(product.id); leave() }}>
          Recipes that use it keep the ingredient but lose these details.
        </ConfirmDialog>
      )}
    </form>
  )
}

export function ProductEditor() {
  const { id } = useParams()
  const fresh = useMemo(() => productSchema.parse({ id: newId(), name: 'x' }), [])
  const data = useLiveQuery(async () => ({ product: id ? await db.products.get(id) : { ...fresh, name: '' } }), [id])
  if (!data) return null
  if (!data.product) return <Missing what="product" />
  return <ProductForm key={data.product.id} product={data.product} isNew={!id} />
}
