# Contributing to The Amber Book

Thanks for wanting to help! Contributions of all kinds are welcome — new recipes, bug fixes, UI improvements, and documentation.

---

## Getting set up

```bash
git clone https://github.com/Techsociology/TheAmberBook.git
cd TheAmberBook
npm install
npm run dev
```

The app runs at `http://localhost:5173`. Changes hot-reload automatically.

---

## Ways to contribute

### 🍸 Adding a recipe

1. Open `src/data/drinks.ts`
2. Add a new entry following the `Drink` type in `src/types.ts`
3. Fill in all required fields — `id`, `name`, `category`, `glass`, `strength`, `difficulty`, `tags`, `description`, `ingredients`, and `method`
4. Use a `kebab-case` id unique to the drink (e.g. `"jungle-bird"`)
5. Pick the closest `GlassType` — see `src/components/GlassIcon.tsx` for the full list

A minimal example:

```ts
{
  id: "jungle-bird",
  name: "Jungle Bird",
  category: "Rum",
  glass: "rocks",
  strength: "Medium",
  difficulty: "Easy",
  tags: ["tropical", "bitter", "shaken", "aperol"],
  description: "A bittersweet Campari-and-rum tropical from the 1970s.",
  ingredients: [
    { amount: "1.5 oz", item: "Dark rum" },
    { amount: "0.75 oz", item: "Campari" },
    { amount: "1.5 oz", item: "Pineapple juice" },
    { amount: "0.5 oz", item: "Fresh lime juice" },
    { amount: "0.5 oz", item: "Simple syrup" },
  ],
  garnish: "Pineapple wedge",
  method: [
    "Combine all ingredients in a shaker with ice.",
    "Shake hard for 10–12 seconds.",
    "Strain into a rocks glass over fresh ice.",
    "Garnish with a pineapple wedge.",
  ],
}
```

---

### 🐛 Reporting a bug

Open an issue and include:
- What you expected to happen
- What actually happened
- Browser / OS / version
- Steps to reproduce

### 💡 Suggesting a feature

Open an issue describing what you'd like and why it fits the project. For large changes, discuss before building so we're aligned.

---

## Pull request guidelines

- **One PR per change** — keep it focused
- **Descriptive commit messages** — use the format `type: short description`, e.g. `feat: add Jungle Bird recipe` or `fix: serving multiplier for fractions`
- **No breaking changes without discussion** — if your PR changes the `Drink` type or data format, open an issue first
- **Run the tests** — `npm test` and `npm run typecheck` must pass. If you change logic in `src/` (scaling, search, filtering, parsing, backup), add or update a test in `tests/`; a new recipe is covered automatically by `tests/unit/drinks.test.ts`
- **Test manually** — open the app, confirm your change works in both light and dark mode

Common commit types: `feat`, `fix`, `docs`, `style`, `refactor`, `chore`, `CI` 

---

## Code style

The project uses TypeScript with strict mode. Keep components small and focused. Inline styles use CSS custom properties (`var(--accent)`, etc.) — avoid hardcoded colours. No new dependencies without a good reason.

---

## License

By contributing, you agree that your changes will be released under the project's [MIT License](./LICENSE).
