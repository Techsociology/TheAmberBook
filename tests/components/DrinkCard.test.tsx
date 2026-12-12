// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import DrinkCard from "../../src/components/DrinkCard";
import { makeDrink, setupUser } from "../helpers";

type Props = ComponentProps<typeof DrinkCard>;

function setup(props: Partial<Props> = {}) {
  const handlers = { onTagClick: vi.fn(), onToggleFavorite: vi.fn(), onOpen: vi.fn() };
  const drink = makeDrink({ tags: ["sour", "classic", "citrus", "extra"] });
  const user = setupUser();
  render(<DrinkCard drink={drink} isFavorite={false} hasNote={false} activeTag={null} {...handlers} {...props} />);
  return { user, drink, ...handlers };
}

describe("DrinkCard", () => {
  it("opens the recipe when the card is clicked", async () => {
    const { user, drink, onOpen } = setup();
    await user.click(screen.getByRole("heading", { name: "House Sour" }));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(drink);
  });

  it("shows at most three tags", () => {
    setup();
    expect(screen.getAllByRole("button", { name: /^#/ }).map((b) => b.textContent)).toEqual(["#sour", "#classic", "#citrus"]);
  });

  it("filters by a tag without opening the recipe", async () => {
    const { user, onTagClick, onOpen } = setup();
    await user.click(screen.getByRole("button", { name: "#classic" }));
    expect(onTagClick).toHaveBeenCalledExactlyOnceWith("classic");
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("marks the tag that is currently filtering", () => {
    setup({ activeTag: "classic" });
    expect(screen.getByRole("button", { name: "#classic" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "#sour" }).getAttribute("aria-pressed")).toBe("false");
  });

  describe("favorite heart", () => {
    it("toggles the favorite without opening the recipe", async () => {
      const { user, drink, onToggleFavorite, onOpen } = setup();
      await user.click(screen.getByRole("button", { name: "Add to favorites" }));
      expect(onToggleFavorite).toHaveBeenCalledExactlyOnceWith(drink.id);
      expect(onOpen).not.toHaveBeenCalled();
    });

    it("is labelled for what clicking will do", () => {
      setup({ isFavorite: true });
      expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Add to favorites" })).toBeNull();
    });
  });

  it("shows a badge only when the recipe has a note", () => {
    setup({ hasNote: true });
    expect(screen.getByText("✎ Note")).toBeTruthy();
  });

  it("shows no note badge otherwise", () => {
    setup();
    expect(screen.queryByText("✎ Note")).toBeNull();
  });
});
