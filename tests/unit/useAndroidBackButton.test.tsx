// @vitest-environment jsdom
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { renderHook } from "@testing-library/react";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAndroidBackButton } from "../../src/hooks/useAndroidBackButton";

vi.mock("@capacitor/app", () => ({ App: { addListener: vi.fn(), exitApp: vi.fn() } }));

let pressBack: () => void;
const remove = vi.fn();

beforeEach(() => {
  vi.spyOn(Capacitor, "isNativePlatform").mockReturnValue(true);
  remove.mockClear();
  vi.mocked(CapacitorApp.addListener).mockImplementation(((_event: string, cb: () => void) => {
    pressBack = cb;
    return Promise.resolve({ remove });
  }) as never);
});

const flush = () => act(async () => {});

describe("useAndroidBackButton", () => {
  it("does nothing in a browser", async () => {
    vi.spyOn(Capacitor, "isNativePlatform").mockReturnValue(false);
    renderHook(() => useAndroidBackButton(() => true));
    await flush();
    expect(CapacitorApp.addListener).not.toHaveBeenCalled();
  });

  it("listens for the back button once", async () => {
    renderHook(() => useAndroidBackButton(() => true));
    await flush();
    expect(CapacitorApp.addListener).toHaveBeenCalledTimes(1);
    expect(vi.mocked(CapacitorApp.addListener).mock.calls[0][0]).toBe("backButton");
  });

  it("does not leave the app when something was closed", async () => {
    const handler = vi.fn(() => true);
    renderHook(() => useAndroidBackButton(handler));
    await flush();
    pressBack();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(CapacitorApp.exitApp).not.toHaveBeenCalled();
  });

  it("leaves the app when there was nothing to close", async () => {
    renderHook(() => useAndroidBackButton(() => false));
    await flush();
    pressBack();
    expect(CapacitorApp.exitApp).toHaveBeenCalledTimes(1);
  });

  it("always calls the newest handler, without listening again", async () => {
    const first = vi.fn(() => true);
    const second = vi.fn(() => true);
    const { rerender } = renderHook(({ h }) => useAndroidBackButton(h), { initialProps: { h: first } });
    await flush();
    rerender({ h: second });
    await flush();

    pressBack();
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    expect(CapacitorApp.addListener).toHaveBeenCalledTimes(1);
  });

  it("stops listening when the app is closed", async () => {
    const { unmount } = renderHook(() => useAndroidBackButton(() => true));
    await flush();
    unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("still cleans up when closed before the listener was ready", async () => {
    let resolve!: (handle: { remove: () => void }) => void;
    vi.mocked(CapacitorApp.addListener).mockImplementation((() => new Promise((r) => (resolve = r))) as never);
    const { unmount } = renderHook(() => useAndroidBackButton(() => true));
    unmount();
    expect(remove).not.toHaveBeenCalled();
    await act(async () => resolve({ remove }));
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
