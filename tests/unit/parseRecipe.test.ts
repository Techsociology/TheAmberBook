import { describe, expect, it } from "vitest";
import { parseIngredientLine, parseRecipeText } from "../../src/parseRecipe";

describe("parseIngredientLine", () => {
  it.each([
    ["2 oz Gin", { amount: "2 oz", item: "Gin" }],
    ["1 1/2 oz gin", { amount: "1 1/2 oz", item: "gin" }],
    ["1½ oz Rye", { amount: "1 1/2 oz", item: "Rye" }],
    ["¾ oz lime juice", { amount: "3/4 oz", item: "lime juice" }],
    ["2-3 dashes bitters", { amount: "2-3 dashes", item: "bitters" }],
    ["2 - 3 dashes bitters", { amount: "2 - 3 dashes", item: "bitters" }],
    ["30 ml vodka", { amount: "30 ml", item: "vodka" }],
    ["Gin - 2 oz", { amount: "2 oz", item: "Gin" }],
    ["Gin: 2 oz", { amount: "2 oz", item: "Gin" }],
    ["Gin (2 oz)", { amount: "2 oz", item: "Gin" }],
    ["a splash of soda", { amount: "1 splash", item: "soda" }],
    ["a dash of bitters", { amount: "1 dash", item: "bitters" }],
    ["Top soda water", { amount: "Top", item: "soda water" }],
    ["Handful mint", { amount: "Handful", item: "mint" }],
    ["2 cherries", { amount: "2", item: "cherries" }],
  ])("parses %j", (line, expected) => {
    expect(parseIngredientLine(line)).toEqual(expected);
  });

  it("keeps a bare item with an empty amount", () => {
    expect(parseIngredientLine("Mint")).toEqual({ amount: "", item: "Mint" });
  });
});

describe("parseRecipeText", () => {
  it("reads a fully labelled recipe", () => {
    const r = parseRecipeText(
      [
        "Negroni",
        "Category: Gin",
        "Strength: Strong",
        "Difficulty: Easy",
        "Glass: rocks",
        "A bitter Italian classic.",
        "Ingredients:",
        "1 oz Gin",
        "1 oz Campari",
        "1 oz Sweet vermouth",
        "Garnish: Orange peel",
        "Method:",
        "1. Stir with ice.",
        "2. Strain over a large cube.",
      ].join("\n"),
    );
    expect(r).toEqual({
      name: "Negroni",
      category: "Gin",
      strength: "Strong",
      difficulty: "Easy",
      glass: "rocks",
      description: "A bitter Italian classic.",
      garnish: "Orange peel",
      ingredients: [
        { amount: "1 oz", item: "Gin" },
        { amount: "1 oz", item: "Campari" },
        { amount: "1 oz", item: "Sweet vermouth" },
      ],
      method: ["Stir with ice.", "Strain over a large cube."],
    });
  });

  describe("name", () => {
    it("strips markdown, emoji and a 'Recipe:' prefix", () => {
      expect(parseRecipeText("## 🍹 Recipe: Daiquiri\nIngredients:\n2 oz rum").name).toBe("Daiquiri");
    });

    it("is capped at 80 characters", () => {
      expect(parseRecipeText("A".repeat(200) + "\nIngredients:\n2 oz gin").name).toHaveLength(80);
    });
  });

  it("handles Windows line endings", () => {
    const r = parseRecipeText("Daiquiri\r\nIngredients:\r\n2 oz rum\r\nMethod:\r\nShake.");
    expect(r.ingredients).toEqual([{ amount: "2 oz", item: "rum" }]);
    expect(r.method).toEqual(["Shake."]);
  });

  describe("section headers", () => {
    it.each(["Ingredients:", "Ingredient", "You'll need:", "What you need"])("accepts %j for the ingredient list", (header) => {
      expect(parseRecipeText(`Test\n${header}\n2 oz gin`).ingredients).toEqual([{ amount: "2 oz", item: "gin" }]);
    });

    it.each(["Method:", "Instructions:", "Directions", "Preparation:", "Steps:", "How to make it:"])("accepts %j for the steps", (header) => {
      expect(parseRecipeText(`Test\nIngredients:\n2 oz gin\n${header}\nShake well.`).method).toEqual(["Shake well."]);
    });

    it("accepts text written on the same line as the header", () => {
      expect(parseRecipeText("Test\nIngredients: 2 oz gin").ingredients).toEqual([{ amount: "2 oz", item: "gin" }]);
    });
  });

  describe("details", () => {
    it("reads a 'Category · Strength · Difficulty' line", () => {
      const r = parseRecipeText("Manhattan\nWhiskey · Strong · Easy\nIngredients:\n2 oz rye");
      expect(r).toMatchObject({ category: "Whiskey", strength: "Strong", difficulty: "Easy" });
    });

    it("reads 'Garnish with ...'", () => {
      expect(parseRecipeText("T\nGarnish with a lime wheel\nIngredients:\n2 oz gin").garnish).toBe("a lime wheel");
    });

    it("finds the glass in a 'Glass:' line", () => {
      expect(parseRecipeText("T\nGlass: Highball glass\nIngredients:\n2 oz gin").glass).toBe("highball");
    });

    it("ignores 'Scaled for' and 'Serves' lines (copied from the app's own export)", () => {
      const r = parseRecipeText("Mojito\nScaled for 4 drinks\nServes 4\nIngredients:\n8 oz white rum");
      expect(r.description).toBeUndefined();
      expect(r.ingredients).toHaveLength(1);
    });

    it("strips bullets and markdown from list lines", () => {
      const r = parseRecipeText("T\nIngredients:\n- 2 oz gin\n* 1 oz lime\n• 1 oz syrup");
      expect(r.ingredients.map((i) => i.item)).toEqual(["gin", "lime", "syrup"]);
    });
  });

  describe("guessing what is missing", () => {
    it("guesses the spirit from the ingredients when no category is given", () => {
      expect(parseRecipeText("Test\nIngredients:\n2 oz London dry gin\n1 oz lime").category).toBe("Gin");
      expect(parseRecipeText("Test\nIngredients:\n2 oz bourbon\n1 oz lemon").category).toBe("Whiskey");
      expect(parseRecipeText("Test\nIngredients:\n2 oz mezcal").category).toBe("Tequila");
    });

    it("keeps an explicit category over the guess", () => {
      expect(parseRecipeText("Test\nCategory: Rum\nIngredients:\n2 oz gin").category).toBe("Rum");
    });

    it("guesses the spirit when the category given is not one the app knows", () => {
      expect(parseRecipeText("Test\nCategory: Absinthe\nIngredients:\n2 oz gin").category).toBe("Gin");
    });

    it("leaves the category empty when nothing points to one", () => {
      expect(parseRecipeText("Test\nIngredients:\n1 oz lime juice").category).toBeUndefined();
    });

    it("guesses the glass from the method", () => {
      const r = parseRecipeText("Test\nIngredients:\n2 oz gin\nMethod:\n1. Shake.\n2. Strain into a chilled coupe.");
      expect(r.glass).toBe("coupe");
    });
  });

  describe("method steps", () => {
    it("sorts lines without any headers", () => {
      const r = parseRecipeText("Gimlet\n2 oz gin\n3/4 oz lime juice\n1. Shake with ice.\n2. Strain into a coupe.");
      expect(r.name).toBe("Gimlet");
      expect(r.ingredients.map((i) => i.item)).toEqual(["gin", "lime juice"]);
      expect(r.method).toEqual(["Shake with ice.", "Strain into a coupe."]);
    });

    it("splits a single method paragraph into sentences", () => {
      const r = parseRecipeText("Test\nIngredients:\n2 oz gin\nMethod:\nShake with ice for ten seconds. Strain into a glass. Serve cold.");
      expect(r.method).toEqual(["Shake with ice for ten seconds.", "Strain into a glass.", "Serve cold."]);
    });

    it("joins a numbered step that wraps onto the next line", () => {
      const r = parseRecipeText("Test\nIngredients:\n2 oz gin\nMethod:\n1. Shake with ice and a lot of\nenergy.\n2. Strain.");
      expect(r.method).toEqual(["Shake with ice and a lot of energy.", "Strain."]);
    });

    it("finds the steps after the ingredients when there is no Method header", () => {
      const r = parseRecipeText("Test\nIngredients:\n2 oz gin\n1 oz lime\nShake everything with plenty of ice and strain it.");
      expect(r.ingredients).toHaveLength(2);
      expect(r.method).toEqual(["Shake everything with plenty of ice and strain it."]);
    });
  });

  describe("bad input", () => {
    it("returns empty lists for empty input", () => {
      expect(parseRecipeText("")).toEqual({ ingredients: [], method: [] });
      expect(parseRecipeText("  \n \r\n ")).toEqual({ ingredients: [], method: [] });
    });

    it.each(["::::", "💥💥💥", "1/0", "Ingredients:", "Method:", "\n\n\nGin\n\n\n", "x".repeat(20000)])("does not throw on %#", (input) => {
      expect(() => parseRecipeText(input)).not.toThrow();
    });

    it("always returns clean lists, whatever the text", () => {
      // A tiny deterministic generator, so a failure is reproducible.
      let seed = 12345;
      const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
      const pieces = ["2 oz", "gin", "\n", "Ingredients:", "Method:", "1.", "½", "-", "(", ")", "Garnish:", "·", "Strong", "Rum", " ", "a splash of", "Top", "!", "3/4"];
      for (let n = 0; n < 300; n++) {
        const text = Array.from({ length: 1 + (next() % 25) }, () => pieces[next() % pieces.length]).join(next() % 2 ? " " : "");
        const r = parseRecipeText(text);
        for (const i of r.ingredients) expect(i.item.trim()).not.toBe("");
        for (const step of r.method) expect(step.trim()).not.toBe("");
      }
    });
  });
});
