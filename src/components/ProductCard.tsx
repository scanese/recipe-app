import { Link } from 'react-router'
import { formatDate, formatPrice } from '../domain/format'
import type { Product } from '../domain/schema'
import { Icon } from './Icon'

const STOCK = { unknown: '', 'in-stock': 'in stock', 'sold-out': 'sold out' }

export function ProductCard({ product: p }: { product: Product }) {
  const stock = STOCK[p.availability]
  const checked = p.dateChecked ? formatDate(p.dateChecked) : null
  const status = stock && checked ? `${stock} when checked on ${checked}` : checked ? `checked on ${checked}` : stock
  const price = p.price !== null ? formatPrice(p.price, p.currency) : ''
  return (
    <article className="card p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug">{p.name}{p.size && `, ${p.size}`}</h3>
          {p.originalName && <p className="font-semibold">{p.originalName}</p>}
          {p.brand && <p className="text-sm text-muted">Brand: {p.brand}</p>}
        </div>
        <Link to={`/product/${p.id}`} className="btn text-sm" aria-label={`Edit ${p.name}`}>Edit</Link>
      </div>
      {(p.shop || price || status) && (
        <p className="mt-2">
          {p.url ? (
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent underline">
              {p.shop || 'Open shop page'} <Icon name="external" className="size-4" />
            </a>
          ) : <span className="font-semibold">{p.shop}</span>}
          <span className="block">{[price, status].filter(Boolean).join(', ')}</span>
        </p>
      )}
      {p.usageNote && <p className="mt-2 text-sm">{p.usageNote}</p>}
      {p.allergenNote && <p className="mt-2 text-sm font-semibold">{p.allergenNote}</p>}
    </article>
  )
}
