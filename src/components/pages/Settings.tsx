"use client";

import { useState, type ReactNode } from "react";
import { GENRES, MARKERS, genreColour } from "@/lib/design";
import { useJournal } from "@/lib/journal-store";
import { readExport, type ImportResult } from "@/lib/import";
import { bestMatch } from "@/lib/lookup";
import { supabase } from "@/lib/supabase/client";
import type { Paper } from "@/lib/types";
import { MonoLabel } from "@/components/ink";

/* The inside back cover: the end of the journal, and a pocket of settings cards. */

export const SETTINGS_FOLIO = 27;

type CardId = "paper" | "colours" | "import" | "account" | "privacy";
const CARDS: { id: CardId; label: string; colour: string }[] = [
  { id: "paper", label: "Paper and cover", colour: MARKERS.rust },
  { id: "colours", label: "Colour keys", colour: MARKERS.mustard },
  { id: "import", label: "Import books and covers", colour: MARKERS.inkBlue },
  { id: "account", label: "Account", colour: MARKERS.sage },
  { id: "privacy", label: "Privacy and public shelf", colour: MARKERS.plum },
];

export const CLOTHS = [
  { name: "green", colour: "#2F4A3A" }, { name: "navy", colour: "#24324F" }, { name: "burgundy", colour: "#6E2B33" },
  { name: "mustard", colour: "#C99A3A" }, { name: "black", colour: "#1E1C1A" },
];
const PAPERS: { id: Paper; name: string; bg: string; img: string; size: string }[] = [
  { id: "dots", name: "dot grid", bg: "#F6F0E3", img: "radial-gradient(#B9AE9B 1.4px,transparent 1.6px)", size: "10px 10px" },
  { id: "lined", name: "lined", bg: "#F6F0E3", img: "repeating-linear-gradient(to bottom,transparent 0 9px,#B9C3D6 9px 10px)", size: "auto" },
  { id: "plain", name: "plain", bg: "#F6F0E3", img: "none", size: "auto" },
  { id: "kraft", name: "kraft", bg: "#D8BF94", img: "none", size: "auto" },
];
const PALETTE = [...Object.values(MARKERS), "#5E7A52", "#A8322D", "#6B6358", "#24324F", "#E9C988", "#8FB07F"];

/** A pencil circle drawn around the chosen option. */
function Ring({ w, h }: { w: number; h: number }) {
  return (
    <svg aria-hidden="true" width={w} height={h} viewBox="0 0 80 84" preserveAspectRatio="none" style={{ position: "absolute", left: -5, top: -6, pointerEvents: "none" }}>
      <path d="M40 4 C66 2 78 22 76 44 C74 70 56 82 36 80 C14 78 2 62 4 40 C6 18 22 4 46 6" fill="none" stroke="var(--pencil)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <p className="mono" style={{ margin: "18px 0 8px", fontSize: 13, color: "var(--pencil)" }}>{children}</p>;
}

function PaperCard() {
  const { profile, updateProfile } = useJournal();
  const cloth = profile?.cover_colour ?? "#2F4A3A";
  const paper = profile?.paper ?? "dots";
  return (
    <>
      <Label>cover cloth</Label>
      <div role="radiogroup" aria-label="Cover cloth" style={{ display: "flex", gap: 12 }}>
        {CLOTHS.map((c) => {
          const on = c.colour.toLowerCase() === cloth.toLowerCase();
          return (
            <button key={c.name} type="button" role="radio" aria-checked={on} aria-label={c.name} onClick={() => void updateProfile({ cover_colour: c.colour })}
              style={{ position: "relative", width: 70, height: 74, padding: 0, background: "transparent", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <span style={{ display: "block", width: 52, height: 44, background: c.colour, borderRadius: "3px 8px 8px 3px", border: "1.4px solid #1F1B16" }} />
              <span className="hand" style={{ fontSize: 17, color: "var(--ink)" }}>{c.name}</span>
              {on && <Ring w={80} h={84} />}
            </button>
          );
        })}
      </div>
      <Label>paper</Label>
      <div role="radiogroup" aria-label="Paper" style={{ display: "flex", gap: 16 }}>
        {PAPERS.map((p) => {
          const on = p.id === paper;
          return (
            <button key={p.id} type="button" role="radio" aria-checked={on} onClick={() => void updateProfile({ paper: p.id })}
              style={{ position: "relative", width: 88, padding: 0, background: "transparent", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <span style={{ display: "block", width: 60, height: 60, border: "1.4px solid #1F1B16", backgroundColor: p.bg, backgroundImage: p.img, backgroundSize: p.size }} />
              <span className="hand" style={{ fontSize: 18, color: "var(--ink)" }}>{p.name}</span>
              {on && <Ring w={96} h={100} />}
            </button>
          );
        })}
      </div>
    </>
  );
}

function ColoursCard() {
  const { profile, reads, updateProfile } = useJournal();
  const [open, setOpen] = useState<string | null>(null);
  const custom = profile?.genre_colours ?? {};
  const used = [...new Set(reads.map((r) => r.genre).filter((g): g is string => !!g))];
  const names = [...GENRES.map((g) => g.name), ...used.filter((g) => !GENRES.some((x) => x.name === g))];
  const set = (genre: string, colour: string | null) => {
    const next = { ...custom };
    if (colour) next[genre] = colour; else delete next[genre];
    void updateProfile({ genre_colours: next });
  };
  return (
    <>
      <p className="hand" style={{ margin: "14px 0 6px", fontSize: 21, lineHeight: 1.1, color: "var(--pencil)" }}>The marker for each genre. Spines, squares and pieces follow it.</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 18px" }}>
        {names.map((g) => (
          <button key={g} type="button" aria-expanded={open === g} onClick={() => setOpen(open === g ? null : g)}
            style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 34, background: "transparent", border: "none", padding: 0, cursor: "pointer", color: "var(--ink)", textAlign: "left" }}>
            <span className="hd" style={{ width: 30, height: 18, background: genreColour(g, custom), border: "1.3px solid #1F1B16", flex: "none" }} />
            <span className="hand" style={{ fontSize: 21, fontWeight: open === g ? 700 : 400 }}>{g}</span>
          </button>
        ))}
      </div>
      {open && (
        <div role="radiogroup" aria-label={`Colour for ${open}`} style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          {PALETTE.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={genreColour(open, custom) === c} aria-label={c} onClick={() => set(open, c)}
              style={{ width: 28, height: 28, borderRadius: "50%", background: c, border: genreColour(open, custom) === c ? "3px solid var(--ink)" : "1.3px solid #1F1B16", cursor: "pointer", padding: 0 }} />
          ))}
          {custom[open] && (
            <button type="button" className="mono ink-link" onClick={() => set(open, null)} style={{ fontSize: 12, background: "transparent", border: "none", cursor: "pointer", color: "var(--pencil)", textDecoration: "underline" }}>reset</button>
          )}
        </div>
      )}
    </>
  );
}

function ImportCard() {
  const { importReads } = useJournal();
  const [found, setFound] = useState<ImportResult | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "done">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file: File | undefined) => {
    setError(null); setMessage(null); setFound(null); setStatus("idle");
    if (!file) return;
    try {
      const res = readExport(await file.text());
      if (!res.rows.length) setError(`No read or current books in that ${res.source} file.`);
      else setFound(res);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const run = async () => {
    if (!found) return;
    setStatus("saving"); setError(null);
    try {
      const { added, already } = await importReads(found.rows);
      setMessage(`${added} book${added === 1 ? "" : "s"} written into your journal${already ? `, ${already} already there` : ""}.`);
      setStatus("done"); setFound(null);
    } catch (e) {
      setError((e as Error).message); setStatus("idle");
    }
  };

  return (
    <>
      <p className="hand" style={{ margin: "14px 0 0", fontSize: 21, lineHeight: 1.15, color: "var(--pencil)" }}>
        Goodreads: My Books → Import and export → Export library. StoryGraph: Manage account → Export StoryGraph library. Then pick the CSV here. It is read on this device.
      </p>
      <label className="label-btn" style={{ marginTop: 14, display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 18px", fontSize: 22, cursor: "pointer" }}>
        Choose the CSV file
        <input type="file" accept=".csv,text/csv" onChange={(e) => void pick(e.target.files?.[0])} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
      </label>
      {found && (
        <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 18 }}>
          <p className="hand" style={{ margin: 0, fontSize: 22, lineHeight: 1.15, flex: 1 }}>
            Found {found.rows.length} book{found.rows.length === 1 ? "" : "s"} in your {found.source} export
            {found.skipped ? <span style={{ color: "var(--pencil)" }}> ({found.skipped} still to read left out)</span> : null}.
          </p>
          <button type="button" className="wax hand" disabled={status === "saving"} onClick={() => void run()} style={{ width: 92, height: 92, fontSize: 24, fontWeight: 700, transform: "rotate(-6deg)", flex: "none" }}>
            {status === "saving" ? "…" : "Add"}
          </button>
        </div>
      )}
      {message && <p role="status" className="hand" style={{ margin: "14px 0 0", fontSize: 23 }}>{message}</p>}
      {error && <p role="alert" className="hand" style={{ margin: "14px 0 0", fontSize: 21, color: "var(--stamp)" }}>{error}</p>}
      <CoverFinder />
    </>
  );
}

/** Looks up books that have no cover (typed in by hand, or imported) and fills in the cover and any empty details. */
function CoverFinder() {
  const { books, updateBook } = useJournal();
  const missing = books.filter((b) => !b.cover_url);
  const [progress, setProgress] = useState<{ done: number; of: number; found: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = progress != null && progress.done < progress.of;

  const run = async () => {
    const todo = missing;
    setError(null);
    setProgress({ done: 0, of: todo.length, found: 0 });
    let found = 0;
    for (const [i, b] of todo.entries()) {
      try {
        const m = await bestMatch(b.title, b.authors[0] ?? "");
        if (m?.cover_url) {
          await updateBook(b.id, {
            cover_url: m.cover_url,
            page_count: b.page_count ?? m.page_count,
            pub_year: b.pub_year ?? m.pub_year,
            isbn13: b.isbn13 ?? m.isbn13,
            ol_key: b.ol_key ?? m.ol_key,
            genres: b.genres.length ? b.genres : m.genres,
          });
          found++;
        }
      } catch (e) {
        setError(`Stopped early: ${(e as Error).message}. Try again later.`);
        setProgress({ done: todo.length, of: todo.length, found });
        return;
      }
      setProgress({ done: i + 1, of: todo.length, found });
      await new Promise((r) => setTimeout(r, 250)); // go gently on the catalogues
    }
  };

  return (
    <>
      <Label>covers</Label>
      <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <p className="hand" style={{ margin: 0, fontSize: 21, lineHeight: 1.15, flex: 1, minWidth: 180 }}>
          {running ? `Looking… ${progress.done} of ${progress.of}, ${progress.found} found`
            : progress ? `Found ${progress.found} of ${progress.of} cover${progress.of === 1 ? "" : "s"}.${missing.length ? ` ${missing.length} still without one.` : ""}`
            : missing.length ? `${missing.length} book${missing.length === 1 ? " has" : "s have"} no cover yet.` : "Every book has a cover."}
        </p>
        {missing.length > 0 && (
          <button type="button" className="label-btn" disabled={running} onClick={() => void run()} style={{ minHeight: 44, padding: "0 16px", fontSize: 21 }}>
            {running ? "Looking…" : "Find missing covers"}
          </button>
        )}
      </div>
      {error && <p role="alert" className="hand" style={{ margin: "10px 0 0", fontSize: 20, color: "var(--stamp)" }}>{error}</p>}
    </>
  );
}

function AccountCard() {
  const { user, profile, reads, updateProfile } = useJournal();
  const [name, setName] = useState(profile?.display_name ?? "");
  const [saved, setSaved] = useState(false);
  const save = async () => {
    if ((profile?.display_name ?? "") === name.trim()) return;
    await updateProfile({ display_name: name.trim() || null });
    setSaved(true);
  };
  const download = () => {
    const data = reads.map(({ book, ...e }) => ({ ...e, book }));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ profile, reads: data }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = "readerly-journal.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <Label>name on the bookplate</Label>
      <input className="line-input hand" aria-label="Your name" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }}
        onBlur={() => void save()} onKeyDown={(e) => { if (e.key === "Enter") void save(); }} style={{ fontSize: 28, width: 320 }} />
      {saved && <span className="mono" style={{ marginLeft: 10, fontSize: 12, color: "var(--pencil)" }}>saved</span>}
      {user.email && (<><Label>signed in as</Label><p className="mono" style={{ margin: 0, fontSize: 14 }}>{user.email}</p></>)}
      <div style={{ marginTop: 22, display: "flex", gap: 14, flexWrap: "wrap" }}>
        <button type="button" className="label-btn" onClick={download} style={{ minHeight: 44, padding: "0 16px", fontSize: 21 }}>Download my journal</button>
        <button type="button" className="label-btn" onClick={() => void supabase().auth.signOut()} style={{ minHeight: 44, padding: "0 16px", fontSize: 21 }}>Sign out</button>
      </div>
    </>
  );
}

function PrivacyCard() {
  const { profile, updateProfile } = useJournal();
  const [handle, setHandle] = useState(profile?.handle ?? "");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const valid = /^[a-z0-9_-]{3,30}$/.test(handle);
  const isPublic = profile?.is_public ?? false;

  const save = async (fields: { handle?: string; is_public?: boolean }) => {
    setError(null);
    try {
      await updateProfile(fields);
    } catch (e) {
      const msg = (e as Error).message;
      setError(/duplicate|unique/i.test(msg) ? "Someone already has that name. Try another." : msg);
    }
  };
  const link = profile?.handle ? `/shelf/${profile.handle}` : null;
  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(`${window.location.origin}${link}`);
    setCopied(true);
  };

  return (
    <>
      <p className="hand" style={{ margin: "14px 0 0", fontSize: 21, lineHeight: 1.15, color: "var(--pencil)" }}>
        A public shelf shows your name, this year&rsquo;s spines, ratings and finish dates. Reviews, quotes and notes stay private.
      </p>
      <Label>shelf name (a–z, 0–9, - and _)</Label>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span className="mono" style={{ fontSize: 14, color: "var(--pencil)" }}>/shelf/</span>
        <input className="line-input mono" aria-label="Shelf name" value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))} maxLength={30} style={{ fontSize: 16, width: 200 }} />
        <button type="button" className="label-btn" disabled={!valid || handle === profile?.handle} onClick={() => void save({ handle })} style={{ minHeight: 38, padding: "0 14px", fontSize: 19, opacity: !valid || handle === profile?.handle ? 0.5 : 1 }}>Keep</button>
      </div>
      <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 14 }}>
        <button type="button" className="stamp" aria-pressed={isPublic} disabled={!profile?.handle} onClick={() => void save({ is_public: !isPublic })} style={{ minHeight: 40, padding: "2px 12px", fontSize: 15 }}>
          {isPublic ? "shelf is public" : "shelf is private"}
        </button>
        {!profile?.handle && <MonoLabel>keep a shelf name first</MonoLabel>}
      </div>
      {isPublic && link && (
        <p className="hand" style={{ margin: "14px 0 0", fontSize: 21 }}>
          <a href={link} target="_blank" rel="noreferrer" className="ink-link" style={{ textDecoration: "underline" }}>{link}</a>
          <button type="button" className="mono ink-link" onClick={() => void copy()} style={{ marginLeft: 12, fontSize: 12, background: "transparent", border: "none", cursor: "pointer", color: "var(--pencil)", textDecoration: "underline" }}>{copied ? "copied" : "copy link"}</button>
        </p>
      )}
      {error && <p role="alert" className="hand" style={{ margin: "10px 0 0", fontSize: 20, color: "var(--stamp)" }}>{error}</p>}
    </>
  );
}

export function SettingsLeft() {
  const { profile } = useJournal();
  return (
    <div style={{ position: "relative", height: "100%" }}>
      <svg aria-hidden="true" width="220" height="160" viewBox="0 0 220 160" style={{ position: "absolute", left: 120, top: 190 }}>
        <g fill="none" stroke="var(--pencil-soft)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 120 C60 100 100 100 110 120 C120 100 160 100 200 120 V40 C160 20 120 20 110 40 C100 20 60 20 20 40 Z" />
          <path d="M110 40 V120" />
          <path d="M40 56 C60 50 80 50 96 56 M40 74 C60 68 80 68 96 74 M124 56 C140 50 160 50 180 56 M124 74 C140 68 160 68 180 74" />
        </g>
      </svg>
      <p className="hand" style={{ position: "absolute", left: 120, top: 380, margin: 0, fontSize: 26, color: "var(--pencil)", maxWidth: 330, lineHeight: 1.2 }}>
        {profile?.display_name ? `${profile.display_name}'s reading journal.` : "Your reading journal."} Every page fills in from the books you log.
      </p>
      <p className="hand" style={{ position: "absolute", right: 90, bottom: 90, margin: 0, fontSize: 34, color: "var(--pencil)", transform: "rotate(-3deg)" }}>the end… for now</p>
    </div>
  );
}

export function SettingsRight() {
  const [active, setActive] = useState<CardId>("paper");
  const card = CARDS.find((c) => c.id === active)!;
  const rest = CARDS.filter((c) => c.id !== active);
  return (
    <div style={{ position: "relative", height: "100%" }}>
      <svg aria-hidden="true" width="584" height="776" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <pattern id="endpaper-marble" width="140" height="120" patternUnits="userSpaceOnUse">
            <rect width="140" height="120" fill="#DCE3D3" />
            <path d="M0 20 C30 0 50 40 80 20 S120 0 140 20" stroke="#6E8B6A" strokeWidth="7" fill="none" />
            <path d="M0 34 C30 14 50 54 80 34 S120 14 140 34" stroke="#F3EEDF" strokeWidth="5" fill="none" />
            <path d="M0 50 C30 30 50 70 80 50 S120 30 140 50" stroke="#3F5E48" strokeWidth="4" fill="none" />
            <path d="M0 80 C30 60 50 100 80 80 S120 60 140 80" stroke="#8FA88A" strokeWidth="8" fill="none" />
            <path d="M0 96 C30 76 50 116 80 96 S120 76 140 96" stroke="#F3EEDF" strokeWidth="4" fill="none" />
            <path d="M0 110 C30 90 50 130 80 110 S120 90 140 110" stroke="#B9A879" strokeWidth="2.5" fill="none" />
          </pattern>
        </defs>
        <rect width="584" height="776" fill="url(#endpaper-marble)" />
      </svg>
      <h1 style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>Settings</h1>

      {/* the card pulled out of the pocket */}
      <section aria-label={card.label} key={card.id} className="card-in"
        style={{ position: "absolute", left: 40, top: 34, width: 504, height: 384, overflowY: "auto", backgroundColor: "var(--card)", color: "var(--ink)", backgroundImage: "repeating-linear-gradient(to bottom,transparent 0 31px,var(--rule) 31px 32px)", backgroundPosition: "0 58px", boxSizing: "border-box", padding: "16px 26px 18px", transform: "rotate(-1.2deg)", boxShadow: "0 6px 12px rgba(0,0,0,.25)", zIndex: 2 }}>
        <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 56, height: 2, background: card.colour }} />
        <h2 className="hand" style={{ margin: 0, fontSize: card.label.length > 24 ? 27 : 34, fontWeight: 700, lineHeight: 1, height: 40, display: "flex", alignItems: "center" }}>{card.label}</h2>
        {active === "paper" && <PaperCard />}
        {active === "colours" && <ColoursCard />}
        {active === "import" && <ImportCard />}
        {active === "account" && <AccountCard />}
        {active === "privacy" && <PrivacyCard />}
      </section>

      {/* the other cards, sticking out of the pocket */}
      <nav aria-label="Settings cards">
        {rest.map((c, i) => (
          <button key={c.id} type="button" onClick={() => setActive(c.id)}
            style={{ position: "absolute", left: [84, 110, 76, 130][i], top: 440 + i * 48, width: 360, height: 166, background: "var(--card)", borderTop: `3px solid ${c.colour}`, borderLeft: "none", borderRight: "none", borderBottom: "none", boxSizing: "border-box", padding: "4px 16px", transform: `rotate(${[-2, 1.5, -1, 2][i]}deg)`, boxShadow: "0 -1px 2px rgba(0,0,0,.15)", cursor: "pointer", textAlign: "left", display: "flex", alignItems: "flex-start", color: "var(--ink)" }}>
            <span className="hand" style={{ fontSize: 24, fontWeight: 700 }}>{c.label}</span>
          </button>
        ))}
      </nav>
      <div aria-hidden="true" style={{ position: "absolute", left: 54, top: 624, width: 476, height: 136, background: "#C8A472", border: "1.6px solid #7A5634", borderRadius: "4px 4px 10px 10px", boxSizing: "border-box", clipPath: "polygon(0 8%,50% 0,100% 8%,100% 100%,0 100%)", zIndex: 3 }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 30, borderTop: "1.4px dashed #7A5634" }} />
        <p className="hand" style={{ position: "absolute", left: 0, right: 0, top: 56, margin: 0, textAlign: "center", fontSize: 30, color: "#4A3520" }}>settings</p>
      </div>
    </div>
  );
}
