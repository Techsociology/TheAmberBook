// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cap = vi.hoisted(() => ({ native: false }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => cap.native } }));
vi.mock("@capacitor/share", () => ({ Share: { share: vi.fn() } }));

import { Share } from "@capacitor/share";
import { canNativeShare, copyText, downloadTextFile, shareText, slugify } from "../../src/share";
import { captureDownloads, mockClipboard, mockExecCommand, mockNavigatorShare } from "../helpers";

beforeEach(() => {
  cap.native = false;
  vi.mocked(Share.share).mockResolvedValue({ activityType: undefined });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("slugify", () => {
  it("makes file-name-safe slugs", () => {
    expect(slugify("Old Fashioned")).toBe("old-fashioned");
    expect(slugify("Piña Colada!")).toBe("pina-colada");
    expect(slugify("  --Dark 'n' Stormy--  ")).toBe("dark-n-stormy");
  });

  it("falls back to 'recipe' when nothing usable is left", () => {
    expect(slugify("???")).toBe("recipe");
    expect(slugify("")).toBe("recipe");
    expect(slugify("مارگریتا")).toBe("recipe"); // only a-z and 0-9 survive
  });
});

describe("copyText", () => {
  it("uses the Clipboard API when it works", async () => {
    const writeText = mockClipboard();
    const exec = mockExecCommand(true);
    expect(await copyText("hello")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("hello");
    expect(exec).not.toHaveBeenCalled();
  });

  it("falls back to the old copy method when the Clipboard API refuses", async () => {
    mockClipboard(() => Promise.reject(new Error("denied")));
    const exec = mockExecCommand(true);
    expect(await copyText("hello")).toBe(true);
    expect(exec).toHaveBeenCalledWith("copy");
  });

  it("falls back when there is no Clipboard API at all", async () => {
    const exec = mockExecCommand(true);
    expect(await copyText("hello")).toBe(true);
    expect(exec).toHaveBeenCalledWith("copy");
  });

  it("does not leave its temporary text box on the page", async () => {
    mockExecCommand(true);
    await copyText("hello");
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("returns false when the old method reports failure", async () => {
    mockExecCommand(false);
    expect(await copyText("hello")).toBe(false);
  });

  it("returns false when nothing can copy", async () => {
    expect(await copyText("hello")).toBe(false); // jsdom has neither API
  });
});

describe("canNativeShare", () => {
  it("is true inside the Android app", () => {
    cap.native = true;
    expect(canNativeShare()).toBe(true);
  });

  it("is true in a browser with navigator.share", () => {
    mockNavigatorShare(async () => {});
    expect(canNativeShare()).toBe(true);
  });

  it("is false on desktop browsers without navigator.share", () => {
    expect(canNativeShare()).toBe(false);
  });
});

describe("shareText", () => {
  it("uses the Android share sheet inside the app", async () => {
    cap.native = true;
    const clipboard = mockClipboard();
    expect(await shareText("Negroni", "recipe")).toBe("shared");
    expect(Share.share).toHaveBeenCalledWith({ title: "Negroni", text: "recipe", dialogTitle: "Share recipe" });
    expect(clipboard).not.toHaveBeenCalled();
  });

  it("uses navigator.share in a browser that has it", async () => {
    const share = mockNavigatorShare(async () => {});
    expect(await shareText("Negroni", "recipe")).toBe("shared");
    expect(share).toHaveBeenCalledWith({ title: "Negroni", text: "recipe" });
  });

  describe("when the person cancels", () => {
    it("reports 'cancelled' for a browser AbortError, without copying", async () => {
      mockNavigatorShare(() => Promise.reject(new DOMException("closed", "AbortError")));
      const clipboard = mockClipboard();
      expect(await shareText("Negroni", "recipe")).toBe("cancelled");
      expect(clipboard).not.toHaveBeenCalled();
    });

    it("reports 'cancelled' when the Android share sheet is dismissed", async () => {
      cap.native = true;
      vi.mocked(Share.share).mockRejectedValue(new Error("Share canceled"));
      const clipboard = mockClipboard();
      expect(await shareText("Negroni", "recipe")).toBe("cancelled");
      expect(clipboard).not.toHaveBeenCalled();
    });
  });

  describe("clipboard fallback", () => {
    it("copies when navigator.share is not available", async () => {
      const writeText = mockClipboard();
      expect(await shareText("Negroni", "recipe")).toBe("copied");
      expect(writeText).toHaveBeenCalledWith("recipe");
    });

    it("copies when sharing fails for another reason", async () => {
      mockNavigatorShare(() => Promise.reject(new Error("not allowed")));
      const writeText = mockClipboard();
      expect(await shareText("Negroni", "recipe")).toBe("copied");
      expect(writeText).toHaveBeenCalledWith("recipe");
    });

    it("copies when the Android share fails for another reason", async () => {
      cap.native = true;
      vi.mocked(Share.share).mockRejectedValue(new Error("no app"));
      const writeText = mockClipboard();
      expect(await shareText("Negroni", "recipe")).toBe("copied");
      expect(writeText).toHaveBeenCalledWith("recipe");
    });

    it("reports 'failed' when copying is impossible too", async () => {
      expect(await shareText("Negroni", "recipe")).toBe("failed");
    });
  });
});

describe("downloadTextFile", () => {
  it("saves the text under the given file name", async () => {
    const dl = captureDownloads();
    downloadTextFile("negroni.txt", "the recipe");
    expect(dl.fileNames).toEqual(["negroni.txt"]);
    expect(await dl.blobs[0].text()).toBe("the recipe");
    expect(dl.blobs[0].type).toContain("text/plain");
  });

  it("removes its temporary link and releases the blob URL after a second", () => {
    vi.useFakeTimers();
    const dl = captureDownloads();
    downloadTextFile("negroni.txt", "the recipe");

    expect(document.querySelector("a[download]")).toBeNull();
    expect(dl.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(dl.revokeObjectURL).toHaveBeenCalledWith("blob:mock-1");
  });
});
