"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { SECTIONS, sectionIndex, type SectionId } from "@/lib/design";
import { JournalProvider, useJournal } from "@/lib/journal-store";
import { DemoJournalProvider } from "@/lib/demo-journal";
import type { Read } from "@/lib/types";
import { Book } from "@/components/book/Book";
import { useViewport } from "@/components/book/useViewport";
import { MonoLabel, PageTitle, Washi } from "@/components/ink";
import { ContentsLeft, ContentsRight } from "@/components/pages/Contents";
import { LogLeft, LogRight, useLogState } from "@/components/pages/ReadingLog";
import { DetailLeft, DetailRight, useDetailState } from "@/components/pages/BookDetail";
import { QuickAdd } from "@/components/pages/QuickAdd";
import { ShelfLeft, ShelfRight, useShelfState } from "@/components/pages/Bookshelf";
import { GoalLeft, GoalRight, useGoalState } from "@/components/pages/Goal";
import { NextUpPicker } from "@/components/pages/NextUp";
import { TRACKER_SPREADS, TrackersLeft, TrackersRight } from "@/components/pages/Trackers";
import { TetrisLeft, TetrisRight, useTetris } from "@/components/pages/Tetris";
import { SETTINGS_FOLIO, SettingsLeft, SettingsRight } from "@/components/pages/Settings";
import { SpreadPage, SpreadTray, useSpreadsState } from "@/components/pages/Spreads";
import { ShareDialog } from "@/components/ShareDialog";
import { OWNER_KEY, SignIn } from "@/components/pages/SignIn";
import { NavContext, parseView, viewToSearch, type Nav, type View } from "./nav";

/** Signs the reader in, then opens their journal. */
export function Journal() {
  const params = useSearchParams();
  // Development only: /journal?demo opens a sample journal without signing in.
  if (process.env.NODE_ENV !== "production" && params.has("demo")) {
    return (
      <DemoJournalProvider>
        <JournalBook demo />
      </DemoJournalProvider>
    );
  }
  return <SignedInJournal />;
}

function SignedInJournal() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  // A password-reset link signs the reader in and lands here; ask for the new password first.
  const [resetting, setResetting] = useState(() => typeof window !== "undefined" && /type=recovery/.test(window.location.hash));

  useEffect(() => {
    const db = supabase();
    db.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { data: sub } = db.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setResetting(true);
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (user === undefined) return <Opening />;
  if (!user) return <SignIn />;
  if (resetting) return <SignIn mode="reset" onReset={() => setResetting(false)} />;
  return (
    <JournalProvider user={user}>
      <JournalBook />
    </JournalProvider>
  );
}

function Opening({ message = "Opening your journal…" }: { message?: string }) {
  return (
    <main className="desk" style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <p className="hand" role="status" style={{ color: "var(--desk-text)", fontSize: 32 }}>{message}</p>
    </main>
  );
}

function useTheme() {
  const { profile, updateProfile } = useJournal();
  const theme = profile?.theme ?? "paper";
  const paper = profile?.paper ?? "dots";
  const cloth = profile?.cover_colour ?? "#2F4A3A";
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.paper = paper;
    root.style.setProperty("--cover-cloth", cloth);
  }, [theme, paper, cloth]);
  const toggle = () => void updateProfile({ theme: theme === "paper" ? "lamplight" : "paper" });
  return { theme, toggle };
}

function DeskControls({ theme, onToggle, demo, onSettings, onShare, trayOpen }: { theme: string; onToggle: () => void; demo: boolean; onSettings: () => void; onShare: () => void; trayOpen: boolean }) {
  const { mobile } = useViewport();
  // The spread tray sits along the bottom; the phone tray already has a share button.
  if (trayOpen && mobile) return null;
  const signOut = () => void supabase().auth.signOut();
  const btn = { background: "transparent", border: "none", color: "var(--desk-text)", cursor: "pointer", fontSize: 20, minHeight: 40, padding: "0 6px" } as const;
  return (
    <div className="hand" style={{ position: "absolute", zIndex: 5, display: "flex", gap: 8, alignItems: "center", ...(mobile ? { left: 8, bottom: 70, fontSize: 18 } : trayOpen ? { right: 28, top: 6 } : { right: 28, bottom: 14 }) }}>
      <button type="button" onClick={onToggle} style={btn} aria-pressed={theme === "lamplight"}>
        {theme === "lamplight" ? "☀ daylight" : "☾ lamplight"}
      </button>
      <span aria-hidden="true" style={{ color: "var(--desk-text)" }}>·</span>
      <button type="button" onClick={onShare} style={btn}>share</button>
      <span aria-hidden="true" style={{ color: "var(--desk-text)" }}>·</span>
      <button type="button" onClick={onSettings} style={btn}>settings</button>
      <span aria-hidden="true" style={{ color: "var(--desk-text)" }}>·</span>
      {demo ? <span style={{ color: "var(--desk-text)", fontSize: 18 }}>sample journal</span> : <button type="button" onClick={signOut} style={btn}>sign out</button>}
    </div>
  );
}

function ComingSoon({ id }: { id: SectionId }) {
  const s = SECTIONS[sectionIndex(id)];
  return (
    <div style={{ padding: "70px 76px 60px 84px" }}>
      <Washi colour={`${s.colour}bb`} style={{ left: 78, top: 46, width: 150, transform: "rotate(-3deg)" }} />
      <PageTitle size={60}>{s.title}</PageTitle>
      <p className="hand" style={{ fontSize: 28, marginTop: 30, maxWidth: 380, lineHeight: 1.15 }}>
        This chapter is still being drawn. It will fill itself in from your reading log.
      </p>
      <MonoLabel style={{ marginTop: 12 }}>coming in the next pages</MonoLabel>
    </div>
  );
}

function JournalBook({ demo = false }: { demo?: boolean }) {
  const params = useSearchParams();
  const view = useMemo(() => parseView(new URLSearchParams(params.toString())), [params]);
  const journal = useJournal();
  const { theme, toggle } = useTheme();
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<Read | null>(null);
  const [sharing, setSharing] = useState(false);
  const log = useLogState();
  const detail = useDetailState(view.s === "log" ? view.id : undefined);
  const shelf = useShelfState();
  const goalState = useGoalState();
  const tetris = useTetris();

  // The name written on the bookplate before the reader had an account.
  useEffect(() => {
    if (journal.profile && !journal.profile.display_name) {
      const owner = localStorage.getItem(OWNER_KEY)?.trim();
      if (owner) void journal.updateProfile({ display_name: owner });
    }
  }, [journal]);

  const go = useCallback<Nav["go"]>((next) => {
    const v: View = { s: next.s, p: next.p ?? 0, id: next.id };
    const search = viewToSearch(v);
    window.history.pushState(null, "", `/journal${demo ? (search ? `${search}&demo` : "?demo") : search}`);
  }, [demo]);
  const openRead = useCallback((id: string) => go({ s: "log", id }), [go]);
  const openAdd = useCallback(() => setAdding(true), []);
  const nav = useMemo<Nav>(() => ({ view, go, openAdd, openRead }), [view, go, openAdd, openRead]);
  const spreads = useSpreadsState(view.s === "spreads" ? view.p : 0, (p) => go({ s: "spreads", p }));
  // Put down whatever piece is picked up, so the picture has no selection marks on it.
  const share = () => { spreads.setSelected(null); spreads.setEditing(null); setSharing(true); };

  const pages = view.s === "log" && !view.id ? log.pages : view.s === "shelf" ? shelf.pages : view.s === "stats" ? TRACKER_SPREADS : view.s === "spreads" ? Math.max(1, spreads.spreads.length) : 1;
  const prev = () => {
    if (view.p > 0) go({ s: view.s, p: view.p - 1 });
    else if (view.id) go({ s: "log" });
    else {
      const i = sectionIndex(view.s);
      if (i > 0) go({ s: SECTIONS[i - 1].id });
    }
  };
  const next = () => {
    if (view.p < pages - 1) go({ s: view.s, p: view.p + 1 });
    else {
      const i = sectionIndex(view.s);
      if (i < SECTIONS.length - 1) go({ s: SECTIONS[i + 1].id });
      else if (i === SECTIONS.length - 1) go({ s: "settings" });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (adding || goalState.picking || (t instanceof Element && t.closest("input, textarea, select, [contenteditable]"))) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); setAdding(true); }
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (journal.loading) return <Opening />;
  if (journal.error && !journal.profile) return <Opening message={`The journal wouldn't open: ${journal.error}`} />;

  const section = SECTIONS[sectionIndex(view.s)];
  let left: ReactNode, right: ReactNode;
  let folio = (section?.folio ?? SETTINGS_FOLIO) + view.p * 2;
  switch (view.s) {
    case "contents":
      left = <ContentsLeft />; right = <ContentsRight />;
      break;
    case "log":
      if (view.id) {
        left = <DetailLeft state={detail} />; right = <DetailRight state={detail} />;
        folio = 5;
      } else {
        left = <LogLeft state={log} page={view.p} />; right = <LogRight state={log} page={view.p} />;
      }
      break;
    case "shelf": {
      const p = Math.min(view.p, shelf.pages - 1);
      left = <ShelfLeft state={shelf} page={p} />; right = <ShelfRight state={shelf} page={p} />;
      break;
    }
    case "goal":
      left = <GoalLeft state={goalState} />; right = <GoalRight state={goalState} />;
      break;
    case "stats": {
      const p = Math.min(view.p, TRACKER_SPREADS - 1);
      left = <TrackersLeft page={p} />; right = <TrackersRight page={p} />;
      break;
    }
    case "tetris":
      left = <TetrisLeft game={tetris} />; right = <TetrisRight game={tetris} />;
      break;
    case "spreads":
      left = <SpreadPage side="left" state={spreads} />; right = <SpreadPage side="right" state={spreads} />;
      break;
    case "settings":
      left = <SettingsLeft />; right = <SettingsRight />;
      break;
    default:
      left = <ComingSoon id={view.s} />; right = null;
  }

  const overlay = (
    <>
      {adding && (
        <QuickAdd onClose={() => setAdding(false)}
          onAdded={(read) => { setAdding(false); setToast(read); }} />
      )}
      {goalState.picking && <NextUpPicker onClose={() => goalState.setPicking(false)} />}
      {view.s === "spreads" && !adding && <SpreadTray state={spreads} onShare={share} />}
      {sharing && <ShareDialog name={view.s === "spreads" && spreads.current ? spreads.current.name : (SECTIONS[sectionIndex(view.s)]?.title ?? "Readerly")} onClose={() => setSharing(false)} />}
      {toast && (
        <div role="status" className="card-in" style={{ position: "fixed", left: "50%", bottom: 28, marginLeft: -170, width: 340, zIndex: 40, background: "var(--sticky)", color: "var(--ink)", padding: "14px 18px", boxShadow: "0 8px 18px rgba(0,0,0,.35)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span className="hand" style={{ fontSize: 22, lineHeight: 1.1 }}>
            <strong>{toast.book.title}</strong> is in your journal.
          </span>
          <span style={{ display: "flex", gap: 6 }}>
            <button type="button" className="hand ink-link" onClick={() => { openRead(toast.id); setToast(null); }} style={{ fontSize: 22, background: "transparent", border: "none", cursor: "pointer", color: "var(--ink)", fontWeight: 700 }}>See it</button>
            <button type="button" aria-label="Dismiss" onClick={() => setToast(null)} style={{ background: "transparent", border: "none", cursor: "pointer", fontSize: 20, color: "var(--ink)" }}>×</button>
          </span>
        </div>
      )}
    </>
  );

  return (
    <NavContext value={nav}>
      <Book
        active={sectionIndex(view.s)}
        spreadKey={`${view.s}-${view.p}-${view.id ?? ""}`}
        turnOrder={sectionIndex(view.s) * 1000 + view.p * 2 + (view.id ? 1 : 0)}
        left={left}
        right={right}
        folios={[folio, folio + 1]}
        onTab={(id) => go({ s: id })}
        onPen={openAdd}
        onPrev={view.s === "contents" && view.p === 0 ? undefined : prev}
        onNext={view.s === "settings" ? undefined : next}
        desk={<DeskControls theme={theme} onToggle={toggle} demo={demo} onSettings={() => go({ s: "settings" })} onShare={share} trayOpen={view.s === "spreads" && !adding} />}
        overlay={overlay}
      />
    </NavContext>
  );
}
