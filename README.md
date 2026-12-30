# Recipe Box

A recipe app that installs on your phone and works offline. Recipes stay on your device, in IndexedDB.

## Run it

Needs Node 22.12 or newer.

```sh
npm install
npm run dev        # development, http://localhost:5173
npm test           # unit tests
npm run build      # type check and production build, in dist/
npm run preview    # serve the build, http://localhost:4173
npx playwright install chromium   # once, before the browser tests
npm run test:e2e   # browser tests
```

Offline mode only works in the production build, not in `npm run dev`.

## Put it online

Installing needs an HTTPS address.

1. Push this folder to a GitHub repository.
2. In the repository: Settings > Pages > Source > GitHub Actions.
3. Actions > Deploy to GitHub Pages > Run workflow.

The app is then at `https://<user>.github.io/<repository>/`. Any other static host works too: upload `dist/`.

## Install it on a phone

- **iPhone:** open the address in Safari, tap Share, then Add to Home Screen.
- **Android:** open it in Chrome, open the menu, then tap Install app or Add to Home screen.

Open the app once while online. After that it works offline.

## Good to know

- A locked phone, or another app in front, can delay a timer's sound until you return. The time left stays correct.
- Clearing browser data deletes your recipes. Export a backup from Settings.
- On iPhone, the installed app and Safari may keep separate data. Add recipes in the installed app, or move them with export and import.

## Code

- `src/domain/`: scaling, formatting, timers, validation and import/export, with no interface code
- `src/db.ts`: IndexedDB
- `src/state/`: running timers, alarm sound, screen wake lock and display settings
- `src/pages/`, `src/components/`: the interface
- `e2e/`: browser tests
