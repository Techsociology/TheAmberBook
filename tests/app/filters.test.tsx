// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DRINKS } from "../../src/data/drinks";
import { KEYS, makeDrink, readStored, seedStorage } from "../helpers";
import {
  cardFor,
  cardNames,
  favoritesPill,
  filterPill,
  foundCount,
  openRecipe,
  recipeModal,
  renderApp,
  searchBox,
  sortSelect,
} from "../appHelpers";

// Four recipes with made-up words, so a search for "zorblat" finds exactly these and nothing built in.
const FIZZ = "Zorblat Gin Fizz";
const MARTINI = "Zorblat Gin Martini";
const PUNCH = "Zorblat Rum Punch";
const MULE = "Zorblat Virgin Mule";
const customs = [
  makeDrink({ id: "custom-a", name: FIZZ, category: "Gin", strength: "Light", tags: ["zfizzy", "ztart"] }),
  makeDrink({ id: "custom-b", name: MARTINI, category: "Gin", strength: "Strong", tags: ["zstirred", "ztart"] }),
  makeDrink({ id: "custom-c", name: PUNCH, category: "Rum", strength: "Medium", tags: ["zfruity", "ztart"] }),
  makeDrink({ id: "custom-d", name: MULE, category: "Mocktail", strength: "Non-Alcoholic", tags: ["zfizzy"] }),
];

beforeEach(() => {
  seedStorage({ drinks: customs });
});

const favoriteHeart = (name: string, label: "Add to favorites" | "Remove from favorites" = "Add to favorites") =>
  within(cardFor(name)).getByRole("button", { name: label });
const tagOnCard = (name: string, tag: string) => within(cardFor(name)).getByRole("button", { name: `#${tag}` });

describe("favorites", () => {
  it("adds and removes a favorite from the card", async () => {
    const { user } = renderApp();
    expect(favoritesPill().textContent).toContain("(0)");

    await user.click(favoriteHeart(FIZZ));
    expect(favoritesPill().textContent).toContain("(1)");
    expect(readStored(KEYS.favorites)).toEqual(["custom-a"]);
    expect(favoriteHeart(FIZZ, "Remove from favorites")).toBeTruthy();

    await user.click(favoriteHeart(FIZZ, "Remove from favorites"));
    expect(favoritesPill().textContent).toContain("(0)");
    expect(readStored(KEYS.favorites)).toEqual([]);
  });

  it("works for built-in recipes too", async () => {
    const { user } = renderApp();
    await user.click(within(cardFor(DRINKS[0].name)).getByRole("button", { name: "Add to favorites" }));
    expect(readStored(KEYS.favorites)).toEqual([DRINKS[0].id]);
  });

  it("keeps the card and the open recipe in step", async () => {
    const { user } = renderApp();
    await openRecipe(user, FIZZ);
    await user.click(screen.getByRole("button", { name: "Toggle favorite" }));

    expect(favoritesPill().textContent).toContain("(1)");
    expect(favoriteHeart(FIZZ, "Remove from favorites")).toBeTruthy(); // the card behind the window

    await user.click(screen.getByRole("button", { name: "Toggle favorite" }));
    expect(favoritesPill().textContent).toContain("(0)");
  });

  describe("'Favorites only' view", () => {
    it("shows only the favorites and goes back to everything when switched off", async () => {
      const { user } = renderApp();
      await user.click(favoriteHeart(MARTINI));
      await user.click(favoriteHeart(MULE));

      await user.click(favoritesPill());
      expect(cardNames()).toEqual([MARTINI, MULE]);
      expect(foundCount()).toBe(2);

      await user.click(favoritesPill());
      expect(foundCount()).toBe(customs.length + DRINKS.length);
    });

    it("removes a card at once when it is un-favorited in that view", async () => {
      const { user } = renderApp();
      await user.click(favoriteHeart(MARTINI));
      await user.click(favoriteHeart(MULE));
      await user.click(favoritesPill());

      await user.click(favoriteHeart(MARTINI, "Remove from favorites"));
      expect(cardNames()).toEqual([MULE]);
    });

    it("shows the empty message when there are no favorites", async () => {
      const { user } = renderApp();
      await user.click(favoritesPill());
      expect(cardNames()).toEqual([]);
      expect(screen.getByText(/No drinks match your search/)).toBeTruthy();
    });

    it("can be combined with a category", async () => {
      const { user } = renderApp();
      await user.click(favoriteHeart(FIZZ));
      await user.click(favoriteHeart(PUNCH));
      await user.click(favoritesPill());
      await user.click(filterPill("Spirit", "Gin"));
      expect(cardNames()).toEqual([FIZZ]);
    });
  });
});

describe("search", () => {
  it("narrows the list as the user types", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "zorblat");
    expect(cardNames()).toEqual([FIZZ, MARTINI, PUNCH, MULE]);
    await user.type(searchBox(), " punch");
    expect(cardNames()).toEqual([PUNCH]);
  });

  it("works while a category is selected", async () => {
    const { user } = renderApp();
    await user.click(filterPill("Spirit", "Gin"));
    await user.type(searchBox(), "zorblat");
    expect(cardNames()).toEqual([FIZZ, MARTINI]);

    await user.click(filterPill("Spirit", "Rum")); // the search text stays
    expect(searchBox().value).toBe("zorblat");
    expect(cardNames()).toEqual([PUNCH]);
  });

  it("works when typed before choosing the category", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "zorblat");
    await user.click(filterPill("Spirit", "Gin"));
    expect(cardNames()).toEqual([FIZZ, MARTINI]);
  });

  it("matches an ingredient", async () => {
    seedStorage({ drinks: [makeDrink({ id: "custom-x", name: "Mystery", ingredients: [{ amount: "1 oz", item: "Quibbleberry cordial" }] })] });
    const { user } = renderApp();
    await user.type(searchBox(), "quibble");
    expect(cardNames()).toEqual(["Mystery"]);
  });

  it("shows the empty message when nothing matches", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "qqqqqq");
    expect(cardNames()).toEqual([]);
    expect(screen.getByText(/No drinks match your search/)).toBeTruthy();
  });

  it("counts a single result in the singular", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "zorblat punch");
    expect(screen.getByText("1 recipe found")).toBeTruthy();
  });
});

describe("category, strength and tag filters", () => {
  it("filters by category", async () => {
    const { user } = renderApp();
    await user.click(filterPill("Spirit", "Rum"));
    expect(foundCount()).toBe(DRINKS.filter((d) => d.category === "Rum").length + 1);
    expect(cardNames()).toContain(PUNCH);
    expect(cardNames()).not.toContain(FIZZ);
  });

  it("filters by strength", async () => {
    const { user } = renderApp();
    await user.click(filterPill("Strength", "Strong"));
    expect(foundCount()).toBe(DRINKS.filter((d) => d.strength === "Strong").length + 1);
    expect(cardNames()).toContain(MARTINI);
  });

  it("combines category, strength and tag", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "zorblat");
    await user.click(filterPill("Spirit", "Gin"));
    await user.click(filterPill("Strength", "Strong"));
    await user.click(tagOnCard(MARTINI, "ztart"));
    expect(cardNames()).toEqual([MARTINI]);

    await user.click(filterPill("Strength", "Light"));
    expect(cardNames()).toEqual([FIZZ]);

    await user.click(filterPill("Strength", "Non-Alcoholic")); // a gin recipe cannot be non-alcoholic
    expect(cardNames()).toEqual([]);
  });

  it("combines tag and strength without a search", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "zorblat");
    await user.click(tagOnCard(PUNCH, "ztart"));
    expect(cardNames()).toEqual([FIZZ, MARTINI, PUNCH]);
    await user.click(filterPill("Strength", "Medium"));
    expect(cardNames()).toEqual([PUNCH]);
  });

  describe("clicking a tag", () => {
    it("shows only recipes with that tag, and a chip to remove it", async () => {
      const { user } = renderApp();
      await user.click(tagOnCard(MULE, "zfizzy"));

      expect(cardNames()).toEqual([FIZZ, MULE]);
      expect(screen.getByRole("button", { name: "Remove the #zfizzy filter" })).toBeTruthy();
      expect(tagOnCard(FIZZ, "zfizzy").getAttribute("aria-pressed")).toBe("true");
    });

    it("turns the filter off when the same tag is clicked again", async () => {
      const { user } = renderApp();
      await user.click(tagOnCard(MULE, "zfizzy"));
      await user.click(tagOnCard(MULE, "zfizzy"));
      expect(foundCount()).toBe(customs.length + DRINKS.length);
      expect(screen.queryByRole("button", { name: "Remove the #zfizzy filter" })).toBeNull();
    });

    it("turns the filter off with the chip", async () => {
      const { user } = renderApp();
      await user.click(tagOnCard(MULE, "zfizzy"));
      await user.click(screen.getByRole("button", { name: "Remove the #zfizzy filter" }));
      expect(foundCount()).toBe(customs.length + DRINKS.length);
    });

    it("switches to another tag", async () => {
      const { user } = renderApp();
      await user.click(tagOnCard(MULE, "zfizzy"));
      await user.click(tagOnCard(FIZZ, "ztart"));
      expect(cardNames()).toEqual([FIZZ, MARTINI, PUNCH]);
      expect(screen.queryByRole("button", { name: "Remove the #zfizzy filter" })).toBeNull();
    });

    it("works from inside the recipe window, which closes", async () => {
      const { user } = renderApp();
      const modal = await openRecipe(user, MARTINI);
      await user.click(within(modal.closest("div.fixed") as HTMLElement).getByRole("button", { name: "#zstirred" }));

      expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
      expect(cardNames()).toEqual([MARTINI]);
      expect(screen.getByRole("button", { name: "Remove the #zstirred filter" })).toBeTruthy();
    });
  });
});

describe("clearing filters", () => {
  it("is not offered when no filter is active", () => {
    renderApp();
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  it("resets search, category, strength, favorites and tag in one click", async () => {
    const { user } = renderApp();
    await user.click(favoriteHeart(FIZZ));
    await user.type(searchBox(), "zorblat");
    await user.click(filterPill("Spirit", "Gin"));
    await user.click(filterPill("Strength", "Light"));
    await user.click(tagOnCard(FIZZ, "zfizzy"));
    await user.click(favoritesPill());
    expect(cardNames()).toEqual([FIZZ]);

    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(searchBox().value).toBe("");
    expect(foundCount()).toBe(customs.length + DRINKS.length);
    expect(screen.queryByRole("button", { name: "Remove the #zfizzy filter" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
    expect(favoritesPill().textContent).toContain("(1)"); // the favorite itself is kept, only the view is reset
    expect(filterPill("Spirit", "All").getAttribute("aria-pressed") ?? "true").not.toBe("false");
  });

  it("can be used from the empty-results message", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "qqqqqq");
    await user.click(screen.getAllByRole("button", { name: "Clear filters" }).slice(-1)[0]);
    expect(foundCount()).toBe(customs.length + DRINKS.length);
  });
});

describe("sorting filtered results", () => {
  it("keeps the stored order by default (your recipes first)", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "zorblat");
    expect(cardNames()).toEqual([FIZZ, MARTINI, PUNCH, MULE]);
  });

  it("sorts only the recipes that are left", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "zorblat");

    await user.selectOptions(sortSelect(), "name-desc");
    expect(cardNames()).toEqual([PUNCH, MULE, MARTINI, FIZZ].sort((a, b) => b.localeCompare(a)));

    await user.selectOptions(sortSelect(), "strength-asc");
    expect(cardNames()).toEqual([MULE, FIZZ, PUNCH, MARTINI]); // Non-Alcoholic, Light, Medium, Strong

    await user.selectOptions(sortSelect(), "strength-desc");
    expect(cardNames()).toEqual([MARTINI, PUNCH, FIZZ, MULE]);
  });

  it("keeps the chosen sort when the filters change", async () => {
    const { user } = renderApp();
    await user.selectOptions(sortSelect(), "name-asc");
    await user.type(searchBox(), "zorblat");
    expect(cardNames()).toEqual([FIZZ, MARTINI, PUNCH, MULE].sort((a, b) => a.localeCompare(b)));

    await user.click(filterPill("Spirit", "Gin"));
    expect(cardNames()).toEqual([FIZZ, MARTINI]);
    expect(sortSelect().value).toBe("name-asc");
  });
});

describe("Surprise Me", () => {
  it("picks from the recipes that match the filters", async () => {
    const { user } = renderApp();
    await user.type(searchBox(), "zorblat");
    await user.click(filterPill("Spirit", "Rum"));
    await user.click(screen.getByRole("button", { name: /Surprise Me/ }));
    expect(recipeModal(PUNCH)).toBeTruthy();
  });

  it("picks from everything when the filters match nothing", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // the first recipe in the whole book
    const { user } = renderApp();
    await user.type(searchBox(), "qqqqqq");
    await user.click(screen.getByRole("button", { name: /Surprise Me/ }));
    expect(recipeModal(FIZZ)).toBeTruthy();
  });
});
