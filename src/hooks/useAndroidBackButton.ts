import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";

/**
 * Android back button support (no effect on the web or desktop builds).
 *
 * `handleBack` should close the top-most thing that is open (a modal, for example) and return `true`.
 * If there is nothing to close it returns `false`, and the app is closed like a normal Android app.
 */
export function useAndroidBackButton(handleBack: () => boolean) {
  // Always call the latest handler without re-registering the native listener on every render.
  const handlerRef = useRef(handleBack);
  handlerRef.current = handleBack;

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let removed = false;
    let remove: (() => void) | undefined;

    void CapacitorApp.addListener("backButton", () => {
      if (!handlerRef.current()) void CapacitorApp.exitApp();
    }).then((handle) => {
      if (removed) void handle.remove();
      else remove = () => void handle.remove();
    });

    return () => {
      removed = true;
      remove?.();
    };
  }, []);
}
