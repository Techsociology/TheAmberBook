import type { Drink } from "./types";

/** Lower-case and strip accents, so "creme" finds "crème". */
const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Anything that is not a letter or digit separates words (spaces, commas, hyphens, ...). */
const SEPARATOR = /[^\p{L}\p{N}]+/u;

/** Splits what the user typed into search words: "gin, lime" -> ["gin", "lime"]. */
export function parseSearch(query: string): string[] {
  return normalize(query).split(SEPARATOR).filter(Boolean);
}

/** The searchable words of a drink: its name, tags and ingredient names. */
function drinkWords(drink: Drink): string[] {
  return [drink.name, ...drink.tags, ...drink.ingredients.map((i) => i.item)].flatMap((s) => normalize(s).split(SEPARATOR)).filter(Boolean);
}

/**
 * True if, for every search word, the drink has a word that starts with it (any order).
 * So "gin" also finds "ginger beer", and "lim" finds "lime" while typing. An empty search matches everything.
 */
export function matchesSearch(drink: Drink, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const words = drinkWords(drink);
  return terms.every((t) => words.some((w) => w.startsWith(t)));
}
