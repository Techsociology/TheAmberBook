import { describe, expect, it } from "vitest";
import { formatNumber, parseNumber, scaleAmount } from "../../src/scale";

describe("parseNumber", () => {
  it.each([
    ["2", 2],
    ["0.5", 0.5],
    [".5", 0.5],
    ["3/4", 0.75],
    ["1 1/2", 1.5],
    ["2 1/4", 2.25],
  ])("parses %s", (text, expected) => {
    expect(parseNumber(text)).toBeCloseTo(expected);
  });
});

describe("formatNumber", () => {
  it.each([
    [1.5, "1 1/2"],
    [0.75, "3/4"],
    [0.25, "1/4"],
    [2, "2"],
    [10, "10"],
    [0, "0"],
    [2.25, "2 1/4"],
    [10.5, "10 1/2"],
    [0.333, "0.33"], // not a quarter: falls back to 2 decimals
    [0.1 + 0.2, "0.3"], // floating point noise is not shown
    [20.1, "20.1"], // trailing zeros are trimmed
  ])("formats %s as %s", (n, expected) => {
    expect(formatNumber(n)).toBe(expected);
  });
});

describe("scaleAmount", () => {
  it("returns the amount untouched at x1", () => {
    expect(scaleAmount("1 1/2 oz", 1)).toBe("1 1/2 oz");
  });

  it("scales whole, fractional, decimal and mixed quantities", () => {
    expect(scaleAmount("2 oz", 4)).toBe("8 oz");
    expect(scaleAmount("3/4 oz", 2)).toBe("1 1/2 oz");
    expect(scaleAmount("1 1/2 oz", 2)).toBe("3 oz");
    expect(scaleAmount("0.5 oz", 8)).toBe("4 oz");
    expect(scaleAmount("1.5 oz", 2)).toBe("3 oz");
  });

  it("falls back to two decimals when the result is not a quarter", () => {
    expect(scaleAmount("1/3 oz", 2)).toBe("0.67 oz");
    expect(scaleAmount("1/3 oz", 3)).toBe("1 oz");
  });

  it("keeps the text after the quantity (the item-like unit)", () => {
    expect(scaleAmount("2 cherries", 2)).toBe("4 cherries");
    expect(scaleAmount("30 ml", 4)).toBe("120 ml");
  });

  describe("ranges", () => {
    it.each([
      ["2-3 dashes", "4-6 dashes"],
      ["1–2 tsp", "2–4 tsp"],
      ["2 - 3 dashes", "4 - 6 dashes"], // spaces around the dash used to break (only the first number was scaled)
      ["1 – 2 tsp", "2 – 4 tsp"],
      ["1/2-1 oz", "1-2 oz"],
    ])("scales both ends of %s", (amount, expected) => {
      expect(scaleAmount(amount, 2)).toBe(expected);
    });

    it("pluralizes by the largest end of the range", () => {
      expect(scaleAmount("1-2 sprig", 2)).toBe("2-4 sprigs");
    });

    it("does not pluralize while the largest end is still one or less", () => {
      expect(scaleAmount("1/4-1/2 cup", 2)).toBe("1/2-1 cup");
    });
  });

  describe("plural units", () => {
    it.each([
      ["1 splash", 2, "2 splashes"],
      ["1 dash", 4, "4 dashes"],
      ["1 pinch", 2, "2 pinches"],
      ["1 sprig", 2, "2 sprigs"],
      ["1 leaf", 2, "2 leaves"],
      ["1 cup", 2, "2 cups"],
      ["1 slice", 8, "8 slices"],
      ["1 bar spoon", 2, "2 bar spoons"],
      ["1 barspoon", 2, "2 barspoons"],
    ])("%s x%i -> %s", (amount, n, expected) => {
      expect(scaleAmount(amount, n)).toBe(expected);
    });

    it("does not pluralize when the result is still one or less", () => {
      expect(scaleAmount("1/4 cup", 2)).toBe("1/2 cup");
      expect(scaleAmount("1/2 cup", 2)).toBe("1 cup");
    });

    it("does not touch a unit that is already plural", () => {
      expect(scaleAmount("2 splashes", 2)).toBe("4 splashes");
    });

    it("never changes abbreviations", () => {
      expect(scaleAmount("1 oz", 8)).toBe("8 oz");
      expect(scaleAmount("1 tsp", 4)).toBe("4 tsp");
      expect(scaleAmount("1 ml", 2)).toBe("2 ml");
    });
  });

  it("leaves non-numeric amounts alone", () => {
    expect(scaleAmount("Pinch", 4)).toBe("Pinch");
    expect(scaleAmount("Top", 2)).toBe("Top");
    expect(scaleAmount("", 2)).toBe("");
  });

  it("scales a bare count", () => {
    expect(scaleAmount("1", 4)).toBe("4");
  });
});
