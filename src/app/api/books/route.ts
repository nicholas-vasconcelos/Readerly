import type { NextRequest } from "next/server";

/**
 * A thin proxy to Google Books so the API key stays on the server.
 * Without GOOGLE_BOOKS_API_KEY it answers 501 and the browser asks Google directly.
 */
export async function GET(request: NextRequest) {
  const key = process.env.GOOGLE_BOOKS_API_KEY;
  if (!key) return Response.json({ error: "No Google Books key on the server." }, { status: 501 });

  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 300);
  if (!q) return Response.json({ items: [] });

  const params = new URLSearchParams({ q, maxResults: "12", printType: "books", key });
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`);
  if (!res.ok) return Response.json({ error: `Google Books ${res.status}` }, { status: 502 });
  const data = (await res.json()) as { items?: unknown[] };
  return Response.json({ items: data.items ?? [] }, {
    // Catalogue answers change slowly: let the CDN keep them for a day.
    headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
