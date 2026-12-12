// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DrinkModal from "../../src/components/DrinkModal";
import { NOTE_MAX_LENGTH } from "../../src/constants";
import { captureDownloads, makeDrink, mockClipboard, mockExecCommand, mockNavigatorShare, setupUser } from "../helpers";

type Props = ComponentProps<typeof DrinkModal>;

const sour = makeDrink({
  id: "custom-7",
  name: "House Sour",
  ingredients: [
    { amount: "2 oz", item: "Bourbon" },
    { amount: "1 dash", item: "Bitters" },
    { amount: "3/4 oz", item: "Lemon juice" },
  ],
  garnish: "Cherry",
  tags: ["sour", "classic"],
});

function setup(props: Partial<Props> = {}) {
  const handlers = {
    onNoteChange: vi.fn(),
    onToggleFavorite: vi.fn(),
    onClose: vi.fn(),
    onEdit: vi.fn(),
    onTagClick: vi.fn(),
    onDelete: vi.fn(),
  };
  const user = setupUser();
  const all: Props = { drink: sour, isFavorite: false, note: "", ...handlers, ...props };
  const view = render(<DrinkModal {...all} />);
  return { user, ...handlers, ...view };
}

const ingredientList = () => screen.getByText("Bourbon").closest("ul, ol, div")?.parentElement as HTMLElement;
const servingButton = (n: number) => screen.getByRole("button", { name: `×${n}` });
const dialog = () => screen.getByRole("dialog", { name: "Share recipe" });

afterEach(() => {
  vi.useRealTimers();
});

describe("what the window shows", () => {
  it("shows nothing when there is no drink", () => {
    const { container } = setup({ drink: null });
    expect(container.innerHTML).toBe("");
  });

  it("shows the recipe", () => {
    setup();
    expect(screen.getByRole("heading", { level: 2, name: "House Sour" })).toBeTruthy();
    expect(screen.getByText("Bourbon")).toBeTruthy();
    expect(screen.getByText("2 oz")).toBeTruthy();
    expect(screen.getByText("Shake.")).toBeTruthy();
    expect(screen.getByText("Strain.")).toBeTruthy();
    expect(screen.getByText(/Cherry/)).toBeTruthy();
  });

  it("locks page scrolling while open and unlocks it afterwards", () => {
    const { unmount } = setup();
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("");
  });
});

describe("servings", () => {
  it("scales every ingredient when the serving count changes", async () => {
    const { user } = setup();
    await user.click(servingButton(2));
    expect(within(ingredientList()).getByText("4 oz")).toBeTruthy();
    expect(within(ingredientList()).getByText("2 dashes")).toBeTruthy();
    expect(within(ingredientList()).getByText("1 1/2 oz")).toBeTruthy();
    expect(screen.getByText(/2 drinks/)).toBeTruthy();

    await user.click(servingButton(8));
    expect(within(ingredientList()).getByText("16 oz")).toBeTruthy();
    expect(within(ingredientList()).getByText("6 oz")).toBeTruthy();
  });

  it("goes back to the original amounts at ×1", async () => {
    const { user } = setup();
    await user.click(servingButton(4));
    await user.click(servingButton(1));
    expect(within(ingredientList()).getByText("2 oz")).toBeTruthy();
    expect(within(ingredientList()).getByText("1 dash")).toBeTruthy();
    expect(screen.queryByText(/4 drinks/)).toBeNull();
  });

  it("goes back to ×1 when a different recipe is shown", async () => {
    const { user, rerender, onClose, onDelete, onEdit, onNoteChange, onTagClick, onToggleFavorite } = setup();
    await user.click(servingButton(4));
    const handlers = { onClose, onDelete, onEdit, onNoteChange, onTagClick, onToggleFavorite };
    rerender(<DrinkModal drink={makeDrink({ id: "custom-8", name: "Other", ingredients: [{ amount: "2 oz", item: "Rye" }] })} isFavorite={false} note="" {...handlers} />);
    expect(screen.getByText("2 oz")).toBeTruthy();
    expect(screen.queryByText("8 oz")).toBeNull();
  });
});

describe("favorite button", () => {
  it("asks the app to toggle this recipe", async () => {
    const { user, onToggleFavorite } = setup();
    await user.click(screen.getByRole("button", { name: "Toggle favorite" }));
    expect(onToggleFavorite).toHaveBeenCalledExactlyOnceWith("custom-7");
  });

  it("does not close the window", async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole("button", { name: "Toggle favorite" }));
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("notes", () => {
  it("shows the saved note", () => {
    setup({ note: "less sugar" });
    expect((screen.getByLabelText("My notes for House Sour") as HTMLTextAreaElement).value).toBe("less sugar");
  });

  it("reports edits together with the recipe id", () => {
    const { onNoteChange } = setup();
    fireEvent.change(screen.getByLabelText("My notes for House Sour"), { target: { value: "use rye" } });
    expect(onNoteChange).toHaveBeenCalledExactlyOnceWith("custom-7", "use rye");
  });

  it("has a length limit", () => {
    setup();
    expect((screen.getByLabelText("My notes for House Sour") as HTMLTextAreaElement).maxLength).toBe(NOTE_MAX_LENGTH);
  });
});

describe("tags", () => {
  it("tells the app which tag was tapped", async () => {
    const { user, onTagClick } = setup();
    await user.click(screen.getByRole("button", { name: "#classic" }));
    expect(onTagClick).toHaveBeenCalledExactlyOnceWith("classic");
  });
});

describe("copy ingredients", () => {
  it("copies the scaled ingredient list with the garnish", async () => {
    const writeText = mockClipboard();
    const { user } = setup();
    await user.click(servingButton(4));
    await user.click(screen.getByRole("button", { name: "Copy ingredients" }));

    expect(writeText).toHaveBeenCalledExactlyOnceWith("House Sour\n\n8 oz  Bourbon\n4 dashes  Bitters\n3 oz  Lemon juice\nGarnish: Cherry");
  });

  it("copies the original amounts at ×1 and skips a missing garnish", async () => {
    const writeText = mockClipboard();
    const { user } = setup({ drink: { ...sour, garnish: undefined } });
    await user.click(screen.getByRole("button", { name: "Copy ingredients" }));
    expect(writeText).toHaveBeenCalledExactlyOnceWith("House Sour\n\n2 oz  Bourbon\n1 dash  Bitters\n3/4 oz  Lemon juice");
  });

  it("confirms with 'Copied!' and then goes back to normal", async () => {
    vi.useFakeTimers();
    mockClipboard();
    setup();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy ingredients" }));
    });
    expect(screen.getByRole("button", { name: "Copied!" })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("button", { name: "Copy ingredients" })).toBeTruthy();
  });

  it("says so when copying is not possible", async () => {
    mockExecCommand(false);
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Copy ingredients" }));
    expect(screen.getByRole("button", { name: "Couldn’t copy" })).toBeTruthy();
  });
});

describe("sharing", () => {
  describe("with a system share sheet", () => {
    it("shares the recipe text, scaled to the chosen servings", async () => {
      const share = mockNavigatorShare(async () => {});
      const { user } = setup();
      await user.click(servingButton(2));
      await user.click(screen.getByRole("button", { name: "Share recipe" }));

      expect(share).toHaveBeenCalledTimes(1);
      const data = share.mock.calls[0][0];
      expect(data.title).toBe("House Sour");
      expect(data.text).toContain("🍹 House Sour");
      expect(data.text).toContain("Scaled for 2 drinks");
      expect(data.text).toContain("• 4 oz Bourbon");
      expect(data.text).toContain("Garnish: Cherry");
    });

    it("does not show our own menu, or any message, after a successful share", async () => {
      mockNavigatorShare(async () => {});
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByRole("button", { name: "Share recipe" })).toBeTruthy();
    });

    it("does not report a failure when the person cancels", async () => {
      mockNavigatorShare(() => Promise.reject(new DOMException("closed", "AbortError")));
      const clipboard = mockClipboard();
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));

      expect(screen.getByRole("button", { name: "Share recipe" })).toBeTruthy(); // unchanged label
      expect(screen.queryByText("Couldn’t copy")).toBeNull();
      expect(screen.queryByText("Copied!")).toBeNull();
      expect(clipboard).not.toHaveBeenCalled();
    });

    it("copies to the clipboard when sharing fails, and says so", async () => {
      mockNavigatorShare(() => Promise.reject(new Error("not allowed")));
      const clipboard = mockClipboard();
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));

      expect(clipboard).toHaveBeenCalledTimes(1);
      expect(clipboard.mock.calls[0][0]).toContain("🍹 House Sour");
      expect(screen.getByRole("button", { name: "Copied!" })).toBeTruthy();
    });

    it("says so when sharing and copying both fail", async () => {
      mockNavigatorShare(() => Promise.reject(new Error("not allowed")));
      mockExecCommand(false);
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));
      expect(screen.getByRole("button", { name: "Couldn’t copy" })).toBeTruthy();
    });
  });

  describe("without a system share sheet (our own menu)", () => {
    it("opens a menu instead", async () => {
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));
      const menu = within(dialog());
      expect(menu.getByRole("button", { name: "Copy recipe" })).toBeTruthy();
      expect(menu.getByRole("link", { name: "Email" })).toBeTruthy();
      expect(menu.getByRole("button", { name: "Save as text file" })).toBeTruthy();
    });

    it("copies the recipe from the menu, closes it and confirms", async () => {
      const clipboard = mockClipboard();
      const { user } = setup();
      await user.click(servingButton(4));
      await user.click(screen.getByRole("button", { name: "Share recipe" }));
      await user.click(within(dialog()).getByRole("button", { name: "Copy recipe" }));

      expect(clipboard.mock.calls[0][0]).toContain("• 8 oz Bourbon");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByRole("button", { name: "Copied!" })).toBeTruthy();
    });

    it("says so when copying from the menu fails", async () => {
      mockExecCommand(false);
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));
      await user.click(within(dialog()).getByRole("button", { name: "Copy recipe" }));
      expect(screen.getByRole("button", { name: "Couldn’t copy" })).toBeTruthy();
    });

    it("builds an email link with the recipe", async () => {
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));
      const href = within(dialog()).getByRole("link", { name: "Email" }).getAttribute("href") ?? "";
      expect(href.startsWith("mailto:?subject=House%20Sour&body=")).toBe(true);
      expect(decodeURIComponent(href)).toContain("• 2 oz Bourbon");
      expect(href).toContain("%0D%0A"); // Windows-style line breaks, which mail apps expect
      expect(href).not.toMatch(/(?<!%0D)%0A/); // no bare line feed left
    });

    it("saves a text file named after the recipe and closes the menu", async () => {
      const dl = captureDownloads();
      const { user } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));
      await user.click(within(dialog()).getByRole("button", { name: "Save as text file" }));

      expect(dl.fileNames).toEqual(["house-sour.txt"]);
      expect(await dl.blobs[0].text()).toContain("🍹 House Sour");
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("closes with its own close button", async () => {
      const { user, onClose } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));
      await user.click(screen.getByRole("button", { name: "Close share menu" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(onClose).not.toHaveBeenCalled();
    });
  });
});

describe("closing", () => {
  it("closes with the Close button", async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when the dark background is clicked, but not when the recipe is", async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByText("Bourbon"));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole("heading", { level: 2 }).closest("div.fixed") as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  describe("Escape key", () => {
    it("closes the recipe", async () => {
      const { user, onClose } = setup();
      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("ignores other keys", async () => {
      const { user, onClose } = setup();
      await user.keyboard("a{Enter}{Tab}");
      expect(onClose).not.toHaveBeenCalled();
    });

    it("closes only the share menu first, then the recipe", async () => {
      const { user, onClose } = setup();
      await user.click(screen.getByRole("button", { name: "Share recipe" }));
      expect(screen.getByRole("dialog")).toBeTruthy();

      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(onClose).not.toHaveBeenCalled();

      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("stops listening once the window is gone", async () => {
      const { user, onClose, unmount } = setup();
      unmount();
      await user.keyboard("{Escape}");
      expect(onClose).not.toHaveBeenCalled();
    });
  });
});

describe("your own recipes versus built-in ones", () => {
  it("lets you edit and delete your own recipe", async () => {
    const { user, onEdit, onDelete, onClose } = setup();
    expect(screen.getByText("✎ Your recipe")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledExactlyOnceWith(sour);

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledExactlyOnceWith("custom-7");
    expect(onClose).toHaveBeenCalledTimes(1); // the window closes after deleting
  });

  it("offers no Edit, Delete or 'Your recipe' badge on a built-in recipe", () => {
    setup({ drink: { ...sour, id: "negroni", custom: undefined } });
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(screen.queryByText("✎ Your recipe")).toBeNull();
  });
});
