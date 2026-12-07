# Readerly

A reading journal that fills itself in. Log a finished book once and the journal updates every page: the reading log, the bookshelf, the yearly goal, the trackers and Book Tetris.

The whole app looks and behaves like one clothbound journal open on a desk: coloured section tabs on the book's edge, a red ribbon, dotted paper, hand-lettered headings, and a dark "lamplight" mode.

## Stack

- [Next.js](https://nextjs.org) (App Router, TypeScript), deployed on Vercel
- [Supabase](https://supabase.com) for auth (email magic link, Google) and Postgres, with row-level security on every table
- Open Library, with Google Books as a fallback, for book search (called from the browser, no key needed)
- Fonts: Caveat (handwriting), EB Garamond (body), IBM Plex Mono (stats)

## Running locally

```bash
cp .env.example .env.local   # fill in your Supabase URL and publishable key
npm install
npm run dev
```

Open http://localhost:3000. In development, http://localhost:3000/journal?demo opens a sample journal without signing in (nothing is saved).

### Supabase setup

1. Apply `supabase/migrations/*.sql` to your project (SQL editor or `supabase db push`).
2. In **Authentication > URL Configuration**, set the Site URL to your deployed address and add `http://localhost:3000/**` and your Vercel preview URLs to the redirect allow list, so magic links land back on `/journal`.
3. To use "Continue with Google", enable the Google provider in **Authentication > Providers**.

## Project layout

```
src/app/                 routes: / (cover), /journal (the book)
src/components/book/     the book shell: spreads, tabs, pen, mobile single-page view
src/components/pages/    one file per page of the journal
src/components/journal/  sign-in gate, navigation, keyboard shortcuts
src/lib/                 design tokens, Supabase client, data store, book lookup
supabase/migrations/     database schema and policies
```

## Keyboard

- `N` opens Quick add ("I finished a book")
- `←` / `→` turn the page
- `Esc` closes the Quick add card
