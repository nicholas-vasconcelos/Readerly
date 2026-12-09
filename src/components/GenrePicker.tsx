"use client";

import { GENRES } from "@/lib/design";

/** Genre chips: each colour shows its genre's name, so nobody has to click through them to find out. */
export function GenrePicker({ value, onChange, colours }: { value: string | null; onChange: (genre: string | null) => void; colours?: Record<string, string> | null }) {
  return (
    <div role="group" aria-label="Genre" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {GENRES.map((g) => {
        const on = value === g.name;
        const colour = colours?.[g.name] ?? g.colour;
        return (
          <button key={g.name} type="button" aria-pressed={on} onClick={() => onChange(on ? null : g.name)} className="hand"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 32, padding: "1px 9px 1px 6px", fontSize: 18, lineHeight: 1, color: "var(--ink)", cursor: "pointer",
              background: on ? `color-mix(in srgb, ${colour} 22%, transparent)` : "transparent", border: on ? "1.8px solid var(--ink)" : "1.4px solid color-mix(in srgb, var(--ink) 25%, transparent)", borderRadius: 16 }}>
            <span aria-hidden="true" className="hd" style={{ width: 16, height: 12, background: colour, flex: "none" }} />
            {g.name}
          </button>
        );
      })}
    </div>
  );
}
