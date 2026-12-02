import type { Drink } from "./types";
import { DIFFICULTIES, STRENGTHS, type SortKey } from "./constants";

const byName = (a: Drink, b: Drink) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/** Returns a sorted copy. Ties are broken by name (A → Z) so the order is always predictable. */
export function sortDrinks(drinks: Drink[], key: SortKey): Drink[] {
  if (key === "default") return drinks;

  const dir = key.endsWith("-desc") ? -1 : 1;
  const rank = (d: Drink) =>
    key.startsWith("strength") ? STRENGTHS.indexOf(d.strength) : key.startsWith("difficulty") ? DIFFICULTIES.indexOf(d.difficulty) : 0;

  return [...drinks].sort((a, b) => {
    if (key.startsWith("name")) return dir * byName(a, b);
    return dir * (rank(a) - rank(b)) || byName(a, b);
  });
}
