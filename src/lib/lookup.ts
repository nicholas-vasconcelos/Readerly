/**
 * Book lookup: Google Books and Open Library, asked together and merged.
 * Google Books usually has the better cover and page count; Open Library has richer subjects
 * (good for guessing a genre) and fills the gaps Google leaves.
 *
 * Google Books goes through /api/books when the app has a GOOGLE_BOOKS_API_KEY (kept on the
 * server); without one the browser asks Google directly, which shares a small anonymous quota.
 */

export type Found = {
  key: string;
  title: string;
  authors: string[];
  isbn13: string | null;
  ol_key: string | null;
  page_count: number | null;
  pub_year: number | null;
  cover_url: string | null;
  genres: string[];
  guessedGenre: string | null;
};

/** What the reader typed: a title and an author, or one free-text line (which may be an ISBN). */
export type BookQuery = { title?: string; author?: string; text?: string };

const GENRE_HINTS: [string, RegExp][] = [
  ["historical fiction", /histor/i],
  ["sci-fi", /science fiction|sci-fi|dystop|space|time travel/i],
  ["fantasy", /fantasy|magic|dragons|fairy/i],
  ["thriller", /thriller|suspense|crime/i],
  ["mystery", /mystery|detective|whodunit/i],
  ["romance", /romance|love stor/i],
  ["non-fiction", /biograph|memoir|history$|essays|self-help|nonfiction|non-fiction|science$/i],
  ["literary", /literary|classic|fiction/i],
];

export function guessGenre(subjects: string[]): string | null {
  for (const [genre, re] of GENRE_HINTS) if (subjects.some((s) => re.test(s))) return genre;
  return null;
}

function isbn13Of(list: string[] | undefined): string | null {
  return list?.find((i) => /^97[89]\d{10}$/.test(i)) ?? null;
}

/** An ISBN-10 or ISBN-13 typed with or without dashes, or null. */
function asIsbn(s: string | undefined): string | null {
  const digits = (s ?? "").replace(/[-\s]/g, "");
  return /^(\d{9}[\dXx]|\d{13})$/.test(digits) ? digits.toUpperCase() : null;
}

function clean(q: BookQuery): { title: string; author: string; isbn: string | null; text: string } {
  const title = (q.title ?? "").trim();
  const author = (q.author ?? "").trim();
  const text = (q.text ?? "").trim();
  return { title, author, isbn: asIsbn(text || title), text };
}

/** Folds case, accents and punctuation so "The Hobbit: or There and Back Again" ≈ "the hobbit". */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[:(].*$/, "").replace(/\s+a novel\s*$/, "").replace(/&/g, "and").replace(/[^a-z0-9 ]+/g, " ").replace(/^(the|a|an) /, "").replace(/\s+/g, " ").trim();
}
const surname = (a: string | undefined) => fold(a ?? "").split(" ").pop() ?? "";

/* ---------------- Open Library ---------------- */

type OLDoc = {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  number_of_pages_median?: number;
  isbn?: string[];
  cover_i?: number;
  subject?: string[];
};

async function openLibrary(q: BookQuery, signal?: AbortSignal): Promise<Found[]> {
  const { title, author, isbn, text } = clean(q);
  const params = new URLSearchParams();
  if (isbn) params.set("isbn", isbn);
  else if (text) params.set("q", text);
  else {
    if (title) params.set("title", title);
    if (author) params.set("author", author);
  }
  params.set("fields", "key,title,author_name,first_publish_year,number_of_pages_median,isbn,cover_i,subject");
  params.set("limit", "8");
  const res = await fetch(`https://openlibrary.org/search.json?${params}`, { signal });
  if (!res.ok) throw new Error(`Open Library ${res.status}`);
  const data = (await res.json()) as { docs: OLDoc[] };
  return data.docs.map((d) => {
    const subjects = (d.subject ?? []).slice(0, 30);
    return {
      key: d.key,
      title: d.title,
      authors: d.author_name?.slice(0, 3) ?? [],
      isbn13: isbn13Of(d.isbn),
      ol_key: d.key,
      page_count: d.number_of_pages_median ?? null,
      pub_year: d.first_publish_year ?? null,
      cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : null,
      genres: subjects.slice(0, 6),
      guessedGenre: guessGenre(subjects),
    };
  });
}

/* ---------------- Google Books ---------------- */

type ImageLinks = { smallThumbnail?: string; thumbnail?: string; small?: string; medium?: string; large?: string; extraLarge?: string };
type GVolume = {
  id: string;
  volumeInfo: {
    title: string;
    subtitle?: string;
    authors?: string[];
    publishedDate?: string;
    pageCount?: number;
    categories?: string[];
    industryIdentifiers?: { type: string; identifier: string }[];
    imageLinks?: ImageLinks;
  };
};

/** The sharpest cover Google offers. Search results usually only carry a thumbnail, so ask its image server for a wider one. */
function googleCover(links: ImageLinks | undefined): string | null {
  const big = links?.extraLarge ?? links?.large ?? links?.medium ?? links?.small;
  const url = big ?? links?.thumbnail ?? links?.smallThumbnail;
  if (!url) return null;
  let out = url.replace(/^http:/, "https:").replace(/&edge=curl/, "");
  if (!big) out = out.replace(/&zoom=\d/, "&zoom=1") + (out.includes("fife=") ? "" : "&fife=w600");
  return out;
}

function googleQuery(q: BookQuery): string {
  const { title, author, isbn, text } = clean(q);
  if (isbn) return `isbn:${isbn}`;
  if (text) return text;
  const quote = (s: string) => (s.includes(" ") ? `"${s.replace(/"/g, "")}"` : s);
  return [title && `intitle:${quote(title)}`, author && `inauthor:${quote(author)}`].filter(Boolean).join(" ");
}

/** null until we know whether the app's own Google Books proxy has a key. */
let proxyWorks: boolean | null = null;

async function googleJson(query: string, signal?: AbortSignal): Promise<{ items?: GVolume[] }> {
  const params = new URLSearchParams({ q: query, maxResults: "12", printType: "books" });
  if (proxyWorks !== false) {
    try {
      const res = await fetch(`/api/books?${params}`, { signal });
      if (res.ok) { proxyWorks = true; return await res.json(); }
      if (res.status === 501) proxyWorks = false; // no key on the server: ask Google from the browser
      else throw new Error(`Google Books ${res.status}`);
    } catch (e) {
      if ((e as Error).name === "AbortError" || proxyWorks) throw e;
      proxyWorks = false;
    }
  }
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`, { signal });
  if (!res.ok) throw new Error(`Google Books ${res.status}`);
  return res.json();
}

async function googleBooks(q: BookQuery, signal?: AbortSignal): Promise<Found[]> {
  const query = googleQuery(q);
  if (!query) return [];
  const data = await googleJson(query, signal);
  return (data.items ?? []).map(({ id, volumeInfo: v }) => {
    const cats = v.categories ?? [];
    const isbn13 = v.industryIdentifiers?.find((i) => i.type === "ISBN_13")?.identifier ?? null;
    return {
      key: `gb:${id}`,
      title: v.title,
      authors: v.authors?.slice(0, 3) ?? [],
      isbn13,
      ol_key: null,
      page_count: v.pageCount || null,
      pub_year: v.publishedDate ? parseInt(v.publishedDate.slice(0, 4), 10) || null : null,
      // No scan at Google: Open Library may have one for the same ISBN (a 404 there shows the drawn cover).
      cover_url: googleCover(v.imageLinks) ?? (isbn13 ? `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false` : null),
      genres: cats,
      guessedGenre: guessGenre(cats),
    };
  });
}

/* ---------------- Together ---------------- */

const workKey = (f: Found) => `${fold(f.title)}|${surname(f.authors[0])}`;

/** Folds editions of the same work into one result, keeping the first one's details and filling its gaps from the others. */
function merge(lists: Found[][]): Found[] {
  const byWork = new Map<string, Found>();
  for (const list of lists) {
    for (const f of list) {
      const k = workKey(f);
      const have = byWork.get(k);
      if (!have) { byWork.set(k, { ...f }); continue; }
      have.cover_url ??= f.cover_url;
      have.page_count ??= f.page_count;
      have.pub_year = have.pub_year && f.pub_year ? Math.min(have.pub_year, f.pub_year) : have.pub_year ?? f.pub_year;
      have.isbn13 ??= f.isbn13;
      have.ol_key ??= f.ol_key;
      if (!have.authors.length) have.authors = f.authors;
      const subjects = [...f.genres, ...have.genres];
      have.genres = [...new Set(subjects)].slice(0, 6);
      have.guessedGenre = guessGenre(f.ol_key ? f.genres : []) ?? have.guessedGenre ?? f.guessedGenre;
    }
  }
  return [...byWork.values()];
}

/** How well a result fits what was typed: higher is better, 0 means not the same book. */
function score(f: Found, title: string, author: string): number {
  let s = 0;
  if (title) {
    const want = fold(title), got = fold(f.title);
    if (got === want) s += 4;
    else if (got.startsWith(want) || want.startsWith(got)) s += 2;
    else if (got.includes(want)) s += 1;
    else return 0;
  }
  if (author) {
    const want = surname(author);
    if (f.authors.some((a) => surname(a) === want)) s += 3;
    else if (f.authors.some((a) => fold(a).includes(want))) s += 1;
    else if (f.authors.length) return 0;
  }
  if (f.cover_url) s += 1;
  if (f.page_count) s += 0.5;
  return s;
}

/**
 * Searches both catalogues at once. Fails only if both fail.
 * A plain string is treated as free text (title, author or ISBN in one box).
 */
export async function searchBooks(query: string | BookQuery, signal?: AbortSignal): Promise<Found[]> {
  const q = typeof query === "string" ? { text: query } : query;
  const { title, author, isbn, text } = clean(q);
  if (!isbn && (text || title).length < 2 && author.length < 2) return [];
  const [google, ol] = await Promise.allSettled([googleBooks(q, signal), openLibrary(q, signal)]);
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  if (google.status === "rejected" && ol.status === "rejected") throw google.reason;
  const found = merge([google.status === "fulfilled" ? google.value : [], ol.status === "fulfilled" ? ol.value : []]);
  if (isbn || text) return found;
  // Best fits first; keep the catalogue order among equals.
  return found.map((f, i) => ({ f, i, s: score(f, title, author) }))
    .sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.f);
}

/** The single best match for a title and author, or null when nothing fits closely enough. */
export async function bestMatch(title: string, author: string, signal?: AbortSignal): Promise<Found | null> {
  if (fold(title).length < 2) return null;
  const found = await searchBooks({ title, author }, signal);
  const top = found[0];
  return top && score(top, title, author) >= (author ? 6 : 4) ? top : null;
}
