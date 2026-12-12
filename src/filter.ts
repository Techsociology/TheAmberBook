import type { Category, Drink, Strength } from "./types";
import type { SortKey } from "./constants";
import { matchesSearch, parseSearch } from "./search";
import { sortDrinks } from "./sort";

export interface DrinkFilters {
  /** What the user typed in the search box. */
  search: string;
  category: Category | "All";
  strength: Strength | "All";
  /** When true, only drinks whose id is in `favorites` are kept. */
  favoritesOnly: boolean;
  favorites: readonly string[];
  /** The tag chip that is switched on, if any. */
  tag: string | null;
}

/** The drinks that pass every active filter (they combine with AND), sorted by `sortKey`. */
export function filterDrinks(drinks: Drink[], filters: DrinkFilters, sortKey: SortKey): Drink[] {
  const terms = parseSearch(filters.search);
  const matches = drinks.filter((d) => {
    if (filters.category !== "All" && d.category !== filters.category) return false;
    if (filters.strength !== "All" && d.strength !== filters.strength) return false;
    if (filters.favoritesOnly && !filters.favorites.includes(d.id)) return false;
    if (filters.tag && !d.tags.includes(filters.tag)) return false;
    if (!matchesSearch(d, terms)) return false;
    return true;
  });
  return sortDrinks(matches, sortKey);
}
