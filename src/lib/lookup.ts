/**
 * Book lookup: Open Library first, Google Books as a fallback.
 * Both allow browser requests without a key, so no server is needed.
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

async function openLibrary(query: string, signal?: AbortSignal): Promise<Found[]> {
  const isbn = query.replace(/[-\s]/g, "");
  const param = /^\d{10}(\d{3})?$/.test(isbn) ? `isbn=${isbn}` : `q=${encodeURIComponent(query)}`;
  const fields = "key,title,author_name,first_publish_year,number_of_pages_median,isbn,cover_i,subject";
  const res = await fetch(`https://openlibrary.org/search.json?${param}&fields=${fields}&limit=8`, { signal });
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
      cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
      genres: subjects.slice(0, 6),
      guessedGenre: guessGenre(subjects),
    };
  });
}

type GVolume = {
  id: string;
  volumeInfo: {
    title: string;
    authors?: string[];
    publishedDate?: string;
    pageCount?: number;
    categories?: string[];
    industryIdentifiers?: { type: string; identifier: string }[];
    imageLinks?: { thumbnail?: string };
  };
};

async function googleBooks(query: string, signal?: AbortSignal): Promise<Found[]> {
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=8`, { signal });
  if (!res.ok) throw new Error(`Google Books ${res.status}`);
  const data = (await res.json()) as { items?: GVolume[] };
  return (data.items ?? []).map(({ id, volumeInfo: v }) => {
    const cats = v.categories ?? [];
    return {
      key: `gb:${id}`,
      title: v.title,
      authors: v.authors?.slice(0, 3) ?? [],
      isbn13: v.industryIdentifiers?.find((i) => i.type === "ISBN_13")?.identifier ?? null,
      ol_key: null,
      page_count: v.pageCount ?? null,
      pub_year: v.publishedDate ? parseInt(v.publishedDate.slice(0, 4), 10) || null : null,
      cover_url: v.imageLinks?.thumbnail?.replace("http://", "https://") ?? null,
      genres: cats,
      guessedGenre: guessGenre(cats),
    };
  });
}

export async function searchBooks(query: string, signal?: AbortSignal): Promise<Found[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const found = await openLibrary(q, signal);
    if (found.length) return found;
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
  }
  return googleBooks(q, signal);
}
