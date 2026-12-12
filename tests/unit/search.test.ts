import { describe, expect, it } from "vitest";
import { matchesSearch, parseSearch } from "../../src/search";
import { makeDrink } from "../helpers";

const stormy = makeDrink({
  id: "x",
  name: "Dark 'n' Stormy",
  category: "Rum",
  glass: "highball",
  tags: ["spicy", "ginger", "new orleans"],
  ingredients: [
    { amount: "2 oz", item: "Dark rum" },
    { amount: "4 oz", item: "Ginger beer" },
    { amount: "0.5 oz", item: "Crème de cassis" },
    { amount: "1", item: "7up" },
  ],
});

const matches = (query: string) => matchesSearch(stormy, parseSearch(query));

describe("parseSearch", () => {
  it("splits on commas, spaces and hyphens, and lowercases", () => {
    expect(parseSearch("Gin, LIME")).toEqual(["gin", "lime"]);
    expect(parseSearch("  old-fashioned ")).toEqual(["old", "fashioned"]);
  });

  it("strips accents", () => {
    expect(parseSearch("Crème")).toEqual(["creme"]);
  });

  it("keeps digits and splits on apostrophes", () => {
    expect(parseSearch("7up")).toEqual(["7up"]);
    expect(parseSearch("Dark 'n' Stormy")).toEqual(["dark", "n", "stormy"]);
  });

  it("returns nothing for blank input", () => {
    expect(parseSearch("   ,, ")).toEqual([]);
    expect(parseSearch("")).toEqual([]);
  });
});

describe("matchesSearch", () => {
  it("matches everything when there are no terms", () => {
    expect(matchesSearch(stormy, [])).toBe(true);
  });

  it("matches by name, tag and ingredient", () => {
    expect(matches("storm")).toBe(true); // name
    expect(matches("spic")).toBe(true); // tag
    expect(matches("rum")).toBe(true); // ingredient
  });

  it("matches words inside a multi-word tag", () => {
    expect(matches("orleans")).toBe(true);
    expect(matches("new orleans")).toBe(true);
  });

  it("requires every term, in any order", () => {
    expect(matches("ginger rum")).toBe(true);
    expect(matches("rum ginger")).toBe(true);
    expect(matches("ginger vodka")).toBe(false);
  });

  it("matches word prefixes only, not substrings", () => {
    expect(matches("inger")).toBe(false);
    expect(matches("gin")).toBe(true); // "ginger" starts with "gin"
  });

  it("finds accented words from unaccented input and the reverse", () => {
    expect(matches("creme")).toBe(true);
    expect(matches("Crème")).toBe(true);
  });

  it("does not search the description, category or glass", () => {
    const d = makeDrink({ description: "Unicorn", category: "Vodka", glass: "flute", tags: [], name: "X", ingredients: [] });
    expect(matchesSearch(d, parseSearch("unicorn"))).toBe(false);
    expect(matchesSearch(d, parseSearch("vodka"))).toBe(false);
    expect(matchesSearch(d, parseSearch("flute"))).toBe(false);
  });
});
