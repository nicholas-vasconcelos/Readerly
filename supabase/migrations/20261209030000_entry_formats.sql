-- A read can be in several formats at once (paper and audio, say).
-- format stays as the first of them, so older clients and the public shelf keep working.
alter table public.reading_entries add column if not exists formats text[] not null default '{}';
alter table public.reading_entries add constraint reading_entries_formats_check
  check (formats <@ array['paper','ebook','audio']::text[]);
update public.reading_entries set formats = array[format] where format is not null and formats = '{}';
comment on column public.reading_entries.formats is 'Every format the book was read in. format keeps the first one for older clients.';
