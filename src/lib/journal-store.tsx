"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { genreColour } from "@/lib/design";
import type { Book, Entry, Goal, GoalBook, Profile, Read, Spread } from "@/lib/types";

export type NewBook = Omit<Book, "id" | "user_id">;
export type EntryFields = Partial<Omit<Entry, "id" | "user_id" | "book_id" | "created_at">>;

/** Rows from the database: ratings arrive as strings, and older rows only have a single format. */
function toEntry(x: Entry): Entry {
  return { ...x, rating: x.rating == null ? null : Number(x.rating), formats: x.formats?.length ? x.formats : x.format ? [x.format] : [] };
}

/** Keeps format (the first one) and formats in step, whichever of the two the caller set. */
export function toRow(fields: EntryFields): EntryFields {
  if (fields.formats) return { ...fields, format: fields.formats[0] ?? null };
  if ("format" in fields) return { ...fields, formats: fields.format ? [fields.format] : [] };
  return fields;
}

export type JournalState = {
  user: User;
  profile: Profile | null;
  books: Book[];
  reads: Read[];
  goal: Goal | null;
  goalBooks: GoalBook[];
  spreads: Spread[];
  loading: boolean;
  error: string | null;
  year: number;
  reload: () => Promise<void>;
  addRead: (book: NewBook, fields: EntryFields) => Promise<Read>;
  /** Keeps a book in the library without a reading entry, e.g. one planned for the goal. */
  addBook: (book: NewBook) => Promise<Book>;
  /** Adds many reads at once (an import), skipping ones already in the journal. */
  importReads: (rows: { book: NewBook; fields: EntryFields }[]) => Promise<{ added: number; already: number }>;
  updateEntry: (id: string, fields: EntryFields) => Promise<void>;
  updateBook: (id: string, fields: Partial<NewBook>) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  updateProfile: (fields: Partial<Omit<Profile, "id">>) => Promise<void>;
  saveGoal: (fields: { target_count: number; name?: string; count_rereads?: boolean }) => Promise<Goal>;
  setGoalBooks: (bookIds: string[]) => Promise<void>;
  saveSpread: (spread: Pick<Spread, "name" | "year" | "month" | "layout"> & { id?: string }) => Promise<Spread>;
  deleteSpread: (id: string) => Promise<void>;
};

export const JournalContext = createContext<JournalState | null>(null);

export function useJournal(): JournalState {
  const ctx = use(JournalContext);
  if (!ctx) throw new Error("useJournal must be used inside <JournalProvider>");
  return ctx;
}

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function JournalProvider({ user, children }: { user: User; children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [goalBooks, setGoalBooksState] = useState<GoalBook[]>([]);
  const [spreads, setSpreads] = useState<Spread[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const year = new Date().getFullYear();

  const reload = useCallback(async () => {
    const db = supabase();
    try {
      const [p, b, e, g, sp] = await Promise.all([
        db.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        db.from("books").select("*").order("created_at"),
        db.from("reading_entries").select("*").order("finished_at", { ascending: false, nullsFirst: true }).order("created_at", { ascending: false }),
        db.from("goals").select("*").eq("year", year).maybeSingle(),
        db.from("spreads").select("*").order("created_at"),
      ]);
      fail(p.error); fail(b.error); fail(e.error); fail(g.error); fail(sp.error);
      setSpreads((sp.data ?? []) as Spread[]);
      setProfile(p.data as Profile | null);
      setBooks((b.data ?? []) as Book[]);
      setEntries(((e.data ?? []) as Entry[]).map(toEntry));
      setGoal(g.data as Goal | null);
      if (g.data) {
        const gb = await db.from("goal_books").select("goal_id,book_id,position").eq("goal_id", g.data.id).order("position");
        fail(gb.error);
        setGoalBooksState((gb.data ?? []) as GoalBook[]);
      } else {
        setGoalBooksState([]);
      }
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [user.id, year]);

  useEffect(() => {
    // Initial load of the reader's journal; state is set once the requests resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const reads = useMemo<Read[]>(() => {
    const byId = new Map(books.map((b) => [b.id, b]));
    return entries.flatMap((e) => {
      const book = byId.get(e.book_id);
      return book ? [{ ...e, book }] : [];
    });
  }, [books, entries]);

  const addRead = useCallback<JournalState["addRead"]>(async (newBook, fields) => {
    const db = supabase();
    let book = newBook.isbn13 ? books.find((b) => b.isbn13 === newBook.isbn13) : undefined;
    book ??= books.find((b) => b.title.toLowerCase() === newBook.title.toLowerCase() && b.authors.join() === newBook.authors.join());
    if (!book) {
      const res = await db.from("books").insert({ ...newBook, user_id: user.id }).select().single();
      fail(res.error);
      book = res.data as Book;
      setBooks((prev) => [...prev, book!]);
    }
    const res = await db.from("reading_entries").insert({ ...toRow(fields), book_id: book.id, user_id: user.id }).select().single();
    fail(res.error);
    const entry = toEntry(res.data as Entry);
    setEntries((prev) => [entry, ...prev]);
    return { ...entry, book };
  }, [books, user.id]);

  const addBook = useCallback<JournalState["addBook"]>(async (newBook) => {
    const existing = (newBook.isbn13 && books.find((b) => b.isbn13 === newBook.isbn13))
      || books.find((b) => b.title.toLowerCase() === newBook.title.toLowerCase() && b.authors.join() === newBook.authors.join());
    if (existing) return existing;
    const res = await supabase().from("books").insert({ ...newBook, user_id: user.id }).select().single();
    fail(res.error);
    const book = res.data as Book;
    setBooks((prev) => [...prev, book]);
    return book;
  }, [books, user.id]);

  const importReads = useCallback<JournalState["importReads"]>(async (rows) => {
    const db = supabase();
    const keyOf = (b: { title: string; authors: string[] }) => `${b.title.toLowerCase()}|${b.authors.join().toLowerCase()}`;
    const byIsbn = new Map(books.filter((b) => b.isbn13).map((b) => [b.isbn13!, b]));
    const byKey = new Map(books.map((b) => [keyOf(b), b]));
    const find = (nb: NewBook) => (nb.isbn13 && byIsbn.get(nb.isbn13)) || byKey.get(keyOf(nb));

    const toCreate: NewBook[] = [];
    const seen = new Set<string>();
    for (const { book } of rows) {
      const k = book.isbn13 ?? keyOf(book);
      if (!find(book) && !seen.has(k)) { seen.add(k); toCreate.push(book); }
    }
    const created: Book[] = [];
    for (let i = 0; i < toCreate.length; i += 200) {
      const res = await db.from("books").insert(toCreate.slice(i, i + 200).map((b) => ({ ...b, user_id: user.id }))).select();
      fail(res.error);
      created.push(...((res.data ?? []) as Book[]));
    }
    created.forEach((b) => { if (b.isbn13) byIsbn.set(b.isbn13, b); byKey.set(keyOf(b), b); });

    const have = new Set(entries.map((e) => `${e.book_id}|${e.status}|${e.finished_at ?? ""}`));
    const newEntries = rows.flatMap(({ book, fields }) => {
      const b = find(book)!;
      const k = `${b.id}|${fields.status ?? "finished"}|${fields.finished_at ?? ""}`;
      if (have.has(k)) return [];
      have.add(k);
      return [{ ...toRow(fields), book_id: b.id, user_id: user.id }];
    });
    const inserted: Entry[] = [];
    for (let i = 0; i < newEntries.length; i += 200) {
      const res = await db.from("reading_entries").insert(newEntries.slice(i, i + 200)).select();
      fail(res.error);
      inserted.push(...((res.data ?? []) as Entry[]).map(toEntry));
    }
    setBooks((prev) => [...prev, ...created]);
    setEntries((prev) => [...inserted, ...prev].sort((a, b) => (b.finished_at ?? "9999").localeCompare(a.finished_at ?? "9999")));
    return { added: inserted.length, already: rows.length - newEntries.length };
  }, [books, entries, user.id]);

  const updateEntry = useCallback<JournalState["updateEntry"]>(async (id, fields) => {
    const res = await supabase().from("reading_entries").update(toRow(fields)).eq("id", id).select().single();
    fail(res.error);
    const entry = toEntry(res.data as Entry);
    setEntries((prev) => prev.map((e) => (e.id === id ? entry : e)));
  }, []);

  const updateBook = useCallback<JournalState["updateBook"]>(async (id, fields) => {
    const res = await supabase().from("books").update(fields).eq("id", id).select().single();
    fail(res.error);
    setBooks((prev) => prev.map((b) => (b.id === id ? (res.data as Book) : b)));
  }, []);

  const deleteEntry = useCallback<JournalState["deleteEntry"]>(async (id) => {
    const res = await supabase().from("reading_entries").delete().eq("id", id);
    fail(res.error);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const updateProfile = useCallback<JournalState["updateProfile"]>(async (fields) => {
    const res = await supabase().from("profiles").update(fields).eq("id", user.id).select().single();
    fail(res.error);
    setProfile(res.data as Profile);
  }, [user.id]);

  const saveGoal = useCallback<JournalState["saveGoal"]>(async (fields) => {
    const res = await supabase()
      .from("goals")
      .upsert({ user_id: user.id, year, name: fields.name ?? `${fields.target_count} in ${year}`, ...fields }, { onConflict: "user_id,year" })
      .select()
      .single();
    fail(res.error);
    setGoal(res.data as Goal);
    return res.data as Goal;
  }, [user.id, year]);

  const setGoalBooks = useCallback<JournalState["setGoalBooks"]>(async (bookIds) => {
    if (!goal) throw new Error("Set a goal first");
    const db = supabase();
    const del = await db.from("goal_books").delete().eq("goal_id", goal.id);
    fail(del.error);
    const rows = bookIds.map((book_id, position) => ({ goal_id: goal.id, book_id, position, user_id: user.id }));
    if (rows.length) fail((await db.from("goal_books").insert(rows)).error);
    setGoalBooksState(rows.map(({ goal_id, book_id, position }) => ({ goal_id, book_id, position })));
  }, [goal, user.id]);

  const saveSpread = useCallback<JournalState["saveSpread"]>(async ({ id, ...fields }) => {
    const db = supabase();
    const res = id
      ? await db.from("spreads").update(fields).eq("id", id).select().single()
      : await db.from("spreads").insert({ ...fields, user_id: user.id }).select().single();
    fail(res.error);
    const saved = res.data as Spread;
    setSpreads((prev) => (id ? prev.map((s) => (s.id === id ? saved : s)) : [...prev, saved]));
    return saved;
  }, [user.id]);

  const deleteSpread = useCallback<JournalState["deleteSpread"]>(async (id) => {
    fail((await supabase().from("spreads").delete().eq("id", id)).error);
    setSpreads((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const value: JournalState = {
    user, profile, books, reads, goal, goalBooks, spreads, loading, error, year,
    reload, addRead, addBook, importReads, updateEntry, updateBook, deleteEntry, updateProfile, saveGoal, setGoalBooks, saveSpread, deleteSpread,
  };
  return <JournalContext value={value}>{children}</JournalContext>;
}

/** Helpers used across pages. */
export const finished = (reads: Read[]) => reads.filter((r) => r.status === "finished");
export const finishedIn = (reads: Read[], year: number) =>
  finished(reads).filter((r) => r.finished_at?.startsWith(String(year)));

/**
 * The marker colour of one read: a colour picked for that book, else its genre's colour from the
 * reader's key. A stored colour equal to the genre's default counts as "not picked", so changing
 * the key recolours older books too.
 */
export const readColour = (r: Read, custom?: Record<string, string>) =>
  r.colour && r.colour.toLowerCase() !== genreColour(r.genre).toLowerCase() ? r.colour : genreColour(r.genre, custom);

/** Finished this year, oldest first, counting re-reads only when the goal says so. */
export function yearReads(reads: Read[], year: number, countRereads = true): Read[] {
  return finishedIn(reads, year)
    .filter((r) => countRereads || !r.is_reread)
    .sort((a, b) => (a.finished_at! < b.finished_at! ? -1 : a.finished_at! > b.finished_at! ? 1 : a.created_at < b.created_at ? -1 : 1));
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthOf = (r: Read) => Number(r.finished_at!.slice(5, 7)) - 1;
