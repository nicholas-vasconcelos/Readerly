-- Readerly initial schema (applied to the "Readerly" Supabase project on 2026-12-07)
create extension if not exists citext with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  handle extensions.citext unique check (handle ~ '^[a-z0-9_-]{3,30}$'),
  is_public boolean not null default false,
  theme text not null default 'paper' check (theme in ('paper','lamplight')),
  cover_colour text not null default '#2F4A3A',
  genre_colours jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Each reader keeps their own copy of a book's metadata, so they can fix
-- missing genres or page counts without touching anyone else's journal.
create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  isbn13 text,
  ol_key text,
  title text not null check (char_length(title) between 1 and 500),
  authors text[] not null default '{}',
  page_count int check (page_count is null or page_count between 1 and 20000),
  pub_year int check (pub_year is null or pub_year between -3000 and 3000),
  cover_url text,
  genres text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index books_user_idx on public.books(user_id);
create unique index books_user_isbn_uidx on public.books(user_id, isbn13) where isbn13 is not null;

-- One row per read; a re-read is a new row.
create table public.reading_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  status text not null default 'finished' check (status in ('finished','reading','dnf')),
  started_at date,
  finished_at date,
  rating numeric(2,1) check (rating is null or (rating between 0.5 and 5 and (rating * 2) = floor(rating * 2))),
  format text check (format is null or format in ('paper','ebook','audio')),
  source text check (source is null or source in ('owned','library','borrowed','gift')),
  genre text,
  colour text check (colour is null or colour ~ '^#[0-9A-Fa-f]{6}$'),
  review text check (review is null or char_length(review) <= 10000),
  quote text check (quote is null or char_length(quote) <= 2000),
  current_page int check (current_page is null or current_page >= 0),
  is_reread boolean not null default false,
  shelf_position int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reading_entries_user_idx on public.reading_entries(user_id, finished_at desc);
create index reading_entries_book_idx on public.reading_entries(book_id);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  year int not null check (year between 1900 and 3000),
  name text not null default '',
  target_count int not null check (target_count between 1 and 1000),
  count_rereads boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, year)
);

create table public.goal_books (
  goal_id uuid not null references public.goals(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  position int not null default 0,
  primary key (goal_id, book_id)
);
create index goal_books_user_idx on public.goal_books(user_id);
create index goal_books_book_idx on public.goal_books(book_id);

create table public.spreads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Untitled spread',
  year int,
  month int check (month is null or month between 1 and 12),
  layout jsonb not null default '{"items":[]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index spreads_user_idx on public.spreads(user_id);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger entries_touch before update on public.reading_entries for each row execute function public.touch_updated_at();
create trigger spreads_touch before update on public.spreads for each row execute function public.touch_updated_at();

-- A profile row for every new account.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'));
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
revoke execute on function public.handle_new_user() from anon, authenticated, public;

-- Row-level security: every table is private to its owner.
alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.reading_entries enable row level security;
alter table public.goals enable row level security;
alter table public.goal_books enable row level security;
alter table public.spreads enable row level security;

create policy "profiles: owner read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: owner update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "books: owner all" on public.books for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "entries: owner all" on public.reading_entries for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "goals: owner all" on public.goals for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "goal_books: owner all" on public.goal_books for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "spreads: owner all" on public.spreads for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Public shelf: a read-only list with safe columns only (no reviews or quotes),
-- and only for readers who turned their shelf public.
create or replace function public.public_shelf(p_handle text)
returns table (
  display_name text, handle text, title text, authors text[], page_count int,
  cover_url text, genre text, colour text, rating numeric, finished_at date
)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.handle::text, b.title, b.authors, b.page_count,
         b.cover_url, e.genre, e.colour, e.rating, e.finished_at
  from public.profiles p
  left join public.reading_entries e on e.user_id = p.id and e.status = 'finished'
  left join public.books b on b.id = e.book_id
  where lower(p.handle::text) = lower(p_handle) and p.is_public
  order by e.finished_at nulls last, e.created_at;
$$;
revoke all on function public.public_shelf(text) from public;
grant execute on function public.public_shelf(text) to anon, authenticated;
