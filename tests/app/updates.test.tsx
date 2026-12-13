// @vitest-environment jsdom
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { noticeText, renderApp, versionLine } from "../appHelpers";

// These tests pretend to be an installed release, because a development build never checks for updates.
vi.mock("../../src/version", async (importOriginal) => ({ ...(await importOriginal<typeof import("../../src/version")>()), APP_VERSION: "1.0.0", isDevBuild: () => false, versionLabel: () => "v1.0.0" }));

const DAY = 24 * 60 * 60 * 1000;
const RELEASE_URL = "https://github.com/Techsociology/TheAmberBook/releases/tag/v1.1.0";
const latest = (tag: string) => vi.fn(async () => ({ ok: true, json: async () => ({ tag_name: tag }) }) as Response);
const updateLink = () => screen.queryByRole("link", { name: /is available/ });
const toggle = () => screen.getByRole("button", { name: /^Update check:/ });
const savedState = () => JSON.parse(localStorage.getItem("amber-book-update-state") ?? "null");

beforeEach(() => {
  vi.stubGlobal("open", vi.fn());
});

describe("update check", () => {
  it("tells you about a newer release once, with a link to its page", async () => {
    const fetchFn = latest("v1.1.0");
    vi.stubGlobal("fetch", fetchFn);
    const { user } = renderApp();

    await waitFor(() => expect(noticeText()).toContain("Version 1.1.0 is available."));
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(updateLink()?.getAttribute("href")).toBe(RELEASE_URL);
    expect(versionLine().textContent).toContain("v1.0.0");

    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(window.open).toHaveBeenCalledWith(RELEASE_URL, "_blank", "noopener,noreferrer");
  });

  it("says nothing when you are up to date", async () => {
    const fetchFn = latest("v1.0.0");
    vi.stubGlobal("fetch", fetchFn);
    renderApp();

    await waitFor(() => expect(savedState()?.latest).toBe("1.0.0"));
    expect(noticeText()).toBe("");
    expect(updateLink()).toBeNull();
  });

  it("says nothing when the installed version is newer than the latest release", async () => {
    vi.stubGlobal("fetch", latest("v0.9.0"));
    renderApp();

    await waitFor(() => expect(savedState()?.latest).toBe("0.9.0"));
    expect(noticeText()).toBe("");
    expect(updateLink()).toBeNull();
  });

  it("does not ask again within a day, and does not repeat the pop-up, but keeps the footer link", async () => {
    localStorage.setItem("amber-book-update-state", JSON.stringify({ checkedAt: Date.now() - DAY / 2, latest: "1.1.0", notified: "1.1.0" }));
    const fetchFn = latest("v2.0.0");
    vi.stubGlobal("fetch", fetchFn);
    renderApp();

    expect(updateLink()?.getAttribute("href")).toBe(RELEASE_URL);
    expect(noticeText()).toBe("");
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("asks again after a day and announces a still newer version", async () => {
    localStorage.setItem("amber-book-update-state", JSON.stringify({ checkedAt: Date.now() - 2 * DAY, latest: "1.1.0", notified: "1.1.0" }));
    vi.stubGlobal("fetch", latest("v1.2.0"));
    renderApp();

    await waitFor(() => expect(noticeText()).toContain("Version 1.2.0 is available."));
    expect(savedState().notified).toBe("1.2.0");
  });

  it("stops showing an old answer once the app has been updated to that version", () => {
    localStorage.setItem("amber-book-update-state", JSON.stringify({ checkedAt: Date.now(), latest: "1.0.0", notified: "1.0.0" }));
    renderApp();
    expect(updateLink()).toBeNull();
  });

  it("does not bother you when the check fails, and tries again next start", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    renderApp();

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(noticeText()).toBe("");
    expect(updateLink()).toBeNull();
    expect(savedState()?.checkedAt ?? 0).toBe(0);
  });

  it("ignores a release tag that is not a version", async () => {
    vi.stubGlobal("fetch", latest("nightly"));
    renderApp();

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(noticeText()).toBe("");
    expect(updateLink()).toBeNull();
  });
});

describe("update check switch", () => {
  it("is on by default", () => {
    vi.stubGlobal("fetch", latest("v1.0.0"));
    renderApp();
    expect(toggle().textContent).toBe("Update check: on");
  });

  it("when off, never asks GitHub and shows no link, even from an earlier answer", async () => {
    localStorage.setItem("amber-book-update-check", "false");
    localStorage.setItem("amber-book-update-state", JSON.stringify({ checkedAt: 0, latest: "1.1.0", notified: "" }));
    const fetchFn = latest("v1.1.0");
    vi.stubGlobal("fetch", fetchFn);
    renderApp();

    expect(toggle().textContent).toBe("Update check: off");
    expect(updateLink()).toBeNull();
    expect(noticeText()).toBe("");
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("switching it off hides the link and is remembered", async () => {
    localStorage.setItem("amber-book-update-state", JSON.stringify({ checkedAt: Date.now(), latest: "1.1.0", notified: "1.1.0" }));
    vi.stubGlobal("fetch", latest("v1.1.0"));
    const { user } = renderApp();
    expect(updateLink()).not.toBeNull();

    await user.click(toggle());
    expect(toggle().textContent).toBe("Update check: off");
    expect(updateLink()).toBeNull();
    expect(localStorage.getItem("amber-book-update-check")).toBe("false");
  });

  it("switching it back on checks again when the last answer is old", async () => {
    localStorage.setItem("amber-book-update-check", "false");
    const fetchFn = latest("v1.3.0");
    vi.stubGlobal("fetch", fetchFn);
    const { user } = renderApp();
    expect(fetchFn).not.toHaveBeenCalled();

    await user.click(toggle());
    await waitFor(() => expect(noticeText()).toContain("Version 1.3.0 is available."));
  });
});
