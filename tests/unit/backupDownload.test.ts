// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cap = vi.hoisted(() => ({ native: false }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => cap.native } }));
vi.mock("@capacitor/share", () => ({ Share: { share: vi.fn() } }));
vi.mock("@capacitor/filesystem", () => ({
  Filesystem: { writeFile: vi.fn() },
  Directory: { Cache: "CACHE" },
  Encoding: { UTF8: "utf8" },
}));

import { Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { downloadBackup, isNativeApp } from "../../src/backup";
import { captureDownloads, makeDrink } from "../helpers";

const drinks = [makeDrink()];
const FILE_NAME = /^amber-book-recipes-\d{4}-\d{2}-\d{2}\.json$/;

beforeEach(() => {
  cap.native = false;
  vi.mocked(Filesystem.writeFile).mockResolvedValue({ uri: "file:///cache/backup.json" });
  vi.mocked(Share.share).mockResolvedValue({ activityType: undefined });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("downloadBackup in the browser / desktop app", () => {
  it("saves a JSON file with the recipes, favorites and notes", async () => {
    const dl = captureDownloads();
    const outcome = await downloadBackup(drinks, ["negroni"], { "custom-1": "note" });

    expect(outcome).toBe("saved");
    expect(dl.fileNames).toHaveLength(1);
    expect(dl.fileNames[0]).toMatch(FILE_NAME);
    expect(dl.blobs[0].type).toBe("application/json");
    expect(JSON.parse(await dl.blobs[0].text())).toMatchObject({
      format: "amber-book-recipes",
      drinks,
      favorites: ["negroni"],
      notes: { "custom-1": "note" },
    });
  });

  it("puts today's date in the file name", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-12T10:00:00Z") });
    const dl = captureDownloads();
    await downloadBackup(drinks, [], {});
    expect(dl.fileNames[0]).toBe("amber-book-recipes-2026-12-12.json");
  });

  it("cleans up the temporary link and releases the blob URL", async () => {
    vi.useFakeTimers();
    const dl = captureDownloads();
    await downloadBackup(drinks, [], {});

    expect(document.querySelector("a[download]")).toBeNull();
    expect(dl.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(dl.revokeObjectURL).toHaveBeenCalledWith("blob:mock-1");
  });

  it("does not use the share sheet or the file system", async () => {
    captureDownloads();
    await downloadBackup(drinks, [], {});
    expect(Share.share).not.toHaveBeenCalled();
    expect(Filesystem.writeFile).not.toHaveBeenCalled();
  });
});

describe("downloadBackup in the Android app", () => {
  beforeEach(() => {
    cap.native = true;
  });

  it("knows it is the native app", () => {
    expect(isNativeApp()).toBe(true);
  });

  it("writes the file to the cache and opens the share sheet", async () => {
    const dl = captureDownloads();
    expect(await downloadBackup(drinks, ["f"], { a: "n" })).toBe("saved");

    expect(Filesystem.writeFile).toHaveBeenCalledTimes(1);
    const written = vi.mocked(Filesystem.writeFile).mock.calls[0][0];
    expect(written).toMatchObject({ directory: "CACHE", encoding: "utf8" });
    expect(written.path).toMatch(FILE_NAME);
    expect(JSON.parse(written.data as string)).toMatchObject({ drinks, favorites: ["f"], notes: { a: "n" } });

    expect(Share.share).toHaveBeenCalledWith({ title: written.path, url: "file:///cache/backup.json", dialogTitle: "Save your Amber Book backup" });
    expect(dl.createObjectURL).not.toHaveBeenCalled(); // WebViews cannot download blobs
  });

  it("reports 'cancelled' when the person closes the share sheet", async () => {
    vi.mocked(Share.share).mockRejectedValue(new Error("Share canceled"));
    expect(await downloadBackup(drinks, [], {})).toBe("cancelled");
  });

  it("lets other share errors through", async () => {
    vi.mocked(Share.share).mockRejectedValue(new Error("boom"));
    await expect(downloadBackup(drinks, [], {})).rejects.toThrow("boom");
  });

  it("fails when the file cannot be written", async () => {
    vi.mocked(Filesystem.writeFile).mockRejectedValue(new Error("disk full"));
    await expect(downloadBackup(drinks, [], {})).rejects.toThrow("disk full");
    expect(Share.share).not.toHaveBeenCalled();
  });
});
