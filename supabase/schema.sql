-- CBEP OCR demo – dedicated tables (do not touch other project tables)
-- Run this in Supabase SQL Editor

create extension if not exists pg_trgm;

create type public.ocr_cbep_status as enum ('cbep', 'not_cbep', 'unknown');
create type public.ocr_user_role as enum ('admin', 'worker');

create table if not exists public.ocr_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role public.ocr_user_role not null default 'worker',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ocr_products (
  id uuid primary key default gen_random_uuid(),
  manufacturer text not null,
  model_number text not null,
  product_category text,
  cbep_status public.ocr_cbep_status not null default 'unknown',
  notes text,
  supporting_info text,
  photo_url text,
  document_url text,
  flagged_for_review boolean not null default false,
  created_by uuid references public.ocr_profiles(id),
  updated_by uuid references public.ocr_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ocr_products_model_unique unique (manufacturer, model_number)
);

create index if not exists ocr_products_model_number_idx
  on public.ocr_products (model_number);

create index if not exists ocr_products_model_trgm_idx
  on public.ocr_products using gin (model_number gin_trgm_ops);

create index if not exists ocr_products_manufacturer_idx
  on public.ocr_products (manufacturer);

create table if not exists public.ocr_search_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.ocr_profiles(id) on delete set null,
  query text not null,
  matched_product_id uuid references public.ocr_products(id) on delete set null,
  result_status text,
  source text default 'manual',
  created_at timestamptz not null default now()
);

create index if not exists ocr_search_history_user_idx
  on public.ocr_search_history (user_id, created_at desc);

-- Auto-create profile on signup
create or replace function public.ocr_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.ocr_profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data->>'role')::public.ocr_user_role, 'worker')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists ocr_on_auth_user_created on auth.users;
create trigger ocr_on_auth_user_created
  after insert on auth.users
  for each row execute function public.ocr_handle_new_user();

-- Helper: is current user admin?
create or replace function public.ocr_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.ocr_profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

alter table public.ocr_profiles enable row level security;
alter table public.ocr_products enable row level security;
alter table public.ocr_search_history enable row level security;

-- Profiles policies
drop policy if exists "ocr_profiles_select_own_or_admin" on public.ocr_profiles;
create policy "ocr_profiles_select_own_or_admin"
  on public.ocr_profiles for select
  using (auth.uid() = id or public.ocr_is_admin());

drop policy if exists "ocr_profiles_update_own" on public.ocr_profiles;
create policy "ocr_profiles_update_own"
  on public.ocr_profiles for update
  using (auth.uid() = id);

drop policy if exists "ocr_profiles_admin_all" on public.ocr_profiles;
create policy "ocr_profiles_admin_all"
  on public.ocr_profiles for all
  using (public.ocr_is_admin());

-- Products: authenticated read; admin write
drop policy if exists "ocr_products_select_auth" on public.ocr_products;
create policy "ocr_products_select_auth"
  on public.ocr_products for select
  to authenticated
  using (true);

drop policy if exists "ocr_products_admin_insert" on public.ocr_products;
create policy "ocr_products_admin_insert"
  on public.ocr_products for insert
  to authenticated
  with check (public.ocr_is_admin());

drop policy if exists "ocr_products_admin_update" on public.ocr_products;
create policy "ocr_products_admin_update"
  on public.ocr_products for update
  to authenticated
  using (public.ocr_is_admin());

drop policy if exists "ocr_products_admin_delete" on public.ocr_products;
create policy "ocr_products_admin_delete"
  on public.ocr_products for delete
  to authenticated
  using (public.ocr_is_admin());

-- Search history
drop policy if exists "ocr_history_select_own_or_admin" on public.ocr_search_history;
create policy "ocr_history_select_own_or_admin"
  on public.ocr_search_history for select
  to authenticated
  using (user_id = auth.uid() or public.ocr_is_admin());

drop policy if exists "ocr_history_insert_own" on public.ocr_search_history;
create policy "ocr_history_insert_own"
  on public.ocr_search_history for insert
  to authenticated
  with check (user_id = auth.uid());

-- Storage bucket for product photos/docs
insert into storage.buckets (id, name, public)
values ('ocr-product-files', 'ocr-product-files', true)
on conflict (id) do nothing;

drop policy if exists "ocr_storage_public_read" on storage.objects;
create policy "ocr_storage_public_read"
  on storage.objects for select
  using (bucket_id = 'ocr-product-files');

drop policy if exists "ocr_storage_admin_write" on storage.objects;
create policy "ocr_storage_admin_write"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'ocr-product-files' and public.ocr_is_admin());

drop policy if exists "ocr_storage_admin_update" on storage.objects;
create policy "ocr_storage_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'ocr-product-files' and public.ocr_is_admin());

drop policy if exists "ocr_storage_admin_delete" on storage.objects;
create policy "ocr_storage_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'ocr-product-files' and public.ocr_is_admin());

-- Seed sample products for demo
insert into public.ocr_products (manufacturer, model_number, product_category, cbep_status, notes, supporting_info)
values
  ('Apple', 'A2483', 'Smartphone', 'cbep', 'iPhone 13 Pro – battery embedded', 'Covered under SB 1215 CBEP rules'),
  ('Apple', 'A2894', 'Tablet', 'cbep', 'iPad Pro 12.9 – battery embedded', 'Covered Battery Embedded Product'),
  ('Samsung', 'SM-S911U', 'Smartphone', 'cbep', 'Galaxy S23 – sealed battery', 'CBEP – California battery recycling program'),
  ('Samsung', 'QE55Q80B', 'Television', 'not_cbep', 'QLED TV – no embedded portable battery', 'Not a Covered Battery Embedded Product'),
  ('Dell', 'Latitude 5540', 'Laptop', 'cbep', 'Removable battery pack still qualifies in many cases – verify policy', 'Flag if label is unclear'),
  ('Sony', 'WH-1000XM5', 'Headphones', 'cbep', 'Wireless headphones with embedded battery', 'CBEP'),
  ('Canon', 'PIXMA G6020', 'Printer', 'not_cbep', 'Inkjet printer – no CBEP battery', 'Not CBEP'),
  ('Generic', 'UNKNOWN-DEMO', 'Unknown', 'unknown', 'Placeholder for unknown lookup demo', 'Not yet classified')
on conflict (manufacturer, model_number) do nothing;
