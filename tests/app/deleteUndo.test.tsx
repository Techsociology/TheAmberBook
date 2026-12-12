// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../src/App";
import { DRINKS } from "../../src/data/drinks";
import type { Drink } from "../../src/types";
import { KEYS, makeDrink, readStored, seedStorage } from "../helpers";
import { cardFor, cardNames, closeRecipe, favoritesPill, foundCount, noticeText, openRecipe, renderApp } from "../appHelpers";

const A = "Delete A";
const B = "Delete B";
const C = "Delete C";
const stored = [
  makeDrink({ id: "custom-1", name: A }),
  makeDrink({ id: "custom-2", name: B }),
  makeDrink({ id: "custom-3", name: C }),
];
const total = DRINKS.length + stored.length;

beforeEach(() => {
  seedStorage({
    drinks: stored,
    favorites: ["custom-2", "custom-3"],
    notes: { "custom-1": "note on A", "custom-2": "note on B" },
  });
});

afterEach(() => {
  vi.useRealTimers();
});

const ownCards = () => cardNames().filter((n) => stored.some((d) => d.name === n));
const undoButton = () => screen.getByRole("button", { name: "Undo" });

async function deleteRecipe(user: ReturnType<typeof renderApp>["user"], name: string) {
  await openRecipe(user, name);
  await user.click(screen.getByRole("button", { name: "Delete" }));
}

describe("deleting a recipe", () => {
  it("removes it, closes the window and offers Undo", async () => {
    const { user } = renderApp();
    await deleteRecipe(user, B);

    expect(cardNames()).not.toContain(B);
    expect(foundCount()).toBe(total - 1);
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(noticeText()).toContain("Deleted “Delete B”.");
    expect(undoButton()).toBeTruthy();
  });

  it("removes it from storage", async () => {
    const { user } = renderApp();
    await deleteRecipe(user, B);
    expect(readStored<Drink[]>(KEYS.drinks)?.map((d) => d.id)).toEqual(["custom-1", "custom-3"]);
  });

  it("removes its favorite and note, and leaves everyone else's alone", async () => {
    const { user } = renderApp();
    await deleteRecipe(user, B);

    expect(readStored(KEYS.favorites)).toEqual(["custom-3"]);
    expect(readStored(KEYS.notes)).toEqual({ "custom-1": "note on A" });
    expect(favoritesPill().textContent).toContain("(1)");
  });

  it("is only possible for your own recipes, not built-in ones", async () => {
    const { user } = renderApp();
    await openRecipe(user, DRINKS[0].name);
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    await closeRecipe(user);
    expect(foundCount()).toBe(total);
  });

  it("does not touch the built-in recipes", async () => {
    const { user } = renderApp();
    await deleteRecipe(user, A);
    expect(foundCount()).toBe(total - 1);
    for (const d of DRINKS) expect(cardNames()).toContain(d.name);
  });

  it("makes the message go away after five seconds", async () => {
    vi.useFakeTimers();
    render(<App />);
    fireEvent.click(cardFor(B));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(noticeText()).toContain("Deleted");

    act(() => {
      vi.advanceTimersByTime(4900);
    });
    expect(noticeText()).toContain("Deleted");
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(noticeText()).toBe("");
  });
});

describe("undoing a delete", () => {
  it.each([
    ["a recipe in the middle", B],
    ["the first recipe", A],
    ["the last of your recipes", C],
  ])("puts %s back where it was", async (_label, name) => {
    const { user } = renderApp();
    const before = ownCards();
    await deleteRecipe(user, name);
    expect(ownCards()).not.toContain(name);

    await user.click(undoButton());
    expect(ownCards()).toEqual(before);
    expect(readStored<Drink[]>(KEYS.drinks)?.map((d) => d.name)).toEqual(stored.map((d) => d.name));
    expect(noticeText()).toContain(`Restored “${name}”.`);
    expect(foundCount()).toBe(total);
  });

  it("brings back the favorite", async () => {
    const { user } = renderApp();
    await deleteRecipe(user, B);
    await user.click(undoButton());

    expect(favoritesPill().textContent).toContain("(2)");
    expect(within(cardFor(B)).getByRole("button", { name: "Remove from favorites" })).toBeTruthy();
    expect(readStored<string[]>(KEYS.favorites)?.sort()).toEqual(["custom-2", "custom-3"]);
  });

  it("brings back the note", async () => {
    const { user } = renderApp();
    await deleteRecipe(user, B);
    await user.click(undoButton());

    expect(readStored(KEYS.notes)).toEqual({ "custom-1": "note on A", "custom-2": "note on B" });
    expect(within(cardFor(B)).getByText("✎ Note")).toBeTruthy();
    await openRecipe(user, B);
    expect((screen.getByLabelText(`My notes for ${B}`) as HTMLTextAreaElement).value).toBe("note on B");
  });

  it("does not invent a favorite or note the recipe never had", async () => {
    const { user } = renderApp();
    await deleteRecipe(user, A); // A has a note but is not a favorite
    await user.click(undoButton());

    expect(within(cardFor(A)).getByRole("button", { name: "Add to favorites" })).toBeTruthy();
    expect(readStored<string[]>(KEYS.favorites)?.sort()).toEqual(["custom-2", "custom-3"]);

    await deleteRecipe(user, C); // C is a favorite but has no note
    await user.click(undoButton());
    expect(within(cardFor(C)).queryByText("✎ Note")).toBeNull();
    expect(readStored(KEYS.notes)).toEqual({ "custom-1": "note on A", "custom-2": "note on B" });
  });

  it("does not create a duplicate when Undo is pressed twice quickly", async () => {
    const { user } = renderApp();
    await deleteRecipe(user, B);

    const button = undoButton();
    act(() => {
      button.click();
      button.click();
    });
    expect(cardNames().filter((n) => n === B)).toHaveLength(1);
    expect(readStored<Drink[]>(KEYS.drinks)).toHaveLength(3);
    expect(readStored<string[]>(KEYS.favorites)?.filter((id) => id === "custom-2")).toHaveLength(1);
  });

  it("only undoes the most recent delete", async () => {
    const { user } = renderApp();
    await deleteRecipe(user, A);
    await deleteRecipe(user, C);
    expect(noticeText()).toContain("Deleted “Delete C”.");

    await user.click(undoButton());
    expect(ownCards()).toEqual([B, C]); // C is back, A is still gone
  });

  it("stops being offered once the message disappears", async () => {
    vi.useFakeTimers();
    render(<App />);
    fireEvent.click(cardFor(B));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    act(() => {
      vi.advanceTimersByTime(5100);
    });
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(ownCards()).toEqual([A, C]);
  });
});
