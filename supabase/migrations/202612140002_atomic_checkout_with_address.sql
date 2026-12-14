-- Atomic checkout: save the buyer's delivery details and create the order together.
create or replace function public.place_order_with_address(
  p_store_id uuid,
  p_items jsonb,
  p_recipient_name text,
  p_phone text,
  p_city text,
  p_details text,
  p_buyer_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_buyer_id uuid := (select auth.uid());
  v_address_id uuid;
  v_order_id uuid;
begin
  if v_buyer_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = v_buyer_id and role = 'customer' and account_status = 'active'
  ) then
    raise exception 'Active customer account required';
  end if;

  if length(trim(coalesce(p_recipient_name, ''))) < 2
     or length(trim(coalesce(p_phone, ''))) < 6
     or length(trim(coalesce(p_city, ''))) < 2
     or length(trim(coalesce(p_details, ''))) < 5 then
    raise exception 'Complete delivery name, phone, city and address details';
  end if;

  insert into public.addresses(user_id, recipient_name, phone, city, details, is_default)
  values (v_buyer_id, trim(p_recipient_name), trim(p_phone), trim(p_city), trim(p_details), false)
  returning id into v_address_id;

  v_order_id := public.place_order(
    p_store_id, p_items, v_address_id,
    nullif(trim(coalesce(p_buyer_note, '')), '')
  );
  return v_order_id;
end;
$function$;

revoke all on function public.place_order_with_address(uuid, jsonb, text, text, text, text, text) from public, anon;
grant execute on function public.place_order_with_address(uuid, jsonb, text, text, text, text, text) to authenticated;
