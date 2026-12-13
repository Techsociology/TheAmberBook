// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderApp, versionLine } from "../appHelpers";

describe("version in the footer", () => {
  it("shows a development build when the version is 0.0.0", () => {
    renderApp();
    expect(versionLine().textContent).toBe("The Amber Book development build");
  });

  it("never asks GitHub for updates in a development build, and shows no update switch", () => {
    vi.stubGlobal("fetch", vi.fn());
    renderApp();
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /^Update check:/ })).toBeNull();
  });
});
