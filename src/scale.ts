// A quantity like "2", "3/4", "1 1/2" or "0.5"; ranges like "2-3" are two of them.
const NUMBER = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+`;
const QUANTITY = new RegExp(String.raw`^(${NUMBER})(?:(\s*[-–]\s*)(${NUMBER}))?`);

export function parseNumber(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .reduce((sum, part) => {
      if (part.includes("/")) {
        const [n, d] = part.split("/").map(Number);
        return sum + n / d;
      }
      return sum + parseFloat(part);
    }, 0);
}

/** Quarters read best in a recipe: 1.5 -> "1 1/2", 0.75 -> "3/4". Anything else gets up to 2 decimals. */
export function formatNumber(n: number): string {
  const quarters = Math.round(n * 4);
  if (Math.abs(n * 4 - quarters) < 1e-9) {
    const whole = Math.floor(quarters / 4);
    const rest = quarters % 4;
    const fraction = rest === 0 ? "" : rest === 2 ? "1/2" : `${rest}/4`;
    if (whole === 0) return fraction || "0";
    return fraction ? `${whole} ${fraction}` : String(whole);
  }
  return n.toFixed(2).replace(/\.?0+$/, "");
}

// Unit words that change when there is more than one ("1 splash" -> "2 splashes"). Abbreviations (oz, ml, tsp...) never change.
const COUNTABLE_UNITS = new Set([
  "splash", "dash", "pinch", "slice", "wedge", "leaf", "sprig", "drop", "cup", "part", "cube", "shot", "jigger", "piece",
  "teaspoon", "tablespoon", "ounce", "litre", "liter", "bar spoon", "barspoon",
]);

function pluralize(unit: string): string {
  if (unit.toLowerCase() === "leaf") return unit.slice(0, -1) + "ves";
  return /(sh|ch)$/i.test(unit) ? unit + "es" : unit + "s";
}

/** Scales the leading quantity (or range) of an amount: "1 1/2 oz" x2 -> "3 oz", "2-3 dashes" x2 -> "4-6 dashes". */
export function scaleAmount(amount: string, multiplier: number): string {
  if (multiplier === 1) return amount;
  const match = amount.match(QUANTITY);
  if (!match) return amount; // "Pinch", "Top", ...
  const [whole, from, separator, to] = match;
  const largest = parseNumber(to ?? from) * multiplier;
  const scaled = formatNumber(parseNumber(from) * multiplier) + (to ? separator + formatNumber(largest) : "");

  // More than one: "1 splash" x2 -> "2 splashes", "1 cup" x2 -> "2 cups" ("1/2 cup" x2 stays "1 cup").
  let rest = amount.slice(whole.length);
  const unit = rest.match(/^(\s+)(bar\s?spoon|[A-Za-z]+)\b/i);
  if (largest > 1 && unit && COUNTABLE_UNITS.has(unit[2].toLowerCase())) {
    rest = unit[1] + pluralize(unit[2]) + rest.slice(unit[0].length);
  }
  return scaled + rest;
}
