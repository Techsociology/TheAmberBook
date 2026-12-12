import { useEffect, useState } from "react";
import { useLocalStorage, type Checked } from "./useLocalStorage";

export type Theme = "dark" | "light";
/** "auto" follows the device's light/dark setting. */
export type ThemeMode = "auto" | Theme;

const LIGHT_QUERY = "(prefers-color-scheme: light)";

const systemTheme = (): Theme => (typeof window !== "undefined" && window.matchMedia?.(LIGHT_QUERY).matches ? "light" : "dark");

/**
 * Before "auto" existed the app saved "dark" by default, so only a saved "light" can have been a real choice.
 * (Keep in sync with the small script in index.html.)
 */
function legacyChoice(): Theme | null {
  try {
    return window.localStorage.getItem("amber-book-theme") === JSON.stringify("light") ? "light" : null;
  } catch {
    return null;
  }
}

/** A saved choice must be "light", "dark" or null (auto); anything else is ignored. */
const asChoice = (raw: unknown): Checked<Theme | null> => (raw === null || raw === "light" || raw === "dark" ? { value: raw, clean: true } : null);

/** The theme in use, following the device unless the user picked light or dark. Click order: auto, light, dark. */
export function useTheme() {
  const [choice, setChoice] = useLocalStorage<Theme | null>("amber-book-theme-choice", legacyChoice(), { validate: asChoice });
  const [system, setSystem] = useState<Theme>(systemTheme);

  useEffect(() => {
    const query = window.matchMedia?.(LIGHT_QUERY);
    if (!query) return;
    const update = () => setSystem(query.matches ? "light" : "dark");
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const theme: Theme = choice ?? system;
  const mode: ThemeMode = choice ?? "auto";

  // Sync theme to <html> so the CSS variables (background, etc.) update.
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const cycleMode = () => setChoice(mode === "auto" ? "light" : mode === "light" ? "dark" : null);

  return { theme, mode, cycleMode };
}
