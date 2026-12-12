import { describe, expect, it } from "vitest";
import { createBackup, readBackup } from "../../src/backup";
import { NOTE_MAX_LENGTH } from "../../src/constants";
import { makeDrink } from "../helpers";

const valid = makeDrink;

const fileOf = (content: unknown, name = "backup.json") =>
  new File([typeof content === "string" ? content : JSON.stringify(content)], name, { type: "application/json" });

/** Reads a backup and fails the test if it was rejected. */
async function readOk(content: unknown, existing: string[] = []) {
  const r = await readBackup(fileOf(content), new Set(existing));
  if (!r.ok) throw new Error(`expected the backup to be accepted, got: ${r.error}`);
  return r;
}

describe("createBackup", () => {
  it("writes the format, version, drinks, favorites and notes", () => {
    const data = JSON.parse(createBackup([valid()], ["negroni"], { "custom-1": "less sugar" }));
    expect(data.format).toBe("amber-book-recipes");
    expect(data.version).toBe(3);
    expect(data.drinks).toEqual([valid()]);
    expect(data.favorites).toEqual(["negroni"]);
    expect(data.notes).toEqual({ "custom-1": "less sugar" });
    expect(data.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(Date.parse(data.exportedAt)).not.toBeNaN();
  });

  it("works with nothing in it", () => {
    const data = JSON.parse(createBackup([], [], {}));
    expect(data).toMatchObject({ drinks: [], favorites: [], notes: {} });
  });
});

describe("readBackup: rejecting files", () => {
  it("rejects files that are not JSON", async () => {
    expect(await readBackup(fileOf("not json"), new Set())).toEqual({ ok: false, error: "That file isn't valid JSON." });
  });

  it.each([
    ["an object without drinks", { hello: "world" }],
    ["drinks that are not a list", { drinks: "nope" }],
    ["JSON null", "null"],
    ["a JSON number", "5"],
    ["a JSON string", '"text"'],
  ])("rejects %s as 'not a backup'", async (_label, content) => {
    expect(await readBackup(fileOf(content), new Set())).toEqual({
      ok: false,
      error: "That file doesn't look like an Amber Book recipe backup.",
    });
  });

  it("rejects files over 5 MB before reading them", async () => {
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.json");
    expect(await readBackup(big, new Set())).toEqual({ ok: false, error: "That file is too large to be a recipe backup." });
  });

  it("accepts a file of exactly 5 MB (it fails later, as invalid JSON)", async () => {
    const edge = new File([new Uint8Array(5 * 1024 * 1024)], "edge.json");
    expect(await readBackup(edge, new Set())).toEqual({ ok: false, error: "That file isn't valid JSON." });
  });
});

describe("readBackup: reading recipes", () => {
  it("round-trips its own export", async () => {
    const withoutGarnish = valid({ id: "custom-2", name: "No Garnish", garnish: undefined });
    const text = createBackup([valid(), withoutGarnish], ["negroni"], { "custom-1": "note" });
    const r = await readOk(text);
    expect(r).toMatchObject({ duplicates: 0, invalid: 0, favorites: ["negroni"], notes: { "custom-1": "note" } });
    expect(r.added).toEqual([valid(), withoutGarnish]);
  });

  it("accepts a bare array of drinks (oldest format)", async () => {
    const r = await readOk([valid()]);
    expect(r.added).toHaveLength(1);
    expect(r.favorites).toEqual([]);
    expect(r.notes).toEqual({});
  });

  it("accepts a file with only drinks (version 1)", async () => {
    const r = await readOk({ drinks: [valid()] });
    expect(r).toMatchObject({ favorites: [], notes: {} });
    expect(r.added).toHaveLength(1);
  });

  it("accepts an empty list of drinks", async () => {
    expect(await readOk({ drinks: [] })).toMatchObject({ added: [], duplicates: 0, invalid: 0 });
  });

  describe("duplicates", () => {
    it("skips drinks whose id already exists, without overwriting", async () => {
      const r = await readOk({ drinks: [valid({ name: "Changed" }), valid({ id: "custom-2" })] }, ["custom-1"]);
      expect(r.added.map((d) => d.id)).toEqual(["custom-2"]);
      expect(r.duplicates).toBe(1);
    });

    it("skips duplicates inside the file itself and keeps the first", async () => {
      const r = await readOk({ drinks: [valid({ name: "First" }), valid({ name: "Second" })] });
      expect(r.added.map((d) => d.name)).toEqual(["First"]);
      expect(r.duplicates).toBe(1);
    });
  });

  describe("invalid recipes", () => {
    it.each([
      ["missing name", { name: "  " }],
      ["missing id", { id: "" }],
      ["id that is not text", { id: 7 }],
      ["unknown category", { category: "Absinthe" }],
      ["unknown glass", { glass: "bucket" }],
      ["unknown strength", { strength: "Extreme" }],
      ["unknown difficulty", { difficulty: "Impossible" }],
      ["tags not strings", { tags: [1, 2] }],
      ["tags not a list", { tags: "a, b" }],
      ["description not text", { description: null }],
      ["ingredient without item", { ingredients: [{ amount: "1 oz" }] }],
      ["ingredient without amount", { ingredients: [{ item: "Gin" }] }],
      ["ingredient that is null", { ingredients: [null] }],
      ["ingredients not a list", { ingredients: "gin" }],
      ["method not an array", { method: "Shake." }],
      ["garnish not a string", { garnish: 5 }],
    ])("counts a drink with %s as invalid", async (_label, bad) => {
      const r = await readOk({ drinks: [{ ...valid(), ...bad }] });
      expect(r.invalid).toBe(1);
      expect(r.added).toHaveLength(0);
    });

    it.each([null, "text", 5, []])("counts the entry %j as invalid", async (entry) => {
      const r = await readOk({ drinks: [entry] });
      expect(r).toMatchObject({ invalid: 1, added: [] });
    });

    it("imports the valid recipes and counts the broken ones", async () => {
      const r = await readOk({ drinks: [valid({ id: "a" }), { nonsense: true }, valid({ id: "b" }), valid({ id: "c", glass: "bucket" as never })] });
      expect(r.added.map((d) => d.id)).toEqual(["a", "b"]);
      expect(r.invalid).toBe(2);
    });
  });

  describe("cleaning", () => {
    it("drops unknown fields and always marks imports as custom", async () => {
      const r = await readOk({ drinks: [{ ...valid({ custom: false }), evil: "<script>", ingredients: [{ amount: "1 oz", item: "Gin", extra: 1 }] }] });
      expect(r.added[0]).not.toHaveProperty("evil");
      expect(r.added[0].ingredients[0]).toEqual({ amount: "1 oz", item: "Gin" });
      expect(r.added[0].custom).toBe(true);
    });

    it("drops an empty garnish", async () => {
      const r = await readOk({ drinks: [valid({ garnish: "" })] });
      expect(r.added[0]).not.toHaveProperty("garnish");
    });
  });
});

describe("readBackup: favorites and notes", () => {
  it("de-duplicates favorites and cleans notes", async () => {
    const r = await readOk({
      drinks: [],
      favorites: ["a", "a", "b"],
      notes: { a: "keep", b: "   ", c: 5, d: "x".repeat(NOTE_MAX_LENGTH + 50) },
    });
    expect(r.favorites).toEqual(["a", "b"]);
    expect(Object.keys(r.notes).sort()).toEqual(["a", "d"]);
    expect(r.notes.d).toHaveLength(NOTE_MAX_LENGTH);
  });

  it("keeps a note of exactly the maximum length untouched", async () => {
    const text = "y".repeat(NOTE_MAX_LENGTH);
    expect((await readOk({ drinks: [], notes: { a: text } })).notes.a).toBe(text);
  });

  it.each([
    ["favorites that are not a list", { favorites: "nope" }],
    ["favorites with non-text ids", { favorites: [1, 2] }],
    ["notes as a list", { notes: ["x"] }],
    ["notes as text", { notes: "x" }],
    ["notes as null", { notes: null }],
  ])("ignores %s instead of failing", async (_label, extra) => {
    const r = await readOk({ drinks: [], ...extra });
    expect(r).toMatchObject({ favorites: [], notes: {} });
  });
});
