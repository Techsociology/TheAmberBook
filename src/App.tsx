import { useMemo, useRef, useState } from "react";
import { DRINKS } from "./data/drinks";
import type { Category, Drink, Strength } from "./types";
import { useAndroidBackButton } from "./hooks/useAndroidBackButton";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useTheme } from "./hooks/useTheme";
import DrinkCard from "./components/DrinkCard";
import DrinkModal from "./components/DrinkModal";
import AddDrinkModal from "./components/AddDrinkModal";
import GlassIcon from "./components/GlassIcon";
import { CATEGORIES, NOTE_MAX_LENGTH, SORT_OPTIONS, STRENGTHS, type SortKey } from "./constants";
import { filterDrinks } from "./filter";
import { asDrinks, asNotes, asStringList } from "./storage";
import { downloadBackup, isNativeApp, readBackup } from "./backup";
import { useUpdateCheck } from "./hooks/useUpdateCheck";
import { isDevBuild, versionLabel } from "./version";

const CATEGORY_FILTERS: (Category | "All")[] = ["All", ...CATEGORIES];
const STRENGTH_FILTERS: (Strength | "All")[] = ["All", ...STRENGTHS];

export default function App() {
  const { theme, mode: themeMode, cycleMode: cycleTheme } = useTheme();
  const [favorites, setFavorites] = useLocalStorage<string[]>("amber-book-favorites", [], { validate: asStringList });
  const [customDrinks, setCustomDrinks] = useLocalStorage<Drink[]>("amber-book-custom-drinks", [], { validate: asDrinks, keepCorrupt: true });
  const [notes, setNotes] = useLocalStorage<Record<string, string>>("amber-book-notes", {}, { validate: asNotes });

  const [storedSort, setStoredSort] = useLocalStorage<SortKey>("amber-book-sort", "default");
  const sortKey: SortKey = SORT_OPTIONS.some((o) => o.value === storedSort) ? storedSort : "default";
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<Category | "All">("All");
  const [strength, setStrength] = useState<Strength | "All">("All");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [tag, setTag] = useState<string | null>(null);
  const [activeDrink, setActiveDrink] = useState<Drink | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editDrink, setEditDrink] = useState<Drink | null>(null);
  const [surpriseId, setSurpriseId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean; action?: { label: string; run: () => void } } | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const showNotice = (text: string, error = false, action?: { label: string; run: () => void }, duration = 5000) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current); // an older notice must not hide this one early
    setNotice({ text, error, action });
    noticeTimer.current = setTimeout(() => setNotice(null), duration);
  };

  const { enabled: updateCheckOn, setEnabled: setUpdateCheckOn, update } = useUpdateCheck((found) =>
    showNotice(`Version ${found.version} is available.`, false, { label: "Download", run: () => window.open(found.url, "_blank", "noopener,noreferrer") }, 10000),
  );

  const allDrinks = useMemo(() => [...customDrinks, ...DRINKS], [customDrinks]);

  const filtered = useMemo(
    () => filterDrinks(allDrinks, { search, category, strength, favoritesOnly: showFavoritesOnly, favorites, tag }, sortKey),
    [allDrinks, category, strength, showFavoritesOnly, tag, favorites, search, sortKey],
  );

  // Android back button: close the top-most open window first (edit form, add form, then the recipe).
  useAndroidBackButton(() => {
    if (editDrink) setEditDrink(null);
    else if (showAddModal) setShowAddModal(false);
    else if (activeDrink) setActiveDrink(null);
    else return false;
    return true;
  });

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  };


  const handleSurprise = () => {
    const pool = filtered.length > 0 ? filtered : allDrinks;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setSurpriseId(pick.id);
    setActiveDrink(pick);
    setTimeout(() => setSurpriseId(null), 800);
  };

  const handleSaveDrink = (drink: Drink) => {
    setCustomDrinks((prev) => [drink, ...prev]);
    setShowAddModal(false);
    setActiveDrink(drink);
  };

  const handleDeleteDrink = (id: string) => {
    const index = customDrinks.findIndex((d) => d.id === id);
    if (index === -1) return;
    // Remember everything that goes with the recipe, so Undo can bring it all back.
    const deleted = customDrinks[index];
    const wasFavorite = favorites.includes(id);
    const note = notes[id];

    setCustomDrinks((prev) => prev.filter((d) => d.id !== id));
    setFavorites((prev) => prev.filter((f) => f !== id));
    setNotes((prev) => {
      const { [id]: _removed, ...rest } = prev;
      return rest;
    });

    const undo = () => {
      setCustomDrinks((prev) => (prev.some((d) => d.id === id) ? prev : [...prev.slice(0, index), deleted, ...prev.slice(index)]));
      if (wasFavorite) setFavorites((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (note) setNotes((prev) => (prev[id] ? prev : { ...prev, [id]: note }));
      showNotice(`Restored \u201c${deleted.name}\u201d.`);
    };
    showNotice(`Deleted \u201c${deleted.name}\u201d.`, false, { label: "Undo", run: undo });
  };

  const handleNoteChange = (id: string, text: string) => {
    setNotes((prev) => {
      if (text.trim() === "") {
        const { [id]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: text.slice(0, NOTE_MAX_LENGTH) };
    });
  };

  const handleEditDrink = (drink: Drink) => {
    setEditDrink(drink);
    setActiveDrink(null);
  };

  const handleSaveEdit = (updated: Drink) => {
    setCustomDrinks((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setEditDrink(null);
    setActiveDrink(updated);
  };

  const handleExport = async () => {
    const drinkIds = new Set(allDrinks.map((d) => d.id));
    const exportNotes = Object.fromEntries(Object.entries(notes).filter(([id, text]) => drinkIds.has(id) && text.trim() !== ""));
    const noteCount = Object.keys(exportNotes).length;
    if (customDrinks.length === 0 && favorites.length === 0 && noteCount === 0) {
      showNotice("You haven't added any recipes, favorites or notes yet, so there's nothing to export.", true);
      return;
    }
    try {
      const outcome = await downloadBackup(customDrinks, favorites, exportNotes);
      if (outcome === "cancelled") return;
      showNotice(
        `Exported ${customDrinks.length} ${customDrinks.length === 1 ? "recipe" : "recipes"}, ${favorites.length} ${favorites.length === 1 ? "favorite" : "favorites"} and ${noteCount} ${noteCount === 1 ? "note" : "notes"}.`,
      );
    } catch {
      showNotice("Couldn't export the backup. Please try again.", true);
    }
  };

  const handleImportFile = async (file: File) => {
    const result = await readBackup(file, new Set(allDrinks.map((d) => d.id)));
    if (!result.ok) {
      showNotice(result.error, true);
      return;
    }
    if (result.added.length > 0) setCustomDrinks((prev) => [...result.added, ...prev]);

    // Restore favorites that point at a drink we have (built-in or just imported) and aren't favorited yet.
    const knownIds = new Set([...allDrinks.map((d) => d.id), ...result.added.map((d) => d.id)]);
    const newFavorites = result.favorites.filter((id) => knownIds.has(id) && !favorites.includes(id));
    if (newFavorites.length > 0) setFavorites((prev) => [...prev, ...newFavorites.filter((id) => !prev.includes(id))]);

    // Restore notes only for drinks we have, and never overwrite a note you already wrote.
    const fileNotes = Object.entries(result.notes).filter(([id]) => knownIds.has(id));
    const newNotes = fileNotes.filter(([id]) => !notes[id]);
    const keptNotes = fileNotes.filter(([id, text]) => notes[id] && notes[id] !== text).length;
    if (newNotes.length > 0) {
      setNotes((prev) => {
        const next = { ...prev };
        for (const [id, text] of newNotes) if (!next[id]) next[id] = text;
        return next;
      });
    }

    const parts = [`Imported ${result.added.length} ${result.added.length === 1 ? "recipe" : "recipes"}`];
    if (newFavorites.length) parts.push(`${newFavorites.length} ${newFavorites.length === 1 ? "favorite" : "favorites"} restored`);
    if (newNotes.length) parts.push(`${newNotes.length} ${newNotes.length === 1 ? "note" : "notes"} restored`);
    if (keptNotes) parts.push(`${keptNotes} ${keptNotes === 1 ? "note" : "notes"} kept (you already had one)`);
    if (result.duplicates) parts.push(`${result.duplicates} already in your book`);
    if (result.invalid) parts.push(`${result.invalid} skipped (invalid)`);
    showNotice(parts.join(" · ") + ".", result.added.length === 0 && newFavorites.length === 0 && newNotes.length === 0 && result.invalid > 0);
  };

  const resetFilters = () => {
    setSearch("");
    setCategory("All");
    setStrength("All");
    setShowFavoritesOnly(false);
    setTag(null);
  };

  // Tapping a tag on a card filters by it (tap it again to undo); from the recipe window it also closes the recipe.
  const handleCardTagClick = (clicked: string) => {
    setTag((current) => (current === clicked ? null : clicked));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const handleModalTagClick = (clicked: string) => {
    setTag(clicked);
    setActiveDrink(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <header className="relative overflow-hidden border-b" style={{ borderColor: "var(--border)" }}>
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl"
                style={{ background: "var(--accent-soft)", color: "var(--accent)", border: "1px solid var(--border-strong)" }}
              >
                <GlassIcon type="coupe" className="h-8 w-8" />
              </div>
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight" style={{ color: "var(--text)" }}>
                  The Amber Book
                </h1>
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                  A recipe book for the bar — classics, modern sips &amp; mocktails
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleSurprise}
                className="flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold shadow transition-transform hover:scale-105 active:scale-95"
                style={{ background: "var(--accent)", color: "var(--accent-contrast)" }}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4h4l6 8 6-8h0M4 20h4l6-8 6 8h0" />
                </svg>
                Surprise Me
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-semibold transition-transform hover:scale-105 active:scale-95"
                style={{ borderColor: "var(--border-strong)", color: "var(--text)", background: "var(--panel-2)" }}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" d="M12 5v14M5 12h14" />
                </svg>
                Add Drink
              </button>
              <button
                onClick={handleExport}
                aria-label="Export my recipes, favorites and notes"
                title="Export my recipes, favorites and notes to a file"
                className="flex items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-semibold transition-transform hover:scale-105 active:scale-95"
                style={{ borderColor: "var(--border-strong)", color: "var(--text)", background: "var(--panel-2)" }}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15V4M7 9l5-5 5 5M5 20h14" />
                </svg>
                Export
              </button>
              <button
                onClick={() => importInputRef.current?.click()}
                aria-label="Import recipes"
                title="Import recipes, favorites and notes from a file"
                className="flex items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-semibold transition-transform hover:scale-105 active:scale-95"
                style={{ borderColor: "var(--border-strong)", color: "var(--text)", background: "var(--panel-2)" }}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11M7 10l5 5 5-5M5 20h14" />
                </svg>
                Import
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept={isNativeApp() ? undefined : ".json"}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = ""; // allow re-importing the same file
                  if (file) void handleImportFile(file);
                }}
              />
              <button
                onClick={cycleTheme}
                aria-label={`Theme: ${themeMode === "auto" ? `Auto (${theme}, follows your device)` : themeMode}. Click to change.`}
                title={themeMode === "auto" ? "Theme: Auto (follows your device)" : `Theme: ${themeMode}`}
                data-theme-mode={themeMode}
                className="flex h-11 w-11 items-center justify-center rounded-full border transition-transform hover:scale-105 active:scale-95"
                style={{ borderColor: "var(--border-strong)", color: "var(--accent)", background: "var(--panel-2)" }}
              >
                {themeMode === "auto" ? (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
                  </svg>
                ) : themeMode === "light" ? (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
                    <circle cx="12" cy="12" r="4" />
                    <path strokeLinecap="round" d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="mt-6 flex items-center gap-3 rounded-2xl border px-4 py-3" style={{ borderColor: "var(--border)", background: "var(--panel)" }}>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="var(--text-faint)" strokeWidth={2}>
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="M21 21l-4.3-4.3" />
            </svg>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, ingredient, or tag — e.g. 'gin, lime' or 'smoky'..."
              className="w-full bg-transparent text-sm outline-none"
              style={{ color: "var(--text)" }}
            />
            {search && (
              <button onClick={() => setSearch("")} style={{ color: "var(--text-faint)" }}>
                ✕
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Filters */}
      <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-faint)" }}>
              Spirit:
            </span>
            {CATEGORY_FILTERS.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className="rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors"
                style={
                  category === c
                    ? { background: "var(--accent)", borderColor: "var(--accent)", color: "var(--accent-contrast)" }
                    : { background: "transparent", borderColor: "var(--border)", color: "var(--text-muted)" }
                }
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-faint)" }}>
              Strength:
            </span>
            {STRENGTH_FILTERS.map((s) => (
              <button
                key={s}
                onClick={() => setStrength(s)}
                className="rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors"
                style={
                  strength === s
                    ? { background: "var(--accent)", borderColor: "var(--accent)", color: "var(--accent-contrast)" }
                    : { background: "transparent", borderColor: "var(--border)", color: "var(--text-muted)" }
                }
              >
                {s}
              </button>
            ))}
            <button
              onClick={() => setShowFavoritesOnly((v) => !v)}
              className="ml-1 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors"
              style={
                showFavoritesOnly
                  ? { background: "var(--accent)", borderColor: "var(--accent)", color: "var(--accent-contrast)" }
                  : { background: "transparent", borderColor: "var(--border)", color: "var(--text-muted)" }
              }
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" stroke="none">
                <path d="M12 21s-7.5-4.6-10.2-9.2C.3 8.7 1.7 5 5.2 4.2c2-.4 4 .5 5.1 2.2 1-1.7 3.1-2.6 5.1-2.2 3.5.8 4.9 4.5 3.4 7.6C19.5 16.4 12 21 12 21z" />
              </svg>
              Favorites ({favorites.length})
            </button>
            {(search || category !== "All" || strength !== "All" || showFavoritesOnly || tag) && (
              <button onClick={resetFilters} className="ml-1 text-xs underline" style={{ color: "var(--text-faint)" }}>
                Clear filters
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs" style={{ color: "var(--text-faint)" }}>
              {filtered.length} {filtered.length === 1 ? "recipe" : "recipes"} found
            </p>
            {tag && (
              <button
                onClick={() => setTag(null)}
                aria-label={`Remove the #${tag} filter`}
                className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{ background: "var(--accent)", color: "var(--accent-contrast)" }}
              >
                #{tag}
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-faint)" }}>
            Sort:
            <select
              value={sortKey}
              onChange={(e) => setStoredSort(e.target.value as SortKey)}
              className="rounded-full border px-3 py-1.5 text-xs font-semibold normal-case tracking-normal outline-none"
              style={{ background: "var(--panel-2)", borderColor: "var(--border-strong)", color: "var(--text)" }}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value} style={{ background: "var(--panel-2)", color: "var(--text)" }}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Grid */}
      <main className="mx-auto max-w-7xl px-5 pt-4 sm:px-8">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed py-20 text-center" style={{ borderColor: "var(--border)" }}>
            <GlassIcon type="martini" className="h-12 w-12" />
            <p style={{ color: "var(--text-muted)" }}>No drinks match your search. Try another spirit, tag, or ingredient.</p>
            <button onClick={resetFilters} className="rounded-full px-4 py-2 text-sm font-semibold" style={{ background: "var(--accent)", color: "var(--accent-contrast)" }}>
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((drink, idx) => (
              <DrinkCard
                key={drink.id}
                drink={drink}
                isFavorite={favorites.includes(drink.id)}
                hasNote={Boolean(notes[drink.id])}
                activeTag={tag}
                onTagClick={handleCardTagClick}
                onToggleFavorite={toggleFavorite}
                onOpen={setActiveDrink}
                style={{
                  animationDelay: `${Math.min(idx * 35, 400)}ms`,
                  outline: surpriseId === drink.id ? "2px solid var(--accent)" : "none",
                }}
              />
            ))}
          </div>
        )}
      </main>

      <footer className="mx-auto mt-16 max-w-7xl px-5 text-center text-xs sm:px-8" style={{ color: "var(--text-faint)" }}>
        <p>Crafted for late nights behind the bar 🥃 — {allDrinks.length} recipes and counting. Please drink responsibly.</p>
        <p className="mt-2">
          The Amber Book {versionLabel()}
          {update && (
            <>
              {" · "}
              <a href={update.url} target="_blank" rel="noopener noreferrer" className="font-bold underline" style={{ color: "var(--accent)" }}>
                Version {update.version} is available
              </a>
            </>
          )}
          {!isDevBuild() && (
            <>
              {" · "}
              <button
                type="button"
                onClick={() => setUpdateCheckOn((on) => !on)}
                aria-pressed={updateCheckOn}
                className="underline"
                title="Once a day the app asks GitHub if a newer version exists. Nothing else leaves your device."
              >
                Update check: {updateCheckOn ? "on" : "off"}
              </button>
            </>
          )}
        </p>
      </footer>

      <DrinkModal
        drink={activeDrink}
        isFavorite={activeDrink ? favorites.includes(activeDrink.id) : false}
        note={activeDrink ? notes[activeDrink.id] ?? "" : ""}
        onNoteChange={handleNoteChange}
        onTagClick={handleModalTagClick}
        onToggleFavorite={toggleFavorite}
        onClose={() => setActiveDrink(null)}
        onEdit={handleEditDrink}
        onDelete={handleDeleteDrink}
      />

      {showAddModal && <AddDrinkModal onClose={() => setShowAddModal(false)} onSave={handleSaveDrink} existingDrinks={allDrinks} />}

      {editDrink && (
        <AddDrinkModal
          onClose={() => setEditDrink(null)}
          onSave={handleSaveEdit}
          editDrink={editDrink}
          existingDrinks={allDrinks}
        />
      )}
      {notice && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-full border px-5 py-3 text-sm font-semibold shadow-lg"
          style={{
            background: "var(--panel-2)",
            borderColor: notice.error ? "var(--danger)" : "var(--border-strong)",
            color: "var(--text)",
          }}
        >
          <span>{notice.text}</span>
          {notice.action && (
            <button onClick={notice.action.run} className="font-bold underline" style={{ color: "var(--accent)" }}>
              {notice.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
