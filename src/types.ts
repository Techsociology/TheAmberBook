export type GlassType =
  | "coupe"
  | "rocks"
  | "highball"
  | "martini"
  | "mule"
  | "flute"
  | "hurricane"
  | "collins"
  | "mug"
  | "margarita"
  | "wine";

export type Category =
  | "Whiskey"
  | "Gin"
  | "Rum"
  | "Tequila"
  | "Vodka"
  | "Brandy"
  | "Bubbly"
  | "Mocktail";

export type Strength = "Non-Alcoholic" | "Light" | "Medium" | "Strong";

export type Difficulty = "Easy" | "Intermediate" | "Advanced";

export interface Ingredient {
  amount: string;
  item: string;
}

export interface Drink {
  id: string;
  name: string;
  category: Category;
  glass: GlassType;
  strength: Strength;
  difficulty: Difficulty;
  tags: string[];
  description: string;
  ingredients: Ingredient[];
  garnish?: string;
  method: string[];
  custom?: boolean;
}
