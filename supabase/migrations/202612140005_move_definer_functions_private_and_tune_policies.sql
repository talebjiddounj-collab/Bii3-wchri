-- Internal privileged helpers live in an unexposed schema.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.is_platform_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'platform_admin'
      and p.account_status = 'active'
  );
$$;
revoke all on function private.is_platform_admin() from public;
grant execute on function private.is_platform_admin() to anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_platform_admin(); $$;
revoke all on function public.is_platform_admin() from public;
grant execute on function public.is_platform_admin() to anon, authenticated;

create or replace function private.approve_seller_application(
  p_application_id uuid, p_approve boolean, p_admin_note text default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_app public.seller_applications%rowtype;
  v_store_id uuid;
  v_profile_rows integer;
begin
  if not private.is_platform_admin() then raise exception 'Not authorized'; end if;
  select * into v_app from public.seller_applications
  where id = p_application_id for update;
  if not found or v_app.status <> 'pending' then
    raise exception 'Application not found or already reviewed';
  end if;
  if p_approve then
    update public.profiles set role = 'store_admin', updated_at = now()
    where id = v_app.user_id and role = 'customer' and account_status = 'active';
    get diagnostics v_profile_rows = row_count;
    if v_profile_rows <> 1 then
      raise exception 'Applicant account is not eligible for seller approval';
    end if;
    insert into public.stores(owner_id, name, city, description)
    values (v_app.user_id, v_app.store_name, v_app.city, v_app.description)
    on conflict (owner_id) do update
      set name = excluded.name, city = excluded.city, description = excluded.description
    returning id into v_store_id;
  end if;
  update public.seller_applications
  set status = case when p_approve then 'approved' else 'rejected' end,
      admin_note = p_admin_note, reviewed_by = (select auth.uid()), reviewed_at = now()
  where id = p_application_id;
  return v_store_id;
end;
$$;
revoke all on function private.approve_seller_application(uuid,boolean,text) from public, anon;
grant execute on function private.approve_seller_application(uuid,boolean,text) to authenticated;

create or replace function public.approve_seller_application(
  p_application_id uuid, p_approve boolean, p_admin_note text default null
)
returns uuid language sql volatile security invoker set search_path = ''
as $$ select private.approve_seller_application(p_application_id,p_approve,p_admin_note); $$;
revoke all on function public.approve_seller_application(uuid,boolean,text) from public, anon;
grant execute on function public.approve_seller_application(uuid,boolean,text) to authenticated;

create or replace function private.place_order(
  p_store_id uuid, p_items jsonb, p_address_id uuid default null, p_buyer_note text default null
)
returns uuid language plpgsql security definer set search_path = ''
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
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Invalid order items';
  end if;
  if not exists (select 1 from public.profiles where id=v_buyer_id and role='customer' and account_status='active') then
    raise exception 'Active customer account required';
  end if;
  if not exists (select 1 from public.stores where id=p_store_id and status='active') then
    raise exception 'Store is unavailable';
  end if;
  if p_address_id is not null then
    select jsonb_build_object('recipient_name',recipient_name,'phone',phone,'city',city,'details',details)
    into v_address from public.addresses where id=p_address_id and user_id=v_buyer_id;
    if v_address is null then raise exception 'Address not found'; end if;
  end if;
  insert into public.orders(buyer_id,store_id,delivery_address,buyer_note)
  values (v_buyer_id,p_store_id,v_address,p_buyer_note) returning id into v_order_id;
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty < 1 or v_qty > 100 then raise exception 'Invalid quantity'; end if;
    select * into v_product from public.products
    where id=(v_item ->> 'product_id')::uuid and store_id=p_store_id and status='active'
    for update;
    if not found then raise exception 'A product is unavailable'; end if;
    if v_product.stock_quantity is not null and v_product.stock_quantity < v_qty then
      raise exception 'Insufficient stock for %',v_product.title;
    end if;
    insert into public.order_items(order_id,product_id,product_title,unit_price_mru,quantity,line_total_mru)
    values (v_order_id,v_product.id,v_product.title,v_product.price_mru,v_qty,v_product.price_mru*v_qty);
    if v_product.stock_quantity is not null then
      update public.products set stock_quantity=stock_quantity-v_qty,updated_at=now() where id=v_product.id;
    end if;
    v_total := v_total + (v_product.price_mru*v_qty);
  end loop;
  update public.orders set total_mru=v_total where id=v_order_id;
  insert into public.notifications(user_id,title,body,kind,related_order_id)
  select owner_id,'طلب جديد','لديك طلب شراء جديد في متجرك.','new_order',v_order_id
  from public.stores where id=p_store_id;
  return v_order_id;
end;
$$;
revoke all on function private.place_order(uuid,jsonb,uuid,text) from public, anon;
grant execute on function private.place_order(uuid,jsonb,uuid,text) to authenticated;

create or replace function public.place_order(
  p_store_id uuid,p_items jsonb,p_address_id uuid default null,p_buyer_note text default null
)
returns uuid language sql volatile security invoker set search_path = ''
as $$ select private.place_order(p_store_id,p_items,p_address_id,p_buyer_note); $$;
revoke all on function public.place_order(uuid,jsonb,uuid,text) from public, anon;
grant execute on function public.place_order(uuid,jsonb,uuid,text) to authenticated;

create or replace function private.place_order_with_address(
  p_store_id uuid,p_items jsonb,p_recipient_name text,p_phone text,p_city text,p_details text,p_buyer_note text default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_buyer_id uuid := (select auth.uid());
  v_address_id uuid;
begin
  if v_buyer_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles where id=v_buyer_id and role='customer' and account_status='active') then
    raise exception 'Active customer account required';
  end if;
  if length(trim(coalesce(p_recipient_name,''))) < 2
     or length(trim(coalesce(p_phone,''))) < 6
     or length(trim(coalesce(p_city,''))) < 2
     or length(trim(coalesce(p_details,''))) < 5 then
    raise exception 'Complete delivery name, phone, city and address details';
  end if;
  insert into public.addresses(user_id,recipient_name,phone,city,details,is_default)
  values (v_buyer_id,trim(p_recipient_name),trim(p_phone),trim(p_city),trim(p_details),false)
  returning id into v_address_id;
  return private.place_order(p_store_id,p_items,v_address_id,nullif(trim(coalesce(p_buyer_note,'')),''));
end;
$$;
revoke all on function private.place_order_with_address(uuid,jsonb,text,text,text,text,text) from public, anon;
grant execute on function private.place_order_with_address(uuid,jsonb,text,text,text,text,text) to authenticated;

create or replace function public.place_order_with_address(
  p_store_id uuid,p_items jsonb,p_recipient_name text,p_phone text,p_city text,p_details text,p_buyer_note text default null
)
returns uuid language sql volatile security invoker set search_path = ''
as $$ select private.place_order_with_address(p_store_id,p_items,p_recipient_name,p_phone,p_city,p_details,p_buyer_note); $$;
revoke all on function public.place_order_with_address(uuid,jsonb,text,text,text,text,text) from public, anon;
grant execute on function public.place_order_with_address(uuid,jsonb,text,text,text,text,text) to authenticated;

-- Remove overlapping permissive policies while preserving administrator access.
drop policy if exists categories_admin_manage on public.categories;
create policy categories_admin_insert on public.categories for insert to authenticated
with check (public.is_platform_admin());
create policy categories_admin_update on public.categories for update to authenticated
using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy categories_admin_delete on public.categories for delete to authenticated
using (public.is_platform_admin());

drop policy if exists products_admin_manage on public.products;
drop policy if exists products_store_owner_insert on public.products;
create policy products_store_owner_insert on public.products for insert to authenticated
with check (
  public.is_platform_admin()
  or exists (
    select 1 from public.stores s join public.profiles p on p.id=s.owner_id
    where s.id=products.store_id and s.owner_id=(select auth.uid())
      and s.status='active' and p.role='store_admin' and p.account_status='active'
  )
);
drop policy if exists products_store_owner_update on public.products;
create policy products_store_owner_update on public.products for update to authenticated
using (public.is_platform_admin() or exists (
  select 1 from public.stores s where s.id=products.store_id and s.owner_id=(select auth.uid())
))
with check (public.is_platform_admin() or exists (
  select 1 from public.stores s where s.id=products.store_id and s.owner_id=(select auth.uid())
));
drop policy if exists products_store_owner_delete on public.products;
create policy products_store_owner_delete on public.products for delete to authenticated
using (public.is_platform_admin() or exists (
  select 1 from public.stores s where s.id=products.store_id and s.owner_id=(select auth.uid())
));

-- Explicitly qualify storage.objects.name; stores also has a column named name.
drop policy if exists product_images_store_owner_insert on storage.objects;
create policy product_images_store_owner_insert on storage.objects for insert to authenticated
with check (
  bucket_id='product-images' and (
    public.is_platform_admin()
    or exists (select 1 from public.stores s
      where s.id::text=split_part(storage.objects.name,'/',1)
        and s.owner_id=(select auth.uid()) and s.status='active')
  )
);
drop policy if exists product_images_store_owner_update on storage.objects;
create policy product_images_store_owner_update on storage.objects for update to authenticated
using (
  bucket_id='product-images' and (
    public.is_platform_admin()
    or exists (select 1 from public.stores s
      where s.id::text=split_part(storage.objects.name,'/',1) and s.owner_id=(select auth.uid()))
  )
)
with check (
  bucket_id='product-images' and (
    public.is_platform_admin()
    or exists (select 1 from public.stores s
      where s.id::text=split_part(storage.objects.name,'/',1) and s.owner_id=(select auth.uid()))
  )
);
drop policy if exists product_images_store_owner_delete on storage.objects;
create policy product_images_store_owner_delete on storage.objects for delete to authenticated
using (
  bucket_id='product-images' and (
    public.is_platform_admin()
    or exists (select 1 from public.stores s
      where s.id::text=split_part(storage.objects.name,'/',1) and s.owner_id=(select auth.uid()))
  )
);
