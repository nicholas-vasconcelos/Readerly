import Link from "next/link";
import type { CSSProperties } from "react";
import { LogoMark } from "@/components/Logo";
import { ScaleStage } from "@/components/ScaleStage";
import { AuthForward } from "@/components/AuthForward";
import styles from "./cover.module.css";

const SPINES = [
  { w: 14, h: 92, c: "#C0583A" }, { w: 11, h: 104, c: "#3E8A8A" }, { w: 16, h: 86, c: "#7A4E7A" },
  { w: 10, h: 110, c: "#D9A441" }, { w: 13, h: 96, c: "#7C9A6E" }, { w: 15, h: 100, c: "#D98C8C" },
  { w: 9, h: 88, c: "#3A5A8C" }, { w: 14, h: 112, c: "#B5803A" }, { w: 12, h: 94, c: "#C0583A" },
  { w: 16, h: 106, c: "#3E8A8A" }, { w: 11, h: 90, c: "#7A4E7A" },
];
const TETRIS = ["#C0583A", "#3E8A8A", "#7A4E7A", "#D9A441", "#7C9A6E", "#D98C8C"];
const GENRES = [
  { n: "historical", w: 120, c: "#C0583A" }, { n: "thriller", w: 92, c: "#3E8A8A" },
  { n: "sci-fi", w: 76, c: "#7A4E7A" }, { n: "fantasy", w: 104, c: "#D9A441" }, { n: "romance", w: 58, c: "#D98C8C" },
];

const pol: CSSProperties = { position: "absolute", width: 232, padding: "14px 14px 0", boxSizing: "border-box", background: "#FBF8F1", boxShadow: "0 6px 12px rgba(0,0,0,.35)", margin: 0 };
const caption: CSSProperties = { height: 48, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, color: "#1F1B16" };

/** The closed journal on the desk: the landing page. */
export default function CoverPage() {
  return (
    <main className={`desk ${styles.desk}`}>
      <AuthForward />
      <ScaleStage width={1440} height={900} mobileWidth={1000}>
        <figure className="hidden md:block" style={{ ...pol, left: 118, top: 96, transform: "rotate(-8deg)" }} aria-hidden="true">
          <div className="dots" style={{ height: 190, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: "0 12px 22px", boxSizing: "border-box", background: "#F6F0E3" }}>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 120 }}>
              {SPINES.map((s, i) => <div key={i} className="hd" style={{ width: s.w, height: s.h, background: s.c, border: "1.2px solid #1F1B16", boxSizing: "border-box" }} />)}
            </div>
            <div style={{ height: 3, background: "#7A5634" }} />
          </div>
          <figcaption className="hand" style={caption}>my shelf</figcaption>
        </figure>

        <figure className="hidden md:block" style={{ ...pol, left: 236, top: 388, transform: "rotate(6deg)" }} aria-hidden="true">
          <div style={{ height: 190, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 14, boxSizing: "border-box", background: "#F6F0E3" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 2, width: 152, border: "1.5px solid #1F1B16", borderTop: "none", padding: 2 }}>
              {Array.from({ length: 44 }, (_, i) => <div key={i} style={{ height: 15, background: TETRIS[(i * 7 + (i >> 3)) % TETRIS.length] }} />)}
            </div>
          </div>
          <figcaption className="hand" style={caption}>book tetris</figcaption>
        </figure>

        <figure className="hidden md:block" style={{ ...pol, left: 1130, top: 610, transform: "rotate(-5deg)" }} aria-hidden="true">
          <div style={{ height: 190, padding: "20px 16px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 9, background: "#F6F0E3" }}>
            {GENRES.map((g) => (
              <div key={g.n} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="hand" style={{ width: 70, fontSize: 16, textAlign: "right", color: "#1F1B16" }}>{g.n}</span>
                <div className="hd" style={{ height: 17, width: g.w, background: g.c }} />
              </div>
            ))}
          </div>
          <figcaption className="hand" style={caption}>genres</figcaption>
        </figure>

        <svg className="hidden md:block" aria-hidden="true" width="170" height="170" viewBox="0 0 170 170" style={{ position: "absolute", left: 1180, top: 118 }}>
          <circle cx="80" cy="85" r="74" fill="#EDE6D8" stroke="#D6CCB8" strokeWidth="2" />
          <circle cx="80" cy="85" r="50" fill="#F6F0E3" stroke="#D6CCB8" strokeWidth="2" />
          <circle cx="80" cy="85" r="40" fill="#4A2E1C" />
          <path d="M66 74 Q80 66 94 76" stroke="#7A5634" strokeWidth="3" fill="none" strokeLinecap="round" />
          <rect x="128" y="76" width="34" height="18" rx="9" fill="#F6F0E3" stroke="#D6CCB8" strokeWidth="2" />
        </svg>

        {/* The closed journal */}
        <div className={styles.book}>
          <Link href="/journal" aria-label="Sign in" className={styles.ribbon}>
            <span className="hand">Sign in</span>
          </Link>
          <div style={{ position: "absolute", left: 14, top: 8, right: -6, bottom: 8, background: "#EFE7D6", borderRadius: 4, boxShadow: "2px 0 0 #E2D8C3, 4px 0 0 #D8CDB6" }} />
          <div className={styles.cover}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 28, background: "#263D30", borderRadius: "8px 0 0 8px" }} />
            <div style={{ position: "absolute", inset: "24px 24px 24px 46px", border: "1.5px solid rgba(201,167,90,.45)", borderRadius: 8 }} />
            <LogoMark size={110} variant="gold" />
            <h1 className="serif" style={{ margin: 0, fontSize: 70, fontWeight: 400, fontStyle: "italic", lineHeight: 1, color: "#C9A75A", textShadow: "0 -1px 0 rgba(0,0,0,.45), 0 1px 0 rgba(255,255,255,.12)" }}>Readerly</h1>
            <div style={{ width: 60, height: 1.5, background: "rgba(201,167,90,.6)" }} />
            <p className="serif" style={{ margin: 0, fontSize: 19, lineHeight: 1.35, textAlign: "center", color: "#D7BC7A" }}>A reading journal that<br />fills itself in.</p>
          </div>
          <div className={styles.band} />
          <svg aria-hidden="true" width="150" height="80" viewBox="0 0 150 80" style={{ position: "absolute", left: 352, top: 286 }}>
            <path d="M2 6 C40 0 70 40 110 52 C122 56 132 54 142 58" stroke="#E9DFCB" strokeWidth="2.5" fill="none" />
          </svg>
          <Link href="/journal" className={styles.tag}>
            <span style={{ width: 16, height: 16, borderRadius: "50%", background: "#5A3A25", boxShadow: "0 0 0 4px #E3CB9F", flex: "none" }} />
            <span className="hand" style={{ display: "flex", flexDirection: "column", fontSize: 34, fontWeight: 700, lineHeight: 1, color: "#1F1B16" }}>
              <span>Open your</span><span>journal →</span>
            </span>
          </Link>
        </div>

        <svg className="hidden md:block" aria-hidden="true" width="420" height="80" viewBox="0 0 420 80" style={{ position: "absolute", left: 40, top: 790, transform: "rotate(-14deg)" }}>
          <g transform="translate(0,40)">
            <path d="M0 0 L40 -9 L40 9 Z" fill="#C9A75A" />
            <path d="M4 0 L36 -2 L36 2 Z" fill="#7A5A28" />
            <rect x="40" y="-11" width="40" height="22" rx="3" fill="#2A2522" />
            <rect x="80" y="-13" width="12" height="26" fill="#C9A75A" />
            <rect x="92" y="-14" width="290" height="28" rx="14" fill="#1F3A2E" />
            <rect x="150" y="-22" width="200" height="6" rx="3" fill="#C9A75A" />
            <rect x="372" y="-14" width="10" height="28" fill="#C9A75A" />
          </g>
        </svg>
      </ScaleStage>
    </main>
  );
}
