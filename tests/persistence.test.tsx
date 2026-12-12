// @vitest-environment jsdom
import { act, renderHook, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useLocalStorage } from "../src/hooks/useLocalStorage";
import { useTheme } from "../src/hooks/useTheme";
import { DRINKS } from "../src/data/drinks";
import type { Drink } from "../src/types";
import { KEYS, makeDrink, mockMatchMedia, readStored, seedStorage } from "./helpers";
import { cardFor, cardNames, closeRecipe, favoritesPill, fillRecipeForm, foundCount, openRecipe, renderApp, sortSelect, themeButton } from "./appHelpers";

const first = DRINKS[0];

/** Stops the browser from reading or writing localStorage, like a locked-down or full browser. */
const breakStorage = (method: "getItem" | "setItem", error: string) =>
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException("storage is not available", error);
  });

describe("useLocalStorage", () => {
  it("starts with the initial value when nothing is saved", () => {
    const { result } = renderHook(() => useLocalStorage("k", ["x"]));
    expect(result.current[0]).toEqual(["x"]);
  });

  it("starts with what was saved earlier", () => {
    localStorage.setItem("k", JSON.stringify({ a: 1 }));
    const { result } = renderHook(() => useLocalStorage("k", {}));
    expect(result.current[0]).toEqual({ a: 1 });
  });

  it("saves every change", () => {
    const { result } = renderHook(() => useLocalStorage<string[]>("k", []));
    act(() => result.current[1](["a"]));
    expect(readStored("k")).toEqual(["a"]);
    act(() => result.current[1]((prev) => [...prev, "b"]));
    expect(result.current[0]).toEqual(["a", "b"]);
    expect(readStored("k")).toEqual(["a", "b"]);
  });

  it("falls back to the initial value when the saved text is not valid JSON", () => {
    localStorage.setItem("k", "{oops");
    const { result } = renderHook(() => useLocalStorage("k", "fallback"));
    expect(result.current[0]).toBe("fallback");
  });

  it("replaces the broken text with a good value on the next change", () => {
    localStorage.setItem("k", "{oops");
    const { result } = renderHook(() => useLocalStorage("k", "fallback"));
    act(() => result.current[1]("fixed"));
    expect(readStored("k")).toBe("fixed");
  });

  it("falls back to the initial value when storage cannot be read", () => {
    localStorage.setItem("k", JSON.stringify("saved"));
    breakStorage("getItem", "SecurityError");
    const { result } = renderHook(() => useLocalStorage("k", "fallback"));
    expect(result.current[0]).toBe("fallback");
  });

  it("keeps working in memory when storage is full or cannot be written", () => {
    breakStorage("setItem", "QuotaExceededError");
    const { result } = renderHook(() => useLocalStorage("k", 0));
    expect(() => act(() => result.current[1](5))).not.toThrow();
    expect(result.current[0]).toBe(5);
  });

  it("keeps different keys apart", () => {
    const a = renderHook(() => useLocalStorage("a", 1));
    renderHook(() => useLocalStorage("b", 2));
    act(() => a.result.current[1](10));
    expect(readStored("a")).toBe(10);
    expect(readStored("b")).toBe(2);
  });
});

describe("useTheme", () => {
  const lastTheme = () => document.documentElement.getAttribute("data-theme");

  describe("automatic mode", () => {
    it("follows a dark device", () => {
      mockMatchMedia(false);
      const { result } = renderHook(() => useTheme());
      expect(result.current).toMatchObject({ mode: "auto", theme: "dark" });
      expect(lastTheme()).toBe("dark");
    });

    it("follows a light device", () => {
      mockMatchMedia(true);
      const { result } = renderHook(() => useTheme());
      expect(result.current).toMatchObject({ mode: "auto", theme: "light" });
      expect(lastTheme()).toBe("light");
    });

    it("is dark when the browser cannot tell", () => {
      const { result } = renderHook(() => useTheme()); // jsdom has no matchMedia
      expect(result.current).toMatchObject({ mode: "auto", theme: "dark" });
    });

    it("follows the device when it switches theme", () => {
      const media = mockMatchMedia(false);
      const { result } = renderHook(() => useTheme());

      act(() => media.setLight(true));
      expect(result.current.theme).toBe("light");
      expect(lastTheme()).toBe("light");

      act(() => media.setLight(false));
      expect(result.current.theme).toBe("dark");
      expect(lastTheme()).toBe("dark");
    });

    it("stops listening when the app is closed", () => {
      const media = mockMatchMedia(false);
      const { unmount } = renderHook(() => useTheme());
      expect(media.listenerCount()).toBe(1);
      unmount();
      expect(media.listenerCount()).toBe(0);
    });
  });

  describe("cycling", () => {
    it("goes auto -> light -> dark -> auto", () => {
      mockMatchMedia(false);
      const { result } = renderHook(() => useTheme());
      const seen = [result.current.mode];
      for (let i = 0; i < 3; i++) {
        act(() => result.current.cycleMode());
        seen.push(result.current.mode);
      }
      expect(seen).toEqual(["auto", "light", "dark", "auto"]);
    });

    it("saves the choice (and clears it when back on auto)", () => {
      mockMatchMedia(false);
      const { result } = renderHook(() => useTheme());
      act(() => result.current.cycleMode());
      expect(readStored(KEYS.theme)).toBe("light");
      act(() => result.current.cycleMode());
      expect(readStored(KEYS.theme)).toBe("dark");
      act(() => result.current.cycleMode());
      expect(readStored(KEYS.theme)).toBeNull();
    });

    it("sets the theme on the page for each mode", () => {
      mockMatchMedia(false); // dark device
      const { result } = renderHook(() => useTheme());
      act(() => result.current.cycleMode());
      expect(lastTheme()).toBe("light");
      act(() => result.current.cycleMode());
      expect(lastTheme()).toBe("dark");
      act(() => result.current.cycleMode());
      expect(lastTheme()).toBe("dark"); // auto again: the device is dark
    });
  });

  describe("a fixed choice", () => {
    it("is remembered after reopening the app", () => {
      mockMatchMedia(false);
      const first = renderHook(() => useTheme());
      act(() => first.result.current.cycleMode()); // light
      first.unmount();

      const second = renderHook(() => useTheme());
      expect(second.result.current).toMatchObject({ mode: "light", theme: "light" });
    });

    it("is not changed by the device", () => {
      const media = mockMatchMedia(false);
      localStorage.setItem(KEYS.theme, JSON.stringify("dark"));
      const { result } = renderHook(() => useTheme());

      act(() => media.setLight(true));
      expect(result.current).toMatchObject({ mode: "dark", theme: "dark" });
      expect(lastTheme()).toBe("dark");
    });
  });

  describe("settings from older versions", () => {
    it("keeps an old saved 'light' as a real choice", () => {
      mockMatchMedia(false);
      localStorage.setItem(KEYS.legacyTheme, JSON.stringify("light"));
      expect(renderHook(() => useTheme()).result.current).toMatchObject({ mode: "light", theme: "light" });
    });

    it("treats an old saved 'dark' as automatic (it was only the default)", () => {
      mockMatchMedia(true);
      localStorage.setItem(KEYS.legacyTheme, JSON.stringify("dark"));
      expect(renderHook(() => useTheme()).result.current).toMatchObject({ mode: "auto", theme: "light" });
    });

    it("prefers the new setting over the old one", () => {
      localStorage.setItem(KEYS.legacyTheme, JSON.stringify("light"));
      localStorage.setItem(KEYS.theme, JSON.stringify("dark"));
      expect(renderHook(() => useTheme()).result.current.mode).toBe("dark");
    });
  });
});

describe("the app saves and restores what the user did", () => {
  /** Closes the app and opens it again, like reloading the page. */
  const reload = (view: { unmount: () => void }) => {
    view.unmount();
    return renderApp();
  };

  it("starts with only the built-in recipes on a first visit", () => {
    renderApp();
    expect(foundCount()).toBe(DRINKS.length);
    expect(favoritesPill().textContent).toContain("(0)");
  });

  it("saves a new recipe and shows it again after reloading", async () => {
    const view = renderApp();
    await view.user.click(screen.getByRole("button", { name: "Add Drink" }));
    await fillRecipeForm(view.user, { name: "Persistent Punch" });
    await view.user.click(screen.getByRole("button", { name: "Save Recipe" }));

    const saved = readStored<Drink[]>(KEYS.drinks);
    expect(saved).toHaveLength(1);
    expect(saved?.[0]).toMatchObject({ name: "Persistent Punch", custom: true });

    const again = reload(view);
    expect(foundCount()).toBe(DRINKS.length + 1);
    expect(cardNames()[0]).toBe("Persistent Punch"); // your own recipes come first
    await openRecipe(again.user, "Persistent Punch");
    expect(screen.getByText("✎ Your recipe")).toBeTruthy();
  });

  it("restores edits to a saved recipe", async () => {
    seedStorage({ drinks: [makeDrink({ id: "custom-9", name: "Before" })] });
    const view = renderApp();
    await openRecipe(view.user, "Before");
    await view.user.click(screen.getByRole("button", { name: "Edit" }));
    const name = screen.getByLabelText(/drink name/i);
    await view.user.clear(name);
    await view.user.type(name, "After");
    await view.user.click(screen.getByRole("button", { name: "Save Changes" }));

    reload(view);
    expect(cardNames()).toContain("After");
    expect(cardNames()).not.toContain("Before");
  });

  it("saves favorites and restores them after reloading", async () => {
    const view = renderApp();
    await view.user.click(within(cardFor(first.name)).getByRole("button", { name: "Add to favorites" }));
    expect(readStored(KEYS.favorites)).toEqual([first.id]);

    reload(view);
    expect(favoritesPill().textContent).toContain("(1)");
    expect(within(cardFor(first.name)).getByRole("button", { name: "Remove from favorites" })).toBeTruthy();
  });

  it("saves notes and restores them after reloading", async () => {
    const view = renderApp();
    await openRecipe(view.user, first.name);
    await view.user.type(screen.getByLabelText(`My notes for ${first.name}`), "less syrup");
    expect(readStored(KEYS.notes)).toEqual({ [first.id]: "less syrup" });
    await closeRecipe(view.user);
    expect(within(cardFor(first.name)).getByText("✎ Note")).toBeTruthy();

    const again = reload(view);
    expect(within(cardFor(first.name)).getByText("✎ Note")).toBeTruthy();
    await openRecipe(again.user, first.name);
    expect((screen.getByLabelText(`My notes for ${first.name}`) as HTMLTextAreaElement).value).toBe("less syrup");
  });

  describe("sort order", () => {
    const byNameDesc = [...DRINKS].sort((a, b) => b.name.localeCompare(a.name, undefined, { sensitivity: "base" })).map((d) => d.name);

    it("is saved when changed and used again after reloading", async () => {
      const view = renderApp();
      expect(sortSelect().value).toBe("default");
      await view.user.selectOptions(sortSelect(), "name-desc");
      expect(readStored(KEYS.sort)).toBe("name-desc");
      expect(cardNames()).toEqual(byNameDesc);

      reload(view);
      expect(sortSelect().value).toBe("name-desc");
      expect(cardNames()).toEqual(byNameDesc);
    });

    it("falls back to the default when the saved value is not a known sort", () => {
      localStorage.setItem(KEYS.sort, JSON.stringify("sideways"));
      renderApp();
      expect(sortSelect().value).toBe("default");
      expect(cardNames()).toHaveLength(DRINKS.length);
    });
  });

  describe("damaged or unavailable storage", () => {
    it("opens with the built-in recipes when the saved data is not valid JSON", () => {
      for (const key of [KEYS.drinks, KEYS.favorites, KEYS.notes, KEYS.sort]) localStorage.setItem(key, "{broken");
      renderApp();
      expect(foundCount()).toBe(DRINKS.length);
      expect(favoritesPill().textContent).toContain("(0)");
      expect(sortSelect().value).toBe("default");
    });

    it("opens with defaults when the browser blocks reading storage", () => {
      seedStorage({ drinks: [makeDrink()], favorites: [first.id] });
      breakStorage("getItem", "SecurityError");
      renderApp();
      expect(foundCount()).toBe(DRINKS.length);
      expect(favoritesPill().textContent).toContain("(0)");
    });

    it("still works when storage is full (changes just are not saved)", async () => {
      breakStorage("setItem", "QuotaExceededError");
      const { user } = renderApp();
      await user.click(within(cardFor(first.name)).getByRole("button", { name: "Add to favorites" }));
      expect(favoritesPill().textContent).toContain("(1)");
      expect(localStorage.getItem(KEYS.favorites)).toBeNull();
    });

    // Not covered by the app today: valid JSON of the wrong shape (for example `null`, saved by another
    // program) makes `[...customDrinks, ...DRINKS]` throw and the page goes blank.
    it.todo("opens normally when storage holds valid JSON of the wrong shape");
  });

  describe("theme button", () => {
    const mode = () => themeButton().getAttribute("data-theme-mode");
    const pageTheme = () => document.documentElement.getAttribute("data-theme");

    it("cycles automatic, light and dark", async () => {
      mockMatchMedia(false);
      const { user } = renderApp();
      expect([mode(), pageTheme()]).toEqual(["auto", "dark"]);
      await user.click(themeButton());
      expect([mode(), pageTheme()]).toEqual(["light", "light"]);
      await user.click(themeButton());
      expect([mode(), pageTheme()]).toEqual(["dark", "dark"]);
      await user.click(themeButton());
      expect([mode(), pageTheme()]).toEqual(["auto", "dark"]);
    });

    it("follows the device in automatic mode, but not after choosing", async () => {
      const media = mockMatchMedia(false);
      const { user } = renderApp();

      act(() => media.setLight(true));
      expect(pageTheme()).toBe("light");

      await user.click(themeButton()); // light
      await user.click(themeButton()); // dark
      act(() => media.setLight(false));
      act(() => media.setLight(true));
      expect(pageTheme()).toBe("dark");
    });

    it("remembers the choice after reloading", async () => {
      mockMatchMedia(false);
      const view = renderApp();
      await view.user.click(themeButton()); // light
      reload(view);
      expect([mode(), pageTheme()]).toEqual(["light", "light"]);
    });
  });
});
