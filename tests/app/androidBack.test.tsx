// @vitest-environment jsdom
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DRINKS } from "../../src/data/drinks";
import { makeDrink, seedStorage } from "../helpers";
import { openRecipe, renderApp } from "../appHelpers";

vi.mock("@capacitor/app", () => ({ App: { addListener: vi.fn(), exitApp: vi.fn() } }));

let pressBack: () => void;

beforeEach(() => {
  vi.spyOn(Capacitor, "isNativePlatform").mockReturnValue(true);
  vi.mocked(CapacitorApp.addListener).mockImplementation(((_event: string, cb: () => void) => {
    pressBack = cb;
    return Promise.resolve({ remove: vi.fn() });
  }) as never);
});

/** Renders the app inside the Android shell and waits for the back button to be hooked up. */
async function renderOnAndroid() {
  const view = renderApp();
  await act(async () => {});
  return view;
}

describe("the Android back button in the app", () => {
  it("closes an open recipe first", async () => {
    const { user } = await renderOnAndroid();
    await openRecipe(user, DRINKS[0].name);
    act(() => pressBack());
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(CapacitorApp.exitApp).not.toHaveBeenCalled();
  });

  it("closes the Add Drink form", async () => {
    const { user } = await renderOnAndroid();
    await user.click(screen.getByRole("button", { name: "Add Drink" }));
    act(() => pressBack());
    expect(screen.queryByRole("heading", { name: "Add Your Own Recipe" })).toBeNull();
    expect(CapacitorApp.exitApp).not.toHaveBeenCalled();
  });

  it("closes the edit form", async () => {
    seedStorage({ drinks: [makeDrink({ name: "Editable" })] });
    const { user } = await renderOnAndroid();
    await openRecipe(user, "Editable");
    await user.click(screen.getByRole("button", { name: "Edit" }));
    act(() => pressBack());
    expect(screen.queryByRole("heading", { name: "Edit Recipe" })).toBeNull();
    expect(CapacitorApp.exitApp).not.toHaveBeenCalled();
  });

  it("leaves the app when nothing is open", async () => {
    await renderOnAndroid();
    act(() => pressBack());
    expect(CapacitorApp.exitApp).toHaveBeenCalledTimes(1);
  });

  it("closes one thing per press, then leaves", async () => {
    const { user } = await renderOnAndroid();
    await openRecipe(user, DRINKS[0].name);
    act(() => pressBack());
    expect(CapacitorApp.exitApp).not.toHaveBeenCalled();
    act(() => pressBack());
    expect(CapacitorApp.exitApp).toHaveBeenCalledTimes(1);
  });
});
