/* Small hand-drawn pieces shared by the pages. */
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import { textOn } from "@/lib/design";

const STAR = "M16 3 L20 12 L30 13 L22.5 19.5 L25 29 L16 24 L7 29 L9.5 19.5 L2 13 L12 12 Z";

function StarIcon({ fill, size }: { fill: 0 | 0.5 | 1; size: number }) {
  const id = `half-star-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32">
      {fill === 0.5 && <defs><clipPath id={id}><rect x="0" y="0" width="16" height="32" /></clipPath></defs>}
      {fill > 0 && <path d={STAR} fill="#D9A441" clipPath={fill === 0.5 ? `url(#${id})` : undefined} />}
      <path d={STAR} fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

const fillFor = (v: number, n: number): 0 | 0.5 | 1 => (v >= n ? 1 : v >= n - 0.5 ? 0.5 : 0);

/** Five hand-drawn stars, filled in half steps. */
export function Stars({ value, size = 32, label }: { value: number | null; size?: number; label?: string }) {
  const v = value ?? 0;
  return (
    <span role="img" aria-label={label ?? (value ? `Rated ${value} out of 5` : "Not rated")} style={{ display: "inline-flex", gap: Math.round(size / 8) }}>
      {[1, 2, 3, 4, 5].map((n) => <StarIcon key={n} fill={fillFor(v, n)} size={size} />)}
    </span>
  );
}

/** Rating picker: the left half of a star picks a half step. Clicking the current value clears it. */
export function StarPicker({ value, onChange, size = 34 }: { value: number | null; onChange: (v: number | null) => void; size?: number }) {
  const v = value ?? 0;
  return (
    <div role="radiogroup" aria-label="Rating" style={{ display: "flex", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} style={{ position: "relative", width: size + 4, height: size + 8, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <StarIcon fill={fillFor(v, n)} size={size} />
          {[n - 0.5, n].map((step, i) => (
            <button key={step} type="button" role="radio" aria-checked={value === step} aria-label={`${step} star${step === 1 ? "" : "s"}`}
              onClick={() => onChange(value === step ? null : step)}
              style={{ position: "absolute", top: 0, [i ? "right" : "left"]: 0, width: "50%", height: "100%", background: "transparent", border: "none", cursor: "pointer", padding: 0 }} />
          ))}
        </span>
      ))}
    </div>
  );
}

export function Washi({ colour, style }: { colour: string; style?: CSSProperties }) {
  return <div aria-hidden="true" className="washi" style={{ position: "absolute", height: 24, backgroundColor: colour, ...style }} />;
}

/** A painted spine standing upright, coloured by genre and as thick as the book is long. */
export function Spine({ title, colour, height, width, fontSize = 19 }: { title: string; colour: string; height: number; width: number; fontSize?: number }) {
  return (
    <div className="hd" title={title}
      style={{ width, height, background: colour, border: "1.4px solid #1F1B16", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flex: "none" }}>
      <span className="hand" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize, fontWeight: 600, color: textOn(colour), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxHeight: height - 14 }}>
        {title}
      </span>
    </div>
  );
}

export function spineWidth(pages: number | null): number {
  const p = pages ?? 320;
  return Math.round(Math.min(60, Math.max(26, 18 + p / 16)));
}

/** Pencil tally marks in groups of five. */
export function Tally({ count, max = 30 }: { count: number; max?: number }) {
  const n = Math.min(count, max);
  const groups = Math.ceil(n / 5);
  const width = Math.max(groups * 60, 20);
  return (
    <svg role="img" aria-label={`${count} tally marks`} width={width} height={56} viewBox={`0 0 ${width} 56`}>
      <g stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" fill="none">
        {Array.from({ length: groups }, (_, g) => {
          const inGroup = Math.min(5, n - g * 5);
          const x = g * 60;
          const sticks = [0, 1, 2, 3].slice(0, Math.min(4, inGroup)).map((i) => `M${x + 6 + i * 10} ${5 + (i % 2)} L${x + 5 + i * 10 + (i % 3 === 0 ? 0 : 1)} ${50 - (i % 2)}`);
          const slash = inGroup === 5 ? [`M${x} 40 L${x + 44} 14`] : [];
          return <path key={g} d={[...sticks, ...slash].join(" ")} />;
        })}
      </g>
    </svg>
  );
}

/** The book's cover photo, or a hand-made stand-in when there is none. onReady fires once the picture is drawn (or given up on). */
export function Cover({ url, title, author, colour, width, height, style, onReady }: { url: string | null; title: string; author?: string; colour: string; width: number; height: number; style?: CSSProperties; onReady?: () => void }) {
  // A cover that fails to load (no scan in the catalogue) falls back to the drawn stand-in.
  const [broken, setBroken] = useState<string | null>(null);
  useEffect(() => { if (!url || broken === url) onReady?.(); }, [url, broken, onReady]);
  if (url && broken !== url) {
    return (
      // Covers come from Open Library or Google Books; plain img keeps their own URLs (no proxying of cover art).
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={`Cover of ${title}${author ? ` by ${author}` : ""}`} width={width} height={height}
        ref={(img) => { if (img?.complete && img.naturalWidth) onReady?.(); }}
        onLoad={onReady} onError={() => setBroken(url)}
        style={{ width, height, objectFit: "cover", display: "block", background: colour, ...style }} />
    );
  }
  const clamp = (lines: number): CSSProperties => ({ display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" });
  return (
    <div role="img" aria-label={`Cover of ${title}`}
      style={{ width, height, background: colour, color: textOn(colour), boxSizing: "border-box", padding: "18px 12px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 8, overflow: "hidden", ...style }}>
      {author && <span className="mono" style={{ fontSize: 11, ...clamp(2) }}>{author.toLowerCase()}</span>}
      <span className="serif" style={{ marginTop: "auto", fontSize: Math.max(16, width / 7), fontStyle: "italic", lineHeight: 1.05, ...clamp(Math.max(2, Math.floor(height / 45))) }}>{title}</span>
    </div>
  );
}

export function PageTitle({ children, size = 60, style }: { children: ReactNode; size?: number; style?: CSSProperties }) {
  return <h1 className="hand" style={{ margin: 0, fontSize: size, fontWeight: 700, lineHeight: 1, ...style }}>{children}</h1>;
}

export function MonoLabel({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <p className="mono" style={{ margin: 0, fontSize: 13, color: "var(--pencil)", ...style }}>{children}</p>;
}

export function formatDay(iso: string | null, withYear = false): string {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
