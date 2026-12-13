import { useEffect, useRef } from "react";
import { useLocalStorage } from "./useLocalStorage";
import { asBoolean, asUpdateState, type UpdateState } from "../storage";
import { APP_VERSION, fetchLatestVersion, isDevBuild, isNewer, releaseUrl } from "../version";

export const UPDATE_CHECK_KEY = "amber-book-update-check";
export const UPDATE_STATE_KEY = "amber-book-update-state";
export const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;

export interface UpdateInfo {
  version: string;
  url: string;
}

const NEVER: UpdateState = { checkedAt: 0, latest: null, notified: "" };

/**
 * Looks (at most once a day) for a newer release on GitHub. It is the only thing in the app that uses the
 * internet, it can be switched off, and it does nothing in a development build.
 *
 * `onNewVersion` is called once per new version, so the person is told once and not on every start.
 */
export function useUpdateCheck(onNewVersion: (update: UpdateInfo) => void) {
  const [enabled, setEnabled] = useLocalStorage<boolean>(UPDATE_CHECK_KEY, true, { validate: asBoolean });
  const [state, setState] = useLocalStorage<UpdateState>(UPDATE_STATE_KEY, NEVER, { validate: asUpdateState });

  const callback = useRef(onNewVersion);
  callback.current = onNewVersion;

  // Switched off means nothing is shown, even from an answer saved earlier.
  const update: UpdateInfo | null =
    enabled && state.latest && isNewer(state.latest, APP_VERSION) ? { version: state.latest, url: releaseUrl(state.latest) } : null;

  // Announce a version once.
  const announced = update?.version;
  useEffect(() => {
    if (!update || state.notified === update.version) return;
    callback.current(update);
    setState((prev) => ({ ...prev, notified: update.version }));
  }, [announced]);

  // Ask GitHub on start, unless it asked less than a day ago.
  useEffect(() => {
    if (!enabled || isDevBuild()) return;
    if (Date.now() - state.checkedAt < CHECK_EVERY_MS) return;
    let cancelled = false;
    void fetchLatestVersion().then((latest) => {
      if (cancelled || !latest) return; // a failed check is simply tried again next start
      setState((prev) => ({ ...prev, checkedAt: Date.now(), latest }));
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { enabled, setEnabled, update };
}
