import { describe, expect, it } from "vitest";
import { filterDrinks, type DrinkFilters } from "../../src/filter";
import type { Drink } from "../../src/types";
import { makeDrink } from "../helpers";

const drinks: Drink[] = [
  makeDrink({ id: "a", name: "Alpha Gin Fizz", category: "Gin", strength: "Light", tags: ["fizzy", "citrusy"], ingredients: [{ amount: "2 oz", item: "Gin" }, { amount: "1 oz", item: "Lemon juice" }] }),
  makeDrink({ id: "b", name: "Bravo Gin Martini", category: "Gin", strength: "Strong", tags: ["stirred", "citrusy"], ingredients: [{ amount: "3 oz", item: "Gin" }, { amount: "1 oz", item: "Vermouth" }] }),
  makeDrink({ id: "c", name: "Charlie Rum Punch", category: "Rum", strength: "Medium", tags: ["fruity", "citrusy"], ingredients: [{ amount: "2 oz", item: "Rum" }, { amount: "1 oz", item: "Lemon juice" }] }),
  makeDrink({ id: "d", name: "Delta Virgin Mule", category: "Mocktail", strength: "Non-Alcoholic", tags: ["fizzy"], ingredients: [{ amount: "4 oz", item: "Ginger beer" }] }),
];

const none: DrinkFilters = { search: "", category: "All", strength: "All", favoritesOnly: false, favorites: [], tag: null };
const ids = (xs: Drink[]) => xs.map((x) => x.id);
const run = (over: Partial<DrinkFilters> = {}, sort: Parameters<typeof filterDrinks>[2] = "default") =>
  ids(filterDrinks(drinks, { ...none, ...over }, sort));

describe("filterDrinks", () => {
  it("returns everything when no filter is active", () => {
    expect(run()).toEqual(["a", "b", "c", "d"]);
  });

  it("does not change the input list", () => {
    const copy = [...drinks];
    filterDrinks(drinks, { ...none, category: "Gin" }, "name-desc");
    expect(drinks).toEqual(copy);
  });

  describe("single filters", () => {
    it("filters by category", () => expect(run({ category: "Gin" })).toEqual(["a", "b"]));
    it("filters by strength", () => expect(run({ strength: "Strong" })).toEqual(["b"]));
    it("filters by tag (exact tag, not a prefix)", () => {
      expect(run({ tag: "fizzy" })).toEqual(["a", "d"]);
      expect(run({ tag: "fizz" })).toEqual([]);
    });
    it("filters by search text", () => expect(run({ search: "lemon" })).toEqual(["a", "c"]));
    it("shows only favorites", () => expect(run({ favoritesOnly: true, favorites: ["b", "d"] })).toEqual(["b", "d"]));
  });

  it("ignores the favorites list while 'favorites only' is off", () => {
    expect(run({ favorites: ["b"] })).toEqual(["a", "b", "c", "d"]);
  });

  it("shows nothing for 'favorites only' when there are no favorites", () => {
    expect(run({ favoritesOnly: true, favorites: [] })).toEqual([]);
  });

  describe("filters combine (AND)", () => {
    it("search + category", () => {
      expect(run({ search: "lemon", category: "Gin" })).toEqual(["a"]);
      expect(run({ search: "lemon", category: "Mocktail" })).toEqual([]);
    });

    it("category + strength + tag", () => {
      expect(run({ category: "Gin", strength: "Strong", tag: "citrusy" })).toEqual(["b"]);
      expect(run({ category: "Gin", strength: "Strong", tag: "fizzy" })).toEqual([]);
    });

    it("favorites + category + search", () => {
      const favorites = ["a", "c"];
      expect(run({ favoritesOnly: true, favorites, category: "Gin" })).toEqual(["a"]);
      expect(run({ favoritesOnly: true, favorites, search: "rum" })).toEqual(["c"]);
    });

    it("every filter at once", () => {
      expect(run({ search: "gin", category: "Gin", strength: "Light", tag: "citrusy", favoritesOnly: true, favorites: ["a"] })).toEqual(["a"]);
      expect(run({ search: "gin", category: "Gin", strength: "Light", tag: "citrusy", favoritesOnly: true, favorites: ["b"] })).toEqual([]);
    });
  });

  describe("sorting the filtered result", () => {
    it("sorts only what is left after filtering", () => {
      expect(run({ category: "Gin" }, "name-desc")).toEqual(["b", "a"]);
      expect(run({ tag: "citrusy" }, "strength-desc")).toEqual(["b", "c", "a"]);
    });

    it("keeps the given order for the default sort", () => {
      expect(run({ tag: "citrusy" }, "default")).toEqual(["a", "b", "c"]);
    });
  });
});
