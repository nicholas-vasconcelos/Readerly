"use client";

import { useMemo, type ReactNode } from "react";
import { GENRES, MARKERS } from "@/lib/design";
import { MONTHS, monthOf, readColour, useJournal, yearReads } from "@/lib/journal-store";
import { useNav } from "@/components/journal/nav";
import { MonoLabel, Washi } from "@/components/ink";

/** The Stats chapter has two spreads, each with two trackers. */
export const TRACKER_SPREADS = 2;

const FULL_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const FORMAT_COLOURS: Record<string, string> = { paper: MARKERS.rust, ebook: MARKERS.inkBlue, audio: MARKERS.sage };
const SOURCE_COLOURS: Record<string, string> = { owned: MARKERS.ochre, library: MARKERS.teal, borrowed: MARKERS.plum, gift: MARKERS.rose };

function useYear() {
  const { reads, year, goal, profile } = useJournal();
  return useMemo(() => {
    const books = yearReads(reads, year);
    return { books, year, goal, custom: profile?.genre_colours, reading: reads.filter((r) => r.status === "reading") };
  }, [reads, year, goal, profile]);
}

const listAnd = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

function Heading({ children, size = 46, style }: { children: ReactNode; size?: number; style?: React.CSSProperties }) {
  return <h2 className="hand" style={{ margin: 0, fontSize: size, fontWeight: 700, lineHeight: 1, ...style }}>{children}</h2>;
}

/** One row of squares per label: a bar chart drawn one book at a time. */
function SquareRows({ rows, labelWidth = 58, maxWidth = 320 }: { rows: { label: ReactNode; count: number; colour: string; key: string }[]; labelWidth?: number; maxWidth?: number }) {
  const most = Math.max(1, ...rows.map((r) => r.count));
  const sq = Math.max(6, Math.min(22, Math.floor(maxWidth / most) - 3));
  return (
    <dl style={{ margin: "14px 0 0", display: "flex", flexDirection: "column", gap: 4 }}>
      {rows.map((r) => (
        <div key={r.key} style={{ display: "flex", alignItems: "center", gap: 12, height: 26 }}>
          <dt className="mono" style={{ width: labelWidth, fontSize: 13, textAlign: "right", flex: "none" }}>{r.label}</dt>
          <dd style={{ margin: 0, display: "flex", gap: 3, alignItems: "center" }}>
            {Array.from({ length: r.count }, (_, i) => (
              <span key={i} className="hd" style={{ width: sq, height: 22, boxSizing: "border-box", border: "1.3px solid #1F1B16", background: r.colour }} />
            ))}
            <span className="mono" style={{ marginLeft: 8, fontSize: 13, color: "var(--pencil)" }}>{r.count}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function MonthChart() {
  const { books, custom, reading } = useYear();
  const now = new Date().getMonth();
  const months = MONTHS.map((l, i) => ({ l: l[0], name: FULL_MONTHS[i], books: books.filter((r) => monthOf(r) === i) }));
  const most = Math.max(1, ...months.map((m) => m.books.length + (m.name === FULL_MONTHS[now] && reading.length ? 1 : 0)));
  const sq = Math.max(6, Math.min(30, Math.floor(190 / most) - 3));
  const step = most <= 5 ? 1 : Math.ceil(most / 5);
  const ticks = Array.from({ length: Math.floor(most / step) + 1 }, (_, i) => i * step);
  const label = months.map((m) => `${m.name} ${m.books.length}`).join(", ");
  return (
    <figure role="img" aria-label={`Books per month: ${label}`} style={{ margin: "40px 0 0", position: "relative", height: 230 }}>
      {ticks.map((v) => (
        <span key={v} className="mono" aria-hidden="true" style={{ position: "absolute", left: 0, bottom: 36 + v * (sq + 3), fontSize: 13, lineHeight: 1, transform: "translateY(50%)" }}>{v}</span>
      ))}
      <div aria-hidden="true" style={{ position: "absolute", left: 22, top: 0, bottom: 34, borderLeft: "1.8px solid var(--ink)" }} />
      <div aria-hidden="true" style={{ position: "absolute", left: 22, right: 0, bottom: 34, borderTop: "1.8px solid var(--ink)" }} />
      <div aria-hidden="true" style={{ position: "absolute", left: 30, right: 0, bottom: 36, display: "flex", alignItems: "flex-end", gap: 3 }}>
        {months.map((m, mi) => (
          <div key={mi} style={{ width: 33, display: "flex", flexDirection: "column-reverse", gap: 3, alignItems: "center" }}>
            {m.books.map((r) => (
              <div key={r.id} className="hd" title={r.book.title} style={{ width: Math.min(30, sq + 4), height: sq, boxSizing: "border-box", border: "1.4px solid #1F1B16", background: readColour(r, custom) }} />
            ))}
            {mi === now && reading.slice(0, 1).map((r) => (
              <div key={r.id} className="hd" title={`${r.book.title} (reading)`} style={{ position: "relative", width: Math.min(30, sq + 4), height: sq, boxSizing: "border-box", border: "1.4px dashed var(--ink)" }}>
                <div className="inprog hd" style={{ position: "absolute", inset: 0, background: readColour(r, custom) }} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div aria-hidden="true" style={{ position: "absolute", left: 30, right: 0, bottom: 0, height: 30, display: "flex", gap: 3 }}>
        {months.map((m, i) => <span key={i} className="hand" style={{ width: 33, textAlign: "center", fontSize: 18 }}>{m.l}</span>)}
      </div>
    </figure>
  );
}

function MonthsLeft() {
  const { books, goal, custom } = useYear();
  const now = new Date().getMonth();
  const counts = MONTHS.map((_, i) => books.filter((r) => monthOf(r) === i).length);
  const most = Math.max(...counts);
  const busiest = most ? FULL_MONTHS.filter((_, i) => counts[i] === most) : [];
  const genres = [...new Map(books.map((r) => [r.genre ?? "no genre", readColour(r, custom)])).entries()].slice(0, 9);
  const blank = FULL_MONTHS.slice(now).filter((_, i) => !counts[now + i]).map((m) => m[0].toUpperCase() + m.slice(1));
  const remaining = goal ? goal.target_count - books.length : 0;

  let note: string;
  if (!books.length) note = "Every square is still blank. Finish a book to fill the first one.";
  else {
    const parts = [];
    if (blank.length) parts.push(`${listAnd(blank)} ${blank.length === 1 ? "is" : "are"} still blank.`);
    if (remaining > 0) parts.push(`${remaining === 1 ? "One square" : `${remaining} squares`} to fill before New Year!`);
    else if (goal) parts.push("Goal reached. Every square from here is a bonus.");
    note = parts.join(" ") || "A square for every book.";
  }

  return (
    <div style={{ padding: "64px 60px 50px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <div style={{ position: "relative", display: "inline-block", padding: "6px 16px", background: "var(--card)", transform: "rotate(-1.5deg)" }}>
        <Washi colour="rgba(62,138,138,.6)" style={{ left: -22, top: -6, width: 62, height: 20, transform: "rotate(-30deg)" }} />
        <h1 className="hand" style={{ margin: 0, fontSize: 46, fontWeight: 700, lineHeight: 1 }}>Books per month</h1>
      </div>
      <MonthChart />
      <MonoLabel style={{ marginTop: 16, color: "var(--ink)" }}>
        {books.length} book{books.length === 1 ? "" : "s"}{busiest.length && busiest.length < 4 ? ` · busiest: ${listAnd(busiest)}` : ""} · one square = one book
      </MonoLabel>
      {genres.length > 0 && (
        <div style={{ marginTop: 22, display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: "8px 14px" }}>
          {genres.map(([n, c]) => (
            <div key={n} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="hd" style={{ width: 18, height: 18, border: "1.2px solid #1F1B16", background: c, flex: "none" }} />
              <span className="hand" style={{ fontSize: 20, lineHeight: 1 }}>{n === "historical fiction" ? "historical" : n}</span>
            </div>
          ))}
        </div>
      )}
      <p className="hand" style={{ margin: "40px 0 0", fontSize: 26, lineHeight: 1.2, color: "var(--pencil)", transform: "rotate(-2deg)", maxWidth: 430 }}>{note}</p>
    </div>
  );
}

const RATING_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
const PAGE_BANDS: [string, number, number][] = [["< 200", 0, 200], ["200–300", 200, 300], ["300–400", 300, 400], ["400–500", 400, 500], ["500 +", 500, Infinity]];

function RatingsRight() {
  const { books } = useYear();
  const ratings = RATING_STEPS
    .map((v) => ({ key: String(v), label: <>{v} <span style={{ color: "#B07A12" }}>&#9733;</span></>, count: books.filter((r) => r.rating === v).length, colour: MARKERS.mustard }))
    .filter((r) => r.key !== "0.5" || r.count);
  const withPages = books.filter((r) => r.book.page_count);
  const pages = PAGE_BANDS.map(([label, lo, hi]) => ({ key: label, label, count: withPages.filter((r) => r.book.page_count! >= lo && r.book.page_count! < hi).length, colour: MARKERS.teal }));
  const longest = withPages.reduce<(typeof withPages)[number] | null>((a, r) => (!a || r.book.page_count! > a.book.page_count! ? r : a), null);
  const unrated = books.filter((r) => !r.rating).length;
  return (
    <div style={{ padding: "58px 60px 50px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <Heading>Ratings</Heading>
      <SquareRows rows={ratings} />
      {unrated > 0 && <MonoLabel style={{ marginTop: 6, marginLeft: 70 }}>{unrated} not rated</MonoLabel>}
      <Heading size={36} style={{ marginTop: 30 }}>Page range</Heading>
      <SquareRows rows={pages} labelWidth={76} />
      {longest && (
        <p className="hand" style={{ position: "absolute", right: 60, bottom: 56, margin: 0, fontSize: 22, color: "var(--pencil)", transform: "rotate(-3deg)" }}>
          longest: {longest.book.title}, {longest.book.page_count} pages
        </p>
      )}
    </div>
  );
}

function HowLeft() {
  const { books } = useYear();
  const formats = Object.entries(FORMAT_COLOURS).map(([k, c]) => ({ key: k, label: k, count: books.filter((r) => r.format === k).length, colour: c }));
  const sources = Object.entries(SOURCE_COLOURS).map(([k, c]) => ({ key: k, label: k, count: books.filter((r) => r.source === k).length, colour: c }));
  const top = [...formats].sort((a, b) => b.count - a.count)[0];
  const lib = sources.find((s) => s.key === "library")!.count + sources.find((s) => s.key === "borrowed")!.count;
  return (
    <div style={{ padding: "64px 60px 50px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <div style={{ position: "relative", display: "inline-block", padding: "6px 16px", background: "var(--card)", transform: "rotate(1deg)" }}>
        <Washi colour="rgba(122,78,122,.55)" style={{ right: -20, top: -8, width: 62, height: 20, transform: "rotate(24deg)" }} />
        <h1 className="hand" style={{ margin: 0, fontSize: 46, fontWeight: 700, lineHeight: 1 }}>How I read</h1>
      </div>
      <Heading size={34} style={{ marginTop: 34 }}>Format</Heading>
      <SquareRows rows={formats} labelWidth={70} />
      <Heading size={34} style={{ marginTop: 34 }}>Where it came from</Heading>
      <SquareRows rows={sources} labelWidth={70} />
      {books.length > 0 && top.count > 0 && (
        <p className="hand" style={{ margin: "40px 0 0", fontSize: 26, lineHeight: 1.2, color: "var(--pencil)", transform: "rotate(-2deg)", maxWidth: 420 }}>
          Mostly {top.key === "audio" ? "listening" : top.key === "ebook" ? "on a screen" : "on paper"} this year{lib ? `, and ${lib} borrowed from a library or a friend.` : "."}
        </p>
      )}
    </div>
  );
}

function GenresRight() {
  const { books, custom } = useYear();
  const known = GENRES.map((g) => g.name);
  const names = [...new Set(books.map((r) => r.genre ?? "no genre"))].sort((a, b) => (known.indexOf(a) + 99 * +(known.indexOf(a) < 0)) - (known.indexOf(b) + 99 * +(known.indexOf(b) < 0)));
  const rows = names.map((n) => {
    const of = books.filter((r) => (r.genre ?? "no genre") === n);
    return { key: n, label: n === "historical fiction" ? "historical" : n, count: of.length, colour: readColour(of[0], custom) };
  });
  const pagesRead = books.reduce((s, r) => s + (r.book.page_count ?? 0), 0);
  const rated = books.filter((r) => r.rating);
  const avg = rated.length ? rated.reduce((s, r) => s + r.rating!, 0) / rated.length : null;
  const withPages = books.filter((r) => r.book.page_count);
  const shortest = withPages.reduce<(typeof withPages)[number] | null>((a, r) => (!a || r.book.page_count! < a.book.page_count! ? r : a), null);
  const facts: [string, string][] = [
    ["pages turned", pagesRead.toLocaleString("en-GB")],
    ["average rating", avg ? `${avg.toFixed(1)} ★` : "–"],
    ["average length", withPages.length ? `${Math.round(pagesRead / withPages.length)} pages` : "–"],
    ["shortest", shortest ? `${shortest.book.title}, ${shortest.book.page_count}` : "–"],
    ["re-reads", String(books.filter((r) => r.is_reread).length)],
  ];
  return (
    <div style={{ padding: "58px 60px 50px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <Heading>Genres</Heading>
      {rows.length ? <SquareRows rows={rows} labelWidth={96} maxWidth={290} /> : <p className="hand" style={{ fontSize: 24, color: "var(--pencil)" }}>No genres noted yet.</p>}
      <Heading size={36} style={{ marginTop: 30 }}>In numbers</Heading>
      <dl style={{ margin: "12px 0 0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "8px 18px", alignItems: "baseline" }}>
        {facts.map(([k, v]) => (
          <div key={k} style={{ display: "contents" }}>
            <dt className="mono" style={{ fontSize: 13, color: "var(--pencil)" }}>{k}</dt>
            <dd className="hand" style={{ margin: 0, fontSize: 26, lineHeight: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function TrackersLeft({ page }: { page: number }) {
  return page === 0 ? <MonthsLeft /> : <HowLeft />;
}

export function TrackersRight({ page }: { page: number }) {
  const { go } = useNav();
  return (
    <>
      {page === 0 ? <RatingsRight /> : <GenresRight />}
      <button type="button" className="mono ink-link" onClick={() => go({ s: "stats", p: page === 0 ? 1 : 0 })}
        style={{ position: "absolute", right: 60, top: 26, fontSize: 13, background: "transparent", border: "none", cursor: "pointer", color: "var(--pencil)", minHeight: 32 }}>
        {page === 0 ? "more trackers →" : "← per month"}
      </button>
    </>
  );
}
