import { useSyncExternalStore } from 'react'
import { z } from 'zod'

const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).catch('system'),
  units: z.enum(['metric', 'us']).catch('metric'),
})
export type Settings = z.infer<typeof settingsSchema>

// Display preferences live in localStorage because the theme must be known before
// the first paint, and IndexedDB can only be read later. Recipes stay in IndexedDB.
const KEY = 'recipe-app-settings'
const listeners = new Set<() => void>()
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')

function load(): Settings {
  try {
    return settingsSchema.parse(JSON.parse(localStorage.getItem(KEY) ?? '{}'))
  } catch {
    return { theme: 'system', units: 'metric' }
  }
}

let current = load()

function applyTheme() {
  const dark = current.theme === 'dark' || (current.theme === 'system' && darkQuery.matches)
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111613' : '#f4f6f3')
}

applyTheme()
darkQuery.addEventListener('change', applyTheme)

export function updateSettings(change: Partial<Settings>) {
  current = { ...current, ...change }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    // Storage can be blocked; the choice still applies until the app closes.
  }
  applyTheme()
  listeners.forEach((notify) => notify())
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    () => current,
  )
}
