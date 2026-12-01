import type { Category, Difficulty, GlassType, Strength } from "./types";

export const CATEGORIES: Category[] = ["Whiskey", "Gin", "Rum", "Tequila", "Vodka", "Brandy", "Bubbly", "Mocktail"];

export const STRENGTHS: Strength[] = ["Non-Alcoholic", "Light", "Medium", "Strong"];

export const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  Easy: "#7fae7a",
  Intermediate: "#d1892f",
  Advanced: "#c1553b",
};

export const NOTE_MAX_LENGTH = 2000;

export const DIFFICULTIES: Difficulty[] = ["Easy", "Intermediate", "Advanced"];

export const GLASSES: GlassType[] = ["coupe", "rocks", "highball", "martini", "mule", "flute", "hurricane", "collins", "mug", "margarita", "wine"];
