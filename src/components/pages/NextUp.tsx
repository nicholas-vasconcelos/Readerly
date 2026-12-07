"use client";

import { useEffect, useRef, useState } from "react";
import { genreColour } from "@/lib/design";
import { useJournal } from "@/lib/journal-store";
import { searchBooks, type Found } from "@/lib/lookup";
import type { Book } from "@/lib/types";
import { Cover } from "@/components/ink";
import { useViewport } from "@/components/book/useViewport";
import { useGoalProgress } from "./Goal";

type Item = { id?: string; found?: Found; title: string; author?: string };

/** A sticky-note dialog for choosing the books planned next for the goal. */
export function NextUpPicker({ onClose }: { onClose: () => void }) {
  const { goalBooks, addBook, setGoalBooks } = useJournal();
  const { planned } = useGoalProgress();
  const { mobile } = useViewport();
  const [items, setItems] = useState<Item[]>(() => planned.map((b) => ({ id: b.id, title: b.title, author: b.authors[0] })));
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        setResults((await searchBooks(query, ctrl.signal)).slice(0, 6));
        setError(null);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("The library catalogues didn't answer. Try again in a moment.");
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query]);

  const add = (f: Found) => {
    if (items.some((i) => i.title.toLowerCase() === f.title.toLowerCase())) return;
    setItems([...items, { found: f, title: f.title, author: f.authors[0] }]);
    setQuery("");
    setResults([]);
    inputRef.current?.focus();
  };
  const move = (i: number, d: number) => {
    const next = [...items];
    const [it] = next.splice(i, 1);
    next.splice(i + d, 0, it);
    setItems(next);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const ids: string[] = [];
      for (const it of items) {
        if (it.id) { ids.push(it.id); continue; }
        const { key: _key, guessedGenre, ...book } = it.found!;
        void _key;
        const saved: Book = await addBook({ ...book, genres: guessedGenre ? [guessedGenre] : book.genres });
        ids.push(saved.id);
      }
      // Books already read or on the go stay linked to the goal ahead of the plan.
      const keep = [...goalBooks].sort((a, b) => a.position - b.position).map((g) => g.book_id).filter((id) => !planned.some((b) => b.id === id) && !ids.includes(id));
      await setGoalBooks([...keep, ...ids]);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const small = { background: "transparent", border: "none", cursor: "pointer", color: "var(--pencil)", minWidth: 32, minHeight: 32, fontSize: 18 } as const;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 50 }}>
      <div aria-hidden="true" onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(24,14,6,.5)" }} />
      <section role="dialog" aria-modal="true" aria-label="Next up" className={mobile ? "" : "card-in"}
        style={mobile
          ? { position: "absolute", inset: 0, overflowY: "auto", background: "var(--sticky)", color: "var(--ink)", padding: "22px 20px 28px", boxSizing: "border-box" }
          : { position: "absolute", left: "50%", top: "50%", width: 520, maxHeight: "86vh", overflowY: "auto", transform: "translate(-50%, -50%) rotate(1.2deg)", background: "var(--sticky)", color: "var(--ink)", padding: "26px 30px 26px", boxSizing: "border-box", boxShadow: "0 16px 30px rgba(0,0,0,.4)" }}>
        <h1 className="hand" style={{ margin: 0, fontSize: 42, fontWeight: 700, lineHeight: 1 }}>Next up</h1>
        <p className="mono" style={{ margin: "6px 0 14px", fontSize: 13 }}>books you plan to read for the goal, in order</p>

        {items.length ? (
          <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 2 }}>
            {items.map((it, i) => (
              <li key={`${it.title}-${i}`} style={{ display: "flex", alignItems: "center", gap: 6, borderBottom: "1px solid color-mix(in srgb, var(--ink) 30%, transparent)" }}>
                <span className="mono" style={{ fontSize: 12, width: 20 }}>{i + 1}.</span>
                <span className="hand" style={{ fontSize: 24, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {it.title}{it.author && <span style={{ fontSize: 18, color: "var(--pencil)" }}> · {it.author}</span>}
                </span>
                <button type="button" aria-label={`Move ${it.title} up`} disabled={i === 0} onClick={() => move(i, -1)} style={{ ...small, opacity: i === 0 ? 0.3 : 1 }}>↑</button>
                <button type="button" aria-label={`Move ${it.title} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)} style={{ ...small, opacity: i === items.length - 1 ? 0.3 : 1 }}>↓</button>
                <button type="button" aria-label={`Remove ${it.title}`} onClick={() => setItems(items.filter((_, j) => j !== i))} style={small}>×</button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="hand" style={{ margin: 0, fontSize: 22 }}>Nothing planned yet. Look a book up below.</p>
        )}

        <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 10, borderBottom: "1.6px solid var(--ink)" }}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"><circle cx="8" cy="8" r="6" fill="none" stroke="var(--ink)" strokeWidth="1.8" /><path d="M13 13 L18 18" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input ref={inputRef} aria-label="Find a book to add" placeholder="Add a book: title or author" value={query}
            onChange={(e) => { setQuery(e.target.value); if (e.target.value.trim().length < 2) setResults([]); }}
            className="hand" style={{ flex: 1, minWidth: 0, fontSize: 26, background: "transparent", border: "none", outline: "none", padding: "4px 0", color: "var(--ink)" }} />
        </div>
        <p aria-live="polite" className="hand" style={{ margin: "4px 0 0", minHeight: 24, fontSize: 19, color: "var(--pencil)" }}>
          {searching ? "Looking through the catalogues…" : query.trim().length >= 2 && !results.length ? "No matches yet." : ""}
        </p>
        {results.length > 0 && (
          <ul style={{ margin: "4px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
            {results.map((f) => (
              <li key={f.key}>
                <button type="button" onClick={() => add(f)}
                  style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", background: "transparent", border: "none", padding: 2, cursor: "pointer", textAlign: "left", color: "var(--ink)" }}>
                  <Cover url={f.cover_url} title={f.title} colour={genreColour(f.guessedGenre)} width={34} height={50} style={{ flex: "none", padding: 2, overflow: "hidden" }} />
                  <span className="hand" style={{ fontSize: 22, lineHeight: 1.05 }}>
                    {f.title}<br /><span style={{ fontSize: 17, color: "var(--pencil)" }}>{f.authors[0] ?? ""}{f.pub_year ? ` · ${f.pub_year}` : ""}</span>
                  </span>
                  <span aria-hidden="true" className="hand" style={{ marginLeft: "auto", fontSize: 26 }}>+</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && <p role="alert" className="hand" style={{ margin: "10px 0 0", fontSize: 21, color: "var(--stamp)" }}>{error}</p>}
        <div style={{ marginTop: 20, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 18 }}>
          <button type="button" className="hand ink-link" onClick={onClose} style={{ fontSize: 24, background: "transparent", border: "none", cursor: "pointer", color: "var(--pencil)" }}>cancel</button>
          <button type="button" className="wax hand" disabled={saving} onClick={() => void save()} style={{ width: 92, height: 92, fontSize: 26, fontWeight: 700, transform: "rotate(-6deg)" }}>
            {saving ? "…" : "Keep"}
          </button>
        </div>
      </section>
    </div>
  );
}
