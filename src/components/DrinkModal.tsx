import { useEffect, useState } from "react";
import type { Drink } from "../types";
import GlassIcon from "./GlassIcon";
import { DIFFICULTY_COLOR, NOTE_MAX_LENGTH } from "../constants";
import { recipeToText } from "../recipeText";
import { canNativeShare, copyText, shareText } from "../share";
import ShareMenu from "./ShareMenu";

interface DrinkModalProps {
  drink: Drink | null;
  isFavorite: boolean;
  note: string;
  onNoteChange: (id: string, text: string) => void;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
  onEdit: (drink: Drink) => void;
  /** Tapping a tag closes the recipe and shows every drink with that tag. */
  onTagClick: (tag: string) => void;
  onDelete: (id: string) => void;
}

// A quantity like "2", "3/4", "1 1/2" or "0.5"; ranges like "2-3" are two of them.
const NUMBER = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+`;
const QUANTITY = new RegExp(String.raw`^(${NUMBER})(?:(\s*[-–]\s*)(${NUMBER}))?`);

function parseNumber(text: string): number {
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
function formatNumber(n: number): string {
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
function scaleAmount(amount: string, multiplier: number): string {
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

export default function DrinkModal({
  drink,
  isFavorite,
  note,
  onNoteChange,
  onToggleFavorite,
  onClose,
  onEdit,
  onTagClick,
  onDelete,
}: DrinkModalProps) {
  const [servings, setServings] = useState(1);
  // Which button just did something, and whether it worked (shown for 2 seconds).
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [feedback, setFeedback] = useState<{ button: "copy" | "share"; ok: boolean } | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key !== "Escape") return; if (showShareMenu) setShowShareMenu(false); else onClose(); };
    addEventListener("keydown", handler);
    document.body.style.overflow = drink ? "hidden" : "";
    return () => {
      removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [drink, onClose, showShareMenu]);

  // Reset servings when drink changes
  useEffect(() => { setServings(1); setShowShareMenu(false); }, [drink?.id]);

  if (!drink) return null;

  const flash = (button: "copy" | "share", ok: boolean) => {
    setFeedback({ button, ok });
    setTimeout(() => setFeedback(null), 2000);
  };
  const copyOk = feedback?.button === "copy" && feedback.ok;
  const copyFailed = feedback?.button === "copy" && !feedback.ok;
  const shareOk = feedback?.button === "share" && feedback.ok;
  const shareFailed = feedback?.button === "share" && !feedback.ok;

  const handleCopyIngredients = async () => {
    const lines = drink.ingredients.map((ing) => `${scaleAmount(ing.amount, servings)}  ${ing.item}`);
    if (drink.garnish) lines.push(`Garnish: ${drink.garnish}`);
    flash("copy", await copyText(`${drink.name}\n\n${lines.join("\n")}`));
  };

  const recipeText = recipeToText(drink, servings, (amount) => scaleAmount(amount, servings));

  const handleShare = async () => {
    // No system share sheet (Windows/Linux app, some browsers): show our own small menu.
    if (!canNativeShare()) {
      setShowShareMenu(true);
      return;
    }
    const outcome = await shareText(drink.name, recipeText);
    if (outcome === "copied") flash("share", true);
    else if (outcome === "failed") flash("share", false);
  };

  // No confirmation dialog: the app shows an Undo message after deleting.
  const handleDelete = () => {
    onDelete(drink.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(10, 8, 5, 0.72)", backdropFilter: "blur(3px)" }}
      onClick={onClose}
    >
      <div
        className="animate-pop-in bar-scrollbar relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-0"
        style={{
          background: "linear-gradient(165deg, var(--panel), var(--panel-2))",
          borderColor: "var(--border-strong)",
          boxShadow: "0 30px 60px -20px rgba(0,0,0,0.6)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b p-6" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl"
              style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
            >
              <GlassIcon type={drink.glass} className="h-10 w-10" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest" style={{ color: "var(--accent)" }}>
                <span>{drink.category} · {drink.strength}</span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    color: DIFFICULTY_COLOR[drink.difficulty],
                    border: `1px solid ${DIFFICULTY_COLOR[drink.difficulty]}55`,
                  }}
                >
                  {drink.difficulty}
                </span>
              </div>
              <h2 className="font-display text-2xl font-bold" style={{ color: "var(--text)" }}>
                {drink.name}
              </h2>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => onToggleFavorite(drink.id)}
              className="flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-110"
              style={{ color: isFavorite ? "var(--accent)" : "var(--text-faint)", background: "var(--panel-3)" }}
              aria-label="Toggle favorite"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s-7.5-4.6-10.2-9.2C.3 8.7 1.7 5 5.2 4.2c2-.4 4 .5 5.1 2.2 1-1.7 3.1-2.6 5.1-2.2 3.5.8 4.9 4.5 3.4 7.6C19.5 16.4 12 21 12 21z" />
              </svg>
            </button>
            <button
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-110"
              style={{ background: "var(--panel-3)", color: "var(--text-muted)" }}
              aria-label="Close"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Serving multiplier */}
        <div className="flex items-center gap-4 border-b px-6 py-3" style={{ borderColor: "var(--border)" }}>
          <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-faint)" }}>
            Servings
          </span>
          <div className="flex items-center gap-2">
            {[1, 2, 4, 8].map((n) => (
              <button
                key={n}
                onClick={() => setServings(n)}
                className="h-8 w-8 rounded-full text-xs font-bold transition-colors"
                style={
                  servings === n
                    ? { background: "var(--accent)", color: "var(--accent-contrast)" }
                    : { background: "var(--panel-3)", color: "var(--text-muted)" }
                }
              >
                ×{n}
              </button>
            ))}
          </div>
          {servings > 1 && (
            <span className="text-xs" style={{ color: "var(--text-faint)" }}>
              Scaled for {servings} drinks
            </span>
          )}
        </div>

        {/* Body */}
        <div className="grid gap-6 p-6 sm:grid-cols-2">
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
              Ingredients
            </h3>
            <ul className="space-y-2">
              {drink.ingredients.map((ing, i) => (
                <li key={i} className="flex justify-between gap-3 border-b border-dashed pb-2 text-sm" style={{ borderColor: "var(--border)" }}>
                  <span style={{ color: "var(--text)" }}>{ing.item}</span>
                  <span className="shrink-0 font-semibold tabular-nums" style={{ color: "var(--text-muted)" }}>
                    {scaleAmount(ing.amount, servings)}
                  </span>
                </li>
              ))}
            </ul>
            {drink.garnish && (
              <p className="mt-4 text-sm">
                <span className="font-semibold" style={{ color: "var(--accent)" }}>Garnish: </span>
                <span style={{ color: "var(--text-muted)" }}>{drink.garnish}</span>
              </p>
            )}
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
              Method
            </h3>
            <ol className="space-y-3">
              {drink.method.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm" style={{ color: "var(--text-muted)" }}>
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                    style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
                  >
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="sm:col-span-2">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--accent)" }}>
              My notes
            </h3>
            <textarea
              value={note}
              onChange={(e) => onNoteChange(drink.id, e.target.value)}
              maxLength={NOTE_MAX_LENGTH}
              rows={3}
              aria-label={`My notes for ${drink.name}`}
              placeholder="Your own notes — e.g. less syrup next time…"
              className="w-full resize-y rounded-xl border p-3 text-sm outline-none"
              style={{ background: "var(--panel-3)", borderColor: "var(--border-strong)", color: "var(--text)" }}
            />
          </div>
        </div>

        {/* Footer: tags + actions */}
        <div className="border-t p-6 pt-4" style={{ borderColor: "var(--border)" }}>
          <div className="flex flex-wrap gap-2">
            {drink.tags.map((tag) => (
              <button
                type="button"
                key={tag}
                onClick={() => onTagClick(tag)}
                title={`Show all #${tag} drinks`}
                className="rounded-full px-3 py-1 text-xs transition-colors hover:brightness-125"
                style={{ background: "var(--panel-3)", color: "var(--text-faint)" }}
              >
                #{tag}
              </button>
            ))}
            {drink.custom && (
              <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                ✎ Your recipe
              </span>
            )}
          </div>

          {/* Action buttons */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopyIngredients}
              className="flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors"
              style={{ borderColor: "var(--border-strong)", color: copyOk ? "var(--accent)" : copyFailed ? "var(--danger)" : "var(--text-muted)", background: "var(--panel-3)" }}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
                {copyOk
                  ? <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  : <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>
                }
              </svg>
              {copyOk ? "Copied!" : copyFailed ? "Couldn’t copy" : "Copy ingredients"}
            </button>

            <button
              onClick={handleShare}
              className="flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors"
              style={{ borderColor: "var(--border-strong)", color: shareOk ? "var(--accent)" : shareFailed ? "var(--danger)" : "var(--text-muted)", background: "var(--panel-3)" }}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
                {shareOk
                  ? <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  : <path strokeLinecap="round" strokeLinejoin="round" d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13" />
                }
              </svg>
              {shareOk ? "Copied!" : shareFailed ? "Couldn’t copy" : "Share recipe"}
            </button>

            {drink.custom && (
              <button
                onClick={() => onEdit(drink)}
                className="flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors"
                style={{ borderColor: "var(--border-strong)", color: "var(--text-muted)", background: "var(--panel-3)" }}
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                Edit
              </button>
            )}

            {drink.custom && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors"
                style={{ borderColor: "#c1553b44", color: "var(--danger)", background: "rgba(193,85,59,0.08)" }}
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
                  <polyline points="3 6 5 6 21 6" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                Delete
              </button>
            )}
          </div>
        </div>
      </div>

      {showShareMenu && (
        <ShareMenu
          title={drink.name}
          text={recipeText}
          onCopy={async () => {
            setShowShareMenu(false);
            flash("share", await copyText(recipeText));
          }}
          onClose={() => setShowShareMenu(false)}
        />
      )}
    </div>
  );
}
