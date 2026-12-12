import { describe, expect, it } from "vitest";
import { recipeToText } from "../../src/recipeText";
import { parseRecipeText } from "../../src/parseRecipe";
import { scaleAmount } from "../../src/scale";
import { DRINKS } from "../../src/data/drinks";
import { makeDrink } from "../helpers";

const drink = makeDrink({
  name: "Test Sour",
  category: "Whiskey",
  strength: "Strong",
  difficulty: "Intermediate",
  description: "  Tart and bold.  ",
  ingredients: [
    { amount: "2 oz", item: "Bourbon" },
    { amount: "1 dash", item: "Bitters" },
  ],
  garnish: "Cherry",
  method: ["Shake.", "Strain."],
});

const identity = (a: string) => a;

describe("recipeToText", () => {
  it("lays out the whole recipe", () => {
    expect(recipeToText(drink, 1, identity)).toBe(
      [
        "🍹 Test Sour",
        "Whiskey · Strong · Intermediate",
        "",
        "Tart and bold.",
        "",
        "Ingredients:",
        "• 2 oz Bourbon",
        "• 1 dash Bitters",
        "",
        "Garnish: Cherry",
        "",
        "Method:",
        "1. Shake.",
        "2. Strain.",
      ].join("\n"),
    );
  });

  it("applies the scale function and mentions the serving count", () => {
    const text = recipeToText(drink, 4, (a) => scaleAmount(a, 4));
    expect(text).toContain("Scaled for 4 drinks");
    expect(text).toContain("• 8 oz Bourbon");
    expect(text).toContain("• 4 dashes Bitters");
  });

  it("does not mention scaling for a single serving", () => {
    expect(recipeToText(drink, 1, identity)).not.toContain("Scaled for");
  });

  it("omits garnish and description when there are none", () => {
    const text = recipeToText({ ...drink, garnish: undefined, description: "   " }, 1, identity);
    expect(text).not.toContain("Garnish:");
    expect(text).not.toContain("Tart");
  });

  it("can be pasted back into the app: every built-in recipe survives a round trip through the parser", () => {
    for (const d of DRINKS) {
      const parsed = parseRecipeText(recipeToText(d, 1, identity));
      expect(parsed, d.id).toMatchObject({
        name: d.name,
        category: d.category,
        strength: d.strength,
        difficulty: d.difficulty,
        description: d.description,
        garnish: d.garnish,
        ingredients: d.ingredients,
        method: d.method,
      });
    }
  });
});
