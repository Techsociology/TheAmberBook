import { describe, expect, it } from "vitest";
import { DRINKS } from "../../src/data/drinks";
import { CATEGORIES, DIFFICULTIES, GLASSES, STRENGTHS } from "../../src/constants";
import { normalizeName } from "../../src/names";
import { parseNumber, scaleAmount } from "../../src/scale";

// A quantity at the start of an amount: "2", "3/4", "1 1/2", "0.5".
const LEADING_NUMBER = /^(\d+ \d+\/\d+|\d+\/\d+|\d*\.?\d+)/;
// What an amount may look like: a word the app understands, or a number (or range) followed by a unit.
const AMOUNT = /^(?:Top|Pinch|(?:\d+ \d+\/\d+|\d+\/\d+|\d*\.?\d+)(?:\s*[-–]\s*(?:\d+ \d+\/\d+|\d+\/\d+|\d*\.?\d+))?(?:\s+\S.*)?)$/;

describe("built-in recipe database", () => {
  it("has unique kebab-case ids", () => {
    const ids = DRINKS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("never uses an id that looks like one the app gives to the user's own recipes", () => {
    for (const d of DRINKS) expect(d.id.startsWith("custom-")).toBe(false);
  });

  it("has unique names (after normalizing)", () => {
    const names = DRINKS.map((d) => normalizeName(d.name));
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(DRINKS.map((d) => [d.id, d] as const))("%s is a complete, valid recipe", (_id, d) => {
    expect(d.name.trim()).not.toBe("");
    expect(CATEGORIES).toContain(d.category);
    expect(GLASSES).toContain(d.glass);
    expect(STRENGTHS).toContain(d.strength);
    expect(DIFFICULTIES).toContain(d.difficulty);
    expect(d.description.trim()).not.toBe("");
    expect(d.tags.length).toBeGreaterThan(0);
    expect(d.ingredients.length).toBeGreaterThan(0);
    expect(d.method.length).toBeGreaterThan(0);
    for (const i of d.ingredients) expect(i.item.trim()).not.toBe("");
    for (const step of d.method) expect(step.trim()).not.toBe("");
    for (const tag of d.tags) expect(tag).toBe(tag.trim().toLowerCase()); // tag filters compare exact text
    expect(d.custom).toBeUndefined(); // only the user's recipes can be edited or deleted
  });

  it("marks mocktails as non-alcoholic (and only mocktails)", () => {
    for (const d of DRINKS) {
      expect(d.category === "Mocktail", d.id).toBe(d.strength === "Non-Alcoholic");
    }
  });

  it("writes every ingredient amount in a form the scaler understands", () => {
    for (const d of DRINKS) for (const i of d.ingredients) expect(i.amount, `${d.id}: ${i.item}`).toMatch(AMOUNT);
  });

  it("scales every ingredient amount to the right size", () => {
    for (const d of DRINKS)
      for (const i of d.ingredients)
        for (const n of [2, 4, 8]) {
          const scaled = scaleAmount(i.amount, n);
          const before = LEADING_NUMBER.exec(i.amount);
          if (!before) {
            expect(scaled, `${d.id}: ${i.amount}`).toBe(i.amount); // "Top", "Pinch"
            continue;
          }
          const after = LEADING_NUMBER.exec(scaled);
          expect(after, `${d.id}: "${i.amount}" x${n} -> "${scaled}"`).not.toBeNull();
          expect(parseNumber(after![1]), `${d.id}: "${i.amount}" x${n} -> "${scaled}"`).toBeCloseTo(parseNumber(before[1]) * n, 1);
          expect(scaled).not.toMatch(/NaN|Infinity/);
        }
  });
});
