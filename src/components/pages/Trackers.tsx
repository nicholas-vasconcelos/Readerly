"use client";

import { useMemo, type CSSProperties, type ReactNode } from "react";
import { GENRES, MARKERS } from "@/lib/design";
import { MONTHS, monthOf, readColour, useJournal, yearReads } from "@/lib/journal-store";
import { useNav } from "@/components/journal/nav";
import { MonoLabel, Washi } from "@/components/ink";
import type { Read } from "@/lib/types";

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
const num = (n: number) => n.toLocaleString("en-GB");
const tint = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, var(--card))`;
const genreName = (r: Read) => r.genre ?? "no genre";
const shortGenre = (n: string) => (n === "historical fiction" ? "historical" : n);

function Heading({ children, size = 34, style }: { children: ReactNode; size?: number; style?: CSSProperties }) {
  return <h2 className="hand" style={{ margin: 0, fontSize: size, fontWeight: 700, lineHeight: 1, ...style }}>{children}</h2>;
}

/** The taped-on title card at the top of each page. */
function TitleCard({ children, tape, tilt = -1.5, tapeRight = false }: { children: ReactNode; tape: string; tilt?: number; tapeRight?: boolean }) {
  return (
    <div style={{ position: "relative", display: "inline-block", padding: "6px 16px", background: "var(--card)", transform: `rotate(${tilt}deg)`, boxShadow: "0 1px 2px rgba(0,0,0,.08)" }}>
      <Washi colour={tape} style={tapeRight ? { right: -20, top: -8, width: 62, height: 20, transform: "rotate(24deg)" } : { left: -22, top: -6, width: 62, height: 20, transform: "rotate(-30deg)" }} />
      <h1 className="hand" style={{ margin: 0, fontSize: 44, fontWeight: 700, lineHeight: 1 }}>{children}</h1>
    </div>
  );
}

/** A sticky note with one big number on it. */
function StatNote({ value, label, colour, tilt }: { value: ReactNode; label: string; colour: string; tilt: number }) {
  return (
    <div className="stat-note" style={{ flex: "1 1 0", minWidth: 0, padding: "12px 10px 10px", background: tint(colour, 30), transform: `rotate(${tilt}deg)`, boxShadow: "0 2px 4px rgba(0,0,0,.12)", textAlign: "center" }}>
      <div className="hand" style={{ fontSize: 40, fontWeight: 700, lineHeight: 1, whiteSpace: "nowrap" }}>{value}</div>
      <div className="mono" style={{ marginTop: 6, fontSize: 11, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--pencil)" }}>{label}</div>
    </div>
  );
}

function MonthChart() {
  const { books, custom, reading } = useYear();
  const now = new Date().getMonth();
  const months = MONTHS.map((l, i) => ({ l: l[0], name: FULL_MONTHS[i], books: books.filter((r) => monthOf(r) === i) }));
  const most = Math.max(1, ...months.map((m, i) => m.books.length + (i === now && reading.length ? 1 : 0)));
  const sq = Math.max(6, Math.min(44, Math.floor(230 / most) - 3));
  const step = most <= 5 ? 1 : Math.ceil(most / 5);
  const ticks = Array.from({ length: Math.floor(most / step) + 1 }, (_, i) => i * step);
  const label = months.map((m) => `${m.name} ${m.books.length}`).join(", ");
  return (
    <figure role="img" aria-label={`Books per month: ${label}`} style={{ margin: "34px 0 0", position: "relative", height: 280 }}>
      {ticks.map((v) => (
        <span key={v} className="mono" aria-hidden="true" style={{ position: "absolute", left: 0, bottom: 36 + v * (sq + 3), fontSize: 12, lineHeight: 1, transform: "translateY(50%)", color: "var(--pencil)" }}>{v}</span>
      ))}
      <div aria-hidden="true" style={{ position: "absolute", left: 22, top: 0, bottom: 34, borderLeft: "1.8px solid var(--ink)" }} />
      <div aria-hidden="true" style={{ position: "absolute", left: 22, right: 0, bottom: 34, borderTop: "1.8px solid var(--ink)" }} />
      <div aria-hidden="true" style={{ position: "absolute", left: 30, right: 0, bottom: 36, display: "flex", alignItems: "flex-end", gap: 3 }}>
        {months.map((m, mi) => (
          <div key={mi} style={{ width: 33, display: "flex", flexDirection: "column-reverse", gap: 3, alignItems: "center" }}>
            {m.books.map((r) => (
              <div key={r.id} className="hd stat-block" title={r.book.title} style={{ width: Math.min(30, sq + 4), height: sq, boxSizing: "border-box", border: "1.4px solid #1F1B16", background: readColour(r, custom) }} />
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
        {months.map((m, i) => <span key={i} className="hand" style={{ width: 33, textAlign: "center", fontSize: 18, fontWeight: i === now ? 700 : 400 }}>{m.l}</span>)}
      </div>
    </figure>
  );
}

/** Spread 1, left: the year at a glance and a square for every book. */
function YearLeft() {
  const { books, goal } = useYear();
  const now = new Date().getMonth();
  const counts = MONTHS.map((_, i) => books.filter((r) => monthOf(r) === i).length);
  const most = Math.max(0, ...counts);
  const busiest = most ? FULL_MONTHS.filter((_, i) => counts[i] === most) : [];
  const pages = books.reduce((s, r) => s + (r.book.page_count ?? 0), 0);
  const rated = books.filter((r) => r.rating);
  const avg = rated.length ? rated.reduce((s, r) => s + r.rating!, 0) / rated.length : null;
  const blank = FULL_MONTHS.slice(now).filter((_, i) => !counts[now + i]).map((m) => m[0].toUpperCase() + m.slice(1));
  const remaining = goal ? goal.target_count - books.length : 0;

  let note: string;
  if (!books.length) note = "Every square is still blank. Finish a book to fill the first one.";
  else {
    const parts = [];
    if (blank.length) parts.push(`${listAnd(blank)} ${blank.length === 1 ? "is" : "are"} still blank.`);
    if (remaining > 0) parts.push(`${remaining === 1 ? "One book" : `${remaining} books`} to go before New Year!`);
    else if (goal) parts.push("Goal reached. Every book from here is a bonus.");
    note = parts.join(" ") || "A square for every book.";
  }

  return (
    <div style={{ padding: "60px 60px 50px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <TitleCard tape="rgba(62,138,138,.6)">My year in books</TitleCard>
      <div style={{ display: "flex", gap: 14, marginTop: 30 }}>
        <StatNote value={goal ? <>{books.length}<span style={{ fontSize: 24, color: "var(--pencil)" }}>/{goal.target_count}</span></> : books.length} label="books read" colour={MARKERS.mustard} tilt={-2} />
        <StatNote value={num(pages)} label="pages turned" colour={MARKERS.teal} tilt={1.5} />
        <StatNote value={avg ? <>{avg.toFixed(1)}<span style={{ color: "#B07A12", fontSize: 30 }}> &#9733;</span></> : "–"} label="average rating" colour={MARKERS.rose} tilt={-1} />
      </div>
      <MonthChart />
      <MonoLabel style={{ marginTop: 12, color: "var(--ink)" }}>
        one square = one book{busiest.length && busiest.length < 4 ? ` · busiest: ${listAnd(busiest)}` : ""}
      </MonoLabel>
      <p className="hand" style={{ margin: "26px 0 0", fontSize: 25, lineHeight: 1.2, color: "var(--pencil)", transform: "rotate(-2deg)", maxWidth: 430 }}>{note}</p>
    </div>
  );
}

/** A ring split by genre, with the names beside it. */
function GenreRing() {
  const { books, custom } = useYear();
  const known = GENRES.map((g) => g.name);
  const rank = (n: string) => (known.includes(n) ? known.indexOf(n) : 99);
  const groups = [...new Set(books.map(genreName))]
    .map((n) => {
      const of = books.filter((r) => genreName(r) === n);
      return { name: n, count: of.length, colour: readColour(of[0], custom) };
    })
    .sort((a, b) => b.count - a.count || rank(a.name) - rank(b.name));
  if (!groups.length) return <p className="hand" style={{ fontSize: 24, color: "var(--pencil)" }}>No genres noted yet.</p>;

  const R = 74, W = 30, C = 2 * Math.PI * R, gap = groups.length > 1 ? 4 : 0;
  const arcs = groups.map((g, i) => {
    const len = (g.count / books.length) * C;
    const before = groups.slice(0, i).reduce((s, x) => s + (x.count / books.length) * C, 0);
    return { ...g, dash: `${Math.max(1, len - gap)} ${C - Math.max(1, len - gap)}`, offset: -before };
  });
  const shown = groups.slice(0, 7);
  const rest = groups.slice(7).reduce((s, g) => s + g.count, 0);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 18 }}>
      <figure role="img" aria-label={`Genres: ${groups.map((g) => `${g.name} ${g.count}`).join(", ")}`} style={{ margin: 0, position: "relative", width: 190, height: 190, flex: "none" }}>
        <svg width="190" height="190" viewBox="0 0 190 190" aria-hidden="true">
          <g transform="rotate(-90 95 95)">
            {arcs.map((a) => (
              <circle key={a.name} className="ring-arc" cx="95" cy="95" r={R} fill="none" stroke={a.colour} strokeWidth={W} strokeDasharray={a.dash} strokeDashoffset={a.offset}>
                <title>{`${a.name}: ${a.count}`}</title>
              </circle>
            ))}
          </g>
          <circle cx="95" cy="95" r={R + W / 2 + 1} fill="none" stroke="var(--ink)" strokeWidth="1.4" />
          <circle cx="95" cy="95" r={R - W / 2 - 1} fill="none" stroke="var(--ink)" strokeWidth="1.4" />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <span className="hand" style={{ fontSize: 40, fontWeight: 700, lineHeight: 1 }}>{groups.length}</span>
          <span className="mono" style={{ fontSize: 11, color: "var(--pencil)", textTransform: "uppercase", letterSpacing: ".08em" }}>genre{groups.length === 1 ? "" : "s"}</span>
        </div>
      </figure>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 5, minWidth: 0, flex: 1 }}>
        {shown.map((g) => (
          <li key={g.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="hd" style={{ width: 14, height: 14, border: "1.2px solid #1F1B16", background: g.colour, flex: "none" }} />
            <span className="hand" style={{ fontSize: 20, lineHeight: 1.05, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{shortGenre(g.name)}</span>
            <span className="mono" style={{ fontSize: 12, color: "var(--pencil)" }}>{g.count} · {Math.round((g.count / books.length) * 100)}%</span>
          </li>
        ))}
        {rest > 0 && <li className="mono" style={{ fontSize: 12, color: "var(--pencil)" }}>+ {rest} more</li>}
      </ul>
    </div>
  );
}

const RATING_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
const half = (v: number) => (v % 1 ? `${Math.floor(v) || ""}½` : String(v));

/** Upright bars, one for each half star. */
function RatingBars() {
  const { books } = useYear();
  const rows = RATING_STEPS.map((v) => ({ v, count: books.filter((r) => r.rating === v).length }));
  const most = Math.max(1, ...rows.map((r) => r.count));
  const unrated = books.filter((r) => !r.rating).length;
  const H = 170;
  return (
    <>
      <figure role="img" aria-label={`Ratings: ${rows.filter((r) => r.count).map((r) => `${r.v} stars ${r.count}`).join(", ") || "none yet"}`} style={{ margin: "16px 0 0", position: "relative" }}>
        <div aria-hidden="true" style={{ display: "flex", alignItems: "flex-end", gap: 8, height: H + 22, borderBottom: "1.8px solid var(--ink)", paddingLeft: 4 }}>
          {rows.map((r) => (
            <div key={r.v} style={{ width: 34, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
              {r.count > 0 && <span className="mono" style={{ fontSize: 12, marginBottom: 3 }}>{r.count}</span>}
              <div className="hd stat-block" style={{ width: 26, height: r.count ? Math.max(8, (r.count / most) * H) : 0, boxSizing: "border-box", border: r.count ? "1.4px solid #1F1B16" : "none", background: r.v >= 4.5 ? MARKERS.mustard : r.v >= 3.5 ? tint(MARKERS.mustard, 70) : tint(MARKERS.mustard, 40) }} />
            </div>
          ))}
        </div>
        <div aria-hidden="true" style={{ display: "flex", gap: 8, paddingLeft: 4, marginTop: 4 }}>
          {rows.map((r) => <span key={r.v} className="mono" style={{ width: 34, textAlign: "center", fontSize: 12 }}>{half(r.v)}<span style={{ color: "#B07A12" }}>&#9733;</span></span>)}
        </div>
      </figure>
      {unrated > 0 && <MonoLabel style={{ marginTop: 6 }}>{unrated} not rated yet</MonoLabel>}
    </>
  );
}

/** Spread 1, right: genres and ratings. */
function GenresRight() {
  return (
    <div style={{ padding: "64px 60px 50px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <Heading size={40}>Genres</Heading>
      <GenreRing />
      <Heading size={34} style={{ marginTop: 40 }}>Ratings</Heading>
      <RatingBars />
    </div>
  );
}

const FORMAT_ICONS: Record<string, ReactNode> = {
  paper: <path d="M5 8 Q13 4 21 8 V30 Q13 26 5 30 Z M21 8 Q29 4 37 8 V30 Q29 26 21 30" />,
  ebook: <><rect x="11" y="3" width="20" height="30" rx="3" /><path d="M15 9 H27 M15 14 H27 M15 19 H23" /><circle cx="21" cy="28" r="1" /></>,
  audio: <><path d="M7 24 V19 A14 14 0 0 1 35 19 V24" /><rect x="4" y="21" width="7" height="11" rx="2" /><rect x="31" y="21" width="7" height="11" rx="2" /></>,
};
const FORMAT_WORDS: Record<string, string> = { paper: "on paper", ebook: "on a screen", audio: "listened" };

/** Spread 2, left: formats, where books came from, and pages per month. */
function HowLeft() {
  const { books } = useYear();
  const formats = Object.entries(FORMAT_COLOURS).map(([k, c]) => ({ key: k, colour: c, count: books.filter((r) => r.formats.includes(k as Read["formats"][number])).length }));
  const multi = books.filter((r) => r.formats.length > 1).length;
  const sources = Object.entries(SOURCE_COLOURS).map(([k, c]) => ({ key: k, colour: c, count: books.filter((r) => r.source === k).length })).filter((s) => s.count);
  const sourced = sources.reduce((s, x) => s + x.count, 0);
  const pagesByMonth = MONTHS.map((_, i) => books.filter((r) => monthOf(r) === i).reduce((s, r) => s + (r.book.page_count ?? 0), 0));
  return (
    <div style={{ padding: "60px 60px 50px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <TitleCard tape="rgba(122,78,122,.55)" tilt={1} tapeRight>How I read</TitleCard>

      <div style={{ display: "flex", gap: 14, marginTop: 28 }}>
        {formats.map((f, i) => (
          <div key={f.key} className="hd" style={{ flex: "1 1 0", padding: "10px 6px 8px", border: `1.6px solid ${f.colour}`, background: tint(f.colour, f.count ? 16 : 5), textAlign: "center", transform: `rotate(${[-1.5, 1, -0.5][i]}deg)`, opacity: f.count ? 1 : 0.6 }}>
            <svg width="42" height="36" viewBox="0 0 42 36" aria-hidden="true" fill="none" stroke={f.colour} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{FORMAT_ICONS[f.key]}</svg>
            <div className="hand" style={{ fontSize: 36, fontWeight: 700, lineHeight: 1 }}>{f.count}</div>
            <div className="mono" style={{ fontSize: 11, color: "var(--pencil)", textTransform: "uppercase", letterSpacing: ".08em", marginTop: 2 }}>{f.key}</div>
          </div>
        ))}
      </div>
      <MonoLabel style={{ marginTop: 10 }}>{multi ? `${multi} read in more than one format` : `mostly ${FORMAT_WORDS[[...formats].sort((a, b) => b.count - a.count)[0].key]}`}</MonoLabel>

      <Heading size={30} style={{ marginTop: 28 }}>Where they came from</Heading>
      {sourced ? (
        <>
          <div role="img" aria-label={sources.map((s) => `${s.key} ${s.count}`).join(", ")} style={{ display: "flex", gap: 3, marginTop: 12, height: 30 }}>
            {sources.map((s) => (
              <div key={s.key} className="hd" title={`${s.key}: ${s.count}`} style={{ flex: `${s.count} 1 0`, minWidth: 18, border: "1.4px solid #1F1B16", background: s.colour }} />
            ))}
          </div>
          <div aria-hidden="true" style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", marginTop: 8 }}>
            {sources.map((s) => (
              <span key={s.key} className="hand" style={{ fontSize: 19, display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span className="hd" style={{ width: 12, height: 12, background: s.colour, border: "1.2px solid #1F1B16" }} />{s.key} <span className="mono" style={{ fontSize: 12, color: "var(--pencil)" }}>{s.count}</span>
              </span>
            ))}
          </div>
        </>
      ) : <p className="hand" style={{ fontSize: 22, color: "var(--pencil)", margin: "8px 0 0" }}>Nothing noted yet.</p>}

      <Heading size={30} style={{ marginTop: 26 }}>Pages each month</Heading>
      <PagesLine values={pagesByMonth} />
    </div>
  );
}

/** A pencil line of pages read per month, shaded underneath. */
function PagesLine({ values }: { values: number[] }) {
  const W = 440, H = 150, top = 22, left = 8;
  const most = Math.max(1, ...values);
  const x = (i: number) => left + (i * (W - left * 2)) / 11;
  const y = (v: number) => top + H - (v / most) * H;
  const pts = values.map((v, i) => [x(i), y(v)] as const);
  const line = pts.map(([px, py], i) => (i ? "L" : "M") + px.toFixed(1) + " " + py.toFixed(1)).join(" ");
  const peak = values.indexOf(most);
  return (
    <figure role="img" aria-label={`Pages per month: ${values.map((v, i) => `${FULL_MONTHS[i]} ${v}`).join(", ")}`} style={{ margin: "8px 0 0" }}>
      <svg width={W} height={top + H + 26} viewBox={`0 0 ${W} ${top + H + 26}`} aria-hidden="true" style={{ overflow: "visible" }}>
        <path d={`${line} L ${x(11)} ${top + H} L ${x(0)} ${top + H} Z`} fill={MARKERS.teal} opacity=".18" />
        <line x1={0} x2={W} y1={top + H} y2={top + H} stroke="var(--ink)" strokeWidth="1.6" />
        <path className="pages-line" d={line} fill="none" stroke={MARKERS.teal} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map(([px, py], i) => <circle key={i} cx={px} cy={py} r={i === peak && values[i] ? 4.5 : 2.6} fill={i === peak && values[i] ? MARKERS.teal : "var(--paper)"} stroke={MARKERS.teal} strokeWidth="1.6" />)}
        {values[peak] > 0 && (
          <text className="hand" x={Math.min(W - 70, Math.max(30, pts[peak][0]))} y={pts[peak][1] - 9} textAnchor="middle" fontSize="18" fill="var(--ink)">{num(values[peak])}</text>
        )}
        {MONTHS.map((m, i) => <text key={i} className="hand" x={x(i)} y={top + H + 20} textAnchor="middle" fontSize="17" fill="var(--ink)">{m[0]}</text>)}
      </svg>
    </figure>
  );
}

/** Spread 2, right: every book of the year as a spine, shortest to longest, and some highlights. */
function LengthRight() {
  const { books, custom } = useYear();
  const withPages = books.filter((r) => r.book.page_count).sort((a, b) => a.book.page_count! - b.book.page_count!);
  const longest = withPages[withPages.length - 1];
  const shortest = withPages[0];
  const tallest = longest?.book.page_count ?? 1;
  const w = Math.max(8, Math.min(26, Math.floor(436 / Math.max(1, withPages.length)) - 3));

  const byAuthor = new Map<string, Read[]>();
  books.forEach((r) => r.book.authors.slice(0, 1).forEach((a) => byAuthor.set(a, [...(byAuthor.get(a) ?? []), r])));
  const fav = [...byAuthor.entries()].filter(([, rs]) => rs.length > 1).sort((a, b) => b[1].length - a[1].length)[0];
  const best = [...books].filter((r) => r.rating).sort((a, b) => b.rating! - a.rating! || (a.finished_at! < b.finished_at! ? 1 : -1))[0];
  const avgLen = withPages.length ? Math.round(withPages.reduce((s, r) => s + r.book.page_count!, 0) / withPages.length) : null;
  const facts: [string, string][] = [
    ["favourite author", fav ? `${fav[0]} (${fav[1].length})` : books[0]?.book.authors[0] ?? "–"],
    ["top rated", best ? best.book.title : "–"],
    ["average length", avgLen ? `${num(avgLen)} pages` : "–"],
    ["re-reads", String(books.filter((r) => r.is_reread).length)],
  ];

  return (
    <div style={{ padding: "64px 60px 50px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <Heading size={40}>Every book, by length</Heading>
      {withPages.length ? (
        <>
          <figure role="img" aria-label={`Books from ${shortest.book.page_count} to ${tallest} pages`} style={{ margin: "22px 0 0" }}>
            <div aria-hidden="true" style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 260 }}>
              {withPages.map((r) => (
                <div key={r.id} className="stat-spine" title={`${r.book.title} · ${r.book.page_count} pages`}
                  style={{ width: w, height: Math.max(26, (r.book.page_count! / tallest) * 256), background: readColour(r, custom), border: "1.4px solid #1F1B16", borderRadius: "2px 2px 0 0", boxSizing: "border-box", position: "relative" }}>
                  <span style={{ position: "absolute", left: 2, right: 2, top: 6, height: 2, background: "rgba(255,255,255,.45)" }} />
                </div>
              ))}
            </div>
            <div aria-hidden="true" style={{ height: 9, background: "#8B5E3C", borderRadius: 2, boxShadow: "0 3px 0 rgba(0,0,0,.18)" }} />
          </figure>
          <div className="hand" style={{ display: "flex", justifyContent: "space-between", gap: 16, marginTop: 10, fontSize: 19, lineHeight: 1.1, color: "var(--pencil)" }}>
            <span style={{ maxWidth: "48%" }}>↖ {shortest.book.title}, {shortest.book.page_count}p</span>
            <span style={{ maxWidth: "48%", textAlign: "right" }}>{longest.book.title}, {longest.book.page_count}p ↗</span>
          </div>
        </>
      ) : <p className="hand" style={{ fontSize: 24, color: "var(--pencil)" }}>No page counts yet.</p>}

      <Heading size={30} style={{ marginTop: 34 }}>Highlights</Heading>
      <dl style={{ margin: "12px 0 0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "10px 18px", alignItems: "baseline" }}>
        {facts.map(([k, v]) => (
          <div key={k} style={{ display: "contents" }}>
            <dt className="mono" style={{ fontSize: 12, color: "var(--pencil)", textTransform: "uppercase", letterSpacing: ".06em" }}>{k}</dt>
            <dd className="hand" style={{ margin: 0, fontSize: 24, lineHeight: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function TrackersLeft({ page }: { page: number }) {
  return page === 0 ? <YearLeft /> : <HowLeft />;
}

export function TrackersRight({ page }: { page: number }) {
  const { go } = useNav();
  return (
    <>
      {page === 0 ? <GenresRight /> : <LengthRight />}
      <button type="button" className="mono ink-link" onClick={() => go({ s: "stats", p: page === 0 ? 1 : 0 })}
        style={{ position: "absolute", right: 60, top: 26, fontSize: 13, background: "transparent", border: "none", cursor: "pointer", color: "var(--pencil)", minHeight: 32 }}>
        {page === 0 ? "more stats →" : "← the year"}
      </button>
    </>
  );
}
