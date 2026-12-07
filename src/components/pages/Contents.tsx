"use client";

import { MARKERS, SECTIONS, genreColour } from "@/lib/design";
import { finishedIn, useJournal } from "@/lib/journal-store";
import { useNav } from "@/components/journal/nav";
import { MonoLabel, PageTitle, Spine, Tally, Washi, spineWidth } from "@/components/ink";

export function ContentsLeft() {
  const { year } = useJournal();
  const { go } = useNav();
  const rows = SECTIONS.slice(1).map((s) => ({ s, label: s.id === "goal" ? `Goal for ${year}` : s.title }));
  return (
    <div style={{ padding: "70px 76px 60px 84px" }}>
      <Washi colour="rgba(58,90,140,.55)" style={{ left: 78, top: 46, width: 150, transform: "rotate(-3deg)" }} />
      <PageTitle size={64} style={{ marginBottom: 34 }}>Contents — {year}</PageTitle>
      <nav aria-label="Contents" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {rows.map(({ s, label }) => (
          <button key={s.id} type="button" onClick={() => go({ s: s.id })} className="ink-link"
            style={{ display: "flex", alignItems: "baseline", gap: 12, minHeight: 44, background: "transparent", border: "none", padding: 0, cursor: "pointer", textAlign: "left", color: "var(--ink)" }}>
            <span style={{ width: 14, height: 14, borderRadius: "50%", background: s.colour, flex: "none", alignSelf: "center" }} />
            <span className="hand" style={{ fontSize: 30, fontWeight: 600, whiteSpace: "nowrap" }}>{label}</span>
            <span aria-hidden="true" style={{ flex: 1, borderBottom: "2px dotted var(--pencil-soft)", transform: "translateY(-6px)" }} />
            <span className="serif" style={{ fontSize: 20 }}>{s.folio}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

export function ContentsRight() {
  const { reads, goal, year, profile } = useJournal();
  const { go, openAdd, openRead } = useNav();
  const thisYear = finishedIn(reads, year);
  const recent = thisYear.slice(0, 5).reverse();
  const reading = reads.find((r) => r.status === "reading");
  const count = goal?.count_rereads ? thisYear.length : thisYear.filter((r) => !r.is_reread).length;

  return (
    <div style={{ padding: "64px 70px 60px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <h2 className="hand" style={{ margin: 0, fontSize: 52, fontWeight: 700, lineHeight: 1 }}>This year so far</h2>

      {recent.length ? (
        <>
          <div style={{ marginTop: 26, display: "flex", alignItems: "flex-end", gap: 5, height: 218, paddingLeft: 8 }}>
            {recent.map((r) => (
              <button key={r.id} type="button" onClick={() => openRead(r.id)} aria-label={`${r.book.title}, open`}
                style={{ background: "transparent", border: "none", padding: 0, cursor: "pointer" }}>
                <Spine title={r.book.title} colour={r.colour ?? genreColour(r.genre, profile?.genre_colours)}
                  width={spineWidth(r.book.page_count)} height={170 + ((r.book.title.length * 7) % 44)} />
              </button>
            ))}
            <svg aria-hidden="true" width="60" height="120" viewBox="0 0 60 120" style={{ marginLeft: 14 }}>
              <path d="M8 118 V40 H40 L52 52 V118 Z" fill={MARKERS.ochre} stroke="#1F1B16" strokeWidth="1.6" />
              <path d="M14 60 H44" stroke="#1F1B16" strokeWidth="1.2" />
            </svg>
          </div>
          <div style={{ height: 4, background: "var(--shelf-wood)", borderRadius: 2 }} />
          <MonoLabel style={{ marginTop: 6 }}>last {recent.length === 1 ? "one" : recent.length} finished</MonoLabel>
        </>
      ) : (
        <div style={{ marginTop: 30, maxWidth: 360 }}>
          <p className="hand" style={{ fontSize: 28, lineHeight: 1.15, margin: 0 }}>
            Nothing on the shelf yet. Pick up the pen on the spine when you finish a book.
          </p>
          <button type="button" className="label-btn" onClick={openAdd} style={{ marginTop: 18, fontSize: 24, padding: "4px 18px", minHeight: 44 }}>
            I finished a book
          </button>
        </div>
      )}

      <div style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 24 }}>
        {goal ? (
          <>
            <Tally count={count} />
            <button type="button" onClick={() => go({ s: "goal" })} className="hand ink-link"
              style={{ fontSize: 38, fontWeight: 700, whiteSpace: "nowrap", background: "transparent", border: "none", cursor: "pointer", color: "var(--ink)" }}>
              {count} of {goal.target_count}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => go({ s: "goal" })} className="hand ink-link"
            style={{ fontSize: 30, background: "transparent", border: "none", cursor: "pointer", color: "var(--ink)", padding: 0 }}>
            {thisYear.length} read in {year} · set a goal →
          </button>
        )}
      </div>

      {reading && (
        <button type="button" onClick={() => openRead(reading.id)}
          style={{ position: "absolute", left: 96, top: 556, width: 230, padding: "18px 18px 22px", boxSizing: "border-box", background: "var(--sticky)", transform: "rotate(-3deg)", border: "none", textAlign: "left", cursor: "pointer", color: "var(--ink)" }}>
          <MonoLabel style={{ marginBottom: 4 }}>currently reading</MonoLabel>
          <p className="hand" style={{ margin: 0, fontSize: 27, lineHeight: 1.1, fontWeight: 600 }}>{reading.book.title}</p>
          {reading.current_page != null && <p className="hand" style={{ margin: "6px 0 0", fontSize: 24 }}>p. {reading.current_page}</p>}
        </button>
      )}

      <svg aria-hidden="true" width="150" height="110" viewBox="0 0 150 110" style={{ position: "absolute", right: 52, bottom: 52 }}>
        <g fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 96 C10 70 22 54 44 54 C66 54 76 70 72 96 Z" />
          <path d="M26 58 L24 40 L36 52 M54 52 L64 40 L62 58" />
          <path d="M34 70 h2 M52 70 h2 M42 78 l2 2 l2 -2" />
          <path d="M72 92 C92 96 92 74 80 78" />
          <path d="M100 66 H136 V92 A8 8 0 0 1 128 100 H108 A8 8 0 0 1 100 92 Z" />
          <path d="M136 72 H142 A6 6 0 0 1 142 86 H136" />
          <path d="M110 58 Q114 50 110 44 M124 58 Q128 50 124 44" />
        </g>
      </svg>
    </div>
  );
}
