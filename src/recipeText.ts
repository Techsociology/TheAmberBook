import type { Drink } from "./types";

/**
 * The whole recipe as plain text, ready to paste into a chat.
 * `scale` adjusts each amount for the chosen number of servings.
 */
export function recipeToText(drink: Drink, servings: number, scale: (amount: string) => string): string {
  const lines = [`🍹 ${drink.name}`, `${drink.category} · ${drink.strength} · ${drink.difficulty}`];
  if (servings > 1) lines.push(`Scaled for ${servings} drinks`);
  if (drink.description.trim()) lines.push("", drink.description.trim());
  lines.push("", "Ingredients:", ...drink.ingredients.map((i) => `• ${scale(i.amount)} ${i.item}`));
  if (drink.garnish) lines.push("", `Garnish: ${drink.garnish}`);
  lines.push("", "Method:", ...drink.method.map((step, n) => `${n + 1}. ${step}`));
  return lines.join("\n");
}
