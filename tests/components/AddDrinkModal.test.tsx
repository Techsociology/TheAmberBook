// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import AddDrinkModal from "../../src/components/AddDrinkModal";
import { DRINKS } from "../../src/data/drinks";
import { recipeToText } from "../../src/recipeText";
import type { Drink } from "../../src/types";
import { makeDrink, setupUser } from "../helpers";

type Props = ComponentProps<typeof AddDrinkModal>;

function setup(props: Partial<Props> = {}) {
  const onSave = vi.fn<(drink: Drink) => void>();
  const onClose = vi.fn();
  const user = setupUser();
  const view = render(<AddDrinkModal onClose={onClose} onSave={onSave} existingDrinks={[]} {...props} />);
  return { user, onSave, onClose, ...view };
}

const nameInput = () => screen.getByLabelText(/drink name/i) as HTMLInputElement;
const amounts = () => screen.getAllByPlaceholderText("2 oz") as HTMLInputElement[];
const items = () => screen.getAllByPlaceholderText("Gin") as HTMLInputElement[];
const steps = () => screen.getAllByPlaceholderText(/^Shake with ice/) as HTMLInputElement[];
const saveButton = () => screen.getByRole("button", { name: /^(Save Recipe|Save Changes|Save anyway)$/ });
const errorText = () => screen.queryByText(/^(Give your drink a name\.|Add at least one .*\.)$/)?.textContent ?? null;
const savedDrink = (onSave: ReturnType<typeof setup>["onSave"]) => onSave.mock.calls[0][0];

type User = ReturnType<typeof userEvent.setup>;
async function fillMinimum(user: User, name = "My Drink") {
  await user.type(nameInput(), name);
  await user.type(items()[0], "Gin");
  await user.type(steps()[0], "Stir.");
}

describe("creating a recipe", () => {
  it("saves a recipe with the information given", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "Smoky Amber Fizz");
    await user.selectOptions(screen.getByLabelText("Category"), "Rum");
    await user.selectOptions(screen.getByLabelText("Strength"), "Strong");
    await user.click(screen.getByRole("button", { name: "Advanced" }));
    await user.click(screen.getByTitle("highball"));
    await user.type(screen.getByLabelText("Description"), "Smoky and bright.");
    await user.type(screen.getByLabelText("Garnish"), "Orange twist");
    await user.type(screen.getByLabelText(/^Tags/), "smoky, bright");
    await user.type(amounts()[0], "2 oz");
    await user.type(items()[0], "Dark rum");
    await user.type(steps()[0], "Shake with ice.");
    await user.click(saveButton());

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(savedDrink(onSave)).toEqual({
      id: expect.stringMatching(/^custom-\d+-[a-z0-9]+$/),
      name: "Smoky Amber Fizz",
      category: "Rum",
      glass: "highball",
      strength: "Strong",
      difficulty: "Advanced",
      description: "Smoky and bright.",
      garnish: "Orange twist",
      tags: ["smoky", "bright"],
      ingredients: [{ amount: "2 oz", item: "Dark rum" }],
      method: ["Shake with ice."],
      custom: true,
    });
  });

  it("fills in sensible defaults for everything left blank", async () => {
    const { user, onSave } = setup();
    await fillMinimum(user, "Plain");
    await user.click(saveButton());

    expect(savedDrink(onSave)).toMatchObject({
      category: "Gin",
      glass: "coupe",
      strength: "Medium",
      difficulty: "Easy",
      description: "A house recipe featuring gin.",
      tags: ["house recipe"],
      custom: true,
    });
    expect(savedDrink(onSave).garnish).toBeUndefined();
  });

  it("uses the chosen spirit in the default description", async () => {
    const { user, onSave } = setup();
    await fillMinimum(user);
    await user.selectOptions(screen.getByLabelText("Category"), "Tequila");
    await user.click(saveButton());
    expect(savedDrink(onSave).description).toBe("A house recipe featuring tequila.");
  });

  it("lowercases and cleans up the tags", async () => {
    const { user, onSave } = setup();
    await fillMinimum(user);
    await user.type(screen.getByLabelText(/^Tags/), "Citrusy,  TART , ,, shaken ");
    await user.click(saveButton());
    expect(savedDrink(onSave).tags).toEqual(["citrusy", "tart", "shaken"]);
  });

  it("does not close the window by itself (the app does that after saving)", async () => {
    const { user, onClose } = setup();
    await fillMinimum(user);
    await user.click(saveButton());
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("rejecting incomplete recipes", () => {
  it("asks for a name first", async () => {
    const { user, onSave } = setup();
    await user.click(saveButton());
    expect(errorText()).toBe("Give your drink a name.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("treats a name of only spaces as missing", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "    ");
    await user.type(items()[0], "Gin");
    await user.type(steps()[0], "Stir.");
    await user.click(saveButton());
    expect(errorText()).toBe("Give your drink a name.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("then asks for an ingredient", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "Nameless Gin");
    await user.type(steps()[0], "Stir.");
    await user.click(saveButton());
    expect(errorText()).toBe("Add at least one ingredient.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("does not count an amount without an ingredient name", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "Half a recipe");
    await user.type(amounts()[0], "2 oz");
    await user.type(steps()[0], "Stir.");
    await user.click(saveButton());
    expect(errorText()).toBe("Add at least one ingredient.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("does not count an ingredient of only spaces", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "Spacey");
    await user.type(items()[0], "   ");
    await user.type(steps()[0], "Stir.");
    await user.click(saveButton());
    expect(errorText()).toBe("Add at least one ingredient.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("then asks for a method step", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "No steps");
    await user.type(items()[0], "Gin");
    await user.click(saveButton());
    expect(errorText()).toBe("Add at least one method step.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("does not count a step of only spaces", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "Blank step");
    await user.type(items()[0], "Gin");
    await user.type(steps()[0], "   ");
    await user.click(saveButton());
    expect(errorText()).toBe("Add at least one method step.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("saves once the missing piece is added", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "Late bloomer");
    await user.click(saveButton());
    expect(errorText()).toBe("Add at least one ingredient.");

    await user.type(items()[0], "Gin");
    await user.click(saveButton());
    expect(errorText()).toBe("Add at least one method step.");

    await user.type(steps()[0], "Stir.");
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(errorText()).toBeNull(); 
  });
});

describe("trimming and clean-up", () => {
  it("trims spaces from every text field", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "   Spaced Out   ");
    await user.type(screen.getByLabelText("Description"), "  Tidy.  ");
    await user.type(screen.getByLabelText("Garnish"), "  Lime wheel ");
    await user.type(amounts()[0], "  2 oz ");
    await user.type(items()[0], "  Gin  ");
    await user.type(steps()[0], "   Stir well.  ");
    await user.click(saveButton());

    expect(savedDrink(onSave)).toMatchObject({
      name: "Spaced Out",
      description: "Tidy.",
      garnish: "Lime wheel",
      ingredients: [{ amount: "2 oz", item: "Gin" }],
      method: ["Stir well."],
    });
  });

  it("drops a garnish of only spaces and uses the default description for a blank one", async () => {
    const { user, onSave } = setup();
    await fillMinimum(user);
    await user.type(screen.getByLabelText("Garnish"), "   ");
    await user.type(screen.getByLabelText("Description"), "   ");
    await user.click(saveButton());
    expect(savedDrink(onSave).garnish).toBeUndefined();
    expect(savedDrink(onSave).description).toBe("A house recipe featuring gin.");
  });

  it("removes empty ingredient and method rows", async () => {
    const { user, onSave } = setup();
    await user.type(nameInput(), "Row cleaner");
    await user.click(screen.getByRole("button", { name: "+ Add ingredient" }));
    await user.click(screen.getByRole("button", { name: "+ Add ingredient" }));
    await user.click(screen.getByRole("button", { name: "+ Add step" }));
    await user.click(screen.getByRole("button", { name: "+ Add step" }));
    expect(items()).toHaveLength(3);
    expect(steps()).toHaveLength(3);

    // Fill rows 1 and 3, leave row 2 empty (the amount alone does not make a row).
    await user.type(items()[0], "Gin");
    await user.type(amounts()[1], "9 oz");
    await user.type(items()[2], "Lime");
    await user.type(steps()[0], "Shake.");
    await user.type(steps()[2], "Strain.");
    await user.click(saveButton());

    expect(savedDrink(onSave).ingredients).toEqual([
      { amount: "", item: "Gin" },
      { amount: "", item: "Lime" },
    ]);
    expect(savedDrink(onSave).method).toEqual(["Shake.", "Strain."]);
  });

  it("lets the user remove a row, but never the last one", async () => {
    const { user } = setup();
    expect(screen.queryAllByText("✕")).toHaveLength(0); // one row each: nothing to remove

    await user.click(screen.getByRole("button", { name: "+ Add ingredient" }));
    expect(screen.getAllByText("✕")).toHaveLength(2);
    await user.type(items()[1], "second");
    await user.click(screen.getAllByText("✕")[0]);
    expect(items()).toHaveLength(1);
    expect(items()[0].value).toBe("second");
    expect(screen.queryAllByText("✕")).toHaveLength(0);
  });
});

describe("recipe ids", () => {
  it("gives every new recipe its own id, even in the same millisecond", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    const { user, onSave } = setup();
    await fillMinimum(user);
    await user.click(saveButton());
    await user.click(saveButton());

    const [a, b] = onSave.mock.calls.map(([drink]) => drink.id);
    expect(a).toMatch(/^custom-1700000000000-/);
    expect(b).toMatch(/^custom-1700000000000-/);
    expect(a).not.toBe(b);
  });

  it("gives ids that cannot clash with built-in recipes", async () => {
    const { user, onSave } = setup();
    await fillMinimum(user);
    await user.click(saveButton());
    expect(DRINKS.map((d) => d.id)).not.toContain(savedDrink(onSave).id);
  });
});

describe("editing a recipe", () => {
  const original = makeDrink({
    id: "custom-42",
    name: "Old Name",
    category: "Rum",
    glass: "mug",
    strength: "Light",
    difficulty: "Advanced",
    description: "Old description.",
    garnish: "Mint",
    tags: ["warm", "sweet"],
    ingredients: [
      { amount: "2 oz", item: "Dark rum" },
      { amount: "1 oz", item: "Honey" },
    ],
    method: ["Heat.", "Stir."],
  });

  it("opens with the recipe's current values", () => {
    setup({ editDrink: original, existingDrinks: [original] });
    expect(screen.getByRole("heading", { name: "Edit Recipe" })).toBeTruthy();
    expect(nameInput().value).toBe("Old Name");
    expect((screen.getByLabelText("Category") as HTMLSelectElement).value).toBe("Rum");
    expect((screen.getByLabelText("Strength") as HTMLSelectElement).value).toBe("Light");
    expect((screen.getByLabelText("Description") as HTMLTextAreaElement).value).toBe("Old description.");
    expect((screen.getByLabelText("Garnish") as HTMLInputElement).value).toBe("Mint");
    expect((screen.getByLabelText(/^Tags/) as HTMLInputElement).value).toBe("warm, sweet");
    expect(items().map((i) => i.value)).toEqual(["Dark rum", "Honey"]);
    expect(amounts().map((i) => i.value)).toEqual(["2 oz", "1 oz"]);
    expect(steps().map((i) => i.value)).toEqual(["Heat.", "Stir."]);
    expect(saveButton().textContent).toBe("Save Changes");
  });

  it("keeps the id and everything that was not changed", async () => {
    const { user, onSave } = setup({ editDrink: original, existingDrinks: [original] });
    await user.clear(nameInput());
    await user.type(nameInput(), "New Name");
    await user.click(saveButton());

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(savedDrink(onSave)).toEqual({ ...original, name: "New Name" });
  });

  it("keeps the id even when many fields change", async () => {
    const { user, onSave } = setup({ editDrink: original, existingDrinks: [original] });
    await user.selectOptions(screen.getByLabelText("Category"), "Gin");
    await user.click(screen.getByText("Easy", { selector: "button" })); // inside a <label>, so its accessible name is odd
    await user.clear(items()[1]);
    await user.type(items()[1], "Maple syrup");
    await user.click(saveButton());
    expect(savedDrink(onSave)).toMatchObject({ id: "custom-42", category: "Gin", difficulty: "Easy", custom: true });
    expect(savedDrink(onSave).ingredients[1].item).toBe("Maple syrup");
  });

  it("can remove the garnish", async () => {
    const { user, onSave } = setup({ editDrink: original, existingDrinks: [original] });
    await user.clear(screen.getByLabelText("Garnish"));
    await user.click(saveButton());
    expect(savedDrink(onSave).garnish).toBeUndefined();
  });

  it("does not offer 'Paste a recipe' (it is only for new recipes)", () => {
    setup({ editDrink: original });
    expect(screen.queryByRole("button", { name: /paste a recipe/i })).toBeNull();
  });

  it("still checks the recipe is complete", async () => {
    const { user, onSave } = setup({ editDrink: original, existingDrinks: [original] });
    await user.clear(nameInput());
    await user.click(saveButton());
    expect(errorText()).toBe("Give your drink a name.");
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe("duplicate names", () => {
  const mine = makeDrink({ id: "custom-1", name: "Piña Colada", custom: true });
  const builtIn = makeDrink({ id: "negroni", name: "Negroni", custom: undefined });
  const existingDrinks = [mine, builtIn];
  const warning = () => document.getElementById("duplicate-name-warning");

  it("does not warn about a new name", async () => {
    const { user } = setup({ existingDrinks });
    await user.type(nameInput(), "Something Else");
    expect(warning()).toBeNull();
  });

  it("does not warn while the name is empty or only punctuation", async () => {
    const { user } = setup({ existingDrinks: [makeDrink({ id: "p", name: "!!!" })] });
    expect(warning()).toBeNull();
    await user.type(nameInput(), "??");
    expect(warning()).toBeNull();
  });

  it.each(["Piña Colada", "pina colada", "PINA COLADA", "  Pina   Colada!! ", "Piña-Colada"])(
    "warns about %j, ignoring case, accents and punctuation",
    async (typed) => {
      const { user } = setup({ existingDrinks });
      await user.type(nameInput(), typed);
      expect(warning()?.textContent).toContain("You already have a recipe called “Piña Colada”");
    },
  );

  it("words the warning differently for a built-in recipe", async () => {
    const { user } = setup({ existingDrinks });
    await user.type(nameInput(), "negroni");
    expect(warning()?.textContent).toContain("There is already a built-in recipe called “Negroni”");
  });

  it("makes the user confirm: the first click warns, the second saves", async () => {
    const { user, onSave } = setup({ existingDrinks });
    await fillMinimum(user, "pina colada");

    await user.click(saveButton());
    expect(onSave).not.toHaveBeenCalled();
    expect(saveButton().textContent).toBe("Save anyway");
    expect(warning()?.textContent).toContain("Click “Save anyway”");

    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(savedDrink(onSave).name).toBe("pina colada");
  });

  it("saves with one click once the name is changed to a new one", async () => {
    const { user, onSave } = setup({ existingDrinks });
    await fillMinimum(user, "pina colada");
    await user.click(saveButton()); // warned
    await user.type(nameInput(), " deluxe");
    expect(warning()).toBeNull();
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(savedDrink(onSave).name).toBe("pina colada deluxe");
  });

  it("asks again when the name changes to a different duplicate", async () => {
    const { user, onSave } = setup({ existingDrinks });
    await fillMinimum(user, "pina colada");
    await user.click(saveButton()); // confirmed for "Piña Colada"
    expect(saveButton().textContent).toBe("Save anyway");

    await user.clear(nameInput());
    await user.type(nameInput(), "negroni");
    expect(saveButton().textContent).toBe("Save Recipe");
    await user.click(saveButton());
    expect(onSave).not.toHaveBeenCalled();
    expect(saveButton().textContent).toBe("Save anyway");
  });

  it("keeps the confirmation when only case or punctuation changes", async () => {
    const { user, onSave } = setup({ existingDrinks });
    await fillMinimum(user, "pina colada");
    await user.click(saveButton()); // warned
    await user.type(nameInput(), "!");
    expect(saveButton().textContent).toBe("Save anyway");
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("checks the recipe is complete before asking about the name", async () => {
    const { user, onSave } = setup({ existingDrinks });
    await user.type(nameInput(), "pina colada");
    await user.click(saveButton());
    expect(errorText()).toBe("Add at least one ingredient.");
    expect(saveButton().textContent).toBe("Save Recipe");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("does not count a recipe as a duplicate of itself when editing", async () => {
    const { user, onSave } = setup({ editDrink: mine, existingDrinks });
    expect(warning()).toBeNull();
    await user.click(saveButton());
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("still warns when an edit renames a recipe to another existing name", async () => {
    const { user, onSave } = setup({ editDrink: mine, existingDrinks });
    await user.clear(nameInput());
    await user.type(nameInput(), "Negroni");
    await user.click(saveButton());
    expect(warning()).not.toBeNull();
    expect(onSave).not.toHaveBeenCalled();
    expect(saveButton().textContent).toBe("Save anyway");
  });
});

describe("filling the form from pasted text", () => {
  const openPaste = async (user: User) => {
    await user.click(screen.getByRole("button", { name: "Paste a recipe" }));
    return screen.getByLabelText("Recipe text to paste") as HTMLTextAreaElement;
  };
  const pasteMessage = () => screen.queryByText(/^(Filled in:|Couldn’t find)/)?.textContent ?? null;

  const negroniText = [
    "Negroni",
    "Gin · Strong · Easy",
    "A bitter Italian classic.",
    "Ingredients:",
    "1 oz Gin",
    "1 oz Campari",
    "1 oz Sweet vermouth",
    "Garnish: Orange peel",
    "Method:",
    "1. Stir with ice.",
    "2. Strain over a large cube.",
  ].join("\n");

  it("is closed at first and opens with the button", async () => {
    const { user } = setup();
    expect(screen.queryByLabelText("Recipe text to paste")).toBeNull();
    const box = await openPaste(user);
    expect(box).toBeTruthy();
    expect(screen.getByRole("button", { name: "Paste a recipe" }).getAttribute("aria-expanded")).toBe("true");
  });

  it("will not fill from empty text", async () => {
    const { user } = setup();
    await openPaste(user);
    expect((screen.getByRole("button", { name: "Fill the form" }) as HTMLButtonElement).disabled).toBe(true);
    await user.paste("   \n  ");
    expect((screen.getByRole("button", { name: "Fill the form" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("fills every field it can read", async () => {
    const { user } = setup();
    await openPaste(user);
    await user.paste(negroniText);
    await user.click(screen.getByRole("button", { name: "Fill the form" }));

    expect(nameInput().value).toBe("Negroni");
    expect((screen.getByLabelText("Category") as HTMLSelectElement).value).toBe("Gin");
    expect((screen.getByLabelText("Strength") as HTMLSelectElement).value).toBe("Strong");
    expect((screen.getByLabelText("Description") as HTMLTextAreaElement).value).toBe("A bitter Italian classic.");
    expect((screen.getByLabelText("Garnish") as HTMLInputElement).value).toBe("Orange peel");
    expect(amounts().map((i) => i.value)).toEqual(["1 oz", "1 oz", "1 oz"]);
    expect(items().map((i) => i.value)).toEqual(["Gin", "Campari", "Sweet vermouth"]);
    expect(steps().map((i) => i.value)).toEqual(["Stir with ice.", "Strain over a large cube."]);
  });

  it("tells the user what was filled in, and closes the paste box", async () => {
    const { user } = setup();
    await openPaste(user);
    await user.paste(negroniText);
    await user.click(screen.getByRole("button", { name: "Fill the form" }));

    expect(pasteMessage()).toBe(
      "Filled in: name, category, strength, difficulty, description, garnish, 3 ingredients, 2 steps. Please check everything, then click Save.",
    );
    expect(screen.queryByLabelText("Recipe text to paste")).toBeNull();
  });

  it("saves nothing until the user clicks Save", async () => {
    const { user, onSave } = setup();
    await openPaste(user);
    await user.paste(negroniText);
    await user.click(screen.getByRole("button", { name: "Fill the form" }));
    expect(onSave).not.toHaveBeenCalled();

    await user.click(saveButton());
    expect(savedDrink(onSave)).toMatchObject({
      name: "Negroni",
      category: "Gin",
      strength: "Strong",
      difficulty: "Easy",
      garnish: "Orange peel",
      ingredients: [
        { amount: "1 oz", item: "Gin" },
        { amount: "1 oz", item: "Campari" },
        { amount: "1 oz", item: "Sweet vermouth" },
      ],
      method: ["Stir with ice.", "Strain over a large cube."],
    });
  });

  it("reads a recipe copied from the app's own share text", async () => {
    const source = DRINKS[0];
    const { user, onSave } = setup();
    await openPaste(user);
    fireEvent.change(screen.getByLabelText("Recipe text to paste"), { target: { value: recipeToText(source, 1, (a) => a) } });
    await user.click(screen.getByRole("button", { name: "Fill the form" }));
    await user.click(saveButton());

    expect(savedDrink(onSave)).toMatchObject({
      name: source.name,
      category: source.category,
      strength: source.strength,
      difficulty: source.difficulty,
      ingredients: source.ingredients,
      method: source.method,
    });
  });

  it("leaves fields alone when the text does not contain them", async () => {
    const { user } = setup();
    await user.type(nameInput(), "My own name");
    await user.selectOptions(screen.getByLabelText("Category"), "Vodka");
    await openPaste(user);
    await user.paste("Ingredients:\n2 oz something");
    await user.click(screen.getByRole("button", { name: "Fill the form" }));

    expect(nameInput().value).toBe("My own name");
    expect((screen.getByLabelText("Category") as HTMLSelectElement).value).toBe("Vodka");
    expect(items()[0].value).toBe("something");
    expect(pasteMessage()).toBe("Filled in: 1 ingredient. Please check everything, then click Save.");
  });

  it("explains when no recipe can be found, and keeps the text", async () => {
    const { user } = setup();
    await openPaste(user);
    await user.paste("???");
    await user.click(screen.getByRole("button", { name: "Fill the form" }));

    expect(pasteMessage()).toMatch(/^Couldn’t find a recipe in that text/);
    expect(nameInput().value).toBe("");
    expect((screen.getByLabelText("Recipe text to paste") as HTMLTextAreaElement).value).toBe("???");
  });

  it("clears an earlier 'missing name' error", async () => {
    const { user } = setup();
    await user.click(saveButton());
    expect(errorText()).toBe("Give your drink a name.");

    await openPaste(user);
    await user.paste(negroniText);
    await user.click(screen.getByRole("button", { name: "Fill the form" }));
    expect(errorText()).toBeNull();
  });

  it("works together with the duplicate warning", async () => {
    const { user } = setup({ existingDrinks: [makeDrink({ id: "x", name: "Negroni" })] });
    await openPaste(user);
    await user.paste(negroniText);
    await user.click(screen.getByRole("button", { name: "Fill the form" }));
    expect(document.getElementById("duplicate-name-warning")?.textContent).toContain("“Negroni”");
  });
});

describe("closing", () => {
  it("closes with the Cancel button", async () => {
    const { user, onClose, onSave } = setup();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("closes when the dark background is clicked, but not when the form is", async () => {
    const { user, onClose, container } = setup();
    await user.click(screen.getByRole("heading", { name: "Add Your Own Recipe" }));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(container.firstElementChild as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
