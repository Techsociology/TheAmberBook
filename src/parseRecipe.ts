import type { Category, Difficulty, GlassType, Ingredient, Strength } from "./types";
import { CATEGORIES, DIFFICULTIES, GLASSES, STRENGTHS } from "./constants";

/** Whatever could be read from pasted recipe text. Fields that were not found are left out / empty. */
export interface ParsedRecipe {
  name?: string;
  category?: Category;
  glass?: GlassType;
  strength?: Strength;
  difficulty?: Difficulty;
  description?: string;
  garnish?: string;
  ingredients: Ingredient[];
  method: string[];
}

// ---------------------------------------------------------------- patterns

const FRACTIONS: Record<string, string> = { "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8" };

const NUMBER = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+`;
const QUANTITY = String.raw`(?:${NUMBER})(?:\s*[-–]\s*(?:${NUMBER}))?`;
const UNIT = String.raw`(?:oz|ounces?|ml|cl|litres?|liters?|tsp|teaspoons?|tbsp|tablespoons?|cups?|dash(?:es)?|drops?|splash(?:es)?|slices?|wedges?|leaves|leaf|sprigs?|parts?|pinch(?:es)?|cubes?|bar\s?spoons?|shots?|jiggers?)`;

const LEADING_QUANTITY = new RegExp(String.raw`^(${QUANTITY})\s*(${UNIT})?\b\.?\s*(?:of\s+)?(.*)$`, "i");
const TRAILING_QUANTITY = new RegExp(String.raw`^(.+?)\s*(?:[-–:]|\()\s*(${QUANTITY}\s*(?:${UNIT})?)\)?$`, "i");
const A_MEASURE = /^(?:a|an|one)\s+(splash|dash|pinch|drop|slice|wedge|sprig|handful)\b(?:\s+of)?\s+(.*)$/i;
const WORD_MEASURE = /^(pinch|splash|dash|handful|top)\b(?:\s+up)?(?:\s+(?:of|with|off with))?\s*(.*)$/i;

const INGREDIENTS_HEADER = /^(?:ingredients?|you(?:'|’)ll need|what you(?:'|’)ll need|what you need)\s*(?::\s*(.*))?$/i;
const METHOD_HEADER = /^(?:method|instructions?|directions?|preparation|procedure|steps?|how to (?:make|prepare|mix)(?: it)?)\s*(?::\s*(.*))?$/i;
const GARNISH_LINE = /^garnish(?:ed)?\s*(?:with\b|:|-|–)\s*(.+)$/i;
const KEYED = /^(category|type|spirit|base|strength|difficulty|level|glass|glassware)\s*[:\-–]\s*(.+)$/i;
const IGNORED = /^(?:scaled for\b|serves\b|servings?\b|yield\b|makes\b|prep time\b|time\b)/i;

const SPIRITS: [Category, RegExp][] = [
  ["Whiskey", /\b(whisk(?:e)?y|bourbon|rye|scotch)\b/i],
  ["Gin", /\bgin\b/i],
  ["Rum", /\brum\b/i],
  ["Tequila", /\b(tequila|mezcal)\b/i],
  ["Vodka", /\bvodka\b/i],
  ["Brandy", /\b(brandy|cognac|calvados|pisco)\b/i],
  ["Bubbly", /\b(prosecco|champagne|sparkling wine|cava)\b/i],
];

const GLASS_WORDS: [GlassType, RegExp][] = [
  ["mule", /\b(copper mug|moscow mule mug|mule mug|mule)\b/i],
  ["rocks", /\b(rocks|old[- ]fashioned glass|lowball|tumbler)\b/i],
  ["highball", /\bhighball\b/i],
  ["collins", /\bcollins\b/i],
  ["martini", /\b(martini|cocktail glass)\b/i],
  ["coupe", /\b(coupe|coupette)\b/i],
  ["flute", /\bflute\b/i],
  ["hurricane", /\bhurricane\b/i],
  ["margarita", /\bmargarita glass\b/i],
  ["wine", /\b(wine glass|goblet)\b/i],
  ["mug", /\b(mug|heatproof glass)\b/i],
];

// ---------------------------------------------------------------- small helpers

const matchKnown = <T extends string>(list: readonly T[], text: string): T | undefined =>
  list.find((item) => item.toLowerCase() === text.trim().toLowerCase());

/** Removes markdown, emoji and bullets from the start of a line. */
function cleanLine(raw: string): string {
  return raw
    .trim()
    .replace(/^[#>\s]+/, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .trim();
}

/** "1½" -> "1 1/2", "¾" -> "3/4" */
const normalizeFractions = (s: string) =>
  s.replace(/(\d)\s*([½¼¾⅓⅔⅛])/g, (_, d: string, f: string) => `${d} ${FRACTIONS[f]}`).replace(/[½¼¾⅓⅔⅛]/g, (f) => FRACTIONS[f]);

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** "2 oz Gin", "1 1/2 oz gin", "2-3 dashes bitters", "Top soda water", "Gin - 2 oz" -> { amount, item } */
export function parseIngredientLine(line: string): Ingredient {
  const text = normalizeFractions(line.trim());

  const lead = text.match(LEADING_QUANTITY);
  if (lead) {
    const [, number, unit, rest] = lead;
    // "2 cherries": the "unit" was really the item.
    if (!rest.trim() && unit) return { amount: number.trim(), item: unit };
    if (rest.trim() || unit) return { amount: `${number}${unit ? " " + unit : ""}`.trim(), item: rest.trim() || unit };
  }

  const a = text.match(A_MEASURE);
  if (a) return { amount: `1 ${a[1].toLowerCase()}`, item: a[2].trim() };

  const word = text.match(WORD_MEASURE);
  if (word && word[2].trim()) return { amount: capitalize(word[1].toLowerCase()), item: word[2].trim() };

  const trail = text.match(TRAILING_QUANTITY);
  if (trail) return { amount: trail[2].trim(), item: trail[1].trim() };

  return { amount: "", item: text };
}

const looksLikeIngredient = (line: string) =>
  new RegExp(String.raw`^(?:${QUANTITY}|pinch|splash|dash|handful|top|a |an |one )`, "i").test(line) ||
  (line.length < 45 && !/[.!?]$/.test(line));

const NUMBERED = /^(?:step\s*)?\d+\s*[.):\-–]\s+/i;
const looksLikeStep = (line: string) => NUMBERED.test(line) || (line.length >= 35 && /[.!?]$/.test(line));

/** Numbered steps may wrap onto the next line; sentences in one paragraph become separate steps. */
function toSteps(lines: string[]): string[] {
  const numbered = lines.filter((l) => NUMBERED.test(l)).length >= 2;
  let steps: string[] = [];
  for (const line of lines) {
    if (NUMBERED.test(line)) steps.push(line.replace(NUMBERED, "").trim());
    else if (numbered && steps.length) steps[steps.length - 1] += " " + line;
    else steps.push(line);
  }
  if (steps.length === 1) steps = steps[0].split(/(?<=[.!?])\s+(?=[A-Z])/);
  return steps.map((s) => s.trim()).filter(Boolean);
}

// ---------------------------------------------------------------- the parser

export function parseRecipeText(input: string): ParsedRecipe {
  const text = normalizeFractions(input.replace(/\r\n?/g, "\n"));

  const result: ParsedRecipe = { ingredients: [], method: [] };
  const head: string[] = [];
  const ingredientLines: string[] = [];
  const methodLines: string[] = [];
  let section: "head" | "ingredients" | "method" = "head";
  let sawIngredientsHeader = false;
  let sawMethodHeader = false;

  const bucket = () => (section === "ingredients" ? ingredientLines : section === "method" ? methodLines : head);

  for (const raw of text.split("\n")) {
    const line = cleanLine(raw);
    if (!line || IGNORED.test(line)) continue;

    const garnish = line.match(GARNISH_LINE);
    if (garnish) {
      result.garnish = garnish[1].trim();
      continue;
    }

    const ing = line.match(INGREDIENTS_HEADER);
    if (ing) {
      section = "ingredients";
      sawIngredientsHeader = true;
      if (ing[1]?.trim()) ingredientLines.push(ing[1].trim());
      continue;
    }
    const met = line.match(METHOD_HEADER);
    if (met) {
      section = "method";
      sawMethodHeader = true;
      if (met[1]?.trim()) methodLines.push(met[1].trim());
      continue;
    }

    const keyed = line.match(KEYED);
    if (keyed) {
      const key = keyed[1].toLowerCase();
      const value = keyed[2].trim();
      if (["category", "type", "spirit", "base"].includes(key)) result.category ??= matchKnown(CATEGORIES, value);
      else if (key === "strength") result.strength ??= matchKnown(STRENGTHS, value);
      else if (["difficulty", "level"].includes(key)) result.difficulty ??= matchKnown(DIFFICULTIES, value);
      else result.glass ??= GLASS_WORDS.find(([, rx]) => rx.test(value))?.[0];
      continue;
    }

    // "Whiskey · Strong · Easy": a line made only of known category / strength / difficulty words.
    const tokens = line.split(/\s*[·|•,/]\s*|\s+[-–]\s+/).filter(Boolean);
    const known = tokens.map((t) => ({ c: matchKnown(CATEGORIES, t), s: matchKnown(STRENGTHS, t), d: matchKnown(DIFFICULTIES, t) }));
    if (tokens.length >= 2 && tokens.length <= 4 && known.every((k) => k.c || k.s || k.d)) {
      for (const k of known) {
        if (k.c) result.category ??= k.c;
        if (k.s) result.strength ??= k.s;
        if (k.d) result.difficulty ??= k.d;
      }
      continue;
    }

    bucket().push(line);
  }

  // Name: the first line before any section.
  if (head.length) result.name = head.shift()!.replace(/^(?:recipe|cocktail|drink)\s*[:\-–]\s*/i, "").slice(0, 80).trim();

  // No headers at all: sort the remaining lines by what they look like.
  if (!sawIngredientsHeader && !sawMethodHeader) {
    const description: string[] = [];
    for (const line of head) {
      if (NUMBERED.test(line) && ingredientLines.length) methodLines.push(line);
      else if (new RegExp(`^(?:${QUANTITY})\\s*${UNIT}\\b`, "i").test(line) || /^(pinch|splash|dash|top)\b/i.test(line)) ingredientLines.push(line);
      else if (ingredientLines.length || methodLines.length) methodLines.push(line);
      else description.push(line);
    }
    head.length = 0;
    head.push(...description);
  }

  // Ingredients header but no method header: the steps follow the ingredient list.
  if (sawIngredientsHeader && !sawMethodHeader) {
    const firstStep = ingredientLines.findIndex((l, i) => i > 0 && looksLikeStep(l) && !looksLikeIngredient(l));
    if (firstStep > 0) methodLines.push(...ingredientLines.splice(firstStep));
  }

  result.ingredients = ingredientLines.map(parseIngredientLine).filter((i) => i.item);
  result.method = toSteps(methodLines);
  if (head.length) result.description = head.join(" ").trim();

  // Guess the spirit from the first ingredient that names one.
  if (!result.category) {
    for (const ing of result.ingredients) {
      const hit = SPIRITS.find(([, rx]) => rx.test(ing.item));
      if (hit) {
        result.category = hit[0];
        break;
      }
    }
  }

  // Glass: only from explicit "Glass:" lines (handled above) or the method ("strain into a coupe").
  result.glass ??= GLASS_WORDS.find(([g, rx]) => GLASSES.includes(g) && result.method.some((step) => rx.test(step)))?.[0];

  return result;
}
