create or replace function private.guard_platform_admin_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if tg_op = 'INSERT' then
      if new.role <> 'customer' then
        raise exception 'New accounts must start as customers.';
      end if;
    else
      if old.role = 'platform_admin' and new.role <> 'platform_admin' then
        raise exception 'The platform administrator identity is protected.';
      end if;
      if new.role = 'platform_admin' and old.role <> 'platform_admin' then
        raise exception 'Platform administrator assignment is restricted.';
      end if;
      if new.role is distinct from old.role
         and not (old.role = 'customer' and new.role = 'store_admin') then
        raise exception 'This profile role transition is not allowed.';
      end if;
    end if;
  end if;
  return new;
end;
$function$;

revoke all on function private.guard_platform_admin_identity() from public, anon, authenticated;
