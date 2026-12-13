import { describe, expect, it } from "vitest";
import { asBoolean, asDrinks, asNotes, asStringList, asUpdateState } from "../../src/storage";
import { makeDrink } from "../helpers";

describe("asDrinks", () => {
  it("accepts a list of valid recipes as they are", () => {
    const drinks = [makeDrink({ id: "a" }), makeDrink({ id: "b", garnish: undefined })];
    const checked = asDrinks(drinks);
    expect(checked?.clean).toBe(true);
    expect(checked?.value).toEqual(drinks);
  });

  it("accepts an empty list", () => {
    expect(asDrinks([])).toEqual({ value: [], clean: true });
  });

  it.each([null, undefined, {}, "text", 5, true])("rejects %j (not a list)", (raw) => {
    expect(asDrinks(raw)).toBeNull();
  });

  it("drops invalid entries and says the data was not clean", () => {
    const good = makeDrink({ id: "a" });
    const checked = asDrinks([good, null, 5, { id: "x" }, makeDrink({ id: "b", glass: "bucket" as never })]);
    expect(checked?.value).toEqual([good]);
    expect(checked?.clean).toBe(false);
  });

  it("keeps only the first of repeated ids", () => {
    const checked = asDrinks([makeDrink({ id: "a", name: "First" }), makeDrink({ id: "a", name: "Second" })]);
    expect(checked?.value.map((d) => d.name)).toEqual(["First"]);
    expect(checked?.clean).toBe(false);
  });

  it("does not judge the content of a recipe", () => {
    const odd = makeDrink({ id: "odd", name: "M", description: "", tags: [], method: [], ingredients: [], garnish: undefined });
    expect(asDrinks([odd])?.value).toEqual([odd]);
  });

  it("marks stored recipes as the user's own", () => {
    expect(asDrinks([{ ...makeDrink(), custom: false }])?.value[0].custom).toBe(true);
  });
});

describe("asStringList", () => {
  it("accepts a list of text", () => {
    expect(asStringList(["a", "b"])).toEqual({ value: ["a", "b"], clean: true });
    expect(asStringList([])).toEqual({ value: [], clean: true });
  });

  it.each([null, {}, "a", 5])("rejects %j", (raw) => {
    expect(asStringList(raw)).toBeNull();
  });

  it("drops what is not text", () => {
    expect(asStringList(["a", 1, null, "b"])).toEqual({ value: ["a", "b"], clean: false });
  });
});

describe("asNotes", () => {
  it("accepts an object of text", () => {
    expect(asNotes({ a: "x", b: "y" })).toEqual({ value: { a: "x", b: "y" }, clean: true });
    expect(asNotes({})).toEqual({ value: {}, clean: true });
  });

  it.each([null, [], ["a"], "a", 5])("rejects %j", (raw) => {
    expect(asNotes(raw)).toBeNull();
  });

  it("drops entries whose value is not text", () => {
    expect(asNotes({ a: "x", b: 5, c: null, d: {} })).toEqual({ value: { a: "x" }, clean: false });
  });
});

describe("asBoolean", () => {
  it.each([true, false])("accepts %j", (raw) => {
    expect(asBoolean(raw)).toEqual({ value: raw, clean: true });
  });

  it.each([null, undefined, "true", 1, 0, {}, []])("rejects %j", (raw) => {
    expect(asBoolean(raw)).toBeNull();
  });
});

describe("asUpdateState", () => {
  it("accepts a saved state", () => {
    const state = { checkedAt: 1700000000000, latest: "1.2.3", notified: "1.2.3" };
    expect(asUpdateState(state)).toEqual({ value: state, clean: true });
  });

  it("accepts a state that has not seen any release yet", () => {
    const state = { checkedAt: 0, latest: null, notified: "" };
    expect(asUpdateState(state)?.value).toEqual(state);
  });

  it.each([
    ["not an object", "text"],
    ["null", null],
    ["a list", []],
    ["no time", { latest: null, notified: "" }],
    ["a time that is not a number", { checkedAt: "now", latest: null, notified: "" }],
    ["an infinite time", { checkedAt: Infinity, latest: null, notified: "" }],
    ["a latest that is not a version", { checkedAt: 1, latest: "nightly", notified: "" }],
    ["a latest that is a number", { checkedAt: 1, latest: 5, notified: "" }],
    ["a notified that is not text", { checkedAt: 1, latest: null, notified: 7 }],
  ])("rejects %s", (_name, raw) => {
    expect(asUpdateState(raw)).toBeNull();
  });
});
