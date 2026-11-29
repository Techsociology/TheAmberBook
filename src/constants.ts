import type { Category, Difficulty, Strength } from "./types";

export const CATEGORIES: Category[] = ["Whiskey", "Gin", "Rum", "Tequila", "Vodka", "Brandy", "Bubbly", "Mocktail"];

export const STRENGTHS: Strength[] = ["Non-Alcoholic", "Light", "Medium", "Strong"];

export const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  Easy: "#7fae7a",
  Intermediate: "#d1892f",
  Advanced: "#c1553b",
};
