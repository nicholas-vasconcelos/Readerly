"use client";

import { useMemo, useState } from "react";
import { MARKERS, textOn } from "@/lib/design";
import { MONTHS, monthOf, readColour, useJournal, yearReads } from "@/lib/journal-store";
import type { Read } from "@/lib/types";
import { useNav } from "@/components/journal/nav";
import { Cover, Stars, formatDay } from "@/components/ink";

export type ShelfMode = "genre" | "rating" | "format" | "month";
const MODES: ShelfMode[] = ["genre", "rating", "format", "month"];

/* Page coordinates. The shelf unit runs across both pages; each page draws its half. */
const ROWS = 5;
const SHELF_TOP = 230;
const PITCH = 107;
/** The space for books on one shelf: from the board above to the board below. */
const ROW_H = PITCH - 10;
/** Tallest spine, leaving headroom for a book lifted on hover. */
const MAX_SPINE = ROW_H - 12;
const HALF_W = 470;
const GAP = 4;
const HALF_LEFT = { left: 68, right: 22 } as const;
const TIP_W = 236;

const RATING_COLOURS: [number, string][] = [[5, "#7A5A28"], [4.5, "#B5803A"], [4, "#D9A441"], [3.5, "#E9C988"], [0.5, "#F1DFB0"]];
const FORMAT_COLOURS: Record<string, string> = { paper: MARKERS.rust, ebook: MARKERS.inkBlue, audio: MARKERS.sage };
const MONTH_COLOURS = [MARKERS.inkBlue, MARKERS.plum, MARKERS.sage, MARKERS.rose, MARKERS.mustard, MARKERS.ochre, MARKERS.rust, MARKERS.teal, "#5E7A52", "#A8322D", "#6B6358", "#2F4A3A"];
const NONE = "#B8AFA1";

type Placed = { read: Read; x: number; w: number; h: number; colour: string };
type Half = { row: number; side: "left" | "right"; books: Placed[] };
type Ghost = { row: number; x: number; w: number; h: number };

export type ShelfState = {
  mode: ShelfMode;
  setMode: (m: ShelfMode) => void;
  hover: string | null;
  setHover: (id: string | null) => void;
  spreads: Half[][];
  pages: number;
  key: { colour: string; name: string }[];
  ghosts: Ghost[];
  ghostNote: { row: number; text: string } | null;
  total: number;
};

const spineW = (pages: number | null) => Math.round(Math.min(64, Math.max(22, 26 + (pages ?? 320) / 14)));
const spineH = (title: string) => Math.round(Math.max(66, Math.min(MAX_SPINE, 10 + title.length * 4.4)));

export function useShelfState(): ShelfState {
  const { reads, year, goal, profile } = useJournal();
  const [mode, setMode] = useState<ShelfMode>("genre");
  const [hover, setHover] = useState<string | null>(null);

  return { mode, setMode, hover, setHover, ...useMemo(() => {
    const books = yearReads(reads, year);
    const custom = profile?.genre_colours;
    const colourOf = (r: Read): string => {
      if (mode === "genre") return readColour(r, custom);
      if (mode === "rating") return r.rating ? RATING_COLOURS.find(([min]) => r.rating! >= min)![1] : NONE;
      if (mode === "format") return (r.format && FORMAT_COLOURS[r.format]) || NONE;
      return MONTH_COLOURS[monthOf(r)];
    };

    // Fill each half-shelf left to right, then the next half, then the next shelf.
    const halves: Half[] = [];
    let cur: Half | null = null;
    let x = 0;
    for (const read of books) {
      const w = spineW(read.book.page_count);
      if (!cur || x + w > HALF_W) {
        const i = halves.length;
        cur = { row: Math.floor(i / 2) % ROWS, side: i % 2 ? "right" : "left", books: [] };
        halves.push(cur);
        x = 0;
      }
      cur.books.push({ read, x, w, h: spineH(read.book.title), colour: colourOf(read) });
      x += w + GAP;
    }
    const spreads: Half[][] = [];
    for (let i = 0; i < Math.max(1, halves.length); i += ROWS * 2) spreads.push(halves.slice(i, i + ROWS * 2));

    // Dashed spines still to come, on the shelf after the last book.
    const remaining = goal ? Math.max(0, goal.target_count - books.length) : 0;
    const last = spreads[spreads.length - 1];
    const nextRow = last.length ? last[last.length - 1].row + 1 : 0;
    const ghosts: Ghost[] = [];
    let ghostNote: ShelfState["ghostNote"] = null;
    if (remaining && nextRow < ROWS) {
      let gx = 0;
      for (let i = 0; i < remaining; i++) {
        const w = [52, 60, 48, 70, 56, 50, 62][i % 7];
        if (gx + w > HALF_W) break;
        ghosts.push({ row: nextRow, x: gx, w, h: 66 + ((i * 5) % 14) });
        gx += w + 5;
      }
      ghostNote = { row: nextRow, text: `${remaining} more to go for ${goal!.name}…` };
    }

    const seen = new Map<string, string>();
    if (mode === "genre") books.forEach((r) => seen.set(r.genre ?? "no genre", readColour(r, custom)));
    else if (mode === "rating") RATING_COLOURS.forEach(([min, c]) => { if (books.some((r) => colourOf(r) === c)) seen.set(min === 0.5 ? "3 stars or less" : `${min} stars`, c); });
    else if (mode === "format") Object.entries(FORMAT_COLOURS).forEach(([n, c]) => { if (books.some((r) => r.format === n)) seen.set(n, c); });
    else MONTHS.forEach((m, i) => { if (books.some((r) => monthOf(r) === i)) seen.set(m, MONTH_COLOURS[i]); });
    if (mode !== "genre" && mode !== "month" && books.some((r) => colourOf(r) === NONE)) seen.set("not noted", NONE);

    return { spreads, pages: spreads.length, key: [...seen].map(([name, colour]) => ({ name, colour })), ghosts, ghostNote, total: books.length };
  }, [reads, year, goal, profile, mode]) };
}

function rowLabel(halves: Half[], row: number): string {
  const books = halves.filter((h) => h.row === row).flatMap((h) => h.books);
  if (!books.length) return "";
  const a = MONTHS[monthOf(books[0].read)], b = MONTHS[monthOf(books[books.length - 1].read)];
  return a === b ? a : `${a} – ${b}`;
}

/** The wooden unit: top board, one board under each shelf. */
function ShelfUnit({ side }: { side: "left" | "right" }) {
  const left = side === "left" ? 56 : 0;
  const width = 528;
  const radius = side === "left" ? "3px 0 0 3px" : "0 3px 3px 0";
  return (
    <>
      <div aria-hidden="true" style={{ position: "absolute", left, top: SHELF_TOP - 4, width, height: PITCH * ROWS + 6, border: "1.8px solid var(--ink)", [side === "left" ? "borderRight" : "borderLeft"]: "none", borderRadius: radius, boxSizing: "border-box", background: "rgba(169,118,74,.10)" }} />
      <div aria-hidden="true" style={{ position: "absolute", left, top: SHELF_TOP - 12, width, height: 12, background: "#A9764A", border: "1.8px solid var(--ink)", [side === "left" ? "borderRight" : "borderLeft"]: "none", borderRadius: radius, boxSizing: "border-box" }} />
      {Array.from({ length: ROWS - 1 }, (_, i) => (
        <div key={i} aria-hidden="true" style={{ position: "absolute", left: left + (side === "left" ? 2 : 0), top: SHELF_TOP + PITCH * (i + 1) - 10, width: width - 2, height: 10, background: "#A9764A", borderTop: "1.6px solid var(--ink)", borderBottom: "1.6px solid var(--ink)", boxSizing: "border-box" }} />
      ))}
    </>
  );
}

/** Covers already shown once, so their card can appear straight away next time. */
const seenCovers = new Set<string>();

/** The card beside a hovered spine. It waits for the cover to load, so it never appears half-drawn. */
function ShelfTip({ read, colour, author, flip, w }: { read: Read; colour: string; author?: string; flip: boolean; w: number }) {
  const url = read.book.cover_url;
  const [ready, setReady] = useState(!url || seenCovers.has(url));
  const done = () => { if (url) seenCovers.add(url); setReady(true); };
  return (
    <div role="tooltip" aria-hidden={!ready} style={{ position: "absolute", [flip ? "right" : "left"]: w + 12, bottom: 30, width: TIP_W, background: "var(--card)", color: "var(--ink)", border: "1.5px solid var(--ink)", padding: 12, boxSizing: "border-box", display: "flex", gap: 12, transform: "rotate(-1.5deg)", pointerEvents: "none", boxShadow: "0 4px 10px rgba(0,0,0,.18)", opacity: ready ? 1 : 0, transition: "opacity .12s" }}>
      <Cover url={url} title={read.book.title} colour={colour === NONE ? "#2F4A3A" : colour} width={56} height={84} style={{ flex: "none" }} onReady={done} />
      <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
        <span className="hand" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1 }}>{read.book.title}</span>
        {author && <span className="hand" style={{ fontSize: 18, color: "var(--pencil)" }}>{author}</span>}
        {read.rating ? <Stars value={read.rating} size={15} /> : null}
        <span className="mono" style={{ fontSize: 12 }}>finished {formatDay(read.finished_at)}</span>
      </div>
    </div>
  );
}

function ShelfHalf({ half, state }: { half: Half; state: ShelfState }) {
  const { openRead } = useNav();
  const left = HALF_LEFT[half.side];
  return (
    <ul style={{ position: "absolute", left, top: SHELF_TOP + PITCH * half.row, width: HALF_W, height: ROW_H, margin: 0, padding: 0, listStyle: "none" }}>
      {half.books.map(({ read, x, w, h, colour }) => {
        const on = state.hover === read.id;
        const flip = left + x + w + 12 + TIP_W > 572;
        const author = read.book.authors[0];
        return (
          <li key={read.id} onMouseEnter={() => state.setHover(read.id)} onMouseLeave={() => state.setHover(null)}
            style={{ position: "absolute", left: x, bottom: 0, width: w, height: h, transform: on ? "translateY(-6px) rotate(-3deg)" : undefined, transition: "transform .15s", zIndex: on ? 5 : 1 }}>
            <button type="button" className="hd" onClick={() => openRead(read.id)} onFocus={() => state.setHover(read.id)} onBlur={() => state.setHover(null)}
              aria-label={`${read.book.title}${author ? ` by ${author}` : ""}, finished ${formatDay(read.finished_at)}`}
              style={{ display: "flex", width: "100%", height: "100%", padding: 0, boxSizing: "border-box", background: colour, border: "1.5px solid #1F1B16", alignItems: "center", justifyContent: "center", overflow: "hidden", cursor: "pointer" }}>
              <span className="hand" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 14, fontWeight: 700, color: textOn(colour), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxHeight: h - 10 }}>
                {read.book.title}
              </span>
            </button>
            {on && <ShelfTip read={read} colour={colour} author={author} flip={flip} w={w} />}
          </li>
        );
      })}
    </ul>
  );
}

export function ShelfLeft({ state, page }: { state: ShelfState; page: number }) {
  const { year } = useJournal();
  const { openAdd } = useNav();
  const halves = state.spreads[page] ?? [];
  return (
    <div style={{ position: "relative", height: "100%", padding: "56px 60px 0 84px", boxSizing: "border-box" }}>
      <h1 className="hand" style={{ margin: 0, fontSize: 58, fontWeight: 700, lineHeight: 1 }}>My shelf — {year}</h1>
      <div role="group" aria-label="Colour spines by" style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <span className="hand" style={{ fontSize: 23, color: "var(--pencil)", marginRight: 4 }}>colour by:</span>
        {MODES.map((m, i) => (
          <span key={m} style={{ display: "inline-flex", alignItems: "center" }}>
            <button type="button" onClick={() => state.setMode(m)} aria-pressed={state.mode === m} className="hand"
              style={{ minHeight: 44, padding: "0 7px", fontSize: 23, background: "transparent", border: `1.6px solid ${state.mode === m ? "var(--ink)" : "transparent"}`, borderRadius: "50%", color: "var(--ink)", cursor: "pointer" }}>
              {m}
            </button>
            {i < MODES.length - 1 && <span aria-hidden="true" className="hand" style={{ fontSize: 23, color: "var(--pencil)" }}>/</span>}
          </span>
        ))}
      </div>

      {/* the cat asleep on top of the shelf */}
      <svg aria-hidden="true" width="130" height="64" viewBox="0 0 130 64" style={{ position: "absolute", left: 386, top: SHELF_TOP - 76 }}>
        <g fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 60 C6 38 26 26 58 26 C92 26 112 36 116 60 Z" fill="#E9DFCB" />
          <path d="M100 34 C102 22 112 18 118 24 C124 30 120 40 112 42" />
          <path d="M104 22 L102 12 L110 18 M114 20 L120 12 L119 23" />
          <path d="M106 30 q2 2 4 0" />
          <path d="M14 56 C-4 52 2 36 14 40" />
        </g>
        <text x="70" y="16" fontFamily="var(--font-caveat)" fontSize="16" fill="var(--pencil)">z z</text>
      </svg>

      <ShelfUnit side="left" />
      {Array.from({ length: ROWS }, (_, row) => {
        const label = rowLabel(halves, row) || (state.ghosts[0]?.row === row && page === state.pages - 1 ? "to come" : "");
        return label ? (
          <span key={row} aria-hidden="true" className="hand" style={{ position: "absolute", left: 16, top: SHELF_TOP + PITCH * row, width: 34, height: ROW_H, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 17, fontWeight: 600, color: "var(--pencil)", whiteSpace: "nowrap" }}>{label}</span>
          </span>
        ) : null;
      })}
      {halves.filter((h) => h.side === "left").map((h) => <ShelfHalf key={h.row} half={h} state={state} />)}
      {page === state.pages - 1 && state.ghosts.map((g, i) => (
        <div key={i} aria-hidden="true" className="hd" style={{ position: "absolute", left: HALF_LEFT.left + g.x, top: SHELF_TOP + PITCH * g.row + ROW_H - g.h, width: g.w, height: g.h, border: "1.4px dashed var(--pencil-soft)", boxSizing: "border-box" }} />
      ))}
      {!state.total && (
        <div style={{ position: "absolute", left: 84, top: SHELF_TOP + 12, width: 420 }}>
          <p className="hand" style={{ margin: 0, fontSize: 26, lineHeight: 1.15 }}>No books on the shelf for {year} yet.</p>
          <button type="button" className="label-btn" onClick={openAdd} style={{ marginTop: 10, fontSize: 22, padding: "2px 16px", minHeight: 44 }}>I finished a book</button>
        </div>
      )}
    </div>
  );
}

export function ShelfRight({ state, page }: { state: ShelfState; page: number }) {
  const halves = state.spreads[page] ?? [];
  const last = page === state.pages - 1;
  return (
    <div style={{ position: "relative", height: "100%" }}>
      {state.key.length > 0 && (
        <div style={{ position: "absolute", right: 56, top: 34, width: 290, background: "var(--card)", padding: "16px 18px 14px", boxSizing: "border-box", transform: "rotate(1.5deg)", zIndex: 2 }}>
          <div className="washi" aria-hidden="true" style={{ position: "absolute", left: 110, top: -11, width: 76, height: 22, backgroundColor: "rgba(192,88,58,.6)", transform: "rotate(-4deg)" }} />
          <p className="mono" style={{ margin: "0 0 8px", fontSize: 13, color: "var(--pencil)" }}>key · {state.mode}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "4px 12px" }}>
            {state.key.slice(0, 12).map((k) => (
              <div key={k.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="hd" style={{ width: 24, height: 14, background: k.colour, flex: "none", border: "1px solid var(--ink)" }} />
                <span className="hand" style={{ fontSize: 19, lineHeight: 1.1 }}>{k.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <ShelfUnit side="right" />
      {/* plant on top of the unit */}
      <svg aria-hidden="true" width="80" height="96" viewBox="0 0 80 96" style={{ position: "absolute", left: 40, top: SHELF_TOP - 106 }}>
        <g stroke="#1F1B16" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M22 60 H58 L54 94 H26 Z" fill="#C0583A" />
          <path d="M40 60 C38 40 24 30 12 30 C14 44 26 54 40 60 Z" fill="#7C9A6E" />
          <path d="M40 60 C42 36 56 22 70 22 C68 40 54 54 40 60 Z" fill="#7C9A6E" />
          <path d="M40 60 C40 40 40 20 44 6 C50 22 46 44 40 60 Z" fill="#8FB07F" />
        </g>
      </svg>
      {halves.filter((h) => h.side === "right").map((h) => <ShelfHalf key={h.row} half={h} state={state} />)}
      {last && state.ghostNote && (
        <p className="hand" style={{ position: "absolute", left: 48, top: SHELF_TOP + PITCH * state.ghostNote.row + 30, margin: 0, fontSize: 26, color: "var(--pencil)", maxWidth: 440 }}>
          {state.ghostNote.text}
        </p>
      )}
      {state.pages > 1 && (
        <p className="mono" style={{ position: "absolute", right: 60, bottom: 18, margin: 0, fontSize: 13, color: "var(--pencil)" }}>shelf {page + 1} of {state.pages}</p>
      )}
    </div>
  );
}
