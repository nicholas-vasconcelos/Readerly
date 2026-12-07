"use client";

import { createContext, use } from "react";
import type { SectionId } from "@/lib/design";

/** Where the book is open: a section, a spread inside it, and optionally one read. */
export type View = { s: SectionId; p: number; id?: string };

export type Nav = {
  view: View;
  go: (view: Partial<View> & { s: SectionId }) => void;
  openAdd: () => void;
  openRead: (entryId: string) => void;
};

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const nav = use(NavContext);
  if (!nav) throw new Error("useNav must be used inside the journal");
  return nav;
}

const IDS: SectionId[] = ["contents", "log", "shelf", "goal", "stats", "tetris", "spreads"];

export function parseView(params: URLSearchParams): View {
  const s = params.get("s") as SectionId | null;
  const p = Number(params.get("p") ?? 0);
  return {
    s: s && IDS.includes(s) ? s : "contents",
    p: Number.isFinite(p) && p > 0 ? Math.floor(p) : 0,
    id: params.get("id") ?? undefined,
  };
}

export function viewToSearch(v: View): string {
  const q = new URLSearchParams();
  if (v.s !== "contents") q.set("s", v.s);
  if (v.p) q.set("p", String(v.p));
  if (v.id) q.set("id", v.id);
  const str = q.toString();
  return str ? `?${str}` : "";
}
