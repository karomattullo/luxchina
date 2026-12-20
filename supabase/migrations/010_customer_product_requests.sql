-- Customer-submitted product requests (TEST rollout)
create table if not exists public.customer_product_requests (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 120),
  phone text not null check (char_length(trim(phone)) between 5 and 40),
  product_url text,
  image_path text,
  details text,
  status text not null default 'new' check (status in ('new','contacted','closed')),
  created_at timestamptz not null default now(),
  constraint customer_product_requests_has_reference check (
    nullif(trim(coalesce(product_url, '')), '') is not null or
    nullif(trim(coalesce(image_path, '')), '') is not null
  ),
  constraint customer_product_requests_url_length check (product_url is null or char_length(product_url) <= 2048),
  constraint customer_product_requests_details_length check (details is null or char_length(details) <= 2000)
);

alter table public.customer_product_requests enable row level security;
revoke all on public.customer_product_requests from public;
grant insert on public.customer_product_requests to anon, authenticated;
grant select, update on public.customer_product_requests to authenticated;

drop policy if exists "customer requests public insert" on public.customer_product_requests;
create policy "customer requests public insert"
on public.customer_product_requests for insert to anon, authenticated
with check (
  char_length(trim(customer_name)) between 2 and 120
  and char_length(trim(phone)) between 5 and 40
  and (nullif(trim(coalesce(product_url, '')), '') is not null
       or nullif(trim(coalesce(image_path, '')), '') is not null)
);

drop policy if exists "customer requests admin read" on public.customer_product_requests;
create policy "customer requests admin read"
on public.customer_product_requests for select to authenticated
using (public.is_admin());

drop policy if exists "customer requests admin update" on public.customer_product_requests;
create policy "customer requests admin update"
on public.customer_product_requests for update to authenticated
using (public.is_admin())
with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-product-requests', 'customer-product-requests', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "customer request image upload" on storage.objects;
create policy "customer request image upload"
on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'customer-product-requests'
  and (storage.foldername(name))[1] = 'incoming'
  and lower(storage.extension(name)) in ('jpg','jpeg','png','webp')
);

drop policy if exists "customer request image admin read" on storage.objects;
create policy "customer request image admin read"
on storage.objects for select to authenticated
using (bucket_id = 'customer-product-requests' and public.is_admin());

drop policy if exists "customer request image admin delete" on storage.objects;
create policy "customer request image admin delete"
on storage.objects for delete to authenticated
using (bucket_id = 'customer-product-requests' and public.is_admin());
