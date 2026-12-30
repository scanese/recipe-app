import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/ui'
import { db } from '../db'
import { allTags, filterRecipes } from '../domain/recipes'

export function RecipeList() {
  const recipes = useLiveQuery(() => db.recipes.orderBy('title').toArray())
  // Kept in the address, so going back from a recipe keeps the search.
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const tags = params.getAll('tag')

  const update = (q: string, nextTags: string[]) => {
    const next = new URLSearchParams()
    if (q) next.set('q', q)
    nextTags.forEach((t) => next.append('tag', t))
    setParams(next, { replace: true })
  }
  const shown = filterRecipes(recipes ?? [], query, tags)

  return (
    <>
      <PageHeader title="Recipes">
        <Link to="/settings" className="btn-icon" aria-label="Settings and backup"><Icon name="settings" /></Link>
        <Link to="/new" className="btn btn-primary mr-2"><Icon name="plus" className="size-5" /> Add</Link>
      </PageHeader>
      <div className="mx-auto max-w-2xl p-4">
        <label className="relative block">
          <span className="sr-only">Search recipes</span>
          <Icon name="search" className="pointer-events-none absolute top-3 left-3 size-5 text-muted" />
          <input type="search" className="field pl-10" placeholder="Search title, tag or ingredient" value={query}
            onChange={(e) => update(e.target.value, tags)} />
        </label>
        {recipes && recipes.length > 0 && (
          <div role="group" aria-label="Filter by tag" className="mt-3 flex flex-wrap gap-2">
            {allTags(recipes).map((tag) => {
              const on = tags.includes(tag)
              return (
                <button key={tag} type="button" aria-pressed={on}
                  className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${on ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface'}`}
                  onClick={() => update(query, on ? tags.filter((t) => t !== tag) : [...tags, tag])}>{tag}</button>
              )
            })}
          </div>
        )}
        {recipes && (
          <ul className="card mt-4 divide-y divide-line empty:hidden">
            {shown.map((r) => (
              <li key={r.id}>
                <Link to={`/recipe/${r.id}`} className="flex items-center gap-3 p-4 active:bg-tint">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg leading-snug">{r.title}</h2>
                    <p className="mt-1 text-sm text-muted">
                      {[`Serves ${r.servings}`, r.rating && `★ ${r.rating}`, r.tags.join(', ')].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <Icon name="next" className="size-5 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {recipes?.length === 0 && <p className="mt-10 text-center text-muted">No recipes yet. Add one, or import a backup in settings.</p>}
        {recipes && recipes.length > 0 && shown.length === 0 && (
          <div className="mt-10 text-center text-muted">
            <p>No recipes match.</p>
            <button type="button" className="btn mt-3" onClick={() => update('', [])}>Clear search and tags</button>
          </div>
        )}
      </div>
    </>
  )
}
