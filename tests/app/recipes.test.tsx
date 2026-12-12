// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DRINKS } from "../../src/data/drinks";
import { recipeToText } from "../../src/recipeText";
import type { Drink } from "../../src/types";
import { KEYS, makeDrink, readStored, seedStorage } from "../helpers";
import { cardNames, closeRecipe, fillRecipeForm, foundCount, openRecipe, recipeModal, renderApp } from "../appHelpers";

const openAddForm = (user: ReturnType<typeof renderApp>["user"]) => user.click(screen.getByRole("button", { name: "Add Drink" }));
const save = (user: ReturnType<typeof renderApp>["user"]) => user.click(screen.getByRole("button", { name: /^(Save Recipe|Save Changes|Save anyway)$/ }));

describe("adding a recipe in the app", () => {
  it("saves it, opens it, and shows it first in the list", async () => {
    const { user } = renderApp();
    await openAddForm(user);
    await fillRecipeForm(user, { name: "Brand New", amount: "2 oz", item: "Gin", step: "Stir." });
    await save(user);

    expect(screen.queryByRole("heading", { name: "Add Your Own Recipe" })).toBeNull(); // form closed
    expect(recipeModal("Brand New")).toBeTruthy(); // the new recipe is shown
    await closeRecipe(user);
    expect(cardNames()[0]).toBe("Brand New");
    expect(foundCount()).toBe(DRINKS.length + 1);
  });

  it("puts a newer recipe before an older one", async () => {
    seedStorage({ drinks: [makeDrink({ id: "custom-old", name: "Older" })] });
    const { user } = renderApp();
    await openAddForm(user);
    await fillRecipeForm(user, { name: "Newer" });
    await save(user);
    await closeRecipe(user);
    expect(cardNames().slice(0, 2)).toEqual(["Newer", "Older"]);
  });

  it("gives each saved recipe its own id", async () => {
    const { user } = renderApp();
    for (const name of ["First", "Second"]) {
      await openAddForm(user);
      await fillRecipeForm(user, { name });
      await save(user);
      await closeRecipe(user);
    }
    const ids = readStored<Drink[]>(KEYS.drinks)?.map((d) => d.id) ?? [];
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it("does not save anything when the form is cancelled", async () => {
    const { user } = renderApp();
    await openAddForm(user);
    await fillRecipeForm(user, { name: "Never saved" });
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(foundCount()).toBe(DRINKS.length);
    expect(readStored<Drink[]>(KEYS.drinks) ?? []).toEqual([]);
  });

  it("warns about a name that is already a built-in recipe, and saves after confirming", async () => {
    const { user } = renderApp();
    await openAddForm(user);
    await fillRecipeForm(user, { name: DRINKS[0].name.toUpperCase() });
    await save(user);
    expect(foundCount()).toBe(DRINKS.length); // first click only warns
    expect(screen.getByRole("button", { name: "Save anyway" })).toBeTruthy();

    await save(user);
    expect(readStored<Drink[]>(KEYS.drinks)).toHaveLength(1);
  });

  it("fills the form from pasted recipe text and saves the result", async () => {
    const source = DRINKS[3];
    const { user } = renderApp();
    await openAddForm(user);
    await user.click(screen.getByRole("button", { name: "Paste a recipe" }));
    fireEvent.change(screen.getByLabelText("Recipe text to paste"), { target: { value: recipeToText(source, 1, (a) => a).replace(source.name, "Pasted Copy") } });
    await user.click(screen.getByRole("button", { name: "Fill the form" }));
    await save(user);

    const [saved] = readStored<Drink[]>(KEYS.drinks) ?? [];
    expect(saved).toMatchObject({ name: "Pasted Copy", category: source.category, ingredients: source.ingredients, method: source.method, custom: true });
  });
});

describe("editing a recipe in the app", () => {
  const original = makeDrink({ id: "custom-edit", name: "Before Edit", tags: ["old"] });

  const startEditing = async () => {
    seedStorage({ drinks: [original, makeDrink({ id: "custom-other", name: "Bystander" })], favorites: ["custom-edit"], notes: { "custom-edit": "my note" } });
    const view = renderApp();
    await openRecipe(view.user, "Before Edit");
    await view.user.click(screen.getByRole("button", { name: "Edit" }));
    return view;
  };

  it("opens the form with the recipe's values", async () => {
    await startEditing();
    expect((screen.getByLabelText(/drink name/i) as HTMLInputElement).value).toBe("Before Edit");
    expect(screen.getByRole("heading", { name: "Edit Recipe" })).toBeTruthy();
  });

  it("replaces the recipe in place, keeping its id, position, favorite and note", async () => {
    const { user } = await startEditing();
    const name = screen.getByLabelText(/drink name/i);
    await user.clear(name);
    await user.type(name, "After Edit");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    const saved = readStored<Drink[]>(KEYS.drinks) ?? [];
    expect(saved.map((d) => [d.id, d.name])).toEqual([
      ["custom-edit", "After Edit"],
      ["custom-other", "Bystander"],
    ]);
    expect(recipeModal("After Edit")).toBeTruthy(); // reopens the edited recipe
    expect(readStored(KEYS.favorites)).toEqual(["custom-edit"]);
    expect(readStored(KEYS.notes)).toEqual({ "custom-edit": "my note" });
    expect((screen.getByLabelText("My notes for After Edit") as HTMLTextAreaElement).value).toBe("my note");
    expect(foundCount()).toBe(DRINKS.length + 2);
  });

  it("does not warn about its own name, and leaves the recipe unchanged when cancelled", async () => {
    const { user } = await startEditing();
    expect(document.getElementById("duplicate-name-warning")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(readStored<Drink[]>(KEYS.drinks)?.[0]).toEqual(original);
    expect(cardNames()).toContain("Before Edit");
  });
});

describe("notes", () => {
  it("are saved as the user types", async () => {
    const { user } = renderApp();
    await openRecipe(user, DRINKS[0].name);
    await user.type(screen.getByLabelText(`My notes for ${DRINKS[0].name}`), "use less ice");
    expect(readStored(KEYS.notes)).toEqual({ [DRINKS[0].id]: "use less ice" });
  });

  it("are removed when the text is emptied", async () => {
    seedStorage({ notes: { [DRINKS[0].id]: "something", [DRINKS[1].id]: "other" } });
    const { user } = renderApp();
    await openRecipe(user, DRINKS[0].name);
    await user.clear(screen.getByLabelText(`My notes for ${DRINKS[0].name}`));
    expect(readStored(KEYS.notes)).toEqual({ [DRINKS[1].id]: "other" });
  });

  it("are removed when only spaces are left", async () => {
    seedStorage({ notes: { [DRINKS[0].id]: "something" } });
    const { user } = renderApp();
    await openRecipe(user, DRINKS[0].name);
    const box = screen.getByLabelText(`My notes for ${DRINKS[0].name}`);
    await user.clear(box);
    await user.type(box, "   ");
    expect(readStored(KEYS.notes)).toEqual({});
  });

  it("are cut at the maximum length", async () => {
    const { user } = renderApp();
    await openRecipe(user, DRINKS[0].name);
    const box = screen.getByLabelText(`My notes for ${DRINKS[0].name}`) as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "x".repeat(box.maxLength + 100) } });
    expect(readStored<Record<string, string>>(KEYS.notes)?.[DRINKS[0].id]).toHaveLength(box.maxLength);
  });

  it("belong to one recipe each", async () => {
    const { user } = renderApp();
    await openRecipe(user, DRINKS[0].name);
    await user.type(screen.getByLabelText(`My notes for ${DRINKS[0].name}`), "first");
    await closeRecipe(user);
    await openRecipe(user, DRINKS[1].name);
    expect((screen.getByLabelText(`My notes for ${DRINKS[1].name}`) as HTMLTextAreaElement).value).toBe("");
  });
});
