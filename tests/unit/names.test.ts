import { describe, expect, it } from "vitest";
import { normalizeName } from "../../src/names";

describe("normalizeName", () => {
  it("treats accents, case, punctuation and spacing as the same name", () => {
    const a = normalizeName("Piña Colada");
    expect(normalizeName("pina colada")).toBe(a);
    expect(normalizeName("PIÑA  COLADA")).toBe(a);
    expect(normalizeName("Pina  Colada!")).toBe(a);
    expect(normalizeName("  Piña-Colada ")).toBe(a);
  });

  it("keeps different names different", () => {
    expect(normalizeName("Pina Colada")).not.toBe(normalizeName("Pina Coladas"));
  });

  it("keeps digits and non-Latin letters", () => {
    expect(normalizeName("Drink #2")).toBe("drink 2");
    expect(normalizeName("مارگریتا")).toBe("مارگریتا");
  });

  it("returns an empty string for punctuation only", () => {
    expect(normalizeName("  !!! ")).toBe("");
    expect(normalizeName("")).toBe("");
  });
});
