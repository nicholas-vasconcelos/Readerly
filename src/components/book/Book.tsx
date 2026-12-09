"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { SECTIONS, type SectionId } from "@/lib/design";
import { PenSvg } from "./Pen";
import { useViewport } from "./useViewport";

export const PAGE_W = 584;
export const PAGE_H = 776;
const BOOK_W = 1200;
const BOOK_H = 800;
/** Room around the book for tabs, the ribbon, and the pen on the desk to the left. */
const PEN_ROOM = 130;
const STAGE_W = 1340 + PEN_ROOM;
const STAGE_H = 900;

export type BookProps = {
  /** Index into SECTIONS of the open section, or -1 before Contents (sign-in). */
  active: number;
  left: ReactNode;
  right: ReactNode;
  folios?: [ReactNode, ReactNode];
  leftClassName?: string;
  leftStyle?: CSSProperties;
  /** Changes whenever a new spread opens, to replay the entry motion. */
  spreadKey: string;
  /**
   * Where the spread sits in the book, for the page turn: thousands are the section, the rest the
   * page inside it. A higher number turns forward; jumping sections riffles several leaves.
   */
  turnOrder?: number;
  showTabs?: boolean;
  showPen?: boolean;
  ribbon?: boolean;
  onTab?: (id: SectionId) => void;
  onPen?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  /** Things lying on the desk around the book (lamp switch, sign out). */
  desk?: ReactNode;
  /** Overlays like the Quick add card. */
  overlay?: ReactNode;
};

/** The page number in the corner; when there is a page to turn to, it sits beside a big round arrow. */
function Folio({ side, children, onClick }: { side: "left" | "right"; children: ReactNode; onClick?: () => void }) {
  const style: CSSProperties = { position: "absolute", bottom: 12, [side]: 18, fontSize: 15, color: "var(--pencil)" };
  if (!onClick) return <span className="serif" style={{ ...style, bottom: 18, [side]: 26 }}>{children}</span>;
  return (
    <button type="button" onClick={onClick} className="serif folio-turn" aria-label={side === "left" ? "Previous page" : "Next page"}
      style={{ ...style, background: "transparent", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center", gap: 10, flexDirection: side === "left" ? "row" : "row-reverse" }}>
      <span aria-hidden="true" className="folio-arrow">
        <svg width="26" height="26" viewBox="0 0 26 26">
          <path d={side === "left" ? "M21 13 H6 M12 6 L5 13 L12 20" : "M5 13 H20 M14 6 L21 13 L14 20"} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {children}
    </button>
  );
}

function Tabs({ active, onTab, vertical = true }: { active: number; onTab?: (id: SectionId) => void; vertical?: boolean }) {
  if (!vertical) return null;
  return (
    <nav aria-label="Sections">
      {SECTIONS.map((s, i) => {
        const left = i < active, on = i === active, w = on ? 52 : 34;
        // Hovering grows the tab outward (--grow) while its inner edge stays tucked against the pages.
        const style: CSSProperties = {
          position: "absolute", top: 40 + i * 100, width: `calc(${w}px + var(--grow, 0px))`, height: 88, background: s.colour,
          borderRadius: left ? "8px 0 0 8px" : "0 8px 8px 0", display: "flex", alignItems: "center",
          justifyContent: "center", border: "none", cursor: "pointer", padding: 0,
          [left ? "left" : "right"]: `calc(${-w}px - var(--grow, 0px))`,
        };
        return (
          <button key={s.id} type="button" className={`tab ${left ? "left" : "right"}`} style={style}
            aria-label={`${s.title} section`} aria-current={on ? "page" : undefined} onClick={() => onTab?.(s.id)}>
            <span className="hand" style={{ writingMode: "vertical-rl", transform: left ? "rotate(180deg)" : "none", fontSize: 20, fontWeight: on ? 700 : 500, color: s.fg }}>
              {s.tab}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export function Book(props: BookProps) {
  const { mobile } = useViewport();
  return mobile ? <MobileBook {...props} /> : <DesktopBook {...props} />;
}

const motionQuery = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(motionQuery); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(motionQuery).matches,
    () => false,
  );
}

type Turn = { seq: number; dir: 1 | -1; n: number; fromLeft: ReactNode; fromRight: ReactNode; fromFolios?: [ReactNode, ReactNode] };

const TURN_MS = 450;
const RIFFLE_MS = 300;
const RIFFLE_SPAN = 400;
const turnLength = (t: Turn) => (t.n === 1 ? TURN_MS : (t.n - 1) * (RIFFLE_SPAN / (t.n - 1)) + RIFFLE_MS);

/**
 * Turns the page when the spread changes: one leaf curls over in 450 ms, or several riffle past
 * when jumping chapters. With reduced motion the spread simply cross-fades.
 */
function usePageTurn(spreadKey: string, turnOrder: number, left: ReactNode, right: ReactNode, folios?: [ReactNode, ReactNode]) {
  const [turn, setTurn] = useState<Turn | null>(null);
  const shown = useRef({ key: spreadKey, order: turnOrder, left, right, folios });
  const seq = useRef(0);

  useLayoutEffect(() => {
    const prev = shown.current;
    if (prev.key === spreadKey) return;
    if (window.matchMedia(motionQuery).matches) return;
    const from = Math.floor(prev.order / 1000), to = Math.floor(turnOrder / 1000);
    const dir: 1 | -1 = turnOrder >= prev.order ? 1 : -1;
    const n = from === to ? 1 : Math.min(5, Math.abs(to - from));
    const t: Turn = { seq: ++seq.current, dir, n, fromLeft: prev.left, fromRight: prev.right, fromFolios: prev.folios };
    // The outgoing spread is only known after the new one renders, so the turn starts here, before paint.
    setTurn(t);
    const timer = setTimeout(() => setTurn((cur) => (cur?.seq === t.seq ? null : cur)), turnLength(t) + 30);
    return () => clearTimeout(timer);
  }, [spreadKey, turnOrder]);

  // Remember what is on the pages now, for the next turn.
  useEffect(() => { shown.current = { key: spreadKey, order: turnOrder, left, right, folios }; });
  return turn;
}

function Leaf({ turn, k, front, back }: { turn: Turn; k: number; front: ReactNode; back: ReactNode }) {
  const fwd = turn.dir === 1;
  const dur = turn.n === 1 ? TURN_MS : RIFFLE_MS;
  const delay = turn.n === 1 ? 0 : Math.round(k * (RIFFLE_SPAN / (turn.n - 1)));
  const face: CSSProperties = { position: "absolute", inset: 0, overflow: "hidden", boxSizing: "border-box", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" };
  const shade = (side: "l" | "r"): CSSProperties => ({ position: "absolute", inset: 0, pointerEvents: "none", background: `linear-gradient(${side === "l" ? 270 : 90}deg, rgba(30,20,10,.28), rgba(30,20,10,0) 60%)`, animation: `leaf-shade ${dur}ms ease-in-out ${delay}ms both` });
  return (
    <div aria-hidden="true" style={{
      position: "absolute", top: 12, left: fwd ? 602 : 14, width: PAGE_W, height: PAGE_H, zIndex: 3 + turn.n - k,
      transformOrigin: fwd ? "left center" : "right center", transformStyle: "preserve-3d", pointerEvents: "none",
      animation: `${fwd ? "leaf-forward" : "leaf-back"} ${dur}ms ease-in-out ${delay}ms both`,
    }}>
      <div className={`dots ${fwd ? "page-right" : "page-left"}`} style={{ ...face, borderRadius: fwd ? "0 6px 6px 0" : "6px 0 0 6px" }}>
        {front}
        <div style={shade(fwd ? "l" : "r")} />
      </div>
      <div className={`dots ${fwd ? "page-left" : "page-right"}`} style={{ ...face, transform: "rotateY(180deg)", borderRadius: fwd ? "6px 0 0 6px" : "0 6px 6px 0" }}>
        {back}
      </div>
    </div>
  );
}

function DesktopBook({ active, left, right, folios, leftClassName, leftStyle, spreadKey, turnOrder = 0, showTabs = true, showPen = true, ribbon = true, onTab, onPen, onPrev, onNext, desk, overlay }: BookProps) {
  const { w, h, tablet } = useViewport();
  const scale = Math.min(w / STAGE_W, h / STAGE_H) * (tablet ? 1.02 : 1);
  const turn = usePageTurn(spreadKey, turnOrder, left, right, folios);
  // The pages stay mounted across a turn: the leaf covers the change, so there is nothing to fade in
  // afterwards (re-mounting them replayed the opening fade and flashed the page). With reduced motion
  // there is no leaf, so each new spread mounts afresh and cross-fades instead.
  const reduced = useReducedMotion();

  // During a forward turn the old left page stays put until the leaf covers it, and the new right
  // page waits underneath; a backward turn is the mirror image.
  const baseLeft = turn?.dir === 1 ? turn.fromLeft : left;
  const baseRight = turn?.dir === -1 ? turn.fromRight : right;
  const baseFolios: [ReactNode, ReactNode] | undefined = turn
    ? [turn.dir === 1 ? turn.fromFolios?.[0] : folios?.[0], turn.dir === -1 ? turn.fromFolios?.[1] : folios?.[1]]
    : folios;
  const plain = <span />;

  return (
    <main className={tablet ? "" : "desk"} style={{ position: "fixed", inset: 0, overflow: "hidden", background: tablet ? "var(--desk)" : undefined }}>
      {desk}
      <div style={{ position: "absolute", left: "50%", top: "50%", width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale})`, transformOrigin: "center" }}>
        <div data-book style={{ position: "absolute", left: 70 + PEN_ROOM, top: 50, width: BOOK_W, height: BOOK_H, perspective: 2600 }}>
          {showTabs && <Tabs active={active} onTab={onTab} />}
          <div style={{ position: "absolute", inset: 0, background: "var(--cover)", borderRadius: 10, boxShadow: "0 26px 40px rgba(0,0,0,.45)" }} />
          <section key={reduced ? `l-${spreadKey}` : "l"} className={`settle ${leftClassName ?? "dots page-left"}`}
            style={{ position: "absolute", left: 14, top: 12, width: PAGE_W, height: PAGE_H, borderRadius: "6px 0 0 6px", boxSizing: "border-box", overflow: "hidden", ...leftStyle }}>
            {baseLeft}
            {baseFolios?.[0] != null && <Folio side="left" onClick={turn ? undefined : onPrev}>{baseFolios[0]}</Folio>}
          </section>
          <section key={reduced ? `r-${spreadKey}` : "r"} className="settle dots page-right"
            style={{ position: "absolute", right: 14, top: 12, width: PAGE_W, height: PAGE_H, borderRadius: "0 6px 6px 0", boxSizing: "border-box", overflow: "hidden" }}>
            {baseRight}
            {baseFolios?.[1] != null && <Folio side="right" onClick={turn ? undefined : onNext}>{baseFolios[1]}</Folio>}
          </section>
          {turn && Array.from({ length: turn.n }, (_, k) => (
            <Leaf key={`${turn.seq}-${k}`} turn={turn} k={k}
              front={k === 0 ? (turn.dir === 1 ? turn.fromRight : turn.fromLeft) : plain}
              back={k === turn.n - 1 ? (turn.dir === 1 ? left : right) : plain} />
          ))}
          <div aria-hidden="true" style={{ position: "absolute", left: 597, top: 12, width: 6, height: PAGE_H, background: "var(--gutter)", zIndex: turn ? 10 : undefined }} />
          {/* The ribbon marks the first spread only, like a bookmark left at the front. */}
          {ribbon && active === 0 && !turn && (
            // Hangs from the headband straight down the fold and out past the bottom edge.
            <div aria-hidden="true" style={{ position: "absolute", left: 590, top: 4, width: 20, height: BOOK_H + 34, background: "linear-gradient(to right, rgba(0,0,0,.18), transparent 30%, transparent 70%, rgba(0,0,0,.12)), var(--ribbon)", clipPath: "polygon(0 0,100% 0,100% 100%,50% calc(100% - 14px),0 100%)", filter: "drop-shadow(1px 2px 1px rgba(0,0,0,.3))", pointerEvents: "none", zIndex: 11 }} />
          )}
          {showPen && (
            <button type="button" className="pen" data-no-share onClick={onPen} aria-label="Add a new book (N)"
              style={{ position: "absolute", left: -150, top: 380, width: 60, height: 354, padding: 0, background: "transparent", border: "none", cursor: "pointer", zIndex: 30, transform: "rotate(4deg)" }}>
              {/* Lies on the desk to the left of the book, beyond the tabs, so it never covers a page. */}
              <span className="pen-body"><PenSvg width={60} height={354} /></span>
              <span aria-hidden="true" className="pen-note hand">add a new book</span>
            </button>
          )}
        </div>
      </div>
      {overlay}
    </main>
  );
}

function MobileBook({ active, left, right, folios, leftClassName, leftStyle, spreadKey, showTabs = true, showPen = true, onTab, onPen, onPrev, onNext, desk, overlay }: BookProps) {
  const { w, h } = useViewport();
  const [side, setSide] = useState<{ key: string; side: "left" | "right" }>({ key: spreadKey, side: "left" });
  const current = side.key === spreadKey ? side.side : "left";
  const touch = useRef<number | null>(null);
  const tabsH = showTabs ? 58 : 0;
  const scale = Math.min((w - 16) / PAGE_W, (h - tabsH - 16) / PAGE_H);

  const turn = (dir: 1 | -1) => {
    if (dir === 1) {
      if (current === "left") setSide({ key: spreadKey, side: "right" });
      else onNext?.();
    } else {
      if (current === "right") setSide({ key: spreadKey, side: "left" });
      else onPrev?.();
    }
  };

  return (
    <main style={{ position: "fixed", inset: 0, overflow: "hidden", background: "var(--desk)" }}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current == null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1);
      }}>
      {desk}
      <div data-book style={{ position: "absolute", left: "50%", top: 8, width: PAGE_W, height: PAGE_H, transform: `translateX(-50%) scale(${scale})`, transformOrigin: "top center" }}>
        {current === "left" ? (
          <section key={`l-${spreadKey}`} className={`settle ${leftClassName ?? "dots"}`}
            style={{ position: "absolute", inset: 0, borderRadius: 6, boxSizing: "border-box", overflow: "hidden", boxShadow: "0 6px 16px rgba(0,0,0,.35)", ...leftStyle }}>
            {left}
            {folios?.[0] != null && <Folio side="left">{folios[0]}</Folio>}
            <button type="button" onClick={() => turn(1)} aria-label="Turn the page" className="hand"
              style={{ position: "absolute", right: 16, bottom: 10, fontSize: 26, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", minWidth: 44, minHeight: 44 }}>›</button>
          </section>
        ) : (
          <section key={`r-${spreadKey}`} className="settle dots"
            style={{ position: "absolute", inset: 0, borderRadius: 6, boxSizing: "border-box", overflow: "hidden", boxShadow: "0 6px 16px rgba(0,0,0,.35)" }}>
            {right}
            {folios?.[1] != null && <Folio side="right">{folios[1]}</Folio>}
            <button type="button" onClick={() => turn(-1)} aria-label="Turn back" className="hand"
              style={{ position: "absolute", left: 16, bottom: 10, fontSize: 26, background: "transparent", border: "none", color: "var(--pencil)", cursor: "pointer", minWidth: 44, minHeight: 44 }}>‹</button>
          </section>
        )}
      </div>
      {showTabs && (
        <nav aria-label="Sections" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: tabsH, display: "flex", alignItems: "flex-end", gap: 3, padding: "0 6px" }}>
          {SECTIONS.map((s, i) => (
            <button key={s.id} type="button" onClick={() => onTab?.(s.id)} aria-label={`${s.title} section`} aria-current={i === active ? "page" : undefined}
              style={{ flex: 1, height: i === active ? 50 : 40, background: s.colour, border: "none", borderRadius: "8px 8px 0 0", cursor: "pointer", padding: 0 }}>
              <span className="hand" style={{ fontSize: 16, fontWeight: i === active ? 700 : 500, color: s.fg }}>{s.tab}</span>
            </button>
          ))}
        </nav>
      )}
      {showPen && (
        <button type="button" onClick={onPen} aria-label="Add a book"
          style={{ position: "absolute", right: 14, bottom: tabsH + 14, width: 60, height: 60, borderRadius: "50%", background: "#1F3A2E", border: "2px solid #C9A75A", boxShadow: "0 6px 14px rgba(0,0,0,.4)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ transform: "rotate(35deg)", display: "block" }}><PenSvg width={14} height={46} /></span>
        </button>
      )}
      {overlay}
    </main>
  );
}
