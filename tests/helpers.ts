import { vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { Drink } from "../src/types";

/** The localStorage keys the app uses. */
export const KEYS = {
  drinks: "amber-book-custom-drinks",
  favorites: "amber-book-favorites",
  notes: "amber-book-notes",
  sort: "amber-book-sort",
  theme: "amber-book-theme-choice",
  legacyTheme: "amber-book-theme",
} as const;

/** A valid custom recipe. Override whatever the test cares about. */
export const makeDrink = (over: Partial<Drink> = {}): Drink => ({
  id: "custom-1",
  name: "House Sour",
  category: "Whiskey",
  glass: "rocks",
  strength: "Medium",
  difficulty: "Easy",
  tags: ["sour"],
  description: "Mine.",
  ingredients: [{ amount: "2 oz", item: "Bourbon" }],
  garnish: "Cherry",
  method: ["Shake.", "Strain."],
  custom: true,
  ...over,
});

/** Writes what the app would have saved in an earlier session. */
export function seedStorage(s: { drinks?: Drink[]; favorites?: string[]; notes?: Record<string, string>; sort?: string }) {
  if (s.drinks) localStorage.setItem(KEYS.drinks, JSON.stringify(s.drinks));
  if (s.favorites) localStorage.setItem(KEYS.favorites, JSON.stringify(s.favorites));
  if (s.notes) localStorage.setItem(KEYS.notes, JSON.stringify(s.notes));
  if (s.sort) localStorage.setItem(KEYS.sort, JSON.stringify(s.sort));
}

/** Reads and parses a localStorage value (null when the key was never written). */
export function readStored<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  return raw === null ? null : (JSON.parse(raw) as T);
}

/** Fakes window.matchMedia for the "prefers light" query. `setLight` simulates the device changing theme. */
export function mockMatchMedia(startsLight = false) {
  let light = startsLight;
  const listeners = new Set<() => void>();
  const query = {
    get matches() {
      return light;
    },
    media: "(prefers-color-scheme: light)",
    addEventListener: (_type: string, cb: () => void) => void listeners.add(cb),
    removeEventListener: (_type: string, cb: () => void) => void listeners.delete(cb),
  };
  vi.stubGlobal("matchMedia", vi.fn(() => query));
  return {
    setLight(value: boolean) {
      light = value;
      listeners.forEach((cb) => cb());
    },
    listenerCount: () => listeners.size,
  };
}

/** Adds navigator.clipboard (jsdom has none). */
export function mockClipboard(writeText: (text: string) => Promise<void> = async () => {}) {
  const fn = vi.fn(writeText);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: fn } });
  return fn;
}

/** Adds (or, with no argument, removes) navigator.share. */
export function mockNavigatorShare(impl?: (data: ShareData) => Promise<void>) {
  const fn = vi.fn(impl ?? (async () => {}));
  Object.defineProperty(navigator, "share", { configurable: true, value: impl === undefined ? undefined : fn });
  return fn;
}

/** The old copy method used when the Clipboard API is missing. */
export function mockExecCommand(result: boolean) {
  const fn = vi.fn(() => result);
  Object.defineProperty(document, "execCommand", { configurable: true, value: fn });
  return fn;
}

/** Intercepts file downloads (a Blob URL plus a click on a hidden link) and remembers what was saved. */
export function captureDownloads() {
  const blobs: Blob[] = [];
  const fileNames: string[] = [];
  const createObjectURL = vi.fn((blob: Blob) => {
    blobs.push(blob);
    return `blob:mock-${blobs.length}`;
  });
  const revokeObjectURL = vi.fn();
  Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: createObjectURL });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: revokeObjectURL });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    fileNames.push(this.download);
  });
  return { blobs, fileNames, createObjectURL, revokeObjectURL };
}

/**
 * userEvent.setup() quietly puts its own working clipboard on `navigator`, which would hide the clipboard
 * (or the lack of one) a test has set up. This keeps whatever the test arranged before calling it.
 */
export function setupUser() {
  const mine = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const user = userEvent.setup();
  if (mine) Object.defineProperty(navigator, "clipboard", mine);
  else Reflect.deleteProperty(navigator, "clipboard");
  return user;
}
