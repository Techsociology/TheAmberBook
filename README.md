# 🥃 The Amber Book

> A dark-wood-and-amber cocktail recipe book for the browser and desktop.

![License](https://img.shields.io/badge/license-MIT-brown)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-41-47848f?logo=electron&logoColor=white)

48 classic and modern cocktails — plus mocktails — with custom SVG glassware icons, full search and filtering, a favorites shelf, a "Surprise Me" shuffle, serving scaling, and the ability to add, edit, and delete your own house recipes. Everything persists to `localStorage`; if saved data ever turns out to be damaged, the app starts clean instead of crashing (your damaged recipes are kept under a `.corrupt` key so they can be recovered). Ships as a single-file web app **or** a native desktop executable via Electron.

<p align="center">
  <img src="./pictures/TheAmberBook-01-dark.png" width="600" />
</p>

---

## ✨ Features

| Feature | Details |
|---|---|
| 48 built-in recipes | Old Fashioned, Negroni, Martini, Mojito, Margarita, Espresso Martini, French 75, mocktails & more |
| Custom SVG glassware | Coupe, rocks, highball, martini, mule mug, flute, hurricane, collins, wine, margarita, mug |
| Search | By name, ingredient, or tag |
| Filters | By spirit category, strength, and difficulty |
| Difficulty ratings | Easy / Intermediate / Advanced on every recipe |
| Serving multiplier | Scale any recipe to ×1, ×2, ×4, or ×8 — fractions handled automatically |
| Favorites | Heart any recipe; filter to favorites only |
| Surprise Me | Random pick from your current filtered results |
| Add Drink | Full form to create house recipes, stored locally |
| Edit & Delete | Modify or remove any recipe you've added |
| Copy ingredients | One tap copies a scaled ingredient list to clipboard |
| Share recipe | Native OS share sheet on mobile; clipboard fallback on desktop |
| Light / Dark theme | Dark wood & amber ↔ cream & parchment, persisted across sessions |
| Responsive | 1 → 4 column grid with staggered fade-in animations |
| Desktop app | Electron wrapper — ships as Linux AppImage or Windows installer |

---

## 🚀 Getting started

### Requirements

- [Node.js](https://nodejs.org/) 18 or newer

### Run as a desktop app (from source)

```bash
# 1. Install dependencies
npm install

# 2. Build the web app (produces dist/index.html)
npm run build

# 3. Launch the Electron window
npx electron electron/
```

The app opens as a native desktop window — no browser, no server.

### Build a distributable executable

Vite bundles everything — HTML, CSS, JS, and all assets — into a **single self-contained `dist/index.html`** via [`vite-plugin-singlefile`](https://github.com/richardtallent/vite-plugin-singlefile). The Electron shell loads that file directly from disk.

- **Linux** — run `bash linux-build.sh` (produces an app folder and `.AppImage` if `appimagetool` is on your PATH)

to run the app in Linux use this
```bash
chmod +x TheAmberBook   # first time only
./TheAmberBook
```

- **Windows** — run `make_image.bat`, then compile `installer.nsi` with [NSIS](https://nsis.sourceforge.io/) to produce `TheAmberBook-Setup.exe`

---

### Build an Android APK

The same web build also runs on Android through [Capacitor](https://capacitorjs.com/). The **Build The Amber Book** GitHub Action builds the Windows, Linux and Android versions together:

1. Open the repo's **Actions** tab, choose **Build The Amber Book** and click **Run workflow** (enter a version).
2. When it finishes, download the APK from the run's **Artifacts** section (it is also attached to the `v<version>` release) and install it on your phone (you may need to allow installs from unknown sources).

Without the secrets below the APK is signed with a temporary debug key (the workflow shows a warning and adds `_debug` to the file name), which means **a later build can't update an earlier one** — Android makes you uninstall first, which erases the app's data (use **Export** before that). To get updatable builds, sign every build with your own key:

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore amberbook.jks -alias amberbook -keyalg RSA -keysize 2048 -validity 10000
# PowerShell: [Convert]::ToBase64String([IO.File]::ReadAllBytes("amberbook.jks"))
# macOS/Linux: base64 -w0 amberbook.jks
```

Then add these four **repository secrets** (Settings → Secrets and variables → Actions): `ANDROID_KEYSTORE_BASE64` (the base64 text), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`amberbook` above) and `ANDROID_KEY_PASSWORD`. Keep the `.jks` file safe and out of git — if you lose it you can't update installed copies.

The version typed into the workflow becomes the app's version: it is shown in the app's footer, and used by the Windows installer and the desktop builds. A local build has version `0.0.0` and the footer says "development build".

To build locally instead: `npm install`, `npm run build`, `npx cap sync android`, then open the `android/` folder in Android Studio.

### Update check

Installed builds (not a local `0.0.0` build) ask GitHub once a day whether a newer release exists. If one does, a message with a **Download** button appears once, and a link stays in the footer; both open the release page in your browser. It never downloads or installs anything itself. This is the only thing in the app that uses the internet: it sends a single request to `api.github.com` and shares nothing about you. Switch it off any time with **Update check** in the footer (the choice is remembered). Pre-releases are ignored.

---

## 🧪 Tests

```bash
npm test            # run the whole suite once (Vitest)
npm run test:watch  # re-run on save
npm run typecheck   # tsc --noEmit
```

Tests live in [`tests/`](./tests) and run on Vitest, with jsdom and Testing Library for the UI:

- `tests/unit/` — pure logic: serving scaling, search, sorting, name matching, filtering, backup import/export, sharing, the paste-a-recipe parser, recipe text export, the Android back button, and a data check that every built-in recipe is complete and valid
- `tests/components/` — the add / edit form, the recipe window and the recipe card
- `tests/app/` — whole-app flows: favorites and filters, delete and undo, backup import/export, adding and editing recipes, the Android back button
- `tests/app/` also covers the version line and the update check (with GitHub faked)
- `tests/persistence.test.tsx` — what is saved to and restored from localStorage, damaged saved data, and the theme

The `Tests` GitHub workflow runs the type check and tests on every push to `main`/`dev` and on every pull request.

---

## 🗂️ Project structure

```
src/
  components/
    GlassIcon.tsx         Custom SVG glassware icon set
    DrinkCard.tsx         Recipe grid card (strength + difficulty badges)
    DrinkModal.tsx        Full recipe detail — scaling, copy, share, edit, delete
    AddDrinkModal.tsx     Add / edit recipe form
  data/
    drinks.ts             Built-in recipe database (48 drinks)
  hooks/
    useLocalStorage.ts    Persisted-state hook (validates what it reads)
    useUpdateCheck.ts     Daily "is there a newer release?" check
  filter.ts               Search / category / strength / tag / favorites filtering + sorting
  scale.ts                Serving-multiplier maths (used by DrinkModal)
  version.ts              The app version (set by the release workflow), footer label, release lookup
  globals.d.ts            Type for the build-time __APP_VERSION__ value
  storage.ts              Shape checks for data read back from localStorage
  types.ts                Shared TypeScript types (Drink, Difficulty, …)
  App.tsx                 Main app — search, filters, layout
  index.css               CSS custom properties theme (dark & light)
electron/
  main.js                 Electron entry point (loads dist/index.html from disk)
  package.json            Electron app manifest
  icon.png                App icon (256 × 256)
vite.config.ts            Vite config — react + tailwind + singlefile plugins
vitest.config.ts          Test runner config
tests/                    Unit, component and app tests (*.test.ts, *.test.tsx)
linux-build.sh            Linux executable builder
make_image.bat            Windows app-folder builder
installer.nsi             NSIS Windows installer script
```

---

## 🍸 Adding a recipe to the built-in database

Drinks added via the **Add Drink** button are saved to `localStorage` and only visible on your device. To include a recipe in the built-in book for all users, add an entry to [`src/data/drinks.ts`](./src/data/drinks.ts) following the `Drink` interface in [`src/types.ts`](./src/types.ts), then open a pull request.

---

## Acknowledgements

The Amber Book is built on the shoulders of these open-source projects:

| Project | Role |
|---|---|
| [React](https://react.dev/) | UI library |
| [TypeScript](https://www.typescriptlang.org/) | Type safety |
| [Vite](https://vite.dev/) | Build tool & dev server |
| [Tailwind CSS](https://tailwindcss.com/) | Utility-first styling |
| [vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile) | Bundles everything into one self-contained HTML file |
| [Electron](https://www.electronjs.org/) | Desktop app wrapper |
| [electron-packager](https://github.com/electron/electron-packager) | Packages Electron apps into distributable folders |
| [clsx](https://github.com/lukeed/clsx) + [tailwind-merge](https://github.com/dcastil/tailwind-merge) | Class name utilities |
| [NSIS](https://nsis.sourceforge.io/) | Windows installer builder |

Built with assistance from [Claude](https://claude.ai) (Anthropic AI) ❤️

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the full contribution guide.

---

## 📄 License

[MIT](./LICENSE) — use it, remix it, pour yourself something nice.

> Please drink responsibly. 🍹
