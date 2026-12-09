-- A short blurb shown on a book's page, looked up from Open Library or Google Books.
-- An empty string means it was looked up and there was none, so it isn't asked for again.
alter table public.books add column if not exists description text;
comment on column public.books.description is 'A short blurb from Open Library or Google Books. Empty string means looked up and none found.';
