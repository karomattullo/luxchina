-- LUXCHINA homepage banners: public active read, admin-managed content.
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  title_tj text not null default '',
  title_ru text not null default '',
  subtitle_tj text not null default '',
  subtitle_ru text not null default '',
  image_url text not null,
  link_url text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint banners_title_present check (length(btrim(title_tj)) > 0 and length(btrim(title_ru)) > 0),
  constraint banners_image_present check (length(btrim(image_url)) > 0)
);

create index if not exists banners_active_order_idx
  on public.banners (is_active, sort_order, created_at desc);

drop trigger if exists banners_updated on public.banners;
create trigger banners_updated before update on public.banners
  for each row execute function public.set_updated_at();

alter table public.banners enable row level security;

drop policy if exists banners_public_read on public.banners;
create policy banners_public_read on public.banners
  for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists banners_admin_write on public.banners;
create policy banners_admin_write on public.banners
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.banners to anon, authenticated;
grant insert, update, delete on public.banners to authenticated;
revoke all on public.banners from anon;
grant select on public.banners to anon;
