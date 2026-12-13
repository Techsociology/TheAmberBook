import { render, screen, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import App from "../src/App";
import { setupUser } from "./helpers";

export type User = ReturnType<typeof userEvent.setup>;

export function renderApp() {
  const user = setupUser();
  const view = render(<App />);
  return { user, ...view };
}

const main = () => screen.getByRole("main");

/** Names of the recipe cards on screen, in display order. */
export const cardNames = () => within(main()).queryAllByRole("heading", { level: 3 }).map((h) => h.textContent ?? "");

/** The card element of one recipe (the heading's parent is the card). */
export const cardFor = (name: string) => within(main()).getByRole("heading", { level: 3, name }).parentElement as HTMLElement;

/** The number shown in "N recipes found". */
export const foundCount = () => Number(/^(\d+)/.exec(screen.getByText(/recipes? found/).textContent ?? "")?.[1]);

/** A pill in the "Spirit:" or "Strength:" row. */
export const filterPill = (row: "Spirit" | "Strength", name: string) => {
  const rowEl = screen.getByText(`${row}:`).parentElement as HTMLElement;
  return within(rowEl).getByRole("button", { name });
};

export const searchBox = () => screen.getByPlaceholderText(/^Search by name/) as HTMLInputElement;
export const sortSelect = () => screen.getByRole("combobox") as HTMLSelectElement;
export const favoritesPill = () => screen.getByRole("button", { name: /^Favorites \(\d+\)$/ });
export const themeButton = () => screen.getByRole("button", { name: /^Theme:/ });

/** The open recipe window, found through its title. */
export const recipeModal = (name: string) => screen.getByRole("heading", { level: 2, name }).closest("div.fixed") as HTMLElement;

export async function openRecipe(user: User, name: string) {
  await user.click(cardFor(name));
  return recipeModal(name);
}

export async function closeRecipe(user: User) {
  await user.click(screen.getByRole("button", { name: "Close" }));
}

/** The text of the pop-up message at the bottom of the screen ("" when there is none). */
export const noticeText = () => screen.queryByRole("status")?.textContent ?? "";

/** Fills the Add Drink form with the minimum a recipe needs. */
export async function fillRecipeForm(user: User, v: { name: string; amount?: string; item?: string; step?: string }) {
  await user.type(screen.getByLabelText(/drink name/i), v.name);
  if (v.amount) await user.type(screen.getAllByPlaceholderText("2 oz")[0], v.amount);
  await user.type(screen.getAllByPlaceholderText("Gin")[0], v.item ?? "Gin");
  await user.type(screen.getAllByPlaceholderText(/^Shake with ice/)[0], v.step ?? "Stir with ice.");
}

/** Uploads a backup (an object is turned into JSON) through the hidden Import file input. */
export async function uploadBackup(user: User, content: unknown, fileName = "backup.json") {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const text = typeof content === "string" ? content : JSON.stringify(content);
  await user.upload(input, new File([text], fileName, { type: "application/json" }));
}

/** The version line at the bottom of the page. */
export const versionLine = () => screen.getByText(/^The Amber Book /);
