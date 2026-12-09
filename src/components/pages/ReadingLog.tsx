"use client";

import { useCallback, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type UIEvent } from "react";
import { readColour, useJournal } from "@/lib/journal-store";
import type { Read } from "@/lib/types";
import { useNav } from "@/components/journal/nav";
import { MonoLabel, PageTitle, Washi, formatDay } from "@/components/ink";

const ROW_H = 38;
const HEAD_H = 48;
const TABLE_TOP = 210;
/** The ledger body scrolls; both pages scroll together so a row stays on one line across the spread. */
const BODY_TOP = TABLE_TOP + HEAD_H;
const BODY_H = 776 - BODY_TOP - 64;

export type LogFilter = "all" | "year" | "rereads";

export type LogState = {
  filter: LogFilter;
  setFilter: (f: LogFilter) => void;
  query: string;
  setQuery: (q: string) => void;
  rows: (Read & { n: number | null })[];
  pages: number;
  /** Ref callbacks for the two scrolling halves, and the handler that keeps them level. */
  bodyRef: (side: 0 | 1) => (el: HTMLDivElement | null) => void;
  onScroll: (side: 0 | 1) => (e: UIEvent<HTMLDivElement>) => void;
};

/** Filter and number the log once, then share it between the two pages of the spread. */
export function useLogState(): LogState {
  const { reads, year } = useJournal();
  const [filter, setFilter] = useState<LogFilter>("all");
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const numbers = new Map<string, number>();
    const byYear = new Map<string, number>();
    [...reads]
      .filter((r) => r.status === "finished" && r.finished_at)
      .sort((a, b) => (a.finished_at! < b.finished_at! ? -1 : a.finished_at! > b.finished_at! ? 1 : a.created_at < b.created_at ? -1 : 1))
      .forEach((r) => {
        const y = r.finished_at!.slice(0, 4);
        const n = (byYear.get(y) ?? 0) + 1;
        byYear.set(y, n);
        numbers.set(r.id, n);
      });
    const q = query.trim().toLowerCase();
    return reads
      .filter((r) => (filter === "year" ? r.finished_at?.startsWith(String(year)) || r.status === "reading" : filter === "rereads" ? r.is_reread : true))
      .filter((r) => !q || r.book.title.toLowerCase().includes(q) || r.book.authors.join(" ").toLowerCase().includes(q))
      .map((r) => ({ ...r, n: numbers.get(r.id) ?? null }));
  }, [reads, filter, query, year]);
  const bodies = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null]);
  const bodyRef = useCallback((side: 0 | 1) => (el: HTMLDivElement | null) => { bodies.current[side] = el; }, []);
  const onScroll = useCallback((side: 0 | 1) => (e: UIEvent<HTMLDivElement>) => {
    const other = bodies.current[side === 0 ? 1 : 0];
    if (other && other.scrollTop !== e.currentTarget.scrollTop) other.scrollTop = e.currentTarget.scrollTop;
  }, []);
  return { filter, setFilter, query, setQuery, rows, pages: 1, bodyRef, onScroll };
}

const th: CSSProperties = { textAlign: "left", fontWeight: 600, borderBottom: "2px solid var(--ink)", padding: "0 6px 4px", height: HEAD_H - 6, verticalAlign: "bottom" };
const td: CSSProperties = { borderBottom: "1px solid color-mix(in srgb, var(--ink) 45%, transparent)", padding: "0 6px", height: ROW_H - 1, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" };


function monthName(r: Read) {
  if (r.status === "reading") return "Now";
  if (!r.finished_at) return "";
  return new Date(`${r.finished_at}T12:00:00`).toLocaleDateString("en-GB", { month: "long" });
}

function rowProps(r: Read, openRead: (id: string) => void) {
  return {
    className: "ledger-row",
    tabIndex: 0,
    onClick: () => openRead(r.id),
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openRead(r.id); } },
    "aria-label": `${r.book.title}, open details`,
  };
}

export function LogLeft({ state }: { state: LogState; page?: number }) {
  const { reads } = useJournal();
  const { openRead, openAdd } = useNav();
  const rows = state.rows;
  const finishedCount = reads.filter((r) => r.status === "finished").length;

  // Month dividers written in the margin.
  const months: { name: string; top: number; h: number }[] = [];
  rows.forEach((r, i) => {
    const name = monthName(r);
    const last = months[months.length - 1];
    if (last && last.name === name) last.h += ROW_H;
    else months.push({ name, top: i * ROW_H + 3, h: ROW_H - 6 });
  });

  return (
    <div style={{ padding: "64px 0 60px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <Washi colour="rgba(217,164,65,.75)" style={{ left: 80, top: 52, width: 150, transform: "rotate(-3deg)" }} />
      <PageTitle>Reading log</PageTitle>
      <MonoLabel style={{ marginTop: 8 }}>
        {finishedCount} book{finishedCount === 1 ? "" : "s"} finished · newest first
      </MonoLabel>

      {rows.length ? (
        <>
          <table style={{ position: "absolute", left: 82, top: TABLE_TOP, width: 498, tableLayout: "fixed", borderCollapse: "collapse" }}>
            <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Reading log: titles</caption>
            <thead className="hand" style={{ fontSize: 24 }}>
              <tr><th style={{ ...th, width: 36 }}>#</th><th style={{ ...th, width: 222 }}>Title</th><th style={{ ...th, width: 160 }}>Author</th><th style={{ ...th, width: 80 }}>Finished</th></tr>
            </thead>
          </table>
          <div ref={state.bodyRef(0)} onScroll={state.onScroll(0)} className="log-scroll log-scroll-quiet"
            style={{ position: "absolute", left: 38, top: BODY_TOP, width: 542, height: BODY_H, overflowY: "auto", overscrollBehavior: "contain" }}>
            <div style={{ position: "relative", height: rows.length * ROW_H }}>
              {months.map((m, i) => (
                <div key={`${m.name}-${i}`} aria-hidden="true"
                  style={{ position: "absolute", left: 0, top: m.top, height: m.h, width: 34, display: "flex", alignItems: "center", justifyContent: "center", borderRight: "1.5px solid var(--pencil-soft)" }}>
                  <span className="hand" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 18, fontWeight: 600, color: "var(--pencil)", whiteSpace: "nowrap", overflow: "hidden", maxHeight: m.h }}>
                    {m.h > 60 ? m.name : m.name.slice(0, 3)}
                  </span>
                </div>
              ))}
              <table style={{ position: "absolute", left: 44, top: 0, width: 498, tableLayout: "fixed", borderCollapse: "collapse" }}>
                <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Reading log</caption>
                <colgroup><col style={{ width: 36 }} /><col style={{ width: 222 }} /><col style={{ width: 160 }} /><col style={{ width: 80 }} /></colgroup>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} {...rowProps(r, openRead)}>
                      <td className="mono" style={{ ...td, fontSize: 13, color: "var(--pencil)" }}>{r.n ?? "·"}</td>
                      <td className="hand" style={{ ...td, fontSize: 22, fontWeight: 600 }}>{r.book.title}</td>
                      <td className="hand" style={{ ...td, fontSize: 21 }}>{r.book.authors[0] ?? ""}</td>
                      <td className="mono" style={{ ...td, fontSize: 13 }}>{r.status === "reading" ? "reading" : r.status === "dnf" ? "dnf" : formatDay(r.finished_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div style={{ marginTop: 60, maxWidth: 400 }}>
          <p className="hand" style={{ fontSize: 28, margin: 0 }}>
            {state.query || state.filter !== "all" ? "No books match that." : "The ledger is blank. Your first finished book goes on line one."}
          </p>
          {!state.query && state.filter === "all" && (
            <button type="button" className="label-btn" onClick={openAdd} style={{ marginTop: 18, fontSize: 24, padding: "4px 18px", minHeight: 44 }}>I finished a book</button>
          )}
        </div>
      )}
    </div>
  );
}

export function LogRight({ state }: { state: LogState; page?: number }) {
  const { year, profile } = useJournal();
  const { openRead } = useNav();
  const rows = state.rows;
  const [searching, setSearching] = useState(state.query !== "");
  const filters: [LogFilter, string][] = [["all", "all"], ["year", String(year)], ["rereads", "re-reads"]];

  return (
    <div style={{ height: "100%", position: "relative" }}>
      <div style={{ position: "absolute", left: 84, right: 60, top: 74, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        {searching ? (
          <input autoFocus className="line-input hand" aria-label="Search the log" placeholder="title or author" value={state.query}
            onChange={(e) => state.setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { state.setQuery(""); setSearching(false); } }}
            style={{ flex: 1, fontSize: 26 }} />
        ) : (
          <p className="hand" style={{ margin: 0, fontSize: 24, color: "var(--pencil)" }}>
            show:{" "}
            {filters.map(([f, label], i) => (
              <span key={f}>
                <button type="button" onClick={() => state.setFilter(f)} aria-pressed={state.filter === f} className="hand"
                  style={{ minHeight: 44, padding: "0 6px", fontSize: 24, background: "transparent", border: state.filter === f ? "1.6px solid var(--ink)" : "1.6px solid transparent", borderRadius: "50%", color: "var(--ink)", cursor: "pointer" }}>
                  {label}
                </button>
                {i < filters.length - 1 && <span aria-hidden="true">/</span>}
              </span>
            ))}
          </p>
        )}
        <button type="button" aria-label={searching ? "Close search" : "Search the log"} onClick={() => { if (searching) state.setQuery(""); setSearching(!searching); }}
          style={{ width: 48, height: 48, background: "transparent", border: "none", cursor: "pointer", flex: "none" }}>
          <svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36">
            <circle cx="15" cy="15" r="10" fill="none" stroke="var(--ink)" strokeWidth="2" />
            <path d="M8 13 Q10 9 14 8" stroke="var(--ink)" strokeWidth="1.4" fill="none" />
            <path d="M22.5 22.5 L32 32" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {rows.length > 0 && (
        <>
          <table style={{ position: "absolute", left: 18, top: TABLE_TOP, width: 474, tableLayout: "fixed", borderCollapse: "collapse" }}>
            <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Reading log: details</caption>
            <thead className="hand" style={{ fontSize: 24 }}>
              <tr><th style={{ ...th, width: 56 }}>Pages</th><th style={{ ...th, width: 92 }}>Rating</th><th style={{ ...th, width: 96 }}>Format</th><th style={{ ...th, width: 78 }}>Source</th><th style={{ ...th, width: 152 }}>Genre</th></tr>
            </thead>
          </table>
          <div ref={state.bodyRef(1)} onScroll={state.onScroll(1)} className="log-scroll"
            style={{ position: "absolute", left: 18, top: BODY_TOP, width: 500, height: BODY_H, overflowY: "auto", overscrollBehavior: "contain" }}>
            <table style={{ width: 474, tableLayout: "fixed", borderCollapse: "collapse" }}>
              <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Reading log: details</caption>
              <colgroup><col style={{ width: 56 }} /><col style={{ width: 92 }} /><col style={{ width: 96 }} /><col style={{ width: 78 }} /><col style={{ width: 152 }} /></colgroup>
              <tbody>
                {rows.map((r) => {
                  const c = readColour(r, profile?.genre_colours);
                  return (
                    <tr key={r.id} {...rowProps(r, openRead)} tabIndex={-1}>
                      <td className="mono" style={{ ...td, fontSize: 13 }}>{r.book.page_count ?? "—"}</td>
                      <td style={{ ...td, fontSize: 14, color: "#B07A12", letterSpacing: 0 }} aria-label={r.rating ? `${r.rating} stars` : "not rated"}>
                        {r.rating ? "★".repeat(Math.floor(r.rating)) + (r.rating % 1 ? "½" : "") : ""}
                      </td>
                      <td className="mono" title={r.formats.join(", ")} style={{ ...td, fontSize: r.formats.length > 1 ? 11 : 13, whiteSpace: r.formats.length > 2 ? "normal" : "nowrap", lineHeight: 1.1 }}>{r.formats.join(" + ")}</td>
                      <td className="mono" style={{ ...td, fontSize: 13 }}>{r.source ?? ""}</td>
                      <td className="hand" style={{ ...td, fontSize: 18 }} title={r.genre ?? ""}>
                        <span aria-hidden="true" style={{ display: "inline-block", width: 13, height: 13, borderRadius: "50%", background: c, verticalAlign: "-1px", marginRight: 6 }} />
                        {r.genre ?? <span style={{ color: "var(--pencil-soft)" }}>—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {rows.length * ROW_H > BODY_H && (
            <MonoLabel style={{ position: "absolute", left: 18, bottom: 26 }}>{rows.length} books · scroll for more</MonoLabel>
          )}
        </>
      )}
    </div>
  );
}
