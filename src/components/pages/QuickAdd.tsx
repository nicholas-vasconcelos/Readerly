"use client";

import { useEffect, useRef, useState } from "react";
import { FORMATS, GENRES, SOURCES, genreColour } from "@/lib/design";
import { useJournal } from "@/lib/journal-store";
import { bestMatch, searchBooks, type Found } from "@/lib/lookup";
import type { Format, Read, Source } from "@/lib/types";
import { Cover, StarPicker, Washi, todayIso } from "@/components/ink";
import { useViewport } from "@/components/book/useViewport";

type Picked = Omit<Found, "key" | "guessedGenre">;

export function QuickAdd({ onClose, onAdded }: { onClose: () => void; onAdded: (read: Read) => void }) {
  const { addRead } = useJournal();
  const { w, h, mobile } = useViewport();
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const typed = title.trim().length >= 2 || author.trim().length >= 2;
  const [results, setResults] = useState<Found[]>([]);
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [manual, setManual] = useState(false);
  /** A cover and details found for a book written in by hand, and what the fields held before. */
  const [filled, setFilled] = useState<{ from: Picked; match: Found; undone?: boolean } | null>(null);
  const pickedRef = useRef(picked);
  useEffect(() => { pickedRef.current = picked; });

  const [status, setStatus] = useState<"finished" | "reading">("finished");
  const [finishedOn, setFinishedOn] = useState(todayIso());
  const [rating, setRating] = useState<number | null>(null);
  const [format, setFormat] = useState<Format | null>("paper");
  const [source, setSource] = useState<Source | null>(null);
  const [genre, setGenre] = useState<string | null>(null);
  const [review, setReview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => { searchRef.current?.focus(); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (manual || !typed) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      setLookupError(null);
      try {
        setResults(await searchBooks({ title, author }, ctrl.signal));
      } catch (e) {
        if ((e as Error).name !== "AbortError") setLookupError("The library catalogues didn't answer. Try again, or write the book in by hand.");
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [title, author, typed, manual]);

  // Writing a book in by hand: look it up from the title and author as they are typed, and fill in what is empty.
  const manualTitle = manual ? picked?.title ?? "" : "";
  const manualAuthor = manual ? picked?.authors[0] ?? "" : "";
  useEffect(() => {
    if (!manualTitle.trim() || filled) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const match = await bestMatch(manualTitle, manualAuthor, ctrl.signal);
        const p = pickedRef.current;
        if (!match || !p || ctrl.signal.aborted) return;
        setFilled({ from: p, match });
        setPicked({
            ...p,
            authors: p.authors.some((a) => a.trim()) ? p.authors : match.authors,
            cover_url: p.cover_url ?? match.cover_url,
            page_count: p.page_count ?? match.page_count,
            pub_year: p.pub_year ?? match.pub_year,
            isbn13: p.isbn13 ?? match.isbn13,
            ol_key: p.ol_key ?? match.ol_key,
            genres: p.genres.length ? p.genres : match.genres,
        });
        setGenre((g) => g ?? match.guessedGenre);
      } catch { /* the catalogues are a nice-to-have here */ }
    }, 700);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [manualTitle, manualAuthor, filled]);

  const choose = (f: Found) => {
    const { key: _key, guessedGenre, ...book } = f;
    void _key;
    setPicked(book);
    setGenre(guessedGenre);
  };

  const writeIn = () => {
    setManual(true);
    setFilled(null);
    setPicked({ title: title.trim(), authors: author.trim() ? [author.trim()] : [], isbn13: null, ol_key: null, page_count: null, pub_year: null, cover_url: null, genres: [] });
  };
  const undoFill = () => {
    if (!filled || !picked) return;
    // Keep what was typed since; drop only what the lookup added.
    setPicked({ ...picked, cover_url: filled.from.cover_url, page_count: filled.from.page_count, pub_year: filled.from.pub_year, isbn13: filled.from.isbn13, ol_key: filled.from.ol_key, genres: filled.from.genres });
    setFilled({ ...filled, undone: true });
  };

  const submit = async () => {
    if (!picked || !picked.title.trim()) { setError("Every book needs a title."); return; }
    setSaving(true);
    setError(null);
    try {
      const read = await addRead(
        { ...picked, title: picked.title.trim(), authors: picked.authors.map((a) => a.trim()).filter(Boolean) },
        {
          status, finished_at: status === "finished" ? finishedOn || todayIso() : null,
          started_at: status === "reading" ? todayIso() : null,
          rating, format, source, genre, colour: genre ? genreColour(genre) : null, review: review.trim() || null,
        },
      );
      onAdded(read);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const scale = mobile ? 1 : Math.min(1, (w - 40) / 700, (h - 40) / 780);
  const colour = genre ? genreColour(genre) : "#6E2B26";

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 50 }}>
      <div aria-hidden="true" onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(24,14,6,.5)" }} />
      <section role="dialog" aria-modal="true" aria-label="Add a book" className={mobile ? "" : "card-in"}
        style={mobile
          ? { position: "absolute", inset: 0, overflowY: "auto", background: "var(--card)", padding: "20px 20px 28px", boxSizing: "border-box" }
          : { position: "absolute", left: "50%", top: "50%", width: 660, height: 740, marginLeft: -330, marginTop: -370, transform: `scale(${scale}) rotate(-1.6deg)`, backgroundColor: "var(--card)", backgroundImage: "repeating-linear-gradient(to bottom,transparent 0 31px,var(--rule) 31px 32px)", backgroundPosition: "0 74px", boxShadow: "0 16px 30px rgba(0,0,0,.4)", boxSizing: "border-box", padding: "24px 36px 26px" }}>
        {!mobile && (
          <>
            <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 72, height: 2, background: "#C0583A" }} />
            <svg aria-hidden="true" width="40" height="92" viewBox="0 0 40 92" style={{ position: "absolute", left: 84, top: -34 }}>
              <path d="M14 60 V14 A8 8 0 0 1 30 14 V70 A12 12 0 0 1 6 70 V22" fill="none" stroke="#8C8C88" strokeWidth="3.2" strokeLinecap="round" />
            </svg>
          </>
        )}
        <header style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", height: 48 }}>
          <h1 className="hand" style={{ margin: 0, fontSize: mobile ? 36 : 44, fontWeight: 700, lineHeight: 1 }}>
            {status === "reading" ? "I started a book" : "I finished a book"}
          </h1>
          <span className="mono" style={{ fontSize: 13, color: "var(--pencil)" }}>step {picked ? 2 : 1} of 2</span>
        </header>

        {!picked ? (
          <>
            <div style={{ marginTop: 14, display: "flex", gap: mobile ? 6 : 18, flexDirection: mobile ? "column" : "row" }}>
              <label style={{ flex: 3, minWidth: 0, display: "flex", alignItems: "center", gap: 10, borderBottom: "1.6px solid var(--ink)" }}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" style={{ flex: "none" }}><circle cx="8" cy="8" r="6" fill="none" stroke="var(--ink)" strokeWidth="1.8" /><path d="M13 13 L18 18" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" /></svg>
                <span className="sr-only">Title or ISBN</span>
                <input ref={searchRef} placeholder="Title or ISBN" value={title} autoComplete="off"
                  onChange={(e) => { setTitle(e.target.value); if (e.target.value.trim().length < 2 && author.trim().length < 2) setResults([]); }}
                  className="hand" style={{ flex: 1, minWidth: 0, fontSize: 30, fontWeight: 600, background: "transparent", border: "none", outline: "none", padding: "4px 0", color: "var(--ink)" }} />
              </label>
              <label style={{ flex: 2, minWidth: 0, display: "flex", alignItems: "center", borderBottom: "1.6px solid var(--ink)" }}>
                <span className="sr-only">Author</span>
                <input placeholder="Author" value={author} autoComplete="off"
                  onChange={(e) => { setAuthor(e.target.value); if (e.target.value.trim().length < 2 && title.trim().length < 2) setResults([]); }}
                  className="hand" style={{ flex: 1, minWidth: 0, fontSize: 26, background: "transparent", border: "none", outline: "none", padding: "6px 0 4px", color: "var(--ink)" }} />
              </label>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 40, marginTop: 6 }}>
              <span aria-live="polite" className="hand" style={{ fontSize: 21, color: lookupError ? "var(--stamp)" : "var(--pencil)" }}>
                {searching ? "Looking through the catalogues…" : lookupError ?? (typed && !results.length ? "No matches yet." : typed ? "From Google Books and Open Library" : "")}
              </span>
              {typed && (
                <button type="button" onClick={writeIn} className="hand ink-link"
                  style={{ fontSize: 21, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", padding: 0, minHeight: 40 }}>
                  Can&rsquo;t find it? Write it in →
                </button>
              )}
            </div>
            <ul style={{ listStyle: "none", margin: "6px 0 0", padding: "4px 2px", display: "grid", gridTemplateColumns: mobile ? "repeat(3, 1fr)" : "repeat(4, 1fr)", gap: 14, maxHeight: mobile ? undefined : 470, overflowY: "auto" }}>
              {results.map((f) => (
                <li key={f.key}>
                  <button type="button" onClick={() => choose(f)}
                    style={{ background: "transparent", border: "none", padding: 0, cursor: "pointer", textAlign: "left", color: "var(--ink)", width: "100%" }}>
                    <Cover url={f.cover_url} title={f.title} author={f.authors[0]} colour={genreColour(f.guessedGenre)} width={92} height={138} style={{ boxShadow: "0 2px 4px rgba(0,0,0,.25)" }} />
                    <span className="hand" style={{ display: "block", fontSize: 19, fontWeight: 600, lineHeight: 1.05, marginTop: 6 }}>{f.title}</span>
                    <span className="hand" style={{ display: "block", fontSize: 17, color: "var(--pencil)" }}>{f.authors[0] ?? ""}{f.pub_year ? ` · ${f.pub_year}` : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div style={{ marginTop: 24, display: "flex", gap: mobile ? 16 : 30, flexDirection: mobile ? "column" : "row" }}>
            <div style={{ position: "relative", width: 170, flex: "none", paddingTop: 10, alignSelf: mobile ? "center" : "flex-start" }}>
              <Washi colour="rgba(217,164,65,.75)" style={{ left: -14, top: 0, width: 84, height: 22, transform: "rotate(-28deg)", zIndex: 1 }} />
              <Washi colour="rgba(217,164,65,.75)" style={{ right: -14, bottom: -12, width: 84, height: 22, transform: "rotate(-28deg)", zIndex: 1 }} />
              <Cover url={picked.cover_url} title={picked.title || "Untitled"} author={picked.authors[0]} colour={colour} width={170} height={256} />
              <button type="button" onClick={() => { setPicked(null); setManual(false); setFilled(null); }} className="hand ink-link"
                style={{ marginTop: 14, fontSize: 19, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", padding: 0, minHeight: 40 }}>
                ← a different book
              </button>
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
              {manual ? (
                <>
                  <input aria-label="Title" placeholder="Title" className="line-input hand" value={picked.title} onChange={(e) => setPicked({ ...picked, title: e.target.value })} style={{ fontSize: 28, fontWeight: 600 }} />
                  <div style={{ display: "flex", gap: 12 }}>
                    <input aria-label="Author" placeholder="Author" className="line-input hand" value={picked.authors.join(", ")} onChange={(e) => setPicked({ ...picked, authors: e.target.value.split(",") })} style={{ fontSize: 24, flex: 1 }} />
                    <input aria-label="Pages" placeholder="pages" inputMode="numeric" className="line-input mono" value={picked.page_count ?? ""} onChange={(e) => setPicked({ ...picked, page_count: e.target.value ? Number(e.target.value.replace(/\D/g, "")) || null : null })} style={{ fontSize: 15, width: 70 }} />
                  </div>
                  {filled && !filled.undone && (
                    <p role="status" className="hand" style={{ margin: 0, fontSize: 19, color: "var(--pencil)", display: "flex", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
                      <span>Found it: cover and details filled in{filled.match.pub_year ? ` (${filled.match.pub_year})` : ""}.</span>
                      <button type="button" onClick={undoFill} className="hand ink-link" style={{ fontSize: 19, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", padding: 0, minHeight: 32 }}>not this one</button>
                    </p>
                  )}
                </>
              ) : (
                <div>
                  <p className="hand" style={{ margin: 0, fontSize: 30, fontWeight: 700, lineHeight: 1 }}>{picked.title}</p>
                  <p className="hand" style={{ margin: "2px 0 0", fontSize: 22, color: "var(--pencil)" }}>{picked.authors.join(", ")}{picked.page_count ? ` · ${picked.page_count} pages` : ""}</p>
                </div>
              )}

              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span className="mono" style={{ width: 84, fontSize: 13, color: "var(--pencil)" }}>{status === "finished" ? "finished on" : "status"}</span>
                {status === "finished" && (
                  <label style={{ position: "relative", display: "inline-block" }}>
                    <span className="sr-only">Finished on</span>
                    <input type="date" value={finishedOn} max={todayIso()} onChange={(e) => setFinishedOn(e.target.value)} className="mono"
                      style={{ padding: "4px 8px", fontSize: 17, fontWeight: 500, color: "#3A5A8C", border: "2.5px solid #3A5A8C", borderRadius: 4, transform: "rotate(-3deg)", letterSpacing: ".1em", background: "transparent" }} />
                  </label>
                )}
                <button type="button" className="stamp" aria-pressed={status === "reading"} onClick={() => setStatus(status === "reading" ? "finished" : "reading")} style={{ minHeight: 36, padding: "2px 10px", fontSize: 14 }}>
                  still reading
                </button>
              </div>

              {status === "finished" && (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="mono" style={{ width: 84, fontSize: 13, color: "var(--pencil)" }}>rating</span>
                  <StarPicker value={rating} onChange={setRating} size={30} />
                </div>
              )}

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="mono" style={{ width: 84, fontSize: 13, color: "var(--pencil)", flex: "none" }}>format</span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {FORMATS.map((f, i) => (
                    <button key={f} type="button" className="stamp" aria-pressed={format === f} onClick={() => setFormat(format === f ? null : f)}
                      style={{ minHeight: 38, padding: "2px 10px", fontSize: 15, transform: format === f ? `rotate(${i % 2 ? 2 : -2}deg)` : undefined }}>{f}</button>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="mono" style={{ width: 84, fontSize: 13, color: "var(--pencil)", flex: "none" }}>source</span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {SOURCES.map((s, i) => (
                    <button key={s} type="button" className="stamp" aria-pressed={source === s} onClick={() => setSource(source === s ? null : s)}
                      style={{ minHeight: 38, padding: "2px 8px", fontSize: 14, transform: source === s ? `rotate(${i % 2 ? 2 : -2}deg)` : undefined }}>{s}</button>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                <span className="mono" style={{ width: 84, fontSize: 13, color: "var(--pencil)", flex: "none", paddingTop: 10 }}>genre colour</span>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <div style={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
                    {GENRES.map((g) => (
                      <button key={g.name} type="button" aria-label={g.name} title={g.name} aria-pressed={genre === g.name} onClick={() => setGenre(genre === g.name ? null : g.name)}
                        style={{ width: 32, height: 34, padding: 0, background: "transparent", border: genre === g.name ? "2px solid var(--ink)" : "2px solid transparent", borderRadius: "50%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span className="hd" style={{ width: 24, height: 16, background: g.colour }} />
                      </button>
                    ))}
                  </div>
                  <span className="hand" style={{ fontSize: 21, lineHeight: 1, minHeight: 21 }}>{genre ?? ""}</span>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <label htmlFor="qa-review" className="mono" style={{ fontSize: 13, color: "var(--pencil)" }}>review</label>
                <input id="qa-review" className="line-input hand" placeholder="a line or two" value={review} onChange={(e) => setReview(e.target.value)} style={{ fontSize: 24 }} />
              </div>
              {error && <p role="alert" className="hand" style={{ color: "var(--stamp)", fontSize: 20, margin: 0 }}>{error}</p>}
            </div>
          </div>
        )}

        <footer style={mobile
          ? { marginTop: 24, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }
          : { position: "absolute", left: 36, right: 30, bottom: 22, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <button type="button" onClick={onClose} className="hand" style={{ fontSize: 24, color: "var(--pencil)", minHeight: 44, background: "transparent", border: "none", cursor: "pointer" }}>cancel</button>
          {picked && (
            <button type="button" className="wax hand" onClick={() => void submit()} disabled={saving}
              style={{ width: 124, height: 124, fontSize: 25, fontWeight: 700, lineHeight: 1, transform: "rotate(-6deg)" }}>
              {saving ? "Sealing…" : <>Add to<br />journal</>}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
