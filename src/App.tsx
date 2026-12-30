import { useLayoutEffect, useRef } from 'react'
import { createHashRouter, Outlet, useLocation, useNavigationType } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { TimerDock } from './components/TimerDock'
import { Missing } from './components/ui'
import { CookMode } from './pages/CookMode'
import { ProductEditor } from './pages/ProductEditor'
import { RecipeDetail } from './pages/RecipeDetail'
import { RecipeEditor } from './pages/RecipeEditor'
import { RecipeList } from './pages/RecipeList'
import { Settings } from './pages/Settings'
import { TimersProvider } from './state/timers'

function UpdateNotice() {
  const { needRefresh: [ready, setReady], updateServiceWorker } = useRegisterSW()
  if (!ready) return null
  return (
    <div role="status" className="flex shrink-0 items-center gap-2 border-t border-line bg-tint px-4 py-1">
      <p className="flex-1 text-sm">A new version is ready.</p>
      <button type="button" className="min-h-11 px-2 text-sm font-semibold" onClick={() => setReady(false)}>Later</button>
      <button type="button" className="min-h-11 px-2 text-sm font-bold text-accent" onClick={() => updateServiceWorker(true)}>Update</button>
    </div>
  )
}

function Layout() {
  const { pathname } = useLocation()
  const navigation = useNavigationType()
  const main = useRef<HTMLElement>(null)
  useLayoutEffect(() => { if (navigation !== 'POP') main.current?.scrollTo(0, 0) }, [pathname, navigation])
  return (
    <TimersProvider>
      <div className="flex h-dvh flex-col">
        <main ref={main} className="min-h-0 flex-1 overflow-y-auto"><Outlet /></main>
        {!pathname.endsWith('/cook') && <UpdateNotice />}
        <TimerDock />
      </div>
    </TimersProvider>
  )
}

// Hash addresses work on any static host and offline, with no server rules.
const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <RecipeList /> },
      { path: '/new', element: <RecipeEditor key="new" /> },
      { path: '/recipe/:id', element: <RecipeDetail /> },
      { path: '/recipe/:id/edit', element: <RecipeEditor key="edit" /> },
      { path: '/recipe/:id/cook', element: <CookMode /> },
      { path: '/product/new', element: <ProductEditor key="new" /> },
      { path: '/product/:id', element: <ProductEditor key="edit" /> },
      { path: '/settings', element: <Settings /> },
      { path: '*', element: <Missing what="page" /> },
    ],
  },
])

export const App = () => <RouterProvider router={router} />
