import { afterEach, vi } from "vitest";

// Everything below only applies to the files that run in jsdom.
if (typeof window !== "undefined") {
  const { cleanup } = await import("@testing-library/react");

  // Older jsdom versions have no Blob.text(), which readBackup() relies on.
  if (typeof Blob.prototype.text !== "function") {
    Blob.prototype.text = function (this: Blob) {
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(this);
      });
    };
  }

  // jsdom prints a "not implemented" error for scrollTo; the app calls it when a tag is tapped.
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

  afterEach(() => {
    cleanup();
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.body.style.overflow = "";
    // Browser APIs the tests add by hand (they do not exist in jsdom), so they never leak between tests.
    for (const key of ["clipboard", "share"]) Reflect.deleteProperty(navigator, key);
    Reflect.deleteProperty(document, "execCommand");
    Reflect.deleteProperty(window, "matchMedia");
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  });
}
