// @vitest-environment jsdom
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createBackup } from "../../src/backup";
import { DRINKS } from "../../src/data/drinks";
import type { Drink } from "../../src/types";
import { KEYS, captureDownloads, makeDrink, readStored, seedStorage } from "../helpers";
import { cardFor, cardNames, favoritesPill, foundCount, noticeText, openRecipe, renderApp, uploadBackup } from "../appHelpers";

const builtIn = DRINKS[0];
const mine = makeDrink({ id: "custom-mine", name: "Mine Already" });
const incoming = makeDrink({ id: "custom-new", name: "Incoming Sour" });
const incoming2 = makeDrink({ id: "custom-new-2", name: "Incoming Fizz" });

const exportButton = () => screen.getByRole("button", { name: "Export my recipes, favorites and notes" });
const stored = <T,>(key: string) => readStored<T>(key);
const waitForNotice = async (text: RegExp | string) => {
  await waitFor(() => expect(noticeText()).toMatch(text instanceof RegExp ? text : new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))));
};

describe("importing a backup", () => {
  it("restores the custom recipes", async () => {
    const { user } = renderApp();
    await uploadBackup(user, createBackup([incoming, incoming2], [], {}));
    await waitForNotice("Imported 2 recipes.");

    expect(cardNames()).toEqual(expect.arrayContaining(["Incoming Sour", "Incoming Fizz"]));
    expect(foundCount()).toBe(DRINKS.length + 2);
    expect(stored<Drink[]>(KEYS.drinks)?.map((d) => d.id).sort()).toEqual(["custom-new", "custom-new-2"]);
  });

  it("marks the imported recipes as the user's own, so they can be edited and deleted", async () => {
    const { user } = renderApp();
    await uploadBackup(user, createBackup([{ ...incoming, custom: false }], [], {}));
    await waitForNotice("Imported 1 recipe.");
    await openRecipe(user, "Incoming Sour");
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });

  it("shows imported recipes first", async () => {
    seedStorage({ drinks: [mine] });
    const { user } = renderApp();
    await uploadBackup(user, createBackup([incoming], [], {}));
    await waitForNotice("Imported 1 recipe.");
    expect(cardNames().slice(0, 2)).toEqual(["Incoming Sour", "Mine Already"]);
  });

  describe("existing recipes", () => {
    it("are never overwritten, and are reported", async () => {
      seedStorage({ drinks: [mine] });
      const { user } = renderApp();
      await uploadBackup(user, createBackup([{ ...mine, name: "Overwritten!" }, incoming], [], {}));
      await waitForNotice("Imported 1 recipe · 1 already in your book.");

      expect(cardNames()).toContain("Mine Already");
      expect(cardNames()).not.toContain("Overwritten!");
      expect(stored<Drink[]>(KEYS.drinks)?.find((d) => d.id === "custom-mine")?.name).toBe("Mine Already");
    });

    it("are not duplicated when the same backup is imported twice", async () => {
      const { user } = renderApp();
      const backup = createBackup([incoming], [], {});
      await uploadBackup(user, backup);
      await waitForNotice("Imported 1 recipe.");
      await uploadBackup(user, backup, "again.json");
      await waitForNotice("Imported 0 recipes · 1 already in your book.");
      expect(cardNames().filter((n) => n === "Incoming Sour")).toHaveLength(1);
      expect(stored<Drink[]>(KEYS.drinks)).toHaveLength(1);
    });

    it("cannot replace a built-in recipe", async () => {
      const { user } = renderApp();
      await uploadBackup(user, createBackup([{ ...incoming, id: builtIn.id, name: "Fake built-in" }], [], {}));
      await waitForNotice("1 already in your book");
      expect(cardNames()).not.toContain("Fake built-in");
      expect(foundCount()).toBe(DRINKS.length);
    });
  });

  describe("favorites", () => {
    it("are restored for built-in recipes and for imported ones", async () => {
      const { user } = renderApp();
      await uploadBackup(user, createBackup([incoming], [builtIn.id, "custom-new"], {}));
      await waitForNotice("Imported 1 recipe · 2 favorites restored.");

      expect(favoritesPill().textContent).toContain("(2)");
      expect(stored<string[]>(KEYS.favorites)?.sort()).toEqual([builtIn.id, "custom-new"].sort());
      expect(within(cardFor(builtIn.name)).getByRole("button", { name: "Remove from favorites" })).toBeTruthy();
    });

    it("are skipped for recipes the app does not know", async () => {
      const { user } = renderApp();
      await uploadBackup(user, createBackup([], ["ghost-recipe", builtIn.id], {}));
      await waitForNotice("1 favorite restored");
      expect(stored(KEYS.favorites)).toEqual([builtIn.id]);
    });

    it("are not added twice, and existing favorites stay", async () => {
      seedStorage({ favorites: [builtIn.id, DRINKS[1].id] });
      const { user } = renderApp();
      await uploadBackup(user, createBackup([], [builtIn.id, DRINKS[2].id], {}));
      await waitForNotice("1 favorite restored");
      expect(stored<string[]>(KEYS.favorites)?.sort()).toEqual([builtIn.id, DRINKS[1].id, DRINKS[2].id].sort());
    });
  });

  describe("notes", () => {
    it("are restored for known recipes", async () => {
      const { user } = renderApp();
      await uploadBackup(user, createBackup([incoming], [], { [builtIn.id]: "built-in note", "custom-new": "imported note" }));
      await waitForNotice("2 notes restored");
      expect(stored(KEYS.notes)).toEqual({ [builtIn.id]: "built-in note", "custom-new": "imported note" });

      await openRecipe(user, "Incoming Sour");
      expect((screen.getByLabelText("My notes for Incoming Sour") as HTMLTextAreaElement).value).toBe("imported note");
    });

    it("never overwrite a note the user already wrote", async () => {
      seedStorage({ drinks: [mine], notes: { "custom-mine": "my own note" } });
      const { user } = renderApp();
      await uploadBackup(user, createBackup([], [], { "custom-mine": "note from the file" }));
      await waitForNotice("1 note kept (you already had one)");
      expect(stored(KEYS.notes)).toEqual({ "custom-mine": "my own note" });
    });

    it("are skipped for unknown recipes", async () => {
      const { user } = renderApp();
      await uploadBackup(user, createBackup([], [], { "ghost-recipe": "who?", [builtIn.id]: "real" }));
      await waitForNotice("1 note restored");
      expect(stored(KEYS.notes)).toEqual({ [builtIn.id]: "real" });
    });

    it("are not counted when the file's note is the same as the existing one", async () => {
      seedStorage({ notes: { [builtIn.id]: "same" } });
      const { user } = renderApp();
      await uploadBackup(user, createBackup([], [], { [builtIn.id]: "same" }));
      await waitForNotice("Imported 0 recipes.");
      expect(noticeText()).not.toContain("note");
    });
  });

  describe("damaged files", () => {
    it("skips invalid recipes but still imports the valid ones", async () => {
      const { user } = renderApp();
      const file = { format: "amber-book-recipes", version: 3, drinks: [incoming, { name: "broken" }, { ...incoming2, glass: "bucket" }], favorites: [], notes: {} };
      await uploadBackup(user, file);
      await waitForNotice("Imported 1 recipe · 2 skipped (invalid).");
      expect(cardNames()).toContain("Incoming Sour");
      expect(cardNames()).not.toContain("Incoming Fizz");
    });

    it("still imports favorites and notes when every recipe in the file is invalid", async () => {
      const { user } = renderApp();
      await uploadBackup(user, { drinks: [{ nope: 1 }], favorites: [builtIn.id], notes: { [builtIn.id]: "kept" } });
      await waitForNotice("Imported 0 recipes · 1 favorite restored · 1 note restored · 1 skipped (invalid).");
      expect(stored(KEYS.favorites)).toEqual([builtIn.id]);
    });

    it("explains when the file is not a backup, and changes nothing", async () => {
      seedStorage({ drinks: [mine], favorites: [builtIn.id] });
      const { user } = renderApp();
      await uploadBackup(user, "this is not json");
      await waitForNotice("That file isn't valid JSON.");
      await uploadBackup(user, { hello: "world" }, "other.json");
      await waitForNotice("That file doesn't look like an Amber Book recipe backup.");

      expect(stored<Drink[]>(KEYS.drinks)).toEqual([mine]);
      expect(stored(KEYS.favorites)).toEqual([builtIn.id]);
    });
  });
});

describe("exporting a backup", () => {
  const exported = async (dl: ReturnType<typeof captureDownloads>) => JSON.parse(await dl.blobs[0].text());

  it("includes recipes, favorites and notes", async () => {
    seedStorage({ drinks: [mine, incoming], favorites: [builtIn.id, "custom-mine"], notes: { "custom-mine": "my note", [builtIn.id]: "built-in note" } });
    const dl = captureDownloads();
    const { user } = renderApp();
    await user.click(exportButton());
    await waitForNotice("Exported 2 recipes, 2 favorites and 2 notes.");

    expect(dl.fileNames[0]).toMatch(/^amber-book-recipes-\d{4}-\d{2}-\d{2}\.json$/);
    const data = await exported(dl);
    expect(data.format).toBe("amber-book-recipes");
    expect(data.drinks.map((d: Drink) => d.id)).toEqual(["custom-mine", "custom-new"]);
    expect(data.favorites).toEqual([builtIn.id, "custom-mine"]);
    expect(data.notes).toEqual({ "custom-mine": "my note", [builtIn.id]: "built-in note" });
  });

  it("leaves out notes that are empty or belong to a recipe that no longer exists", async () => {
    seedStorage({ drinks: [mine], notes: { "custom-mine": "keep", "deleted-recipe": "orphan", [builtIn.id]: "" } });
    const dl = captureDownloads();
    const { user } = renderApp();
    await user.click(exportButton());
    await waitForNotice("1 note.");
    expect((await exported(dl)).notes).toEqual({ "custom-mine": "keep" });
  });

  it("works with only favorites", async () => {
    seedStorage({ favorites: [builtIn.id] });
    const dl = captureDownloads();
    const { user } = renderApp();
    await user.click(exportButton());
    await waitForNotice("Exported 0 recipes, 1 favorite and 0 notes.");
    expect(await exported(dl)).toMatchObject({ drinks: [], favorites: [builtIn.id], notes: {} });
  });

  it("explains that there is nothing to export instead of saving an empty file", async () => {
    const dl = captureDownloads();
    const { user } = renderApp();
    await user.click(exportButton());
    await waitForNotice("there's nothing to export");
    expect(dl.createObjectURL).not.toHaveBeenCalled();
    expect(dl.fileNames).toEqual([]);
  });

  it("ignores notes of deleted recipes when deciding that there is nothing to export", async () => {
    seedStorage({ notes: { "deleted-recipe": "orphan" } });
    const dl = captureDownloads();
    const { user } = renderApp();
    await user.click(exportButton());
    await waitForNotice("there's nothing to export");
    expect(dl.createObjectURL).not.toHaveBeenCalled();
  });

  it("can be imported into a fresh install and gives the same book back", async () => {
    seedStorage({
      drinks: [mine, incoming],
      favorites: [builtIn.id, "custom-new"],
      notes: { "custom-mine": "my note", [builtIn.id]: "built-in note" },
    });
    const dl = captureDownloads();
    const first = renderApp();
    await first.user.click(exportButton());
    await waitForNotice("Exported");
    const backupText = await dl.blobs[0].text();
    first.unmount();

    localStorage.clear(); // a new phone
    const second = renderApp();
    expect(foundCount()).toBe(DRINKS.length);
    await uploadBackup(second.user, backupText);
    await waitForNotice("Imported 2 recipes · 2 favorites restored · 2 notes restored.");

    expect(stored<Drink[]>(KEYS.drinks)?.map((d) => d.id).sort()).toEqual(["custom-mine", "custom-new"]);
    expect(stored<string[]>(KEYS.favorites)?.sort()).toEqual([builtIn.id, "custom-new"].sort());
    expect(stored(KEYS.notes)).toEqual({ "custom-mine": "my note", [builtIn.id]: "built-in note" });
  });
});
