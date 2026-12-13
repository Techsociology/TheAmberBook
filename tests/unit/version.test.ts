import { describe, expect, it } from "vitest";
import { APP_VERSION, isDevBuild, versionLabel } from "../../src/version";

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
