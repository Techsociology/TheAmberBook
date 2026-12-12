import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import type { Category, Difficulty, Drink, GlassType, Ingredient, Strength } from "../types";
import GlassIcon from "./GlassIcon";
import { CATEGORIES, STRENGTHS, DIFFICULTIES, GLASSES, DIFFICULTY_COLOR } from "../constants";
import { normalizeName } from "../names";
import { parseRecipeText } from "../parseRecipe";

interface AddDrinkModalProps {
  onClose: () => void;
  onSave: (drink: Drink) => void;
  editDrink?: Drink; // when set, we're editing an existing drink
  /** Every recipe in the book, used to warn about duplicate names. */
  existingDrinks: Drink[];
}

const inputStyle: CSSProperties = {
  background: "var(--bg-soft)",
  border: "1px solid var(--border)",
  color: "var(--text)",
};

export default function AddDrinkModal({ onClose, onSave, editDrink, existingDrinks }: AddDrinkModalProps) {
  const isEdit = !!editDrink;

  const [name, setName] = useState(editDrink?.name ?? "");
  const [category, setCategory] = useState<Category>(editDrink?.category ?? "Gin");
  const [glass, setGlass] = useState<GlassType>(editDrink?.glass ?? "coupe");
  const [strength, setStrength] = useState<Strength>(editDrink?.strength ?? "Medium");
  const [difficulty, setDifficulty] = useState<Difficulty>(editDrink?.difficulty ?? "Easy");
  const [description, setDescription] = useState(editDrink?.description ?? "");
  const [garnish, setGarnish] = useState(editDrink?.garnish ?? "");
  const [tagsInput, setTagsInput] = useState(editDrink?.tags.join(", ") ?? "");
  const [ingredients, setIngredients] = useState<Ingredient[]>(editDrink?.ingredients ?? [{ amount: "", item: "" }]);
  const [method, setMethod] = useState<string[]>(editDrink?.method ?? [""]);
  const [error, setError] = useState("");

  // Duplicate-name warning: a recipe with the same name (ignoring case, accents and punctuation) already exists.
  const nameKey = normalizeName(name);
  const duplicate = nameKey ? existingDrinks.find((d) => d.id !== editDrink?.id && normalizeName(d.name) === nameKey) : undefined;
  const [confirmedDuplicate, setConfirmedDuplicate] = useState(false);
  useEffect(() => setConfirmedDuplicate(false), [nameKey]);

  // "Paste a recipe": read a pasted text and fill in the form (nothing is saved until the user clicks Save).
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteMessage, setPasteMessage] = useState("");

  const handleFillFromPaste = () => {
    const parsed = parseRecipeText(pasteText);
    const filled: string[] = [];
    if (parsed.name) { setName(parsed.name); filled.push("name"); }
    if (parsed.category) { setCategory(parsed.category); filled.push("category"); }
    if (parsed.strength) { setStrength(parsed.strength); filled.push("strength"); }
    if (parsed.difficulty) { setDifficulty(parsed.difficulty); filled.push("difficulty"); }
    if (parsed.glass) { setGlass(parsed.glass); filled.push("glass"); }
    if (parsed.description) { setDescription(parsed.description); filled.push("description"); }
    if (parsed.garnish) { setGarnish(parsed.garnish); filled.push("garnish"); }
    if (parsed.ingredients.length) {
      setIngredients(parsed.ingredients);
      filled.push(`${parsed.ingredients.length} ${parsed.ingredients.length === 1 ? "ingredient" : "ingredients"}`);
    }
    if (parsed.method.length) {
      setMethod(parsed.method);
      filled.push(`${parsed.method.length} ${parsed.method.length === 1 ? "step" : "steps"}`);
    }

    if (filled.length === 0) {
      setPasteMessage("Couldn\u2019t find a recipe in that text. Try pasting the name, the ingredients and the method.");
      return;
    }
    setError("");
    setPasteText("");
    setPasteOpen(false);
    setPasteMessage(`Filled in: ${filled.join(", ")}. Please check everything, then click Save.`);
  };

  const updateIngredient = (idx: number, field: keyof Ingredient, value: string) =>
    setIngredients((prev) => prev.map((ing, i) => (i === idx ? { ...ing, [field]: value } : ing)));

  const updateStep = (idx: number, value: string) =>
    setMethod((prev) => prev.map((s, i) => (i === idx ? value : s)));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanIngredients = ingredients
      .map((i) => ({ amount: i.amount.trim(), item: i.item.trim() }))
      .filter((i) => i.item);
    const cleanMethod = method.map((s) => s.trim()).filter(Boolean);
    if (!name.trim()) { setError("Give your drink a name."); return; }
    if (cleanIngredients.length === 0) { setError("Add at least one ingredient."); return; }
    if (cleanMethod.length === 0) { setError("Add at least one method step."); return; }
    if (duplicate && !confirmedDuplicate) {
      // First click: warn. Saving again with the same name is allowed ("Save anyway").
      setError("");
      setConfirmedDuplicate(true);
      return;
    }

    setError("");
    const tags = tagsInput.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    const drink: Drink = {
      id: editDrink?.id ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      category,
      glass,
      strength,
      difficulty,
      description: description.trim() || `A house recipe featuring ${category.toLowerCase()}.`,
      garnish: garnish.trim() || undefined,
      tags: tags.length ? tags : ["house recipe"],
      ingredients: cleanIngredients,
      method: cleanMethod,
      custom: true,
    };
    onSave(drink);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(10, 8, 5, 0.72)", backdropFilter: "blur(3px)" }}
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="animate-pop-in bar-scrollbar max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-6"
        style={{
          background: "linear-gradient(165deg, var(--panel), var(--panel-2))",
          borderColor: "var(--border-strong)",
          boxShadow: "0 30px 60px -20px rgba(0,0,0,0.6)",
        }}
      >
        {/* Header */}
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold" style={{ color: "var(--text)" }}>
            {isEdit ? "Edit Recipe" : "Add Your Own Recipe"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full"
            style={{ background: "var(--panel-3)", color: "var(--text-muted)" }}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {/* Paste a recipe (new recipes only) */}
        {!isEdit && (
          <div className="mb-4">
            <button
              type="button"
              onClick={() => setPasteOpen((open) => !open)}
              aria-expanded={pasteOpen}
              className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold"
              style={{ borderColor: "var(--border-strong)", color: "var(--text)", background: "var(--panel-3)" }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 4h6v3H9zM7 6H5v14h14V6h-2" />
              </svg>
              Paste a recipe
            </button>

            {pasteOpen && (
              <div className="mt-3 flex flex-col gap-2">
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={6}
                  autoFocus
                  aria-label="Recipe text to paste"
                  placeholder={"Paste a recipe here — for example one a friend sent you.\nName, ingredients and method are filled in for you."}
                  className="rounded-lg px-3 py-2 text-sm"
                  style={inputStyle}
                />
                <div>
                  <button
                    type="button"
                    onClick={handleFillFromPaste}
                    disabled={!pasteText.trim()}
                    className="rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-40"
                    style={{ background: "var(--accent)", color: "var(--accent-contrast)" }}
                  >
                    Fill the form
                  </button>
                </div>
              </div>
            )}

            {pasteMessage && (
              <p role="status" className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>
                {pasteMessage}
              </p>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Name */}
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide sm:col-span-2" style={{ color: "var(--text-faint)" }}>
            Drink name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Smoky Amber Fizz" aria-describedby={duplicate ? "duplicate-name-warning" : undefined} className="rounded-lg px-3 py-2 text-sm font-normal normal-case" style={inputStyle} />
          </label>
          {duplicate && (
            <p id="duplicate-name-warning" role="status" className="-mt-2 text-xs sm:col-span-2" style={{ color: confirmedDuplicate ? "var(--danger)" : "var(--accent)" }}>
              {duplicate.custom ? "You already have a recipe called" : "There is already a built-in recipe called"} “{duplicate.name}”.
              {confirmedDuplicate ? " Click “Save anyway” to add it with the same name, or change the name." : " Use a different name, or save it anyway."}
            </p>
          )}

          {/* Category */}
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-faint)" }}>
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className="rounded-lg px-3 py-2 text-sm font-normal normal-case" style={inputStyle}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>

          {/* Strength */}
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-faint)" }}>
            Strength
            <select value={strength} onChange={(e) => setStrength(e.target.value as Strength)} className="rounded-lg px-3 py-2 text-sm font-normal normal-case" style={inputStyle}>
              {STRENGTHS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          {/* Difficulty */}
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide sm:col-span-2" style={{ color: "var(--text-faint)" }}>
            Difficulty
            <div className="flex gap-2">
              {DIFFICULTIES.map((d) => (
                <button
                  type="button"
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className="flex-1 rounded-lg border py-2 text-sm font-semibold transition-colors"
                  style={
                    difficulty === d
                      ? { borderColor: DIFFICULTY_COLOR[d], background: `${DIFFICULTY_COLOR[d]}22`, color: DIFFICULTY_COLOR[d] }
                      : { borderColor: "var(--border)", background: "transparent", color: "var(--text-faint)" }
                  }
                >
                  {d}
                </button>
              ))}
            </div>
          </label>

          {/* Glassware */}
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide sm:col-span-2" style={{ color: "var(--text-faint)" }}>
            Glassware
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-11">
              {GLASSES.map((g) => (
                <button
                  type="button"
                  key={g}
                  onClick={() => setGlass(g)}
                  title={g}
                  className="flex h-10 items-center justify-center rounded-lg border transition-colors"
                  style={{
                    borderColor: glass === g ? "var(--accent)" : "var(--border)",
                    background: glass === g ? "var(--accent-soft)" : "transparent",
                    color: glass === g ? "var(--accent)" : "var(--text-faint)",
                  }}
                >
                  <GlassIcon type={g} className="h-5 w-5" />
                </button>
              ))}
            </div>
          </label>

          {/* Description */}
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide sm:col-span-2" style={{ color: "var(--text-faint)" }}>
            Description
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="A short one-liner about the drink" className="rounded-lg px-3 py-2 text-sm font-normal normal-case" style={inputStyle} />
          </label>

          {/* Garnish + Tags */}
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-faint)" }}>
            Garnish
            <input value={garnish} onChange={(e) => setGarnish(e.target.value)} placeholder="e.g. Orange twist" className="rounded-lg px-3 py-2 text-sm font-normal normal-case" style={inputStyle} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-faint)" }}>
            Tags (comma separated)
            <input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="citrusy, shaken, tart" className="rounded-lg px-3 py-2 text-sm font-normal normal-case" style={inputStyle} />
          </label>
        </div>

        {/* Ingredients */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--accent)" }}>Ingredients</h3>
            <button type="button" onClick={() => setIngredients((p) => [...p, { amount: "", item: "" }])} className="text-xs font-semibold" style={{ color: "var(--accent)" }}>
              + Add ingredient
            </button>
          </div>
          <div className="space-y-2">
            {ingredients.map((ing, i) => (
              <div key={i} className="flex gap-2">
                <input value={ing.amount} onChange={(e) => updateIngredient(i, "amount", e.target.value)} placeholder="2 oz" className="w-24 rounded-lg px-3 py-2 text-sm" style={inputStyle} />
                <input value={ing.item} onChange={(e) => updateIngredient(i, "item", e.target.value)} placeholder="Gin" className="flex-1 rounded-lg px-3 py-2 text-sm" style={inputStyle} />
                {ingredients.length > 1 && (
                  <button type="button" onClick={() => setIngredients((p) => p.filter((_, idx) => idx !== i))} className="rounded-lg px-2 text-sm" style={{ color: "var(--danger)" }}>✕</button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Method */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--accent)" }}>Method</h3>
            <button type="button" onClick={() => setMethod((p) => [...p, ""])} className="text-xs font-semibold" style={{ color: "var(--accent)" }}>+ Add step</button>
          </div>
          <div className="space-y-2">
            {method.map((step, i) => (
              <div key={i} className="flex gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                  {i + 1}
                </span>
                <input value={step} onChange={(e) => updateStep(i, e.target.value)} placeholder="Shake with ice and strain..." className="flex-1 rounded-lg px-3 py-2 text-sm" style={inputStyle} />
                {method.length > 1 && (
                  <button type="button" onClick={() => setMethod((p) => p.filter((_, idx) => idx !== i))} className="rounded-lg px-2 text-sm" style={{ color: "var(--danger)" }}>✕</button>
                )}
              </div>
            ))}
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-lg px-3 py-2 text-sm" style={{ background: "rgba(193,85,59,0.15)", color: "var(--danger)" }}>{error}</p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-full px-5 py-2 text-sm font-semibold" style={{ background: "var(--panel-3)", color: "var(--text-muted)" }}>
            Cancel
          </button>
          <button type="submit" className="rounded-full px-5 py-2 text-sm font-semibold shadow" style={{ background: "var(--accent)", color: "var(--accent-contrast)" }}>
            {duplicate && confirmedDuplicate ? "Save anyway" : isEdit ? "Save Changes" : "Save Recipe"}
          </button>
        </div>
      </form>
    </div>
  );
}
