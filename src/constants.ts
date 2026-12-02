import type { Category, Difficulty, GlassType, Strength } from "./types";

export const CATEGORIES: Category[] = ["Whiskey", "Gin", "Rum", "Tequila", "Vodka", "Brandy", "Bubbly", "Mocktail"];

export const STRENGTHS: Strength[] = ["Non-Alcoholic", "Light", "Medium", "Strong"];

export const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  Easy: "#7fae7a",
  Intermediate: "#d1892f",
  Advanced: "#c1553b",
};

export const NOTE_MAX_LENGTH = 2000;

export type SortKey =
  | "default"
  | "name-asc"
  | "name-desc"
  | "strength-asc"
  | "strength-desc"
  | "difficulty-asc"
  | "difficulty-desc";

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "default", label: "Default (my recipes first)" },
  { value: "name-asc", label: "Name A → Z" },
  { value: "name-desc", label: "Name Z → A" },
  { value: "strength-asc", label: "Strength: lightest first" },
  { value: "strength-desc", label: "Strength: strongest first" },
  { value: "difficulty-asc", label: "Difficulty: easiest first" },
  { value: "difficulty-desc", label: "Difficulty: hardest first" },
];

export const DIFFICULTIES: Difficulty[] = ["Easy", "Intermediate", "Advanced"];

export const GLASSES: GlassType[] = ["coupe", "rocks", "highball", "martini", "mule", "flute", "hurricane", "collins", "mug", "margarita", "wine"];
