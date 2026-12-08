"use client";

import { useMemo, useState } from "react";
import { MARKERS, textOn } from "@/lib/design";
import { readColour, useJournal, yearReads } from "@/lib/journal-store";
import type { Book, Read } from "@/lib/types";
import { useNav } from "@/components/journal/nav";
import { MonoLabel } from "@/components/ink";

export type GoalState = {
  editing: boolean;
  setEditing: (v: boolean) => void;
  picking: boolean;
  setPicking: (v: boolean) => void;
};

export function useGoalState(): GoalState {
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  return { editing, setEditing, picking, setPicking };
}

type Progress = {
  done: Read[];
  reading: Read[];
  planned: Book[];
  count: number;
  target: number;
};

/** What the goal pages draw from: books done, the ones on the go, and the ones planned next. */
export function useGoalProgress(): Progress {
  const { reads, year, goal, goalBooks, books } = useJournal();
  return useMemo(() => {
    const done = yearReads(reads, year, goal?.count_rereads ?? false);
    const reading = reads.filter((r) => r.status === "reading");
    const busy = new Set([...done, ...reading].map((r) => r.book_id));
    const byId = new Map(books.map((b) => [b.id, b]));
    const planned = [...goalBooks]
      .sort((a, b) => a.position - b.position)
      .flatMap((g) => (byId.get(g.book_id) && !busy.has(g.book_id) ? [byId.get(g.book_id)!] : []));
    return { done, reading, planned, count: done.length, target: goal?.target_count ?? 0 };
  }, [reads, year, goal, goalBooks, books]);
}

const WIDTHS = [330, 360, 300, 380, 320, 350, 310, 370, 340, 300, 360, 330, 390, 310, 350, 320, 370, 340, 360, 300, 350, 330, 370, 310, 340, 360];
const OFFSETS = [0, 14, 6, -4, 18, 8, 2, 22, 10, -2, 16, 4, 12, 26, 6, 0, 20, 8, 14, 4, 18, 2, 10, 24, 6, 16];
const STACK_H = 600;

type Slab = { key: string; title: string; n: number; colour: string | null; fill: number; onClick?: () => void };

/** The goal drawn as a stack of books: painted when read, half-painted while reading, dashed while still to come. */
function GoalStack({ progress }: { progress: Progress }) {
  const { profile } = useJournal();
  const { openRead } = useNav();
  const { done, reading, planned, target } = progress;
  const slabs: Slab[] = done.map((r, i) => ({ key: r.id, title: r.book.title, n: i + 1, colour: readColour(r, profile?.genre_colours), fill: 1, onClick: () => openRead(r.id) }));
  reading.forEach((r) => slabs.push({
    key: r.id, title: r.book.title, n: slabs.length + 1, colour: readColour(r, profile?.genre_colours),
    fill: r.current_page && r.book.page_count ? Math.min(0.95, Math.max(0.08, r.current_page / r.book.page_count)) : 0.5,
    onClick: () => openRead(r.id),
  }));
  planned.forEach((b) => { if (slabs.length < Math.max(target, done.length)) slabs.push({ key: b.id, title: b.title, n: slabs.length + 1, colour: null, fill: 0 }); });
  while (slabs.length < target) slabs.push({ key: `blank-${slabs.length}`, title: "", n: slabs.length + 1, colour: null, fill: 0 });

  const shown = slabs.slice(0, 150);
  const rowH = Math.min(22, Math.floor(STACK_H / Math.max(1, shown.length)));
  const barH = Math.max(3, rowH - 2);
  const font = Math.min(17, barH - 3);

  return (
    <ol reversed aria-label={`The ${target} books`} style={{ margin: "18px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: rowH - barH }}>
      {[...shown].reverse().map((s, ri) => {
        const i = shown.length - 1 - ri;
        const fg = s.fill >= 0.5 && s.colour ? textOn(s.colour) : "var(--pencil)";
        const bg = s.fill === 1 ? s.colour! : s.fill > 0 ? `linear-gradient(90deg, ${s.colour} 0 ${Math.round(s.fill * 100)}%, transparent ${Math.round(s.fill * 100)}% 100%)` : "transparent";
        const Tag = s.onClick ? "button" : "div";
        return (
          <li key={s.key} style={{ marginLeft: 12 + OFFSETS[i % OFFSETS.length], width: WIDTHS[i % WIDTHS.length], height: barH, transform: `rotate(${(((i * 37) % 7) - 3) * 0.25}deg)` }}>
            <Tag {...(s.onClick ? { type: "button" as const, onClick: s.onClick, "aria-label": `${s.title}, book ${s.n}${s.fill < 1 ? ", reading" : ""}` } : {})}
              style={{ width: "100%", height: "100%", boxSizing: "border-box", border: `1.4px ${s.fill > 0 ? "solid" : "dashed"} ${s.fill > 0 ? "#1F1B16" : "var(--pencil-soft)"}`, borderRadius: "3px 6px 6px 3px", background: bg, display: "flex", alignItems: "center", padding: "0 12px", gap: 8, cursor: s.onClick ? "pointer" : "default", color: fg }}>
              {font >= 9 && <span className="hand" style={{ fontSize: font, fontWeight: 600, lineHeight: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.title}</span>}
              {font >= 9 && <span className="mono" style={{ marginLeft: "auto", fontSize: 10 }}>{s.n}</span>}
            </Tag>
          </li>
        );
      })}
    </ol>
  );
}

/** Setting or changing the number of books for the year. */
function GoalForm({ onDone }: { onDone?: () => void }) {
  const { goal, year, saveGoal, reads } = useJournal();
  const [target, setTarget] = useState(String(goal?.target_count ?? 26));
  const [name, setName] = useState(goal && goal.name !== `${goal.target_count} in ${year}` ? goal.name : "");
  const [rereads, setRereads] = useState(goal?.count_rereads ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const n = Number(target);
  const valid = Number.isInteger(n) && n > 0 && n <= 1000;
  const soFar = yearReads(reads, year).length;

  const save = async () => {
    if (!valid) { setError("A goal is a whole number of books, at least one."); return; }
    setSaving(true);
    setError(null);
    try {
      await saveGoal({ target_count: n, name: name.trim() || `${n} in ${year}`, count_rereads: rereads });
      onDone?.();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };
  const step = (d: number) => setTarget(String(Math.max(1, (Number(target) || 0) + d)));
  const btn = { width: 44, height: 44, fontSize: 28, lineHeight: 1, padding: 0 } as const;

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }} style={{ marginTop: 30, display: "flex", flexDirection: "column", gap: 18 }}>
      <label htmlFor="goal-target" className="hand" style={{ fontSize: 32, lineHeight: 1.1 }}>
        How many books will you read in {year}?
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <button type="button" className="label-btn" aria-label="One fewer" onClick={() => step(-1)} style={btn}>−</button>
        <input id="goal-target" className="line-input hand" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, "").slice(0, 4))}
          style={{ width: 130, fontSize: 84, fontWeight: 700, textAlign: "center", lineHeight: 1 }} />
        <button type="button" className="label-btn" aria-label="One more" onClick={() => step(1)} style={btn}>+</button>
      </div>
      {soFar > 0 && <MonoLabel>{soFar} already finished this year</MonoLabel>}
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <label htmlFor="goal-name" className="mono" style={{ fontSize: 13, color: "var(--pencil)" }}>name it (optional)</label>
        <input id="goal-name" className="line-input hand" value={name} placeholder={`${valid ? n : 26} in ${year}`} onChange={(e) => setName(e.target.value)} style={{ fontSize: 28, width: 340 }} />
      </div>
      <button type="button" className="stamp" aria-pressed={rereads} onClick={() => setRereads(!rereads)} style={{ alignSelf: "flex-start", minHeight: 40, padding: "2px 12px", fontSize: 15 }}>
        re-reads count
      </button>
      {error && <p role="alert" className="hand" style={{ margin: 0, fontSize: 22, color: "var(--stamp)" }}>{error}</p>}
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <button type="submit" className="wax hand" disabled={saving} style={{ width: 104, height: 104, fontSize: 28, fontWeight: 700, transform: "rotate(-6deg)" }}>
          {saving ? "…" : "Set"}
        </button>
        {onDone && goal && (
          <button type="button" className="hand ink-link" onClick={onDone} style={{ fontSize: 24, background: "transparent", border: "none", cursor: "pointer", color: "var(--pencil)" }}>cancel</button>
        )}
      </div>
    </form>
  );
}

export function GoalLeft({ state }: { state: GoalState }) {
  const { goal, year } = useJournal();
  const progress = useGoalProgress();
  const title = goal?.name || `Goal for ${year}`;
  return (
    <div style={{ padding: "50px 60px 40px 84px", height: "100%", boxSizing: "border-box" }}>
      <h1 className="hand" style={{ margin: 0, fontSize: title.length > 16 ? 48 : 60, fontWeight: 700, lineHeight: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</h1>
      {!goal || state.editing ? (
        <GoalForm onDone={goal ? () => state.setEditing(false) : undefined} />
      ) : (
        <GoalStack progress={progress} />
      )}
    </div>
  );
}

function Thermometer({ count, target }: { count: number; target: number }) {
  const pct = target ? Math.min(1, count / target) : 0;
  const top = Math.round(300 - pct * 270);
  return (
    <svg role="img" aria-label={`Goal thermometer, ${Math.round(pct * 100)} percent`} width="110" height="380" viewBox="0 0 110 380" style={{ flex: "none" }}>
      <path d="M38 22 C38 8 62 8 62 22 V300 C80 310 84 350 50 362 C18 352 20 310 38 300 Z" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      <path d={`M42 ${top} V302 C26 312 26 348 50 356 C74 348 74 312 58 302 V${top} Z`} fill={MARKERS.sage} />
      <g stroke="#5E7A52" strokeWidth="2">
        {Array.from({ length: Math.max(0, Math.floor((300 - top) / 26)) }, (_, i) => <path key={i} d={`M44 ${top + 6 + i * 26} L56 ${top + 14 + i * 26}`} />)}
      </g>
      <g stroke="var(--ink)" strokeWidth="1.6"><path d={`M66 30 H76 M66 ${top} H80 M66 296 H76`} /></g>
      <text x="84" y="35" fontFamily="var(--font-caveat)" fontSize="18" fill="var(--ink)">{target}</text>
      {top > 44 && top < 286 && <text x="84" y={top + 5} fontFamily="var(--font-caveat)" fontSize="18" fill="var(--ink)">{count}</text>}
      <text x="84" y="301" fontFamily="var(--font-caveat)" fontSize="18" fill="var(--ink)">0</text>
      <text x="2" y={Math.max(14, top + 5)} fontFamily="var(--font-plex-mono)" fontSize="11" fill="var(--pencil)">{Math.round(pct * 100)}%</text>
    </svg>
  );
}

function daysLeftIn(year: number): number {
  const now = new Date();
  const end = new Date(year, 11, 31, 23, 59);
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
}

export function GoalRight({ state }: { state: GoalState }) {
  const { goal, year, reads } = useJournal();
  const { openRead } = useNav();
  const progress = useGoalProgress();
  const { count, target, planned, reading } = progress;

  if (!goal) {
    const n = yearReads(reads, year).length;
    return (
      <div style={{ padding: "64px 70px 60px 84px" }}>
        <MonoLabel>books finished</MonoLabel>
        <p className="hand" style={{ margin: 0, fontSize: 150, fontWeight: 700, lineHeight: 0.9 }}>{n}</p>
        <p className="hand" style={{ fontSize: 28, maxWidth: 360, lineHeight: 1.15, marginTop: 30 }}>
          Pick a number on the left page and this side becomes a thermometer that fills as you read.
        </p>
      </div>
    );
  }

  const remaining = target - count;
  const days = daysLeftIn(year);
  const pace = remaining <= 0
    ? `Goal met! ${count - target ? `${count - target} extra so far.` : "Right on the number."}`
    : days === 0 ? `${remaining} to go, and the year is out.`
    : remaining > days ? `${remaining} to go, more than one a day until 31 Dec.`
    : `${remaining} to go, about one every ${Math.floor(days / remaining)} day${Math.floor(days / remaining) === 1 ? "" : "s"} until 31 Dec.`;
  // The planned books; the one on the go only when nothing is planned (it already shows half-painted in the stack).
  const next = planned.length
    ? planned.slice(0, 4).map((b) => ({ id: b.id, title: b.title, onClick: undefined }))
    : reading.slice(0, 2).map((r) => ({ id: r.id, title: r.book.title, onClick: () => openRead(r.id) }));
  const big = count >= 100 || target >= 100 ? 104 : 150;

  return (
    <div style={{ padding: "64px 70px 60px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <MonoLabel>books finished</MonoLabel>
      <p className="hand" style={{ margin: 0, fontSize: big, fontWeight: 700, lineHeight: 0.9, whiteSpace: "nowrap" }}>
        {count} <span style={{ fontSize: big * 0.6, color: "var(--pencil)" }}>/ {target}</span>
      </p>
      <div style={{ marginTop: 22, display: "flex", gap: 36, alignItems: "flex-start" }}>
        <Thermometer count={count} target={target} />
        <div style={{ display: "flex", flexDirection: "column", gap: 30, paddingTop: 10 }}>
          <div style={{ width: 230, padding: "16px 18px 14px", boxSizing: "border-box", background: "var(--sticky)", transform: "rotate(2.5deg)", color: "var(--ink)" }}>
            <p className="hand" style={{ margin: "0 0 6px", fontSize: 30, fontWeight: 700, lineHeight: 1 }}>Next up</p>
            {next.length ? (
              <ol className="hand" style={{ margin: 0, paddingLeft: 22, fontSize: 23, lineHeight: 1.25 }}>
                {next.map((b) => (
                  <li key={b.id}>
                    {b.onClick ? (
                      <button type="button" className="ink-link" onClick={b.onClick} style={{ background: "transparent", border: "none", padding: 0, font: "inherit", color: "inherit", cursor: "pointer", textAlign: "left" }}>
                        {b.title} <span className="mono" style={{ fontSize: 11 }}>· reading</span>
                      </button>
                    ) : b.title}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="hand" style={{ margin: 0, fontSize: 21, lineHeight: 1.15 }}>Nothing planned yet.</p>
            )}
            <button type="button" className="hand ink-link" onClick={() => state.setPicking(true)}
              style={{ marginTop: 8, fontSize: 20, background: "transparent", border: "none", padding: 0, minHeight: 32, cursor: "pointer", color: "var(--ink)", textDecoration: "underline", textUnderlineOffset: 3 }}>
              {planned.length ? "change the list" : "pick a few →"}
            </button>
          </div>
          <p className="hand" style={{ margin: 0, fontSize: 22, color: "var(--pencil)", maxWidth: 230, lineHeight: 1.2 }}>{pace}</p>
          {!state.editing && (
            <button type="button" className="mono ink-link" onClick={() => state.setEditing(true)}
              style={{ alignSelf: "flex-start", fontSize: 13, background: "transparent", border: "none", padding: 0, minHeight: 32, cursor: "pointer", color: "var(--pencil)", textDecoration: "underline" }}>
              change the goal
            </button>
          )}
        </div>
      </div>
      <div aria-hidden="true" style={{ position: "absolute", right: 70, bottom: 70, display: "flex", alignItems: "center", gap: 8, transform: "rotate(-6deg)" }}>
        <svg width="40" height="40" viewBox="0 0 40 40"><path d="M20 3 L24.5 14.5 L37 15 L27.5 23 L31 35.5 L20 28.5 L9 35.5 L12.5 23 L3 15 L15.5 14.5 Z" fill={MARKERS.mustard} stroke="#1F1B16" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        <span className="hand" style={{ fontSize: 32, fontWeight: 700 }}>{remaining <= 0 ? "you did it!" : "you've got this!"}</span>
      </div>
    </div>
  );
}
