import { describe, expect, it } from "vitest";
import { sortDrinks } from "../../src/sort";
import type { Difficulty, Drink, Strength } from "../../src/types";
import { makeDrink } from "../helpers";

const d = (name: string, strength: Strength, difficulty: Difficulty): Drink => makeDrink({ id: name, name, strength, difficulty });

const list = [
  d("Negroni", "Strong", "Easy"),
  d("Mojito", "Light", "Intermediate"),
  d("Aviation", "Strong", "Advanced"),
  d("Virgin Mojito", "Non-Alcoholic", "Easy"),
];
const names = (xs: Drink[]) => xs.map((x) => x.name);

describe("sortDrinks", () => {
  it("keeps the given order for the default key (custom recipes stay first)", () => {
    expect(sortDrinks(list, "default")).toBe(list);
  });

  it("does not mutate its input", () => {
    const copy = [...list];
    sortDrinks(list, "name-asc");
    sortDrinks(list, "strength-desc");
    expect(list).toEqual(copy);
  });

  it("sorts by name both ways", () => {
    expect(names(sortDrinks(list, "name-asc"))).toEqual(["Aviation", "Mojito", "Negroni", "Virgin Mojito"]);
    expect(names(sortDrinks(list, "name-desc"))).toEqual(["Virgin Mojito", "Negroni", "Mojito", "Aviation"]);
  });

  it("ignores case and accents when sorting names", () => {
    const mixed = [d("zebra", "Light", "Easy"), d("Éclair", "Light", "Easy"), d("apple", "Light", "Easy")];
    expect(names(sortDrinks(mixed, "name-asc"))).toEqual(["apple", "Éclair", "zebra"]);
  });

  it("sorts by strength, breaking ties by name A-Z", () => {
    expect(names(sortDrinks(list, "strength-asc"))).toEqual(["Virgin Mojito", "Mojito", "Aviation", "Negroni"]);
    // Descending reverses the strength order, but ties stay A-Z.
    expect(names(sortDrinks(list, "strength-desc"))).toEqual(["Aviation", "Negroni", "Mojito", "Virgin Mojito"]);
  });

  it("sorts by difficulty, breaking ties by name A-Z", () => {
    expect(names(sortDrinks(list, "difficulty-asc"))).toEqual(["Negroni", "Virgin Mojito", "Mojito", "Aviation"]);
    expect(names(sortDrinks(list, "difficulty-desc"))).toEqual(["Aviation", "Mojito", "Negroni", "Virgin Mojito"]);
  });

  it("handles an empty list", () => {
    expect(sortDrinks([], "name-asc")).toEqual([]);
  });
});
