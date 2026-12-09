"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { genreColour } from "@/lib/design";
import { JournalContext, toRow, type JournalState } from "@/lib/journal-store";
import type { Book, Entry, Goal, GoalBook, Profile, Read, Spread } from "@/lib/types";

/**
 * An in-memory journal filled with sample books. Used in development to look at
 * every page without signing in; nothing is saved.
 */
const SAMPLE: [string, string, string, number, number, Entry["format"], Entry["source"], string, number][] = [
  ["Alias Grace", "Margaret Atwood", "10-26", 465, 4, "paper", "library", "historical fiction", 1996],
  ["The Godfather", "Mario Puzo", "10-12", 448, 4.5, "ebook", "owned", "thriller", 1969],
  ["Recursion", "Blake Crouch", "09-30", 336, 4, "audio", "library", "sci-fi", 2019],
  ["Pride and Prejudice", "Jane Austen", "09-11", 432, 5, "paper", "owned", "romance", 1813],
  ["Warbreaker", "Brandon Sanderson", "08-19", 592, 4.5, "ebook", "owned", "fantasy", 2009],
  ["Culpability", "Bruce Holsinger", "07-27", 384, 3.5, "audio", "library", "thriller", 2025],
  ["Klara and the Sun", "Kazuo Ishiguro", "07-08", 303, 4, "paper", "borrowed", "sci-fi", 2021],
  ["Beach Read", "Emily Henry", "06-22", 361, 3.5, "ebook", "owned", "romance", 2020],
  ["Circe", "Madeline Miller", "06-04", 393, 5, "paper", "gift", "fantasy", 2018],
  ["The Remains of the Day", "Kazuo Ishiguro", "05-17", 258, 4, "paper", "library", "literary", 1989],
  ["Project Hail Mary", "Andy Weir", "04-28", 496, 4.5, "audio", "owned", "sci-fi", 2021],
  ["Rebecca", "Daphne du Maurier", "04-13", 410, 4, "paper", "borrowed", "thriller", 1938],
  ["Wolf Hall", "Hilary Mantel", "04-02", 653, 3.5, "paper", "library", "historical fiction", 2009],
  ["The Hobbit", "J. R. R. Tolkien", "03-15", 310, 5, "paper", "owned", "fantasy", 1937],
  ["Educated", "Tara Westover", "03-01", 352, 4.5, "ebook", "library", "non-fiction", 2018],
  ["The Secret History", "Donna Tartt", "02-18", 559, 4, "paper", "owned", "literary", 1992],
  ["Gone Girl", "Gillian Flynn", "02-02", 415, 3.5, "audio", "library", "thriller", 2012],
  ["The Night Circus", "Erin Morgenstern", "01-20", 387, 4, "paper", "gift", "fantasy", 2011],
  ["And Then There Were None", "Agatha Christie", "01-06", 272, 4.5, "paper", "owned", "mystery", 1939],
];

export function build(year: number) {
  const user_id = "demo";
  const books: Book[] = [];
  const entries: Entry[] = [];
  SAMPLE.forEach(([title, author, md, pages, rating, format, source, genre, pub], i) => {
    const id = `b${i}`;
    books.push({ id, user_id, isbn13: null, ol_key: null, title, authors: [author], page_count: pages, pub_year: pub, cover_url: null, genres: [genre] });
    entries.push({
      id: `e${i}`, user_id, book_id: id, status: "finished", started_at: null, finished_at: `${year}-${md}`, rating, format, formats: format ? [format] : [], source,
      genre, colour: genreColour(genre), review: i === 0 ? "Haunting and quietly brilliant. I kept changing my mind about Grace, which I think is the point." : null,
      quote: null, current_page: null, is_reread: false, shelf_position: null, created_at: `${year}-${md}T20:00:00Z`,
    });
  });
  books.push({ id: "b-now", user_id, isbn13: null, ol_key: null, title: "The Thursday Murder Club", authors: ["Richard Osman"], page_count: 400, pub_year: 2020, cover_url: null, genres: ["mystery"] });
  entries.unshift({ id: "e-now", user_id, book_id: "b-now", status: "reading", started_at: `${year}-11-01`, finished_at: null, rating: null, format: "paper", formats: ["paper"], source: "library", genre: "mystery", colour: genreColour("mystery"), review: null, quote: null, current_page: 212, is_reread: false, shelf_position: null, created_at: `${year}-11-01T20:00:00Z` });
  // Planned for the goal but not started yet.
  [["Babel", "R. F. Kuang", 545], ["Station Eleven", "Emily St. John Mandel", 333], ["Middlemarch", "George Eliot", 880]].forEach(([title, author, pages], i) => {
    books.push({ id: `b-plan${i}`, user_id, isbn13: null, ol_key: null, title: title as string, authors: [author as string], page_count: pages as number, pub_year: null, cover_url: null, genres: [] });
  });
  return { books, entries };
}

export function DemoJournalProvider({ children }: { children: ReactNode }) {
  const year = new Date().getFullYear();
  const initial = useMemo(() => build(year), [year]);
  const [books, setBooks] = useState<Book[]>(initial.books);
  const [entries, setEntries] = useState<Entry[]>(initial.entries);
  const [profile, setProfile] = useState<Profile>({ id: "demo", display_name: "Demo reader", handle: null, is_public: false, theme: "paper", cover_colour: "#2F4A3A", genre_colours: {}, paper: "dots" });
  const [goal, setGoal] = useState<Goal | null>({ id: "g", user_id: "demo", year, name: `26 in ${year}`, target_count: 26, count_rereads: false });
  const [goalBooks, setGoalBooks] = useState<GoalBook[]>(() =>
    ["b-now", "b-plan0", "b-plan1", "b-plan2"].map((book_id, position) => ({ goal_id: "g", book_id, position })));

  const [spreads, setSpreads] = useState<Spread[]>(() => [{
    id: "s1", user_id: "demo", name: "October wrap-up", year, month: 10, created_at: `${year}-10-31T20:00:00Z`,
    layout: { items: [
      { id: "i1", kind: "heading", x: 56, y: 40, r: 0, s: 1, text: "October wrap-up" },
      { id: "i2", kind: "washi", x: 46, y: 108, r: 0, s: 1, colour: "#D98C8C" },
      { id: "i3", kind: "tracker", x: 58, y: 170, r: 0, s: 1, tracker: "shelf" },
      { id: "i4", kind: "sticker", x: 390, y: 180, r: 10, s: 1, sticker: "pumpkin" },
      { id: "i5", kind: "note", x: 90, y: 430, r: -4, s: 1, text: "best month of the year!" },
      { id: "i6", kind: "tracker", x: 660, y: 60, r: 0, s: 1, tracker: "months" },
      { id: "i7", kind: "photo", x: 820, y: 330, r: 4, s: 1, entryId: "e0", text: "book of the month" },
    ] },
  }]);

  const reads = useMemo<Read[]>(() => {
    const byId = new Map(books.map((b) => [b.id, b]));
    return entries.flatMap((e) => (byId.get(e.book_id) ? [{ ...e, book: byId.get(e.book_id)! }] : []));
  }, [books, entries]);

  const value: JournalState = {
    user: { id: "demo" } as User, profile, books, reads, goal, goalBooks, spreads, loading: false, error: null, year,
    reload: async () => {},
    addRead: async (nb, fields) => {
      const book: Book = { ...nb, id: `b${Date.now()}`, user_id: "demo" };
      const entry: Entry = { id: `e${Date.now()}`, user_id: "demo", book_id: book.id, status: "finished", started_at: null, finished_at: null, rating: null, format: null, formats: [], source: null, genre: null, colour: null, review: null, quote: null, current_page: null, is_reread: false, shelf_position: null, created_at: new Date().toISOString(), ...toRow(fields) } as Entry;
      setBooks((b) => [...b, book]);
      setEntries((e) => [entry, ...e]);
      return { ...entry, book };
    },
    addBook: async (nb) => {
      const found = books.find((b) => b.title.toLowerCase() === nb.title.toLowerCase());
      if (found) return found;
      const book: Book = { ...nb, id: `b${Date.now()}`, user_id: "demo" };
      setBooks((b) => [...b, book]);
      return book;
    },
    importReads: async (rows) => {
      const now = Date.now();
      const nb: Book[] = rows.map((r, i) => ({ ...r.book, id: `bi${now}-${i}`, user_id: "demo" }));
      const ne: Entry[] = rows.map((r, i) => ({ id: `ei${now}-${i}`, user_id: "demo", book_id: nb[i].id, status: "finished", started_at: null, finished_at: null, rating: null, format: null, formats: [], source: null, genre: null, colour: null, review: null, quote: null, current_page: null, is_reread: false, shelf_position: null, created_at: new Date().toISOString(), ...toRow(r.fields) }) as Entry);
      setBooks((b) => [...b, ...nb]);
      setEntries((e) => [...ne, ...e]);
      return { added: rows.length, already: 0 };
    },
    updateEntry: async (id, fields) => setEntries((e) => e.map((x) => (x.id === id ? ({ ...x, ...toRow(fields) } as Entry) : x))),
    updateBook: async (id, fields) => setBooks((b) => b.map((x) => (x.id === id ? { ...x, ...fields } : x))),
    deleteEntry: async (id) => setEntries((e) => e.filter((x) => x.id !== id)),
    updateProfile: async (fields) => setProfile((p) => ({ ...p, ...fields })),
    saveGoal: async (fields) => {
      const g: Goal = { id: "g", user_id: "demo", year, name: fields.name ?? `${fields.target_count} in ${year}`, count_rereads: false, ...fields };
      setGoal(g);
      return g;
    },
    saveSpread: async ({ id, ...fields }) => {
      const saved: Spread = { id: id ?? `s${Date.now()}`, user_id: "demo", created_at: new Date().toISOString(), ...spreads.find((s) => s.id === id), ...fields };
      setSpreads((prev) => (id ? prev.map((s) => (s.id === id ? saved : s)) : [...prev, saved]));
      return saved;
    },
    deleteSpread: async (id) => setSpreads((prev) => prev.filter((s) => s.id !== id)),
    setGoalBooks: async (ids) => setGoalBooks(ids.map((book_id, position) => ({ goal_id: "g", book_id, position }))),
  };
  return <JournalContext value={value}>{children}</JournalContext>;
}
