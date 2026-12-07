"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { MARKERS, textOn } from "@/lib/design";
import { MONTHS, readColour, useJournal } from "@/lib/journal-store";
import type { Read, Spread, SpreadItem } from "@/lib/types";
import { Cover, Stars } from "@/components/ink";
import { PAGE_W, PAGE_H } from "@/components/book/Book";
import { useViewport } from "@/components/book/useViewport";
import { useNav } from "@/components/journal/nav";

/*
 * The Spread builder: a free-form spread made of pieces from a pencil tray (headings, notes,
 * stickers, washi tape, book photos and mini trackers). Pieces live in spread coordinates, so one
 * can sit across the gutter; each page draws the part that falls on it.
 */

/** Where the right page starts, in spread coordinates. */
const RIGHT_X = 588;
const SPREAD_W = RIGHT_X + PAGE_W;

const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WASHI = ["#D9A441", "#7C9A6E", "#D98C8C", "#3A5A8C", "#7A4E7A", "#3E8A8A"];
const STICKERS = ["star", "pumpkin", "heart", "moon", "flower", "coffee"] as const;
const TRACKERS: { id: NonNullable<SpreadItem["tracker"]>; label: string }[] = [
  { id: "shelf", label: "on my shelf" }, { id: "months", label: "books per month" }, { id: "count", label: "book count" }, { id: "stars", label: "average rating" },
];

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `i${Date.now()}${Math.round(Math.random() * 1e6)}`);

/** A new piece lands somewhere near the middle of a page, a little askew. */
function scatter(onLeft: boolean): Omit<SpreadItem, "kind"> {
  return { id: newId(), x: (onLeft ? 0 : RIGHT_X) + 120 + Math.round(Math.random() * 160), y: 200 + Math.round(Math.random() * 240), r: Math.round((Math.random() - 0.5) * 8), s: 1 };
}

export type SpreadsState = {
  spreads: Spread[];
  current: Spread | null;
  index: number;
  selected: string | null;
  setSelected: (id: string | null) => void;
  editing: string | null;
  setEditing: (id: string | null) => void;
  update: (fn: (items: SpreadItem[]) => SpreadItem[]) => void;
  rename: (name: string) => void;
  setMonth: (month: number) => void;
  create: () => Promise<void>;
  remove: () => Promise<void>;
  saving: boolean;
};

/** Spreads with a local draft that saves itself a moment after the last change. */
export function useSpreadsState(page: number, onGo: (index: number) => void): SpreadsState {
  const { spreads, saveSpread, deleteSpread, year } = useJournal();
  const [drafts, setDrafts] = useState<Record<string, Spread>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const list = useMemo(() => spreads.map((s) => drafts[s.id] ?? s), [spreads, drafts]);
  const index = Math.min(page, Math.max(0, list.length - 1));
  const current = list[index] ?? null;

  const change = useCallback((next: Spread) => {
    setDrafts((d) => ({ ...d, [next.id]: next }));
    clearTimeout(timers.current[next.id]);
    timers.current[next.id] = setTimeout(async () => {
      setSaving(true);
      try {
        await saveSpread({ id: next.id, name: next.name, year: next.year, month: next.month, layout: next.layout });
        setDrafts((d) => (d[next.id] === next ? Object.fromEntries(Object.entries(d).filter(([k]) => k !== next.id)) : d));
      } finally {
        setSaving(false);
      }
    }, 700);
  }, [saveSpread]);

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach(clearTimeout);
  }, []);

  return {
    spreads: list, current, index, selected, setSelected, editing, setEditing, saving,
    update: (fn) => current && change({ ...current, layout: { items: fn(current.layout.items) } }),
    rename: (name) => current && change({ ...current, name }),
    setMonth: (month) => current && change({ ...current, month }),
    create: async () => {
      const month = new Date().getMonth() + 1;
      await saveSpread({
        name: `${FULL_MONTHS[month - 1]} wrap-up`, year, month,
        layout: { items: [
          { id: newId(), kind: "heading", x: 56, y: 44, r: 0, s: 1, text: `${FULL_MONTHS[month - 1]} wrap-up` },
          { id: newId(), kind: "washi", x: 46, y: 112, r: 0, s: 1, colour: WASHI[2] },
        ] },
      });
      onGo(list.length);
    },
    remove: async () => {
      if (!current) return;
      clearTimeout(timers.current[current.id]);
      await deleteSpread(current.id);
      setSelected(null);
      onGo(Math.max(0, index - 1));
    },
  };
}

/* ---------- pieces ---------- */

function StickerSvg({ name, size }: { name: string; size: number }) {
  const common = { stroke: "#fff", strokeWidth: 7, strokeLinejoin: "round" as const, paintOrder: "stroke" as const };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 92 92" style={{ display: "block", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.25))" }}>
      {name === "star" && <path d="M46 8 L56 34 L84 35 L62 52 L70 80 L46 64 L22 80 L30 52 L8 35 L36 34 Z" fill={MARKERS.mustard} {...common} />}
      {name === "pumpkin" && (
        <>
          <path d="M46 24 C70 18 86 34 84 54 C82 76 62 84 46 80 C30 84 10 76 8 54 C6 34 22 18 46 24 Z" fill="#D9822B" {...common} />
          <path d="M46 26 C38 40 38 66 46 80 M46 26 C54 40 54 66 46 80 M28 28 C20 44 22 66 30 78 M64 28 C72 44 70 66 62 78" fill="none" stroke="#8C4E18" strokeWidth="2" />
          <path d="M44 24 C44 14 48 8 56 6" stroke="#3E5A2E" strokeWidth="5" fill="none" strokeLinecap="round" />
        </>
      )}
      {name === "heart" && <path d="M46 80 C20 62 8 48 10 32 C12 18 30 12 46 28 C62 12 80 18 82 32 C84 48 72 62 46 80 Z" fill={MARKERS.rose} {...common} />}
      {name === "moon" && <path d="M58 10 C36 14 22 32 24 52 C26 72 44 86 66 82 C46 76 36 58 40 40 C43 26 50 16 58 10 Z" fill="#E9C988" {...common} />}
      {name === "flower" && (
        <>
          {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="46" cy="26" rx="13" ry="18" fill={MARKERS.rose} transform={`rotate(${a} 46 46)`} {...common} />)}
          <circle cx="46" cy="46" r="11" fill={MARKERS.mustard} />
        </>
      )}
      {name === "coffee" && (
        <>
          <path d="M16 34 H66 V66 C66 76 58 82 50 82 H32 C24 82 16 76 16 66 Z" fill="#F3EEDF" {...common} />
          <path d="M66 42 H74 C80 42 82 50 80 56 C78 62 72 62 66 60" fill="none" stroke="#1F1B16" strokeWidth="3" />
          <path d="M20 40 H62" stroke="#7A5634" strokeWidth="6" />
          <path d="M32 26 Q36 18 32 10 M46 26 Q50 18 46 10" fill="none" stroke="#9A9286" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

function monthReads(reads: Read[], year: number, month: number) {
  const key = `${year}-${String(month).padStart(2, "0")}`;
  return reads.filter((r) => r.status === "finished" && r.finished_at?.startsWith(key)).sort((a, b) => a.finished_at!.localeCompare(b.finished_at!));
}

function Tracker({ kind, spread }: { kind: NonNullable<SpreadItem["tracker"]>; spread: Spread }) {
  const { reads, profile, year: thisYear } = useJournal();
  const year = spread.year ?? thisYear, month = spread.month ?? new Date().getMonth() + 1;
  const books = monthReads(reads, year, month);
  const custom = profile?.genre_colours;
  if (kind === "shelf") {
    return (
      <figure style={{ margin: 0, width: 240 }}>
        <figcaption className="hand" style={{ fontSize: 24, fontWeight: 600, marginBottom: 4 }}>on my shelf</figcaption>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 120, paddingLeft: 10 }}>
          {books.slice(0, 6).map((r) => {
            const c = readColour(r, custom);
            return (
              <div key={r.id} className="hd" style={{ width: Math.round(Math.min(52, 28 + (r.book.page_count ?? 320) / 30)), height: 100 + (r.book.title.length * 3) % 18, background: c, border: "1.4px solid #1F1B16", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                <span className="hand" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 15, fontWeight: 700, color: textOn(c), whiteSpace: "nowrap" }}>{r.book.title}</span>
              </div>
            );
          })}
          {!books.length && <span className="hand" style={{ fontSize: 20, color: "var(--pencil)", alignSelf: "center" }}>nothing finished in {FULL_MONTHS[month - 1]} yet</span>}
        </div>
        <div style={{ height: 4, background: "var(--shelf-wood)", borderRadius: 2 }} />
      </figure>
    );
  }
  if (kind === "months") {
    const ms = [month - 3, month - 2, month - 1, month].filter((m) => m >= 1);
    return (
      <figure style={{ margin: 0, width: 300 }}>
        <figcaption className="hand" style={{ fontSize: 24, fontWeight: 600, marginBottom: 6 }}>books per month</figcaption>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 12, height: 110, borderLeft: "1.6px solid var(--ink)", borderBottom: "1.6px solid var(--ink)", padding: "0 0 3px 10px" }}>
          {ms.map((m) => (
            <div key={m} style={{ display: "flex", flexDirection: "column-reverse", gap: 3 }}>
              {monthReads(reads, year, m).slice(0, 3).map((r) => <span key={r.id} className="hd" style={{ width: 30, height: 30, background: readColour(r, custom), border: "1.2px solid #1F1B16", boxSizing: "border-box" }} />)}
            </div>
          ))}
        </div>
        <div className="hand" style={{ display: "flex", gap: 12, paddingLeft: 12, fontSize: 18 }}>
          {ms.map((m) => <span key={m} style={{ width: 30, textAlign: "center" }}>{MONTHS[m - 1][0]}</span>)}
        </div>
      </figure>
    );
  }
  if (kind === "count") {
    return (
      <div style={{ textAlign: "center" }}>
        <p className="hand" style={{ margin: 0, fontSize: 110, fontWeight: 700, lineHeight: 0.9 }}>{books.length}</p>
        <p className="hand" style={{ margin: 0, fontSize: 26 }}>book{books.length === 1 ? "" : "s"} in {FULL_MONTHS[month - 1]}</p>
      </div>
    );
  }
  const rated = books.filter((r) => r.rating);
  const avg = rated.length ? Math.round((rated.reduce((s, r) => s + r.rating!, 0) / rated.length) * 2) / 2 : null;
  return (
    <div>
      <p className="hand" style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>{FULL_MONTHS[month - 1]} on average</p>
      <Stars value={avg} size={36} />
    </div>
  );
}

function Piece({ item, spread, editing, onText }: { item: SpreadItem; spread: Spread; editing: boolean; onText: (t: string) => void }) {
  const { reads } = useJournal();
  const s = item.s;
  const text = (style: CSSProperties, multiline = false) => editing ? (
    <textarea autoFocus defaultValue={item.text ?? ""} aria-label="Text" onBlur={(e) => onText(e.target.value)} rows={multiline ? 3 : 1}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && !multiline) { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }}
      onPointerDown={(e) => e.stopPropagation()}
      style={{ ...style, background: "transparent", border: "1px dashed var(--pencil-soft)", outline: "none", resize: "none", padding: 0, color: "inherit", width: "100%", boxSizing: "border-box", overflow: "hidden" }} />
  ) : <span style={{ ...style, whiteSpace: multiline ? "pre-wrap" : "nowrap", display: "block" }}>{item.text || "…"}</span>;

  switch (item.kind) {
    case "heading":
      return <div style={{ minWidth: 120 }}>{text({ fontFamily: "var(--font-hand)", fontSize: 58 * s, fontWeight: 700, lineHeight: 1 })}</div>;
    case "note":
      return (
        <div style={{ width: 190 * s, minHeight: 150 * s, background: "var(--sticky)", color: "var(--ink)", padding: 14 * s, boxSizing: "border-box", boxShadow: "0 4px 8px rgba(0,0,0,.18)" }}>
          {text({ fontFamily: "var(--font-hand)", fontSize: 28 * s, fontWeight: 600, lineHeight: 1.05 }, true)}
        </div>
      );
    case "sticker":
      return <StickerSvg name={item.sticker ?? "star"} size={92 * s} />;
    case "washi":
      return <div className="washi" style={{ width: 220 * s, height: 22 * s, backgroundColor: `${item.colour ?? WASHI[0]}cc` }} />;
    case "photo": {
      const r = reads.find((x) => x.id === item.entryId);
      return (
        <div style={{ width: 200 * s, padding: `${12 * s}px ${12 * s}px 0`, boxSizing: "border-box", background: "#FBF8F1", color: "#1F1B16", boxShadow: "0 4px 10px rgba(0,0,0,.22)" }}>
          <div className="washi" aria-hidden="true" style={{ position: "absolute", left: 62 * s, top: -10 * s, width: 76 * s, height: 22 * s, backgroundColor: "rgba(217,164,65,.8)" }} />
          {r ? <Cover url={r.book.cover_url} title={r.book.title} author={r.book.authors[0]} colour={readColour(r)} width={176 * s} height={176 * s} />
            : <div style={{ width: 176 * s, height: 176 * s, background: "#E9DFCB" }} />}
          <div style={{ height: 42 * s, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {text({ fontFamily: "var(--font-hand)", fontSize: 21 * s, textAlign: "center" })}
          </div>
        </div>
      );
    }
    case "tracker":
      return <div style={{ transform: `scale(${s})`, transformOrigin: "top left" }}><Tracker kind={item.tracker ?? "shelf"} spread={spread} /></div>;
  }
}

/** One page of the spread: every piece that falls on it, draggable. */
export function SpreadPage({ side, state }: { side: "left" | "right"; state: SpreadsState }) {
  const { current: spread, selected, setSelected, editing, setEditing, update } = state;
  const { openAdd } = useNav();
  const drag = useRef<{ id: string; x0: number; y0: number; cx: number; cy: number; scale: number; moved: boolean } | null>(null);

  if (!spread) {
    return side === "left" ? <EmptySpreads state={state} /> : (
      <div style={{ padding: "80px 70px", position: "relative", height: "100%", boxSizing: "border-box" }}>
        <p className="hand" style={{ fontSize: 28, lineHeight: 1.2, color: "var(--pencil)", maxWidth: 360 }}>
          A spread is a free page: a month&rsquo;s wrap-up, a favourite quote, a photo of the book you loved. Your trackers fill themselves in.
        </p>
        <button type="button" className="hand ink-link" onClick={openAdd} style={{ fontSize: 22, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", textDecoration: "underline" }}>or log a book first</button>
      </div>
    );
  }

  const offset = side === "left" ? 0 : RIGHT_X;
  const items = spread.layout.items;
  const move = (id: string, x: number, y: number) => update((all) => all.map((it) => (it.id === id ? { ...it, x, y } : it)));

  const onDown = (e: PointerEvent<HTMLDivElement>, it: SpreadItem) => {
    if (editing === it.id) return;
    const page = (e.currentTarget.closest("section") as HTMLElement | null)?.getBoundingClientRect();
    const scale = page ? page.width / PAGE_W : 1;
    drag.current = { id: it.id, x0: it.x, y0: it.y, cx: e.clientX, cy: e.clientY, scale, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(it.id);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.cx) / d.scale, dy = (e.clientY - d.cy) / d.scale;
    if (!d.moved && Math.hypot(dx, dy) < 3) return;
    d.moved = true;
    move(d.id, Math.round(Math.min(SPREAD_W - 30, Math.max(-60, d.x0 + dx))), Math.round(Math.min(PAGE_H - 30, Math.max(-30, d.y0 + dy))));
  };
  const onUp = () => { drag.current = null; };
  const onKey = (e: KeyboardEvent<HTMLDivElement>, it: SpreadItem) => {
    const step = e.shiftKey ? 20 : 4;
    const nudge: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (nudge[e.key]) { e.preventDefault(); e.stopPropagation(); move(it.id, it.x + nudge[e.key][0], it.y + nudge[e.key][1]); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); e.stopPropagation(); update((all) => all.filter((x) => x.id !== it.id)); setSelected(null); }
    else if (e.key === "Enter" && ["heading", "note", "photo"].includes(it.kind)) { e.preventDefault(); setEditing(it.id); }
    else if (e.key === "Escape") { setSelected(null); (e.target as HTMLElement).blur(); }
    else e.stopPropagation();
  };

  return (
    <div style={{ position: "absolute", inset: 0 }} onPointerDown={(e) => {
      if (e.target !== e.currentTarget) return;
      // Blur first so a note being written keeps its words before it closes.
      if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
      setSelected(null); setEditing(null);
    }}>
      {items.map((it, z) => {
        const on = selected === it.id;
        // A piece lives on the page its left edge is on; the other page only shows the part that crosses the gutter.
        const home = (it.x < RIGHT_X - 120 ? "left" : "right") === side;
        return (
          <div key={it.id} role={home ? "button" : undefined} tabIndex={home ? 0 : -1} aria-hidden={home ? undefined : true} aria-label={!home ? undefined : `${it.kind}${it.text ? `: ${it.text}` : ""}${it.sticker ? `: ${it.sticker}` : ""}. Drag or use arrow keys to move, Delete to remove${["heading", "note", "photo"].includes(it.kind) ? ", Enter to write" : ""}.`}
            aria-pressed={home ? on : undefined}
            onPointerDown={(e) => onDown(e, it)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            onDoubleClick={() => ["heading", "note", "photo"].includes(it.kind) && setEditing(it.id)}
            onKeyDown={(e) => onKey(e, it)} onFocus={() => setSelected(it.id)}
            style={{ position: "absolute", left: it.x - offset, top: it.y, transform: `rotate(${it.r}deg)`, zIndex: z + 1, cursor: editing === it.id ? "text" : "grab", touchAction: "none", outline: on ? "1.5px dashed #3A5A8C" : "none", outlineOffset: 6, userSelect: "none" }}>
            <Piece item={it} spread={spread} editing={home && editing === it.id} onText={(t) => { update((all) => all.map((x) => (x.id === it.id ? { ...x, text: t } : x))); setEditing(null); }} />
          </div>
        );
      })}
    </div>
  );
}

function EmptySpreads({ state }: { state: SpreadsState }) {
  return (
    <div style={{ padding: "70px 76px 60px 84px" }}>
      <h1 className="hand" style={{ margin: 0, fontSize: 60, fontWeight: 700, lineHeight: 1 }}>Spreads</h1>
      <p className="hand" style={{ fontSize: 28, marginTop: 24, maxWidth: 380, lineHeight: 1.15 }}>Design your own pages with headings, stickers, washi tape, photos of your books and little trackers.</p>
      <button type="button" className="label-btn" onClick={() => void state.create()} style={{ marginTop: 10, fontSize: 24, padding: "4px 18px", minHeight: 44 }}>Start a spread</button>
    </div>
  );
}

/* ---------- the pencil tray ---------- */

type Slot = "Headings" | "Notes" | "Stickers" | "Washi tape" | "Photos" | "Trackers";
const SLOTS: Slot[] = ["Trackers", "Headings", "Stickers", "Washi tape", "Photos", "Notes"];

function SlotIcon({ slot }: { slot: Slot }) {
  switch (slot) {
    case "Trackers": return <span style={{ display: "flex", gap: 3, alignItems: "flex-end" }}>{[[MARKERS.rust, 22], [MARKERS.teal, 34], [MARKERS.mustard, 16], [MARKERS.plum, 28]].map(([c, h], i) => <span key={i} style={{ width: 10, height: h as number, background: c as string, border: "1.2px solid #1F1B16" }} />)}</span>;
    case "Headings": return <span className="hand" style={{ fontSize: 34, fontWeight: 700, color: "#1F1B16", background: "#FBF7EC", padding: "0 8px", borderRadius: 4, lineHeight: 1.1 }}>Aa</span>;
    case "Stickers": return <StickerSvg name="star" size={40} />;
    case "Washi tape": return <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>{WASHI.slice(0, 3).map((c, i) => <span key={c} className="washi" style={{ display: "block", width: 60, height: 11, backgroundColor: `${c}dd`, transform: `rotate(${[-6, 4, -2][i]}deg)` }} />)}</span>;
    case "Photos": return <span style={{ display: "block", width: 34, padding: "3px 3px 9px", background: "#FBF8F1", transform: "rotate(-6deg)" }}><span style={{ display: "block", height: 30, background: MARKERS.inkBlue }} /></span>;
    case "Notes": return <span className="hand" style={{ display: "block", width: 44, height: 40, background: "#F4D97A", transform: "rotate(4deg)", fontSize: 12, color: "#1F1B16", padding: 4, boxSizing: "border-box", lineHeight: 1 }}>note to self</span>;
  }
}

export function SpreadTray({ state, onShare }: { state: SpreadsState; onShare: () => void }) {
  const { reads, year } = useJournal();
  const { mobile } = useViewport();
  const [open, setOpen] = useState<Slot | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { current, selected, update, setSelected } = state;
  if (!current) return null;

  const month = current.month ?? new Date().getMonth() + 1;
  const items = current.layout.items;
  const leftCount = items.filter((i) => i.x < RIGHT_X - 100).length;
  const add = (piece: Omit<SpreadItem, "id" | "x" | "y" | "r" | "s">) => {
    const onLeft = mobile ? true : leftCount <= items.length - leftCount;
    const it: SpreadItem = { ...scatter(onLeft), ...piece };
    update((all) => [...all, it]);
    setSelected(it.id);
    setOpen(null);
  };
  const sel = items.find((i) => i.id === selected);
  const tweak = (fn: (i: SpreadItem) => SpreadItem) => sel && update((all) => all.map((i) => (i.id === sel.id ? fn(i) : i)));
  const photos = [...reads.filter((r) => r.status === "finished" && r.finished_at?.startsWith(`${current.year ?? year}-${String(month).padStart(2, "0")}`)), ...reads.filter((r) => r.status !== "dnf")].filter((r, i, a) => a.findIndex((x) => x.id === r.id) === i).slice(0, 12);

  const btn: CSSProperties = { minHeight: 36, padding: "0 10px", fontSize: 18, background: "#FBF7EC", color: "#1F1B16", border: "1.4px solid #1F1B16", borderRadius: 8, cursor: "pointer" };
  const choices: Record<Slot, ReactNode> = {
    Trackers: TRACKERS.map((t) => <button key={t.id} type="button" className="hand" style={btn} onClick={() => add({ kind: "tracker", tracker: t.id })}>{t.label}</button>),
    Headings: <button type="button" className="hand" style={btn} onClick={() => add({ kind: "heading", text: `${FULL_MONTHS[month - 1]} reads` })}>add a heading</button>,
    Stickers: STICKERS.map((s) => <button key={s} type="button" aria-label={`${s} sticker`} style={{ ...btn, padding: 2 }} onClick={() => add({ kind: "sticker", sticker: s })}><StickerSvg name={s} size={40} /></button>),
    "Washi tape": WASHI.map((c) => <button key={c} type="button" aria-label={`washi tape ${c}`} style={{ ...btn, padding: "0 6px" }} onClick={() => add({ kind: "washi", colour: c })}><span className="washi" style={{ display: "block", width: 54, height: 14, backgroundColor: `${c}dd` }} /></button>),
    Photos: photos.length ? photos.map((r) => (
      <button key={r.id} type="button" aria-label={`Photo of ${r.book.title}`} title={r.book.title} style={{ ...btn, padding: 3 }} onClick={() => add({ kind: "photo", entryId: r.id, text: r.book.title })}>
        <Cover url={r.book.cover_url} title={r.book.title} colour={readColour(r)} width={30} height={44} style={{ padding: 2, overflow: "hidden" }} />
      </button>
    )) : <span className="hand" style={{ color: "#F6F0E3", fontSize: 18 }}>Log a book to add its photo.</span>,
    Notes: <button type="button" className="hand" style={btn} onClick={() => add({ kind: "note", text: "note to self…" })}>add a sticky note</button>,
  };

  return (
    <div style={{ position: "fixed", left: "50%", bottom: mobile ? 64 : 10, transform: "translateX(-50%)", zIndex: 30, width: mobile ? "calc(100vw - 16px)" : "min(980px, calc(100vw - 40px))", display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}>
      {open && (
        <div role="group" aria-label={open} style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: 8, background: "#7A5634", borderRadius: 10, border: "1.6px solid #1F1B16", justifyContent: "center", maxWidth: "100%" }}>
          {choices[open]}
        </div>
      )}
      <section aria-label="Spread tools" style={{ width: "100%", background: "#B98A5A", border: "2px solid #1F1B16", borderRadius: 14, boxSizing: "border-box", padding: 8, display: "flex", gap: 8, alignItems: "stretch", overflowX: "auto" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, justifyContent: "center", minWidth: 170 }}>
          <input aria-label="Spread name" value={current.name} onChange={(e) => state.rename(e.target.value)} onKeyDown={(e) => e.stopPropagation()} className="hand"
            style={{ fontSize: 20, fontWeight: 700, background: "#FBF7EC", border: "1.4px solid #1F1B16", borderRadius: 6, padding: "2px 8px", width: 170, color: "#1F1B16" }} />
          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <select aria-label="Month the trackers show" value={month} onChange={(e) => state.setMonth(Number(e.target.value))} className="mono"
              style={{ fontSize: 12, background: "#FBF7EC", border: "1.4px solid #1F1B16", borderRadius: 6, color: "#1F1B16", height: 28 }}>
              {FULL_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <span className="mono" style={{ fontSize: 11, color: "#3A2614" }}>{state.saving ? "saving…" : "saved"}</span>
          </div>
        </div>
        {SLOTS.map((slot) => (
          <button key={slot} type="button" aria-pressed={open === slot} aria-label={`${slot}: add to the spread`} onClick={() => setOpen(open === slot ? null : slot)}
            style={{ flex: "none", width: 92, background: open === slot ? "#C99A68" : "#A87A4C", border: "1.6px solid #1F1B16", borderRadius: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "6px 4px 4px", cursor: "pointer", gap: 2 }}>
            <span aria-hidden="true" style={{ height: 44, display: "flex", alignItems: "center", justifyContent: "center" }}><SlotIcon slot={slot} /></span>
            <span className="hand" style={{ fontSize: 17, fontWeight: 700, color: "#1F1B16" }}>{slot}</span>
          </button>
        ))}
        <div style={{ display: "flex", flexDirection: "column", gap: 4, justifyContent: "center", minWidth: 150, marginLeft: "auto" }}>
          {sel ? (
            <div role="group" aria-label="Selected piece" style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              <button type="button" style={btn} aria-label="Turn left" onClick={() => tweak((i) => ({ ...i, r: i.r - 5 }))}>↺</button>
              <button type="button" style={btn} aria-label="Turn right" onClick={() => tweak((i) => ({ ...i, r: i.r + 5 }))}>↻</button>
              <button type="button" style={btn} aria-label="Smaller" onClick={() => tweak((i) => ({ ...i, s: Math.max(0.4, Math.round((i.s - 0.1) * 10) / 10) }))}>−</button>
              <button type="button" style={btn} aria-label="Bigger" onClick={() => tweak((i) => ({ ...i, s: Math.min(2.5, Math.round((i.s + 0.1) * 10) / 10) }))}>+</button>
              <button type="button" style={btn} aria-label="Bring to front" onClick={() => update((all) => [...all.filter((i) => i.id !== sel.id), sel])}>⤒</button>
              <button type="button" style={btn} aria-label="Remove" onClick={() => { update((all) => all.filter((i) => i.id !== sel.id)); setSelected(null); }}>×</button>
            </div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              <button type="button" className="hand" style={btn} onClick={onShare}>share</button>
              <button type="button" className="hand" style={btn} onClick={() => void state.create()}>new spread</button>
              {confirmDelete ? (
                <button type="button" className="hand" style={{ ...btn, background: "#A8322D", color: "#F6F0E3" }} onClick={() => { void state.remove(); setConfirmDelete(false); }}>tear it out?</button>
              ) : (
                <button type="button" className="hand" style={btn} onClick={() => setConfirmDelete(true)}>tear out</button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

