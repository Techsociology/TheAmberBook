export const APP_VERSION = __APP_VERSION__;

/** "0.0.0" is what a local build has; the release workflow sets the real number. */
export const isDevBuild = (version: string = APP_VERSION) => version === "0.0.0";

export const RELEASES_URL = "https://github.com/Techsociology/TheAmberBook/releases";
const LATEST_RELEASE_API = "https://api.github.com/repos/Techsociology/TheAmberBook/releases/latest";

/** "v1.2.3" or "1.2.3" -> [1, 2, 3]. Anything else (1.2, 1.2.3-beta, text) is not a version we compare. */
export function parseVersion(text: string): [number, number, number] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** True when `latest` is a higher version than `current`. Unreadable versions are never "newer". */
export function isNewer(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** The release page for a version. Built from a checked version number, never from text the network sent. */
export const releaseUrl = (version: string) => `${RELEASES_URL}/tag/v${version}`;

/**
 * Asks GitHub for the latest release (pre-releases are not included) and returns its version number
 * without the "v", or null if anything goes wrong (offline, rate limit, odd answer). Never throws.
 */
export async function fetchLatestVersion(
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
  timeoutMs = 8000,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(LATEST_RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    const tag = data && typeof data === "object" ? (data as { tag_name?: unknown }).tag_name : undefined;
    const parsed = typeof tag === "string" ? parseVersion(tag) : null;
    return parsed ? parsed.join(".") : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The text shown in the footer: "v1.2.3", or "development build" for a local build. */
export const versionLabel = (version: string = APP_VERSION) => (isDevBuild(version) ? "development build" : `v${version}`);
