"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { genreColour, textOn } from "@/lib/design";
import { supabase } from "@/lib/supabase/client";
import { build } from "@/lib/demo-journal";
import { ScaleStage } from "@/components/ScaleStage";
import { Cover, Stars } from "@/components/ink";

type ShelfRow = {
  display_name: string | null; handle: string; title: string | null; authors: string[] | null; page_count: number | null;
  cover_url: string | null; genre: string | null; colour: string | null; rating: number | null; finished_at: string | null;
};

const SHELF_W = 420;
const PITCH = 138;
const TOP0 = 122;

const stampDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toUpperCase();

/** A read-only view of someone's shelf, served by the public_shelf function (no reviews or notes). */
export function PublicShelf() {
  const { handle } = useParams<{ handle: string }>();
  const [rows, setRows] = useState<ShelfRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    if (process.env.NODE_ENV !== "production" && handle === "demo") {
      // Development only: /shelf/demo shows the sample journal.
      const { books, entries } = build(new Date().getFullYear());
      const byId = new Map(books.map((b) => [b.id, b]));
      const sample = entries.filter((e) => e.status === "finished").reverse().map((e) => {
        const b = byId.get(e.book_id)!;
        return { display_name: "Demo reader", handle: "demo", title: b.title, authors: b.authors, page_count: b.page_count, cover_url: b.cover_url, genre: e.genre, colour: e.colour, rating: e.rating, finished_at: e.finished_at };
      });
      Promise.resolve().then(() => live && setRows(sample));
      return () => { live = false; };
    }
    supabase().rpc("public_shelf", { p_handle: handle }).then(({ data, error }) => {
      if (!live) return;
      if (error) setFailed(true);
      else setRows((data ?? []) as ShelfRow[]);
    });
    return () => { live = false; };
  }, [handle]);

  const view = useMemo(() => {
    if (!rows?.length) return null;
    const name = rows[0].display_name || rows[0].handle;
    const books = rows.filter((r) => r.title && r.finished_at);
    const year = new Date().getFullYear();
    const thisYear = books.filter((r) => r.finished_at!.startsWith(String(year)));
    const shown = thisYear.length ? thisYear : books;
    const counts = new Map<string, number>();
    shown.forEach((r) => r.genre && counts.set(r.genre, (counts.get(r.genre) ?? 0) + 1));
    const favourite = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const recent = [...shown].reverse().slice(0, 4);

    // Three shelves, filled in finish order.
    const shelves: { r: ShelfRow; i: number; w: number; h: number; x: number }[][] = [[], [], []];
    let s = 0, x = 0, hidden = 0;
    shown.forEach((r, i) => {
      const w = Math.round(Math.min(56, Math.max(22, 24 + (r.page_count ?? 320) / 20)));
      if (x + w > SHELF_W) { s++; x = 0; }
      if (s > 2) { hidden++; return; }
      shelves[s].push({ r, i, w, h: Math.round(Math.max(84, Math.min(112, 14 + r.title!.length * 5.4))), x });
      x += w + 3;
    });
    return { name, year: thisYear.length ? String(year) : null, count: shown.length, favourite, last: shown[shown.length - 1] ?? null, recent, shelves, hidden };
  }, [rows]);

  return (
    <main className="desk" style={{ position: "fixed", inset: 0, overflow: "hidden" }}>
      <ScaleStage width={1440} height={900} mobileWidth={1150}>
        {!rows && !failed ? (
          <p className="hand" role="status" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", margin: 0, color: "var(--desk-text)", fontSize: 34 }}>Taking the shelf down…</p>
        ) : !view ? (
          <div style={{ position: "absolute", left: 470, top: 280, width: 500, padding: "36px 40px", background: "#E8D9B5", color: "#1F1B16", transform: "rotate(-2deg)", textAlign: "center" }}>
            <p className="mono" style={{ margin: 0, fontSize: 13 }}>readerly lending library</p>
            <h1 className="hand" style={{ margin: "10px 0 0", fontSize: 44, lineHeight: 1 }}>{failed ? "The shelf wouldn't open." : "This shelf is private, or doesn't exist."}</h1>
            <Link href="/" className="hand ink-link" style={{ display: "inline-block", marginTop: 20, fontSize: 26, textDecoration: "underline", color: "#1F1B16" }}>Start your own journal →</Link>
          </div>
        ) : (
          <>
            <div style={{ position: "absolute", left: 170, top: 34, width: 1100, height: 650 }}>
              <div style={{ position: "absolute", inset: 0, background: "#2F4A3A", borderRadius: 10, boxShadow: "0 24px 36px rgba(0,0,0,.45)" }} />
              <div style={{ position: "absolute", left: 1088, top: 70, minWidth: 182, maxWidth: 300, paddingRight: 34, height: 54, background: "#E9DFCB", clipPath: "polygon(0 0,86% 0,100% 50%,86% 100%,0 100%)", display: "flex", alignItems: "center", paddingLeft: 14, boxSizing: "border-box", transform: "rotate(3deg)" }}>
                <span className="hand" style={{ fontSize: 21, fontWeight: 700, lineHeight: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#1F1B16" }}>{view.name}&rsquo;s journal</span>
              </div>

              <section className="dots page-left" style={{ position: "absolute", left: 12, top: 10, width: 536, height: 630, borderRadius: "6px 0 0 6px" }}>
                <article aria-label="Reader's card" style={{ position: "absolute", left: 76, top: 56, width: 380, height: 510, background: "#E8D9B5", color: "#1F1B16", transform: "rotate(-2deg)", boxSizing: "border-box", padding: "22px 24px", boxShadow: "0 2px 0 rgba(0,0,0,.12)", fontFamily: "var(--font-plex-mono)" }}>
                  <p className="mono" style={{ margin: 0, fontSize: 13, textAlign: "center", color: "#5C4A2A" }}>readerly lending library</p>
                  <h1 style={{ margin: "4px 0 0", fontSize: 21, fontWeight: 500, textAlign: "center", letterSpacing: ".12em" }}>READER&rsquo;S CARD</h1>
                  <div style={{ marginTop: 14, borderTop: "2px solid #8A3A2A", borderBottom: "1px solid #8A3A2A", height: 3 }} />
                  <dl style={{ margin: "16px 0 0", display: "grid", gridTemplateColumns: "auto 1fr", gap: 12, fontSize: 15 }}>
                    {([["NAME", view.name], [view.year ? `READ IN ${view.year}` : "BOOKS READ", `${view.count} book${view.count === 1 ? "" : "s"}`], ["FAVOURITE", view.favourite ?? "—"], ["LAST FINISHED", view.last?.title ?? "—"]] as const).map(([k, v]) => (
                      <div key={k} style={{ display: "contents" }}>
                        <dt style={{ color: "#5C4A2A" }}>{k}</dt>
                        <dd style={{ margin: 0, borderBottom: "1px solid #A89064", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <table style={{ marginTop: 22, width: "100%", borderCollapse: "collapse", fontSize: 13, tableLayout: "fixed" }}>
                    <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Recently finished</caption>
                    <thead><tr>
                      <th style={{ textAlign: "left", borderBottom: "1.5px solid #8A3A2A", padding: "4px 0", fontWeight: 500, color: "#5C4A2A", width: "44%" }}>FINISHED</th>
                      <th style={{ textAlign: "left", borderBottom: "1.5px solid #8A3A2A", padding: "4px 0", fontWeight: 500, color: "#5C4A2A" }}>TITLE</th>
                    </tr></thead>
                    <tbody>
                      {view.recent.map((r, i) => (
                        <tr key={i}>
                          <td style={{ height: 46, borderBottom: "1px solid #A89064" }}>
                            <span className="mono" style={{ display: "inline-block", padding: "2px 6px", border: "2px solid #5B3E8A", color: "#5B3E8A", transform: `rotate(${[-4, 3, -2, 5][i]}deg)`, fontSize: 13 }}>{stampDate(r.finished_at!)}</span>
                          </td>
                          <td style={{ borderBottom: "1px solid #A89064", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.title}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>
              </section>

              <section className="dots page-right" style={{ position: "absolute", right: 12, top: 10, width: 536, height: 630, borderRadius: "0 6px 6px 0" }}>
                <h2 className="hand" style={{ position: "absolute", left: 64, top: 38, margin: 0, fontSize: 46, fontWeight: 700, lineHeight: 1 }}>{view.year ? `The ${view.year} shelf` : "The shelf"}</h2>
                <div aria-hidden="true" style={{ position: "absolute", left: 52, top: 118, width: 440, height: 420, border: "1.8px solid #1F1B16", borderRadius: 3, background: "rgba(169,118,74,.10)", boxSizing: "border-box" }} />
                <div aria-hidden="true" style={{ position: "absolute", left: 52, top: 110, width: 440, height: 12, background: "#A9764A", border: "1.8px solid #1F1B16", borderRadius: 3, boxSizing: "border-box" }} />
                {view.shelves.map((shelf, si) => (
                  <div key={si}>
                    {si < 2 && <div aria-hidden="true" style={{ position: "absolute", left: 54, top: TOP0 + si * PITCH + 124, width: 436, height: 10, background: "#A9764A", borderTop: "1.6px solid #1F1B16", borderBottom: "1.6px solid #1F1B16", boxSizing: "border-box" }} />}
                    <ul style={{ position: "absolute", left: 64, top: TOP0 + si * PITCH, width: SHELF_W, height: 122, margin: 0, padding: 0, listStyle: "none" }}>
                      {shelf.map(({ r, i, w, h, x }) => {
                        const c = r.colour ?? genreColour(r.genre);
                        const on = hover === i;
                        const flip = x > SHELF_W - 220;
                        return (
                          <li key={i} tabIndex={0} aria-label={`${r.title}${r.authors?.[0] ? ` by ${r.authors[0]}` : ""}`}
                            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                            style={{ position: "absolute", left: x, bottom: 0, width: w, height: h, transition: "transform .15s", transform: on ? "translateY(-6px) rotate(-2deg)" : undefined, zIndex: on ? 5 : 1, outline: "none" }}>
                            <span className="hd" style={{ display: "flex", width: "100%", height: "100%", boxSizing: "border-box", background: c, border: "1.4px solid #1F1B16", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                              <span className="hand" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 13, fontWeight: 700, color: textOn(c), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxHeight: h - 10 }}>{r.title}</span>
                            </span>
                            {on && (
                              <div role="tooltip" style={{ position: "absolute", [flip ? "right" : "left"]: w + 12, bottom: 30, width: 200, background: "#FBF7EC", color: "#1F1B16", border: "1.5px solid #1F1B16", padding: 10, boxSizing: "border-box", display: "flex", gap: 10, transform: "rotate(2deg)", pointerEvents: "none" }}>
                                <Cover url={r.cover_url} title={r.title!} colour={c} width={50} height={76} style={{ flex: "none", padding: 4 }} />
                                <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                                  <span className="hand" style={{ fontSize: 21, fontWeight: 700, lineHeight: 1 }}>{r.title}</span>
                                  {r.authors?.[0] && <span className="hand" style={{ fontSize: 17, color: "#4F483F" }}>{r.authors[0]}</span>}
                                  {r.rating ? <Stars value={Number(r.rating)} size={13} /> : null}
                                </div>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
                <p className="mono" style={{ position: "absolute", left: 64, bottom: 44, margin: 0, fontSize: 12, color: "#5C554B" }}>
                  read only · shared by {view.name}{view.hidden ? ` · ${view.hidden} more not on these shelves` : ""}
                </p>
              </section>
              <div aria-hidden="true" style={{ position: "absolute", left: 547, top: 10, width: 6, height: 630, background: "rgba(60,40,20,.28)" }} />
            </div>

            <Link href="/" className="ink-link" style={{ position: "absolute", left: 550, top: 722, display: "block", transform: "rotate(4deg)" }}>
              <span style={{ width: 340, height: 96, background: "#C8A472", clipPath: "polygon(16% 0,100% 0,100% 100%,16% 100%,0 72%,0 28%)", display: "flex", alignItems: "center", gap: 16, paddingLeft: 22, boxSizing: "border-box" }}>
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#5A3A25", flex: "none" }} />
                <span className="hand" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1, color: "#1F1B16", whiteSpace: "nowrap" }}>Start your own journal →</span>
              </span>
            </Link>
          </>
        )}
      </ScaleStage>
    </main>
  );
}
