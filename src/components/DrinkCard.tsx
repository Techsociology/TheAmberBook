import type { CSSProperties } from "react";
import type { Drink } from "../types";
import GlassIcon from "./GlassIcon";
import { DIFFICULTY_COLOR } from "../constants";

interface DrinkCardProps {
  drink: Drink;
  isFavorite: boolean;
  hasNote: boolean;
  /** The tag currently used as a filter (its chip is highlighted). */
  activeTag: string | null;
  onTagClick: (tag: string) => void;
  onToggleFavorite: (id: string) => void;
  onOpen: (drink: Drink) => void;
  style?: CSSProperties;
}

const strengthColor: Record<string, string> = {
  "Non-Alcoholic": "#7fae7a",
  Light: "#c9b06a",
  Medium: "#d1892f",
  Strong: "#c1553b",
};

export default function DrinkCard({ drink, isFavorite, hasNote, activeTag, onTagClick, onToggleFavorite, onOpen, style }: DrinkCardProps) {
  return (
    <div
      className="group hover-clink animate-fade-in relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1"
      style={{
        background: "linear-gradient(155deg, var(--panel), var(--panel-2))",
        borderColor: "var(--border)",
        boxShadow: "0 10px 24px -14px var(--shadow)",
        ...style,
      }}
      onClick={() => onOpen(drink)}
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(drink.id);
        }}
        aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
        className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-110"
        style={{
          color: isFavorite ? "var(--accent)" : "var(--text-faint)",
          background: "rgba(0,0,0,0.15)",
        }}
      >
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 21s-7.5-4.6-10.2-9.2C.3 8.7 1.7 5 5.2 4.2c2-.4 4 .5 5.1 2.2 1-1.7 3.1-2.6 5.1-2.2 3.5.8 4.9 4.5 3.4 7.6C19.5 16.4 12 21 12 21z"
          />
        </svg>
      </button>

      <div className="mb-3 flex items-start justify-between gap-2 pr-8">
        <div
          className="clink-icon flex h-14 w-14 shrink-0 items-center justify-center rounded-xl"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
        >
          <GlassIcon type={drink.glass} className="h-8 w-8" />
        </div>
        <div className="mt-1 flex flex-col items-end gap-1">
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: strengthColor[drink.strength], border: `1px solid ${strengthColor[drink.strength]}55` }}
          >
            {drink.strength}
          </span>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: DIFFICULTY_COLOR[drink.difficulty], border: `1px solid ${DIFFICULTY_COLOR[drink.difficulty]}55` }}
          >
            {drink.difficulty}
          </span>
        </div>
      </div>

      <h3 className="font-display text-lg font-semibold leading-snug" style={{ color: "var(--text)" }}>
        {drink.name}
      </h3>
      <p className="mt-1 text-xs uppercase tracking-widest" style={{ color: "var(--accent)" }}>
        {drink.category}
      </p>
      <p className="mt-2 line-clamp-2 text-sm" style={{ color: "var(--text-muted)" }}>
        {drink.description}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {drink.tags.slice(0, 3).map((tag) => (
          <button
            type="button"
            key={tag}
            onClick={(e) => {
              e.stopPropagation(); // don't open the recipe
              onTagClick(tag);
            }}
            aria-pressed={activeTag === tag}
            title={`Show all #${tag} drinks`}
            className="rounded-full px-2 py-0.5 text-[10px] transition-colors hover:brightness-125"
            style={
              activeTag === tag
                ? { background: "var(--accent)", color: "var(--accent-contrast)" }
                : { background: "var(--panel-3)", color: "var(--text-faint)" }
            }
          >
            #{tag}
          </button>
        ))}
        {hasNote && (
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
            title="You wrote a note on this drink"
          >
            ✎ Note
          </span>
        )}
      </div>
    </div>
  );
}
