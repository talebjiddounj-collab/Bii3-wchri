-- Bii3 w Chri: initial Supabase schema
-- Apply once in the Supabase SQL Editor. Never add secrets to this file.

begin;

create extension if not exists pgcrypto;

-- 1) Core tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  phone text,
  city text,
  avatar_url text,
  role text not null default 'customer'
    check (role in ('customer', 'store_admin', 'platform_admin')),
  account_status text not null default 'active'
    check (account_status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.seller_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  store_name text not null check (length(trim(store_name)) between 2 and 100),
  city text not null,
  description text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists seller_applications_one_pending_per_user
  on public.seller_applications(user_id) where status = 'pending';

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete restrict,
  name text not null,
  city text not null,
  description text not null default '',
  logo_url text,
  status text not null default 'active'
    check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null unique,
  name_en text,
  slug text not null unique,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  title text not null check (length(trim(title)) between 2 and 180),
  description text not null default '',
  price_mru numeric(14,2) not null check (price_mru >= 0),
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  condition text not null default 'new'
    check (condition in ('new', 'used', 'refurbished')),
  city text not null,
  image_urls text[] not null default '{}',
  status text not null default 'draft'
    check (status in ('draft', 'active', 'hidden', 'removed')),
  views_count integer not null default 0 check (views_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_store_status_idx on public.products(store_id, status);
create index if not exists products_category_idx on public.products(category_id);
create index if not exists products_created_idx on public.products(created_at desc);

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipient_name text not null,
  phone text not null,
  city text not null,
  details text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  store_id uuid not null references public.stores(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'preparing', 'shipped', 'completed', 'cancelled')),
  total_mru numeric(14,2) not null default 0 check (total_mru >= 0),
  delivery_address jsonb,
  buyer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_buyer_created_idx on public.orders(buyer_id, created_at desc);
create index if not exists orders_store_status_idx on public.orders(store_id, status, created_at desc);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_title text not null,
  unit_price_mru numeric(14,2) not null check (unit_price_mru >= 0),
  quantity integer not null check (quantity > 0),
  line_total_mru numeric(14,2) not null check (line_total_mru >= 0),
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_idx on public.order_items(order_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null default '',
  kind text not null default 'general',
  related_order_id uuid references public.orders(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);

-- 2) Profile creation: every new account starts as a customer.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 3) Trusted role helper used by RLS policies.
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'platform_admin'
      and p.account_status = 'active'
  );
$$;

-- 4) Seller approval is the only client-callable route that promotes a seller.
create or replace function public.approve_seller_application(p_application_id uuid, p_approve boolean, p_admin_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.seller_applications%rowtype;
  v_store_id uuid;
begin
  if not public.is_platform_admin() then
    raise exception 'Not authorized';
  end if;

  select * into v_app
  from public.seller_applications
  where id = p_application_id
  for update;

  if not found or v_app.status <> 'pending' then
    raise exception 'Application not found or already reviewed';
  end if;

  update public.seller_applications
  set status = case when p_approve then 'approved' else 'rejected' end,
      admin_note = p_admin_note,
      reviewed_by = (select auth.uid()),
      reviewed_at = now()
  where id = p_application_id;

  if p_approve then
    update public.profiles set role = 'store_admin', updated_at = now()
    where id = v_app.user_id and role = 'customer';

    insert into public.stores(owner_id, name, city, description)
    values (v_app.user_id, v_app.store_name, v_app.city, v_app.description)
    on conflict (owner_id) do update
      set name = excluded.name, city = excluded.city, description = excluded.description
    returning id into v_store_id;
  end if;

  return v_store_id;
end;
$$;

-- 5) Place an order atomically. A buyer can order from one store per order.
create or replace function public.place_order(
  p_store_id uuid,
  p_items jsonb,
  p_address_id uuid default null,
  p_buyer_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_buyer_id uuid := (select auth.uid());
  v_order_id uuid;
  v_address jsonb;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_total numeric(14,2) := 0;
begin
  if v_buyer_id is null then raise exception 'Authentication required'; end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Invalid order items';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = v_buyer_id and role = 'customer' and account_status = 'active'
  ) then
    raise exception 'Active customer account required';
  end if;

  if not exists (select 1 from public.stores where id = p_store_id and status = 'active') then
    raise exception 'Store is unavailable';
  end if;

  if p_address_id is not null then
    select jsonb_build_object(
      'recipient_name', recipient_name, 'phone', phone,
      'city', city, 'details', details
    ) into v_address
    from public.addresses
    where id = p_address_id and user_id = v_buyer_id;
    if v_address is null then raise exception 'Address not found'; end if;
  end if;

  insert into public.orders(buyer_id, store_id, delivery_address, buyer_note)
  values (v_buyer_id, p_store_id, v_address, p_buyer_note)
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty < 1 or v_qty > 100 then raise exception 'Invalid quantity'; end if;

    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid
      and store_id = p_store_id
      and status = 'active'
    for update;

    if not found then raise exception 'A product is unavailable'; end if;
    if v_product.stock_quantity is not null and v_product.stock_quantity < v_qty then
      raise exception 'Insufficient stock for %', v_product.title;
    end if;

    insert into public.order_items(order_id, product_id, product_title, unit_price_mru, quantity, line_total_mru)
    values (v_order_id, v_product.id, v_product.title, v_product.price_mru, v_qty, v_product.price_mru * v_qty);

    if v_product.stock_quantity is not null then
      update public.products set stock_quantity = stock_quantity - v_qty, updated_at = now()
      where id = v_product.id;
    end if;

    v_total := v_total + (v_product.price_mru * v_qty);
  end loop;

  update public.orders set total_mru = v_total where id = v_order_id;
  insert into public.notifications(user_id, title, body, kind, related_order_id)
  select owner_id, 'طلب جديد', 'لديك طلب شراء جديد في متجرك.', 'new_order', v_order_id
  from public.stores where id = p_store_id;

  return v_order_id;
end;
$$;

-- 6) Enable row-level security everywhere.
alter table public.profiles enable row level security;
alter table public.seller_applications enable row level security;
alter table public.stores enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.notifications enable row level security;

-- 7) Policies
drop policy if exists "profiles_read_self_or_admin" on public.profiles;
create policy "profiles_read_self_or_admin" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or public.is_platform_admin());

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin" on public.profiles
for update to authenticated
using (id = (select auth.uid()) or public.is_platform_admin())
with check (id = (select auth.uid()) or public.is_platform_admin());

drop policy if exists "seller_apps_read_own_or_admin" on public.seller_applications;
create policy "seller_apps_read_own_or_admin" on public.seller_applications
for select to authenticated
using (user_id = (select auth.uid()) or public.is_platform_admin());

drop policy if exists "seller_apps_submit_own" on public.seller_applications;
create policy "seller_apps_submit_own" on public.seller_applications
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'customer' and p.account_status = 'active')
);

drop policy if exists "seller_apps_admin_update" on public.seller_applications;
create policy "seller_apps_admin_update" on public.seller_applications
for update to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

drop policy if exists "stores_read_active_or_owner_or_admin" on public.stores;
create policy "stores_read_active_or_owner_or_admin" on public.stores
for select to anon, authenticated
using (
  status = 'active'
  or owner_id = (select auth.uid())
  or public.is_platform_admin()
);

drop policy if exists "stores_admin_update" on public.stores;
create policy "stores_admin_update" on public.stores
for update to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

drop policy if exists "categories_read_active" on public.categories;
create policy "categories_read_active" on public.categories
for select to anon, authenticated
using (is_active or public.is_platform_admin());

drop policy if exists "categories_admin_manage" on public.categories;
create policy "categories_admin_manage" on public.categories
for all to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

drop policy if exists "products_read_active_or_owner_or_admin" on public.products;
create policy "products_read_active_or_owner_or_admin" on public.products
for select to anon, authenticated
using (
  (status = 'active' and exists (select 1 from public.stores s where s.id = store_id and s.status = 'active'))
  or exists (select 1 from public.stores s where s.id = store_id and s.owner_id = (select auth.uid()))
  or public.is_platform_admin()
);

drop policy if exists "products_store_owner_insert" on public.products;
create policy "products_store_owner_insert" on public.products
for insert to authenticated
with check (
  exists (
    select 1 from public.stores s
    join public.profiles p on p.id = s.owner_id
    where s.id = store_id and s.owner_id = (select auth.uid())
      and s.status = 'active' and p.role = 'store_admin' and p.account_status = 'active'
  )
);

drop policy if exists "products_store_owner_update" on public.products;
create policy "products_store_owner_update" on public.products
for update to authenticated
using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = (select auth.uid())))
with check (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = (select auth.uid())));

drop policy if exists "products_store_owner_delete" on public.products;
create policy "products_store_owner_delete" on public.products
for delete to authenticated
using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = (select auth.uid())));

drop policy if exists "products_admin_manage" on public.products;
create policy "products_admin_manage" on public.products
for all to authenticated
using (public.is_platform_admin())
with check (public.is_platform_admin());

drop policy if exists "addresses_own_all" on public.addresses;
create policy "addresses_own_all" on public.addresses
for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "orders_read_buyer_store_owner_or_admin" on public.orders;
create policy "orders_read_buyer_store_owner_or_admin" on public.orders
for select to authenticated
using (
  buyer_id = (select auth.uid())
  or exists (select 1 from public.stores s where s.id = store_id and s.owner_id = (select auth.uid()))
  or public.is_platform_admin()
);

drop policy if exists "orders_store_owner_update" on public.orders;
create policy "orders_store_owner_update" on public.orders
for update to authenticated
using (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = (select auth.uid())) or public.is_platform_admin())
with check (exists (select 1 from public.stores s where s.id = store_id and s.owner_id = (select auth.uid())) or public.is_platform_admin());

drop policy if exists "order_items_read_related_order" on public.order_items;
create policy "order_items_read_related_order" on public.order_items
for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and (
      o.buyer_id = (select auth.uid())
      or exists (select 1 from public.stores s where s.id = o.store_id and s.owner_id = (select auth.uid()))
      or public.is_platform_admin()
    )
  )
);

drop policy if exists "notifications_read_own_or_admin" on public.notifications;
create policy "notifications_read_own_or_admin" on public.notifications
for select to authenticated
using (user_id = (select auth.uid()) or public.is_platform_admin());

-- 8) Least-privilege grants. No client can assign roles or create orders directly.
revoke all on public.profiles, public.seller_applications, public.stores, public.categories,
  public.products, public.addresses, public.orders, public.order_items, public.notifications
from anon, authenticated;

grant select on public.stores, public.categories, public.products to anon, authenticated;
grant select on public.profiles, public.seller_applications, public.orders,
  public.order_items, public.notifications to authenticated;

grant update (display_name, phone, city, avatar_url) on public.profiles to authenticated;
grant insert (user_id, store_name, city, description) on public.seller_applications to authenticated;
grant update (status, admin_note, reviewed_by, reviewed_at) on public.seller_applications to authenticated;
grant insert, update, delete on public.products to authenticated;
grant insert, select, update, delete on public.addresses to authenticated;
grant update (status) on public.orders to authenticated;
grant update (status) on public.stores to authenticated;
grant all on public.categories to authenticated;

grant usage on schema public to anon, authenticated;
revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.approve_seller_application(uuid, boolean, text) from public, anon;
revoke all on function public.place_order(uuid, jsonb, uuid, text) from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.approve_seller_application(uuid, boolean, text) to authenticated;
grant execute on function public.place_order(uuid, jsonb, uuid, text) to authenticated;

-- Seed categories used by the first marketplace release.
insert into public.categories(name_ar, name_en, slug, sort_order) values
  ('هواتف وإلكترونيات', 'Phones & Electronics', 'phones-electronics', 1),
  ('ملابس رجالية', 'Men Clothing', 'men-clothing', 2),
  ('ملابس نسائية', 'Women Clothing', 'women-clothing', 3),
  ('ملابس الأطفال', 'Kids Clothing', 'kids-clothing', 4),
  ('سيارات وقطع غيار', 'Cars & Parts', 'cars-parts', 5),
  ('عقارات ومنازل وأراضٍ', 'Real Estate', 'real-estate', 6),
  ('مواد غذائية', 'Food', 'food', 7),
  ('أثاث ومنازل', 'Furniture & Home', 'furniture-home', 8),
  ('أجهزة كهربائية', 'Home Appliances', 'home-appliances', 9),
  ('مستلزمات الأطفال', 'Baby Supplies', 'baby-supplies', 10),
  ('خدمات', 'Services', 'services', 11),
  ('منتجات متنوعة', 'Other Products', 'other-products', 12)
on conflict (slug) do nothing;

commit;
