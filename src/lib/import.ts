/* Reading an export from Goodreads or StoryGraph into journal entries. Runs in the browser; the file never leaves it. */
import { genreColour } from "@/lib/design";
import { guessGenre } from "@/lib/lookup";
import type { EntryFields, NewBook } from "@/lib/journal-store";
import type { Format, Status } from "@/lib/types";

export type ImportRow = { book: NewBook; fields: EntryFields };
export type ImportResult = { source: "Goodreads" | "StoryGraph"; rows: ImportRow[]; skipped: number };

/** RFC 4180 CSV: quoted fields, doubled quotes, line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  return rows;
}

/** Goodreads writes ISBNs as ="9780…" so spreadsheets keep the digits. */
const cleanIsbn = (v: string | undefined) => {
  const d = (v ?? "").replace(/[^0-9X]/gi, "");
  return d.length === 13 ? d : null;
};

/** "2026/03/15" or "2026-03-15" to an ISO date; anything else to null. */
const isoDate = (v: string | undefined) => {
  const m = (v ?? "").trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null;
};

/** Journal ratings go in half stars from 0.5 to 5; 0 means unrated. */
const halfStars = (v: string | undefined) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(5, Math.max(0.5, Math.round(n * 2) / 2));
};

const formatOf = (v: string | undefined): Format | null => {
  const s = (v ?? "").toLowerCase();
  if (!s) return null;
  if (/audio|audible/.test(s)) return "audio";
  if (/kindle|ebook|e-book|digital|nook|kobo/.test(s)) return "ebook";
  if (/paper|hardcover|hardback|mass market|print|board/.test(s)) return "paper";
  return null;
};

const splitList = (v: string | undefined) => (v ?? "").split(/[,;]/).map((x) => x.trim()).filter(Boolean);

function row(book: Omit<NewBook, "cover_url" | "ol_key" | "genres"> & { tags: string[] }, status: Status, fields: EntryFields): ImportRow {
  const genre = guessGenre(book.tags);
  const { tags: _tags, ...rest } = book;
  void _tags;
  return {
    book: { ...rest, ol_key: null, genres: genre ? [genre] : [], cover_url: rest.isbn13 ? `https://covers.openlibrary.org/b/isbn/${rest.isbn13}-M.jpg?default=false` : null },
    fields: { status, genre, colour: genre ? genreColour(genre) : null, ...fields },
  };
}

export function readExport(text: string): ImportResult {
  const [header, ...lines] = parseCsv(text);
  if (!header) throw new Error("That file is empty.");
  const col = (name: string) => header.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
  const get = (r: string[], name: string) => { const i = col(name); return i < 0 ? undefined : r[i]?.trim(); };

  if (col("Exclusive Shelf") >= 0 && col("Title") >= 0) {
    // Goodreads "Export Library"
    let skipped = 0;
    const rows: ImportRow[] = [];
    for (const r of lines) {
      const shelf = get(r, "Exclusive Shelf");
      const title = get(r, "Title");
      const status: Status | null = shelf === "read" ? "finished" : shelf === "currently-reading" ? "reading" : shelf === "did-not-finish" ? "dnf" : null;
      if (!title || !status) { skipped++; continue; }
      const authors = [get(r, "Author"), ...splitList(get(r, "Additional Authors"))].filter((a): a is string => !!a);
      const finished = isoDate(get(r, "Date Read")) ?? (status === "finished" ? isoDate(get(r, "Date Added")) : null);
      rows.push(row(
        { title, authors, isbn13: cleanIsbn(get(r, "ISBN13")), page_count: Number(get(r, "Number of Pages")) || null, pub_year: Number(get(r, "Original Publication Year") || get(r, "Year Published")) || null, tags: splitList(get(r, "Bookshelves")) },
        status,
        { finished_at: status === "finished" ? finished : null, rating: halfStars(get(r, "My Rating")), format: formatOf(get(r, "Binding")), source: Number(get(r, "Owned Copies")) > 0 ? "owned" : null, review: get(r, "My Review")?.replace(/<br\s*\/?>/gi, "\n") || null, is_reread: Number(get(r, "Read Count")) > 1 },
      ));
    }
    return { source: "Goodreads", rows, skipped };
  }

  if (col("Read Status") >= 0 && col("Title") >= 0) {
    // StoryGraph export
    let skipped = 0;
    const rows: ImportRow[] = [];
    for (const r of lines) {
      const state = get(r, "Read Status");
      const title = get(r, "Title");
      const status: Status | null = state === "read" ? "finished" : state === "currently-reading" ? "reading" : state === "did-not-finish" ? "dnf" : null;
      if (!title || !status) { skipped++; continue; }
      rows.push(row(
        { title, authors: splitList(get(r, "Authors")), isbn13: cleanIsbn(get(r, "ISBN/UID")), page_count: null, pub_year: null, tags: [...splitList(get(r, "Tags")), ...splitList(get(r, "Moods"))] },
        status,
        { finished_at: status === "finished" ? isoDate(get(r, "Last Date Read")) ?? isoDate(get(r, "Date Added")) : null, rating: halfStars(get(r, "Star Rating")), format: formatOf(get(r, "Format")), source: /yes/i.test(get(r, "Owned?") ?? "") ? "owned" : null, review: get(r, "Review") || null, is_reread: Number(get(r, "Read Count")) > 1 },
      ));
    }
    return { source: "StoryGraph", rows, skipped };
  }

  throw new Error("That doesn't look like a Goodreads or StoryGraph export. Use the CSV from \"Export library\" (Goodreads) or \"Export StoryGraph library\".");
}
