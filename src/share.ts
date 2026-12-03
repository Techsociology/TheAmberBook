import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";

/** Copies text to the clipboard. Returns false if the browser or app refused. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fall through to the older method below.
  }
  try {
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    box.style.cssText = "position:fixed;opacity:0;pointer-events:none";
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  } catch {
    return false;
  }
}

/** True where the system share sheet exists: the Android app, or a browser that supports navigator.share. */
export function canNativeShare(): boolean {
  return Capacitor.isNativePlatform() || typeof navigator.share === "function";
}

/** Saves text as a file (the Windows and Linux apps show a Save dialog). */
export function downloadTextFile(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** "Old Fashioned" -> "old-fashioned" (for file names). */
export function slugify(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "recipe";
}

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

const wasCancelled = (e: unknown) =>
  (e instanceof DOMException && e.name === "AbortError") || /cancel/i.test(e instanceof Error ? e.message : String(e));

/**
 * Opens the system share sheet (the Android app, or a browser that supports it).
 * Where sharing is not available, or fails, the text is copied to the clipboard instead.
 */
export async function shareText(title: string, text: string): Promise<ShareOutcome> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, dialogTitle: "Share recipe" });
      return "shared";
    }
    if (typeof navigator.share === "function") {
      await navigator.share({ title, text });
      return "shared";
    }
  } catch (e) {
    if (wasCancelled(e)) return "cancelled";
    // Anything else: fall back to copying.
  }
  return (await copyText(text)) ? "copied" : "failed";
}
