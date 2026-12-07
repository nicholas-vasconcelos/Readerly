"use client";

import { useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { genreColour } from "@/lib/design";
import { useJournal } from "@/lib/journal-store";
import type { Read } from "@/lib/types";
import { useNav } from "@/components/journal/nav";
import { MonoLabel, PageTitle, Washi, formatDay } from "@/components/ink";

export const LOG_ROWS = 12;
const ROW_H = 38;
const HEAD_H = 48;
const TABLE_TOP = 210;

export type LogFilter = "all" | "year" | "rereads";

export type LogState = {
  filter: LogFilter;
  setFilter: (f: LogFilter) => void;
  query: string;
  setQuery: (q: string) => void;
  rows: (Read & { n: number | null })[];
  pages: number;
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
  return { filter, setFilter, query, setQuery, rows, pages: Math.max(1, Math.ceil(rows.length / LOG_ROWS)) };
}

const th: CSSProperties = { textAlign: "left", fontWeight: 600, borderBottom: "2px solid var(--ink)", padding: "0 6px 4px", height: HEAD_H - 6, verticalAlign: "bottom" };
const td: CSSProperties = { borderBottom: "1px solid color-mix(in srgb, var(--ink) 45%, transparent)", padding: "0 6px", height: ROW_H - 1, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" };

function pageRows(state: LogState, page: number) {
  return state.rows.slice(page * LOG_ROWS, page * LOG_ROWS + LOG_ROWS);
}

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

export function LogLeft({ state, page }: { state: LogState; page: number }) {
  const { reads } = useJournal();
  const { openRead, openAdd } = useNav();
  const rows = pageRows(state, page);
  const finishedCount = reads.filter((r) => r.status === "finished").length;

  // Month dividers written in the margin.
  const months: { name: string; top: number; h: number }[] = [];
  rows.forEach((r, i) => {
    const name = monthName(r);
    const last = months[months.length - 1];
    if (last && last.name === name) last.h += ROW_H;
    else months.push({ name, top: TABLE_TOP + HEAD_H + i * ROW_H + 3, h: ROW_H - 6 });
  });

  return (
    <div style={{ padding: "64px 0 60px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <Washi colour="rgba(217,164,65,.75)" style={{ left: 80, top: 52, width: 150, transform: "rotate(-3deg)" }} />
      <PageTitle>Reading log</PageTitle>
      <MonoLabel style={{ marginTop: 8 }}>
        {finishedCount} book{finishedCount === 1 ? "" : "s"} finished · newest first
      </MonoLabel>

      {months.map((m, i) => (
        <div key={`${m.name}-${i}`} aria-hidden="true"
          style={{ position: "absolute", left: 38, top: m.top, height: m.h, width: 34, display: "flex", alignItems: "center", justifyContent: "center", borderRight: "1.5px solid var(--pencil-soft)" }}>
          <span className="hand" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 18, fontWeight: 600, color: "var(--pencil)", whiteSpace: "nowrap", overflow: "hidden", maxHeight: m.h }}>
            {m.h > 60 ? m.name : m.name.slice(0, 3)}
          </span>
        </div>
      ))}

      {rows.length ? (
        <table style={{ position: "absolute", left: 82, top: TABLE_TOP, width: 498, tableLayout: "fixed", borderCollapse: "collapse" }}>
          <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Reading log: titles</caption>
          <thead className="hand" style={{ fontSize: 24 }}>
            <tr><th style={{ ...th, width: 36 }}>#</th><th style={{ ...th, width: 222 }}>Title</th><th style={{ ...th, width: 160 }}>Author</th><th style={{ ...th, width: 80 }}>Finished</th></tr>
          </thead>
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

export function LogRight({ state, page }: { state: LogState; page: number }) {
  const { year, profile } = useJournal();
  const { openRead } = useNav();
  const rows = pageRows(state, page);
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
        <table style={{ position: "absolute", left: 18, top: TABLE_TOP, width: 418, tableLayout: "fixed", borderCollapse: "collapse" }}>
          <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Reading log: details</caption>
          <thead className="hand" style={{ fontSize: 24 }}>
            <tr><th style={{ ...th, width: 64 }}>Pages</th><th style={{ ...th, width: 116 }}>Rating</th><th style={{ ...th, width: 84 }}>Format</th><th style={{ ...th, width: 92 }}>Source</th><th style={{ ...th, width: 62 }}>Genre</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const c = r.colour ?? genreColour(r.genre, profile?.genre_colours);
              return (
                <tr key={r.id} {...rowProps(r, openRead)} tabIndex={-1}>
                  <td className="mono" style={{ ...td, fontSize: 13 }}>{r.book.page_count ?? "—"}</td>
                  <td style={{ ...td, fontSize: 15, color: "#B07A12", letterSpacing: 1 }} aria-label={r.rating ? `${r.rating} stars` : "not rated"}>
                    {r.rating ? "★".repeat(Math.floor(r.rating)) + (r.rating % 1 ? "½" : "") : ""}
                  </td>
                  <td className="mono" style={{ ...td, fontSize: 13 }}>{r.format ?? ""}</td>
                  <td className="mono" style={{ ...td, fontSize: 13 }}>{r.source ?? ""}</td>
                  <td style={td}>
                    <span role="img" aria-label={r.genre ?? "no genre"} title={r.genre ?? ""} style={{ display: "inline-block", width: 16, height: 16, borderRadius: "50%", background: c, verticalAlign: "middle" }} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {state.pages > 1 && (
        <MonoLabel style={{ position: "absolute", left: 18, bottom: 22 }}>spread {page + 1} of {state.pages}</MonoLabel>
      )}
    </div>
  );
}
