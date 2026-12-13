import { toDrink } from "./backup";
import type { Checked } from "./hooks/useLocalStorage";
import type { Drink } from "./types";
import { parseVersion } from "./version";

// Validators for what is read back from localStorage. They only check the structure, never the content:
// a recipe with a one-letter name or no garnish is as valid as any other.

/** A list of recipes. Entries that are not valid recipes (or repeat an id) are dropped. */
export function asDrinks(raw: unknown): Checked<Drink[]> {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const value: Drink[] = [];
  for (const entry of raw) {
    const drink = toDrink(entry);
    if (drink && !seen.has(drink.id)) {
      seen.add(drink.id);
      value.push(drink);
    }
  }
  return { value, clean: value.length === raw.length };
}

/** A list of text values, such as favorite ids. Anything else in the list is dropped. */
export function asStringList(raw: unknown): Checked<string[]> {
  if (!Array.isArray(raw)) return null;
  const value = raw.filter((x): x is string => typeof x === "string");
  return { value, clean: value.length === raw.length };
}

/** An object of id -> text, such as notes. Entries whose value is not text are dropped. */
export function asNotes(raw: unknown): Checked<Record<string, string>> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const entries = Object.entries(raw);
  const kept = entries.filter((e): e is [string, string] => typeof e[1] === "string");
  return { value: Object.fromEntries(kept), clean: kept.length === entries.length };
}

/** true or false. */
export function asBoolean(raw: unknown): Checked<boolean> {
  return typeof raw === "boolean" ? { value: raw, clean: true } : null;
}

/** What the update check remembers: when it last asked, the newest version it saw and which one it already announced. */
export interface UpdateState {
  checkedAt: number;
  latest: string | null;
  notified: string;
}

export function asUpdateState(raw: unknown): Checked<UpdateState> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { checkedAt, latest, notified } = raw as Record<string, unknown>;
  if (typeof checkedAt !== "number" || !Number.isFinite(checkedAt) || typeof notified !== "string") return null;
  if (latest !== null && (typeof latest !== "string" || !parseVersion(latest))) return null;
  return { value: { checkedAt, latest, notified }, clean: true };
}
