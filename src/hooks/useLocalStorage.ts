import { useEffect, useState } from "react";

/** What a validator returns: the usable value and whether nothing had to be thrown away, or null when nothing is usable. */
export type Checked<T> = { value: T; clean: boolean } | null;

interface Options<T> {
  /** Checks (and cleans) what was read, so data of the wrong shape cannot crash the app. */
  validate?: (raw: unknown) => Checked<T>;
  /** Copies unreadable or partly unusable text to "<key>.corrupt" (once) before it gets overwritten. */
  keepCorrupt?: boolean;
}

/** Keeps the first unreadable copy only, so a later bad value cannot replace it. */
function saveCorrupt(key: string, text: string) {
  try {
    const slot = `${key}.corrupt`;
    if (window.localStorage.getItem(slot) === null) window.localStorage.setItem(slot, text);
  } catch {
    // storage unavailable or full: nothing more we can do
  }
}

export function useLocalStorage<T>(key: string, initialValue: T, { validate, keepCorrupt = false }: Options<T> = {}) {
  const [value, setValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (!item) return initialValue;
      const keep = () => {
        if (keepCorrupt) saveCorrupt(key, item);
      };

      let parsed: unknown;
      try {
        parsed = JSON.parse(item);
      } catch {
        keep();
        return initialValue;
      }
      if (!validate) return parsed as T;

      const checked = validate(parsed);
      if (!checked) {
        keep();
        return initialValue;
      }
      if (!checked.clean) keep();
      return checked.value;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore write errors (e.g. storage full or unavailable)
    }
  }, [key, value]);

  return [value, setValue] as const;
}
