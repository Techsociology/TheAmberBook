// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderApp, versionLine } from "../appHelpers";

describe("version in the footer", () => {
  it("shows a development build when the version is 0.0.0", () => {
    renderApp();
    expect(versionLine().textContent).toBe("The Amber Book development build");
  });
});
