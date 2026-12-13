import { describe, expect, it, vi } from "vitest";
import { APP_VERSION, fetchLatestVersion, isDevBuild, isNewer, parseVersion, releaseUrl, versionLabel } from "../../src/version";

describe("version", () => {
  it("tests run as a development build", () => {
    expect(APP_VERSION).toBe("0.0.0");
    expect(isDevBuild()).toBe(true);
  });

  it("recognises a development build", () => {
    expect(isDevBuild("0.0.0")).toBe(true);
    expect(isDevBuild("1.0.0")).toBe(false);
    expect(isDevBuild("0.0.1")).toBe(false);
  });

  it("labels the version for the footer", () => {
    expect(versionLabel("1.2.3")).toBe("v1.2.3");
    expect(versionLabel("0.0.0")).toBe("development build");
    expect(versionLabel()).toBe("development build");
  });
});

describe("parseVersion", () => {
  it.each([
    ["1.2.3", [1, 2, 3]],
    ["v1.2.3", [1, 2, 3]],
    [" v10.0.12 ", [10, 0, 12]],
    ["0.0.0", [0, 0, 0]],
  ])("reads %j", (text, expected) => {
    expect(parseVersion(text)).toEqual(expected);
  });

  it.each(["", "1.2", "1.2.3.4", "1.2.3-beta", "v", "latest", "1.2.x", "-1.2.3", "1.2.3; rm -rf"])("does not read %j", (text) => {
    expect(parseVersion(text)).toBeNull();
  });
});

describe("isNewer", () => {
  it.each([
    ["1.0.1", "1.0.0"],
    ["1.1.0", "1.0.9"],
    ["2.0.0", "1.99.99"],
    ["v1.10.0", "1.9.0"], // numbers, not text: 10 is more than 9
  ])("%s is newer than %s", (latest, current) => {
    expect(isNewer(latest, current)).toBe(true);
  });

  it.each([
    ["1.0.0", "1.0.0"],
    ["1.0.0", "1.0.1"],
    ["1.9.0", "1.10.0"],
    ["junk", "1.0.0"],
    ["1.0.1", "junk"],
  ])("%s is not newer than %s", (latest, current) => {
    expect(isNewer(latest, current)).toBe(false);
  });
});

describe("releaseUrl", () => {
  it("points at the release page of that version", () => {
    expect(releaseUrl("1.2.3")).toBe("https://github.com/Techsociology/TheAmberBook/releases/tag/v1.2.3");
  });
});

describe("fetchLatestVersion", () => {
  const answer = (body: unknown, ok = true) => vi.fn(async (_url: unknown, _init?: unknown) => ({ ok, json: async () => body }) as Response);

  it("returns the version number of the latest release, without the v", async () => {
    const fetchFn = answer({ tag_name: "v1.4.0", html_url: "https://evil.example/" });
    expect(await fetchLatestVersion(fetchFn)).toBe("1.4.0");
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(String(fetchFn.mock.calls[0][0])).toBe("https://api.github.com/repos/Techsociology/TheAmberBook/releases/latest");
  });

  it.each([
    ["a tag that is not a version", { tag_name: "nightly" }],
    ["a tag that is not text", { tag_name: 5 }],
    ["no tag", {}],
    ["null", null],
    ["a list", []],
  ])("returns null for %s", async (_name, body) => {
    expect(await fetchLatestVersion(answer(body))).toBeNull();
  });

  it("returns null when GitHub says no (for example rate limited)", async () => {
    expect(await fetchLatestVersion(answer({ tag_name: "v9.9.9" }, false))).toBeNull();
  });

  it("returns null instead of throwing when the network fails", async () => {
    expect(await fetchLatestVersion(vi.fn(async () => Promise.reject(new TypeError("offline"))))).toBeNull();
  });

  it("returns null when the answer is not JSON", async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, json: async () => Promise.reject(new SyntaxError("bad")) }) as unknown as Response);
    expect(await fetchLatestVersion(fetchFn)).toBeNull();
  });

  it("gives up when GitHub takes too long", async () => {
    const hang = vi.fn((_url: unknown, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    }));
    expect(await fetchLatestVersion(hang, 10)).toBeNull();
  });
});
