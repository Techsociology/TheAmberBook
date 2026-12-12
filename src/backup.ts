import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { Drink } from "./types";
import { CATEGORIES, DIFFICULTIES, GLASSES, NOTE_MAX_LENGTH, STRENGTHS } from "./constants";

const BACKUP_FORMAT = "amber-book-recipes";
const BACKUP_VERSION = 3; // v2 added "favorites", v3 added "notes"; older files still import fine
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const isString = (v: unknown): v is string => typeof v === "string";
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);

/** Builds the backup file contents (JSON text) for the user's own recipes, favorites and notes. */
export function createBackup(customDrinks: Drink[], favorites: string[], notes: Record<string, string>): string {
  return JSON.stringify(
    { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), drinks: customDrinks, favorites, notes },
    null,
    2,
  );
}

/** True when running inside the Android app (not the browser or Electron). */
export const isNativeApp = () => Capacitor.isNativePlatform();

/**
 * Saves the backup file. In the browser/Electron it triggers a normal download; in the Android app it
 * opens the share sheet (Save to Drive/Files, send to chat, ...) because WebViews can't download blobs.
 */
export async function downloadBackup(
  customDrinks: Drink[],
  favorites: string[],
  notes: Record<string, string>,
): Promise<"saved" | "cancelled"> {
  const text = createBackup(customDrinks, favorites, notes);
  const fileName = `amber-book-recipes-${new Date().toISOString().slice(0, 10)}.json`;

  if (isNativeApp()) {
    const { uri } = await Filesystem.writeFile({ path: fileName, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: fileName, url: uri, dialogTitle: "Save your Amber Book backup" });
    } catch (e) {
      if (/cancel/i.test(e instanceof Error ? e.message : String(e))) return "cancelled";
      throw e;
    }
    return "saved";
  }

  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "saved";
}

/** Returns a clean Drink if `raw` has the right shape, otherwise null. Unknown fields are dropped. */
export function toDrink(raw: unknown): Drink | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  if (!isString(d.id) || !d.id.trim() || !isString(d.name) || !d.name.trim()) return null;
  if (!CATEGORIES.includes(d.category as never)) return null;
  if (!GLASSES.includes(d.glass as never)) return null;
  if (!STRENGTHS.includes(d.strength as never)) return null;
  if (!DIFFICULTIES.includes(d.difficulty as never)) return null;
  if (!isStringArray(d.tags) || !isString(d.description) || !isStringArray(d.method)) return null;
  if (d.garnish !== undefined && !isString(d.garnish)) return null;
  if (
    !Array.isArray(d.ingredients) ||
    !d.ingredients.every((i) => i && isString((i as Record<string, unknown>).amount) && isString((i as Record<string, unknown>).item))
  )
    return null;

  return {
    id: d.id,
    name: d.name,
    category: d.category as Drink["category"],
    glass: d.glass as Drink["glass"],
    strength: d.strength as Drink["strength"],
    difficulty: d.difficulty as Drink["difficulty"],
    tags: d.tags,
    description: d.description,
    ingredients: (d.ingredients as { amount: string; item: string }[]).map((i) => ({ amount: i.amount, item: i.item })),
    ...(d.garnish ? { garnish: d.garnish } : {}),
    method: d.method,
    custom: true,
  };
}

export type ImportResult =
  | { ok: true; added: Drink[]; duplicates: number; invalid: number; favorites: string[]; notes: Record<string, string> }
  | { ok: false; error: string };

/**
 * Reads a backup file. Drinks whose id already exists (in `existingIds`) are skipped, so an import
 * never overwrites anything; invalid entries are skipped and counted. `favorites` is the raw list of
 * favorite ids found in the file (the caller keeps only ids that exist and aren't favorited yet).
 * `notes` holds the cleaned notes from the file (id -> text); the caller decides which ones to keep.
 */
export async function readBackup(file: File, existingIds: Set<string>): Promise<ImportResult> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "That file is too large to be a recipe backup." };

  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }

  const list = Array.isArray(data) ? data : (data as { drinks?: unknown } | null)?.drinks;
  if (!Array.isArray(list)) return { ok: false, error: "That file doesn't look like an Amber Book recipe backup." };

  const favorites = Array.isArray(data) ? [] : (data as { favorites?: unknown }).favorites;
  const rawNotes = Array.isArray(data) ? undefined : (data as { notes?: unknown }).notes;
  const seen = new Set(existingIds);
  const added: Drink[] = [];
  let duplicates = 0;
  let invalid = 0;
  for (const raw of list) {
    const drink = toDrink(raw);
    if (!drink) invalid++;
    else if (seen.has(drink.id)) duplicates++;
    else {
      seen.add(drink.id);
      added.push(drink);
    }
  }
  const notes: Record<string, string> =
    rawNotes && typeof rawNotes === "object" && !Array.isArray(rawNotes)
      ? Object.fromEntries(
          Object.entries(rawNotes as Record<string, unknown>)
            .filter((e): e is [string, string] => isString(e[1]) && e[1].trim() !== "")
            .map(([id, text]) => [id, text.slice(0, NOTE_MAX_LENGTH)]),
        )
      : {};

  return { ok: true, added, duplicates, invalid, favorites: isStringArray(favorites) ? [...new Set(favorites)] : [], notes };
}
