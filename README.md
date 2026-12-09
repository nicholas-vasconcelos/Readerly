# Readerly

A reading journal that fills itself in. Log a finished book once and the journal updates every page: the reading log, the bookshelf, the yearly goal, the trackers and Book Tetris.

The whole app looks and behaves like one clothbound journal open on a desk: coloured section tabs on the book's edge, a red ribbon, dotted paper, hand-lettered headings, and a dark "lamplight" mode.

## Stack

- [Next.js](https://nextjs.org) (App Router, TypeScript), deployed on Vercel
- [Supabase](https://supabase.com) for auth (email magic link, Google) and Postgres, with row-level security on every table
- Google Books and Open Library, searched together, for covers and book details. Search by title and author; books written in by hand are looked up as you type, and Settings → Import books and covers can find covers for books that have none. Google Books goes through `/api/books` with `GOOGLE_BOOKS_API_KEY` when it is set (recommended: the keyless quota is shared and often used up); Open Library needs no key.
- Fonts: Caveat (handwriting), EB Garamond (body), IBM Plex Mono (stats)

## Running locally

```bash
cp .env.example .env.local   # fill in your Supabase URL and publishable key
npm install
npm run dev
```

Open http://localhost:3000. In development, http://localhost:3000/journal?demo opens a sample journal without signing in (nothing is saved), and http://localhost:3000/shelf/demo shows a sample public shelf.

### Supabase setup

1. Apply `supabase/migrations/*.sql` to your project (SQL editor or `supabase db push`).
2. In **Authentication > URL Configuration**, set the Site URL to your deployed address and add `http://localhost:3000/**` and your Vercel preview URLs to the redirect allow list, so magic links land back on `/journal`.
3. To use "Continue with Google", enable the Google provider in **Authentication > Providers**.

## What's in the journal

- **Contents, Reading log, book pages**: every read in one scrolling ledger, with rating, format, review and dates. A book page shows a short description from Open Library or Google Books, and its title and author link to Goodreads.
- **Bookshelf**: this year's spines, sorted by genre, rating, format or month.
- **Yearly goal**: a thermometer, a stack of books and a "Next up" list.
- **Stats**: the year on sticky notes (books, pages, average rating), books per month, a genre ring, ratings, formats (a read can be paper, ebook and audio at once), where books came from, pages each month, and every book as a spine by length.
- **Book Tetris**: each book drops in as a piece shaped by its genre.
- **Sharing**: "share" on the desk turns the open pages into a square picture, a story picture (the pages stacked) or an A4 print, with an optional caption. The picture is made in the browser.
- **Inside back cover (settings)**: paper (dots, lined, plain, kraft), cover cloth colour, the colour keys, Goodreads or StoryGraph CSV import, account and data download, and the public shelf switch.
- **Public shelf**: with the switch on, `/shelf/<handle>` shows a read-only card and this year's spines. It is not indexed by search engines.

Page turns are animated as leaves turning over; with "reduce motion" on they become a quick fade.

## Project layout

```
src/app/                 routes: / (cover), /journal (the book), /shelf/[handle] (public shelf)
src/components/book/     the book shell: spreads, tabs, pen, mobile single-page view
src/components/pages/    one file per page of the journal
src/components/journal/  sign-in gate, navigation, keyboard shortcuts
src/lib/                 design tokens, Supabase client, data store, book lookup, CSV import
supabase/migrations/     database schema and policies
```

## Keyboard

- `N` opens Quick add ("I finished a book")
- `←` / `→` turn the page
- `Esc` closes the Quick add card
