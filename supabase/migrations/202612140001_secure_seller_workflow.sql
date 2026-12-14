-- Harden seller onboarding and ensure only the store owner manages order status.
create unique index if not exists seller_applications_one_pending_per_user
on public.seller_applications (user_id)
where status = 'pending';

-- Seller decisions must go through the audited SECURITY DEFINER RPC.
drop policy if exists seller_apps_admin_update on public.seller_applications;

create or replace function public.approve_seller_application(
  p_application_id uuid,
  p_approve boolean,
  p_admin_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_app public.seller_applications%rowtype;
  v_store_id uuid;
  v_profile_rows integer;
begin
  if not public.is_platform_admin() then
    raise exception 'Not authorized';
  end if;

  select *
  into v_app
  from public.seller_applications
  where id = p_application_id
  for update;

  if not found or v_app.status <> 'pending' then
    raise exception 'Application not found or already reviewed';
  end if;

  if p_approve then
    update public.profiles
    set role = 'store_admin',
        updated_at = now()
    where id = v_app.user_id
      and role = 'customer'
      and account_status = 'active';

    get diagnostics v_profile_rows = row_count;
    if v_profile_rows <> 1 then
      raise exception 'Applicant account is not eligible for seller approval';
    end if;

    insert into public.stores(owner_id, name, city, description)
    values (v_app.user_id, v_app.store_name, v_app.city, v_app.description)
    on conflict (owner_id) do update
      set name = excluded.name,
          city = excluded.city,
          description = excluded.description
    returning id into v_store_id;
  end if;

  update public.seller_applications
  set status = case when p_approve then 'approved' else 'rejected' end,
      admin_note = p_admin_note,
      reviewed_by = (select auth.uid()),
      reviewed_at = now()
  where id = p_application_id;

  return v_store_id;
end;
$function$;

-- Platform admins can view orders but cannot approve/reject/update them.
drop policy if exists orders_store_owner_update on public.orders;
create policy orders_store_owner_update
on public.orders
for update
to authenticated
using (
  exists (
    select 1 from public.stores s
    where s.id = orders.store_id
      and s.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.stores s
    where s.id = orders.store_id
      and s.owner_id = (select auth.uid())
  )
);
