"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { FORMATS, GENRES, SOURCES, genreColour } from "@/lib/design";
import { useJournal } from "@/lib/journal-store";
import type { Read, Status } from "@/lib/types";
import { useNav } from "@/components/journal/nav";
import { Cover, MonoLabel, StarPicker, Stars, Washi, formatDay, todayIso } from "@/components/ink";

type Draft = {
  title: string; author: string; pages: string; year: string; cover: string;
  status: Status; started: string; finished: string; rating: number | null;
  format: Read["format"]; source: Read["source"]; genre: string | null;
  review: string; quote: string; currentPage: string;
};

function toDraft(r: Read): Draft {
  return {
    title: r.book.title, author: r.book.authors.join(", "), pages: r.book.page_count?.toString() ?? "",
    year: r.book.pub_year?.toString() ?? "", cover: r.book.cover_url ?? "",
    status: r.status, started: r.started_at ?? "", finished: r.finished_at ?? "", rating: r.rating,
    format: r.format, source: r.source, genre: r.genre, review: r.review ?? "", quote: r.quote ?? "",
    currentPage: r.current_page?.toString() ?? "",
  };
}

export type DetailState = {
  read: Read | undefined;
  editing: boolean;
  draft: Draft | null;
  setDraft: (d: Draft) => void;
  startEdit: () => void;
  cancel: () => void;
  save: () => Promise<void>;
  saving: boolean;
  error: string | null;
};

export function useDetailState(entryId: string | undefined): DetailState {
  const { reads, updateBook, updateEntry } = useJournal();
  const read = reads.find((r) => r.id === entryId);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId != null && editingId === entryId;

  const save = async () => {
    if (!read || !draft) return;
    const num = (s: string) => (s.trim() ? Number(s) : null);
    setSaving(true);
    setError(null);
    try {
      await updateBook(read.book_id, {
        title: draft.title.trim() || read.book.title,
        authors: draft.author.split(",").map((a) => a.trim()).filter(Boolean),
        page_count: num(draft.pages), pub_year: num(draft.year), cover_url: draft.cover.trim() || null,
      });
      await updateEntry(read.id, {
        status: draft.status, started_at: draft.started || null,
        finished_at: draft.status === "finished" ? draft.finished || todayIso() : draft.finished || null,
        rating: draft.rating, format: draft.format, source: draft.source, genre: draft.genre,
        colour: draft.genre ? genreColour(draft.genre) : null,
        review: draft.review.trim() || null, quote: draft.quote.trim() || null, current_page: num(draft.currentPage),
      });
      setEditingId(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return {
    read, editing, draft, setDraft, saving, error, save,
    startEdit: () => { if (read) { setDraft(toDraft(read)); setEditingId(read.id); } },
    cancel: () => { setEditingId(null); setError(null); },
  };
}

const field: CSSProperties = { fontSize: 14 };
const dt: CSSProperties = { color: "var(--pencil)" };

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt style={dt}>{label}</dt>
      <dd style={{ margin: 0, display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>{children}</dd>
    </>
  );
}

function daysBetween(a: string | null, b: string | null) {
  if (!a || !b) return null;
  return Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1);
}

export function DetailLeft({ state }: { state: DetailState }) {
  const { reads, profile } = useJournal();
  const { go } = useNav();
  const { read, editing, draft, setDraft } = state;
  if (!read) {
    return (
      <div style={{ padding: "70px 60px 50px 84px" }}>
        <p className="hand" style={{ fontSize: 30 }}>This page has been torn out. The entry may have been deleted.</p>
        <button type="button" className="label-btn" onClick={() => go({ s: "log" })} style={{ fontSize: 22, padding: "4px 16px", minHeight: 44 }}>back to the log</button>
      </div>
    );
  }
  const b = read.book;
  const colour = read.colour ?? genreColour(read.genre, profile?.genre_colours);
  const year = read.finished_at?.slice(0, 4);
  const nth = year
    ? reads.filter((r) => r.status === "finished" && r.finished_at?.startsWith(year) && (r.finished_at < read.finished_at! || (r.finished_at === read.finished_at && r.created_at <= read.created_at))).length
    : null;

  return (
    <div style={{ padding: "70px 60px 50px 84px", position: "relative", height: "100%", boxSizing: "border-box" }}>
      <button type="button" onClick={() => go({ s: "log" })} className="hand ink-link"
        style={{ position: "absolute", left: 84, top: 22, fontSize: 20, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", minHeight: 40 }}>
        ← reading log
      </button>
      <div style={{ display: "flex", gap: 30, alignItems: "flex-start" }}>
        <div style={{ position: "relative", flex: "none", padding: 6 }}>
          <Washi colour="rgba(217,164,65,.75)" style={{ left: -26, top: 10, width: 110, height: 26, transform: "rotate(-38deg)", zIndex: 1 }} />
          <Washi colour="rgba(217,164,65,.75)" style={{ right: -26, bottom: 14, width: 110, height: 26, transform: "rotate(-38deg)", zIndex: 1 }} />
          <Cover url={b.cover_url} title={b.title} author={b.authors[0]} colour={colour} width={200} height={300} style={{ transform: "rotate(-2deg)" }} />
        </div>
        {editing && draft ? (
          <div className="mono" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "8px 10px", ...field, marginTop: 4 }}>
            <label style={dt} htmlFor="ed-pages">pages</label>
            <input id="ed-pages" className="line-input mono" inputMode="numeric" value={draft.pages} onChange={(e) => setDraft({ ...draft, pages: e.target.value.replace(/\D/g, "") })} style={{ width: 80 }} />
            <label style={dt} htmlFor="ed-year">published</label>
            <input id="ed-year" className="line-input mono" inputMode="numeric" value={draft.year} onChange={(e) => setDraft({ ...draft, year: e.target.value.replace(/[^\d-]/g, "") })} style={{ width: 80 }} />
            <label style={dt} htmlFor="ed-started">started</label>
            <input id="ed-started" type="date" className="line-input mono" value={draft.started} onChange={(e) => setDraft({ ...draft, started: e.target.value })} />
            <label style={dt} htmlFor="ed-finished">finished</label>
            <input id="ed-finished" type="date" className="line-input mono" value={draft.finished} onChange={(e) => setDraft({ ...draft, finished: e.target.value })} />
            <label style={dt} htmlFor="ed-status">status</label>
            <select id="ed-status" className="line-input mono" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Status })}>
              <option value="finished">finished</option><option value="reading">reading</option><option value="dnf">did not finish</option>
            </select>
            {draft.status === "reading" && (
              <>
                <label style={dt} htmlFor="ed-cp">on page</label>
                <input id="ed-cp" className="line-input mono" inputMode="numeric" value={draft.currentPage} onChange={(e) => setDraft({ ...draft, currentPage: e.target.value.replace(/\D/g, "") })} style={{ width: 80 }} />
              </>
            )}
            <label style={dt} htmlFor="ed-cover">cover url</label>
            <input id="ed-cover" className="line-input mono" value={draft.cover} onChange={(e) => setDraft({ ...draft, cover: e.target.value })} style={{ width: 150, fontSize: 11 }} />
          </div>
        ) : (
          <dl className="mono" style={{ margin: "8px 0 0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "12px 14px", ...field }}>
            <Row label="pages">{b.page_count ?? "—"}</Row>
            <Row label="published">{b.pub_year ?? "—"}</Row>
            <Row label="format">{read.format ?? "—"}</Row>
            <Row label="source">{read.source ?? "—"}</Row>
            <Row label="started">{formatDay(read.started_at) || "—"}</Row>
            <Row label={read.status === "finished" ? "finished" : "status"}>{read.status === "finished" ? formatDay(read.finished_at, true) : read.status === "dnf" ? "did not finish" : `reading${read.current_page ? `, p. ${read.current_page}` : ""}`}</Row>
            <Row label="genre"><span style={{ width: 12, height: 12, borderRadius: "50%", background: colour, flex: "none" }} />{read.genre ?? "—"}</Row>
            {daysBetween(read.started_at, read.finished_at) && <Row label="days">{daysBetween(read.started_at, read.finished_at)}</Row>}
          </dl>
        )}
      </div>
      {editing && draft ? (
        <div style={{ marginTop: 30, display: "flex", flexDirection: "column", gap: 10 }}>
          <label className="mono" htmlFor="ed-title" style={{ fontSize: 12, color: "var(--pencil)" }}>title</label>
          <input id="ed-title" className="line-input hand" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} style={{ fontSize: 44, fontWeight: 700 }} />
          <label className="mono" htmlFor="ed-author" style={{ fontSize: 12, color: "var(--pencil)" }}>author(s), separated by commas</label>
          <input id="ed-author" className="line-input hand" value={draft.author} onChange={(e) => setDraft({ ...draft, author: e.target.value })} style={{ fontSize: 30 }} />
        </div>
      ) : (
        <>
          <h1 className="hand" style={{ margin: "38px 0 0", fontSize: b.title.length > 24 ? 50 : 68, fontWeight: 700, lineHeight: 0.95 }}>{b.title}</h1>
          <p className="hand" style={{ margin: "6px 0 0", fontSize: 34, color: "var(--pencil)" }}>{b.authors.join(", ")}</p>
          {nth && year && <MonoLabel style={{ marginTop: 18 }}>book {nth} of {year}{read.is_reread ? " · a re-read" : ""}</MonoLabel>}
        </>
      )}
    </div>
  );
}

export function DetailRight({ state }: { state: DetailState }) {
  const { addRead, deleteEntry } = useJournal();
  const { go, openRead } = useNav();
  const { read, editing, draft, setDraft } = state;
  const [busy, setBusy] = useState(false);
  if (!read) return null;

  const reread = async () => {
    setBusy(true);
    try {
      const { book } = read;
      const next = await addRead(
        { isbn13: book.isbn13, ol_key: book.ol_key, title: book.title, authors: book.authors, page_count: book.page_count, pub_year: book.pub_year, cover_url: book.cover_url, genres: book.genres },
        { status: "reading", started_at: todayIso(), is_reread: true, format: read.format, source: read.source, genre: read.genre, colour: read.colour },
      );
      openRead(next.id);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Tear "${read.book.title}" out of the journal? This can't be undone.`)) return;
    setBusy(true);
    try {
      await deleteEntry(read.id);
      go({ s: "log" });
    } finally {
      setBusy(false);
    }
  };

  if (editing && draft) {
    return (
      <div style={{ padding: "56px 64px 50px 84px", display: "flex", flexDirection: "column", gap: 14, height: "100%", boxSizing: "border-box" }}>
        <StarPicker value={draft.rating} onChange={(rating) => setDraft({ ...draft, rating })} size={36} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className="mono" style={{ fontSize: 13, color: "var(--pencil)", width: 60 }}>format</span>
          {FORMATS.map((f) => (
            <button key={f} type="button" className="stamp" aria-pressed={draft.format === f} onClick={() => setDraft({ ...draft, format: draft.format === f ? null : f })} style={{ minHeight: 38, padding: "2px 10px", fontSize: 15 }}>{f}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className="mono" style={{ fontSize: 13, color: "var(--pencil)", width: 60 }}>source</span>
          {SOURCES.map((s) => (
            <button key={s} type="button" className="stamp" aria-pressed={draft.source === s} onClick={() => setDraft({ ...draft, source: draft.source === s ? null : s })} style={{ minHeight: 38, padding: "2px 8px", fontSize: 14 }}>{s}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <span className="mono" style={{ fontSize: 13, color: "var(--pencil)", width: 60 }}>genre</span>
          {GENRES.map((g) => (
            <button key={g.name} type="button" aria-label={g.name} title={g.name} aria-pressed={draft.genre === g.name} onClick={() => setDraft({ ...draft, genre: draft.genre === g.name ? null : g.name })}
              style={{ width: 36, height: 36, padding: 0, background: "transparent", border: draft.genre === g.name ? "2px solid var(--ink)" : "2px solid transparent", borderRadius: "50%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span className="hd" style={{ width: 24, height: 16, background: g.colour }} />
            </button>
          ))}
          <span className="hand" style={{ fontSize: 20 }}>{draft.genre ?? ""}</span>
        </div>
        <label className="mono" htmlFor="ed-review" style={{ fontSize: 12, color: "var(--pencil)" }}>my review</label>
        <textarea id="ed-review" className="hand" value={draft.review} onChange={(e) => setDraft({ ...draft, review: e.target.value })} rows={5}
          style={{ fontSize: 22, lineHeight: "30px", background: "var(--card)", backgroundImage: "repeating-linear-gradient(to bottom,transparent 0 29px,var(--rule) 29px 30px)", border: "none", padding: "4px 10px", color: "var(--ink)", resize: "none" }} />
        <label className="mono" htmlFor="ed-quote" style={{ fontSize: 12, color: "var(--pencil)" }}>favourite quote</label>
        <textarea id="ed-quote" className="serif" value={draft.quote} onChange={(e) => setDraft({ ...draft, quote: e.target.value })} rows={2}
          style={{ fontSize: 16, fontStyle: "italic", background: "transparent", border: "1.6px solid var(--ink)", borderRadius: 4, padding: "6px 10px", color: "var(--ink)", resize: "none" }} />
        {state.error && <p role="alert" className="hand" style={{ color: "var(--stamp)", fontSize: 20, margin: 0 }}>{state.error}</p>}
        <div style={{ marginTop: "auto", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <button type="button" onClick={state.cancel} className="hand" style={{ fontSize: 24, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", minHeight: 44 }}>cancel</button>
          <button type="button" className="wax hand" onClick={() => void state.save()} disabled={state.saving} style={{ width: 104, height: 104, fontSize: 28, fontWeight: 700, transform: "rotate(-6deg)" }}>
            {state.saving ? "…" : "Save"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "70px 64px 50px 84px", position: "relative", height: "100%", boxSizing: "border-box" }}>
      <button type="button" onClick={state.startEdit} className="hand"
        style={{ position: "absolute", right: 56, top: 30, minHeight: 44, display: "flex", alignItems: "center", gap: 6, fontSize: 22, color: "var(--pencil)", background: "transparent", border: "none", cursor: "pointer" }}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22"><path d="M3 19 L5 13 L15 3 L19 7 L9 17 Z M13 5 L17 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        edit
      </button>
      <Stars value={read.rating} size={44} />
      <div style={{ position: "relative", marginTop: 26, padding: "22px 24px 20px", backgroundColor: "var(--card)", backgroundImage: "repeating-linear-gradient(to bottom,transparent 0 29px,var(--rule) 29px 30px)", backgroundPosition: "0 18px", transform: "rotate(-1deg)", boxShadow: "0 1px 0 rgba(0,0,0,.1)", maxHeight: 280, overflow: "hidden" }}>
        <MonoLabel style={{ marginBottom: 6, fontSize: 12 }}>my review</MonoLabel>
        <p className="hand" style={{ margin: 0, fontSize: 24, lineHeight: "30px", whiteSpace: "pre-wrap" }}>
          {read.review || <span style={{ color: "var(--pencil-soft)" }}>Nothing written yet. Use the pencil to add a few lines.</span>}
        </p>
      </div>
      {read.quote && (
        <aside style={{ marginTop: 28, marginLeft: 24, width: 300, border: "1.6px solid var(--ink)", borderRadius: 4, padding: "14px 18px", boxSizing: "border-box", transform: "rotate(1deg)" }}>
          <p className="hand" style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 700 }}>Favourite quote</p>
          <p className="serif" style={{ margin: 0, fontSize: 17, fontStyle: "italic", lineHeight: 1.45 }}>&ldquo;{read.quote}&rdquo;</p>
        </aside>
      )}
      <div style={{ position: "absolute", left: 96, right: 64, bottom: 62, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <button type="button" onClick={() => void reread()} disabled={busy} className="mono"
          style={{ minHeight: 48, padding: "4px 18px", fontSize: 20, fontWeight: 500, background: "transparent", color: "var(--stamp)", border: "3px double var(--stamp)", borderRadius: 4, transform: "rotate(-5deg)", letterSpacing: ".2em", cursor: "pointer" }}>
          Re-read
        </button>
        <button type="button" onClick={() => void remove()} disabled={busy} className="hand"
          style={{ fontSize: 19, background: "transparent", border: "none", color: "var(--pencil-soft)", cursor: "pointer", minHeight: 44 }}>
          tear out this page
        </button>
      </div>
    </div>
  );
}
