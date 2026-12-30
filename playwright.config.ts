import { defineConfig, devices } from '@playwright/test'

// Tests the production build under a subpath, the way GitHub Pages serves it.
const url = 'http://localhost:4173/recipe-app/'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { ...devices['Pixel 7'], baseURL: url },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort --base /recipe-app/',
    url,
    timeout: 120_000,
  },
})
