-- The paper the journal is printed on, chosen on the inside back cover.
alter table public.profiles
  add column if not exists paper text not null default 'dots'
  check (paper in ('dots', 'lined', 'plain', 'kraft'));
