"use client";

import { useMemo } from "react";
import { MONTHS, monthOf, readColour, useJournal, yearReads } from "@/lib/journal-store";
import type { Read } from "@/lib/types";
import { useNav } from "@/components/journal/nav";
import { MonoLabel } from "@/components/ink";

/*
 * Book Tetris: every finished book is one tetromino, its shape set by genre and its colour by the
 * reader's marker. Pieces drop in finish order; a simple Tetris player picks where each one lands.
 * A completed row is struck through rather than removed, so the well keeps every book of the year.
 */

const COLS = 10;
const ROWS = 16;
const CELL = 34;

type Shape = "I" | "O" | "T" | "S" | "Z" | "J" | "L";
type Cell = [number, number]; // [column, row counted from the bottom]

const BASE: Record<Shape, Cell[]> = {
  I: [[0, 0], [1, 0], [2, 0], [3, 0]],
  O: [[0, 0], [1, 0], [0, 1], [1, 1]],
  T: [[0, 1], [1, 1], [2, 1], [1, 0]],
  S: [[0, 0], [1, 0], [1, 1], [2, 1]],
  Z: [[1, 0], [2, 0], [0, 1], [1, 1]],
  J: [[0, 0], [1, 0], [2, 0], [0, 1]],
  L: [[0, 0], [1, 0], [2, 0], [2, 1]],
};

const GENRE_SHAPE: Record<string, Shape> = {
  "historical fiction": "T", thriller: "L", "sci-fi": "S", literary: "O", fantasy: "I", romance: "Z", "non-fiction": "I", mystery: "J",
};
const ALL: Shape[] = ["I", "O", "T", "S", "Z", "J", "L"];

export function shapeFor(genre: string | null): Shape {
  if (!genre) return "O";
  if (GENRE_SHAPE[genre]) return GENRE_SHAPE[genre];
  let h = 0;
  for (const ch of genre) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ALL[h % ALL.length];
}

function normalise(cells: Cell[]): Cell[] {
  const mx = Math.min(...cells.map((c) => c[0])), my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

const ROTATIONS: Record<Shape, Cell[][]> = Object.fromEntries(ALL.map((s) => {
  const out: Cell[][] = [];
  let cur = BASE[s];
  for (let i = 0; i < 4; i++) {
    const n = normalise(cur);
    if (!out.some((o) => JSON.stringify(o) === JSON.stringify(n))) out.push(n);
    cur = cur.map(([x, y]) => [y, -x] as Cell);
  }
  return [s, out];
})) as Record<Shape, Cell[][]>;

type Board = number[][]; // board[row][col] = piece index, or -1; row 0 is the bottom

const emptyRow = () => Array<number>(COLS).fill(-1);
const heightOf = (b: Board, c: number) => { for (let r = b.length - 1; r >= 0; r--) if (b[r][c] >= 0) return r + 1; return 0; };

function drop(board: Board, cells: Cell[], col: number): Cell[] {
  let dy = 0;
  for (const [x] of cells) {
    const minY = Math.min(...cells.filter((c) => c[0] === x).map((c) => c[1]));
    dy = Math.max(dy, heightOf(board, x + col) - minY);
  }
  return cells.map(([x, y]) => [x + col, y + dy] as Cell);
}

function place(board: Board, cells: Cell[], id: number): { board: Board; cleared: number } {
  const b = board.map((r) => [...r]);
  for (const [x, y] of cells) {
    while (b.length <= y) b.push(emptyRow());
    b[y][x] = id;
  }
  // Full rows stay in the well, struck through in pencil, so every book stays visible.
  const cleared = [...new Set(cells.map((c) => c[1]))].filter((y) => b[y].every((v) => v >= 0)).length;
  return { board: b, cleared };
}

/** Pierre Dellacherie-style weights, as used by many simple Tetris players. */
function score(b: Board, cleared: number): number {
  const heights = Array.from({ length: COLS }, (_, c) => heightOf(b, c));
  let holes = 0;
  for (let c = 0; c < COLS; c++) for (let r = 0; r < heights[c]; r++) if (b[r][c] < 0) holes++;
  let bump = 0;
  for (let c = 0; c < COLS - 1; c++) bump += Math.abs(heights[c] - heights[c + 1]);
  return -0.51 * heights.reduce((a, h) => a + h, 0) + 0.76 * cleared - 0.36 * holes - 0.18 * bump;
}

function bestMove(board: Board, shape: Shape): Cell[] {
  let best: { cells: Cell[]; s: number } | null = null;
  for (const rot of ROTATIONS[shape]) {
    const w = Math.max(...rot.map((c) => c[0])) + 1;
    for (let col = 0; col + w <= COLS; col++) {
      const cells = drop(board, rot, col);
      const { board: next, cleared } = place(board, cells, 0);
      const s = score(next, cleared);
      if (!best || s > best.s + 1e-9) best = { cells, s };
    }
  }
  return best!.cells;
}

export type TetrisGame = {
  pieces: Read[];
  shapes: Shape[];
  /** The well before the newest piece lands. */
  board: Board;
  falling: { index: number; cells: Cell[] } | null;
  lines: number;
  lastClear: string | null;
  game: number;
};

export function useTetris(): TetrisGame {
  const { reads, year } = useJournal();
  return useMemo(() => {
    const pieces = yearReads(reads, year);
    const shapes = pieces.map((r) => shapeFor(r.genre));
    let board: Board = [];
    let lines = 0, game = 1;
    let lastClear: string | null = null;
    let falling: TetrisGame["falling"] = null;
    pieces.forEach((r, i) => {
      let cells = bestMove(board, shapes[i]);
      if (Math.max(...cells.map((c) => c[1])) >= ROWS) {
        // Topped out: a fresh well, like starting a new game.
        board = [];
        game++;
        cells = bestMove(board, shapes[i]);
      }
      if (i === pieces.length - 1) { falling = { index: i, cells }; return; }
      const res = place(board, cells, i);
      board = res.board;
      if (res.cleared) { lines += res.cleared; lastClear = MONTHS[monthOf(r)]; }
    });
    if (falling) {
      const f = falling as NonNullable<TetrisGame["falling"]>;
      const cleared = place(board, f.cells, f.index).cleared;
      if (cleared) { lines += cleared; lastClear = MONTHS[monthOf(pieces[f.index])]; }
    }
    return { pieces, shapes, board, falling, lines, lastClear, game };
  }, [reads, year]);
}

const FULL: Record<string, string> = { Jan: "January", Feb: "February", Mar: "March", Apr: "April", May: "May", Jun: "June", Jul: "July", Aug: "August", Sep: "September", Oct: "October", Nov: "November", Dec: "December" };

/** Outlines around each piece, not around every square. */
function PieceCells({ owner, id, colour, lift = 0 }: { owner: (c: number, r: number) => number; id: number; colour: string; lift?: number }) {
  const rects: React.ReactNode[] = [];
  const edges: string[] = [];
  for (let r = 0; r < ROWS + 4; r++) for (let c = 0; c < COLS; c++) {
    if (owner(c, r) !== id) continue;
    const x = c * CELL, y = (ROWS - 1 - r - lift) * CELL;
    rects.push(<rect key={`${c}-${r}`} x={x} y={y} width={CELL} height={CELL} fill={colour} />);
    if (owner(c, r + 1) !== id) edges.push(`M${x} ${y} H${x + CELL}`);
    if (owner(c, r - 1) !== id) edges.push(`M${x} ${y + CELL} H${x + CELL}`);
    if (owner(c - 1, r) !== id) edges.push(`M${x} ${y} V${y + CELL}`);
    if (owner(c + 1, r) !== id) edges.push(`M${x + CELL} ${y} V${y + CELL}`);
  }
  return (
    <>
      {rects}
      <path d={edges.join(" ")} stroke="#1F1B16" strokeWidth="2.2" strokeLinecap="square" fill="none" />
    </>
  );
}

export function TetrisLeft({ game }: { game: TetrisGame }) {
  const { profile, year } = useJournal();
  const { openRead, openAdd } = useNav();
  const { pieces, board, falling, lines, lastClear } = game;
  const custom = profile?.genre_colours;
  const ids = [...new Set(board.flat().filter((v) => v >= 0))];
  const owner = (c: number, r: number) => (c < 0 || c >= COLS || r < 0 || r >= board.length ? -1 : board[r][c]);

  // Hover the newest piece a few rows above where it will land.
  const landTop = falling ? Math.max(...falling.cells.map((c) => c[1])) : 0;
  const lift = falling ? Math.max(0, Math.min(3, ROWS - 1 - landTop)) : 0;
  const fOwner = (c: number, r: number) => (falling && falling.cells.some(([x, y]) => x === c && y === r) ? falling.index : -1);
  const fallTopPx = falling ? (ROWS - 1 - landTop - lift) * CELL : 0;
  const fallXs = falling ? falling.cells.map((c) => c[0]) : [];
  const newest = falling ? pieces[falling.index] : null;
  const WELL_TOP = 142;

  return (
    <div style={{ padding: "56px 60px 40px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <h1 className="hand" style={{ margin: 0, fontSize: 60, fontWeight: 700, lineHeight: 1 }}>Book Tetris</h1>
      <div style={{ position: "relative", margin: "26px 0 0 26px", width: COLS * CELL + 6, height: ROWS * CELL + 6 }}>
        <svg role="img" aria-label={`Tetris well: ${pieces.length} book${pieces.length === 1 ? "" : "s"} from ${year} stacked as pieces${newest ? `, ${newest.book.title} falling` : ""}`}
          width={COLS * CELL + 6} height={ROWS * CELL + 6} viewBox={`-3 0 ${COLS * CELL + 6} ${ROWS * CELL + 6}`} style={{ overflow: "visible" }}>
          <g stroke="color-mix(in srgb, var(--pencil-soft) 30%, transparent)" strokeWidth="0.6">
            {Array.from({ length: COLS - 1 }, (_, i) => <path key={`c${i}`} d={`M${(i + 1) * CELL} 0 V${ROWS * CELL}`} />)}
            {Array.from({ length: ROWS - 1 }, (_, i) => <path key={`r${i}`} d={`M0 ${(i + 1) * CELL} H${COLS * CELL}`} />)}
          </g>
          {ids.map((id) => (
            <g key={id} onClick={() => openRead(pieces[id].id)} style={{ cursor: "pointer" }}>
              <title>{`${pieces[id].book.title} · ${MONTHS[monthOf(pieces[id])]}`}</title>
              <PieceCells owner={owner} id={id} colour={readColour(pieces[id], custom)} />
            </g>
          ))}
          {board.map((row, r) => row.every((v) => v >= 0) ? (
            <path key={`x${r}`} d={`M-14 ${(ROWS - r) * CELL - CELL / 2 + 3} C${COLS * CELL * 0.25} ${(ROWS - r) * CELL - CELL / 2 - 4}, ${COLS * CELL * 0.6} ${(ROWS - r) * CELL - CELL / 2 + 6}, ${COLS * CELL + 14} ${(ROWS - r) * CELL - CELL / 2 - 3}`}
              stroke="var(--ink)" strokeOpacity="0.5" strokeWidth="2" fill="none" strokeLinecap="round" pointerEvents="none" />
          ) : null)}
          {falling && newest && (
            <g className="falling" onClick={() => openRead(newest.id)} style={{ cursor: "pointer" }}>
              <title>{`${newest.book.title} · the newest piece`}</title>
              <path d={[...new Set(fallXs)].map((x) => `M${x * CELL + CELL / 2} ${fallTopPx - 40} V${fallTopPx - 8}`).join(" ")} stroke="var(--pencil)" strokeWidth="1.8" strokeLinecap="round" />
              <PieceCells owner={fOwner} id={falling.index} colour={readColour(newest, custom)} lift={lift} />
            </g>
          )}
          <path d={`M-1 0 V${ROWS * CELL + 1} H${COLS * CELL + 1} V0`} stroke="var(--ink)" strokeWidth="2.4" fill="none" strokeLinejoin="round" />
        </svg>
      </div>

      {newest && (
        <>
          <svg aria-hidden="true" width="60" height="40" viewBox="0 0 60 40" style={{ position: "absolute", left: 452, top: WELL_TOP + fallTopPx + 10 }}>
            <path d="M56 30 C40 34 20 26 6 12 M6 12 L16 12 M6 12 L8 22" stroke="var(--pencil)" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </svg>
          <p className="hand" style={{ position: "absolute", left: 470, top: WELL_TOP + fallTopPx + 52, margin: 0, width: 100, fontSize: 21, lineHeight: 1.15, color: "var(--pencil)", transform: "rotate(-4deg)" }}>
            {newest.book.title}, the newest piece
          </p>
        </>
      )}
      {lines > 0 && lastClear && (
        <p className="hand" style={{ position: "absolute", left: 470, bottom: 96, margin: 0, width: 100, fontSize: 20, lineHeight: 1.15, color: "var(--pencil)" }}>
          {lines === 1 ? "line" : `${lines} lines`} filled{lines > 1 ? ", the last" : ""} in {FULL[lastClear]}!
        </p>
      )}
      {!pieces.length && (
        <div style={{ position: "absolute", left: 140, top: 340, width: 280, textAlign: "center" }}>
          <p className="hand" style={{ margin: 0, fontSize: 26, lineHeight: 1.15 }}>An empty well. Every book you finish this year drops in as a piece.</p>
          <button type="button" className="label-btn" onClick={openAdd} style={{ marginTop: 12, fontSize: 22, padding: "2px 16px", minHeight: 44 }}>I finished a book</button>
        </div>
      )}
    </div>
  );
}

function MiniShape({ shape, colour }: { shape: Shape; colour: string }) {
  const cells = BASE[shape];
  return (
    <div aria-hidden="true" style={{ display: "grid", gridTemplateColumns: "repeat(4,16px)", gridTemplateRows: "repeat(2,16px)", gap: 2, width: 70, flex: "none" }}>
      {Array.from({ length: 8 }, (_, i) => {
        const x = i % 4, y = 1 - Math.floor(i / 4);
        const on = cells.some(([cx, cy]) => cx === x && cy === y);
        return <div key={i} className="hd" style={{ background: on ? colour : "transparent", border: on ? "1.3px solid #1F1B16" : "none", boxSizing: "border-box" }} />;
      })}
    </div>
  );
}

export function TetrisRight({ game }: { game: TetrisGame }) {
  const { profile } = useJournal();
  const { pieces, shapes, lines, game: n } = game;
  const custom = profile?.genre_colours;
  const key = [...pieces.reduce((m, r, i) => {
    const name = r.genre ?? "no genre";
    const k = m.get(name) ?? { name, colour: readColour(r, custom), shape: shapes[i], count: 0 };
    k.count++;
    return m.set(name, k);
  }, new Map<string, { name: string; colour: string; shape: Shape; count: number }>()).values()].sort((a, b) => b.count - a.count).slice(0, 8);

  return (
    <div style={{ padding: "64px 60px 50px 84px", height: "100%", boxSizing: "border-box", position: "relative" }}>
      <p className="hand" style={{ margin: 0, fontSize: 120, fontWeight: 700, lineHeight: 0.9 }}>
        {pieces.length} <span style={{ fontSize: 58 }}>piece{pieces.length === 1 ? "" : "s"}</span>
      </p>
      <MonoLabel style={{ marginTop: 8 }}>
        one piece = one book · stacked in finish order{lines ? ` · ${lines} line${lines === 1 ? "" : "s"} filled` : ""}{n > 1 ? ` · game ${n}` : ""}
      </MonoLabel>
      {key.length > 0 && (
        <>
          <h2 className="hand" style={{ margin: "40px 0 14px", fontSize: 36, fontWeight: 700, lineHeight: 1 }}>Key</h2>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "22px 20px" }}>
            {key.map((k) => (
              <li key={k.name} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <MiniShape shape={k.shape} colour={k.colour} />
                <span className="hand" style={{ fontSize: 24, lineHeight: 1 }}>
                  {k.name === "historical fiction" ? "historical" : k.name} <span className="mono" style={{ fontSize: 12, color: "var(--pencil)" }}>· {k.count}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <svg aria-hidden="true" width="420" height="150" viewBox="0 0 420 150" style={{ position: "absolute", left: 84, bottom: 60 }}>
        <g fill="none" stroke="var(--pencil-soft)" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M10 80 h30 v30 h30 v30 h-60 z M40 80 v30" />
          <path d="M120 120 h120 v24 h-120 z M150 120 v24 M180 120 v24 M210 120 v24" />
          <path d="M290 60 h60 v30 h-30 v30 h-30 z M320 60 v30" />
          <path d="M370 110 h40 v40 h-40 z" />
          <path d="M80 30 h30 v30 h-30 z M110 30 h30 v30 h-30 z M110 0 h30 v30 h-30 z" stroke="#7A4E7A" />
        </g>
      </svg>
    </div>
  );
}
