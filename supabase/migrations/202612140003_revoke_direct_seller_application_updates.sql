-- The SECURITY DEFINER review RPC is the sole route for changing a seller application decision.
revoke update (status, admin_note, reviewed_by, reviewed_at)
on public.seller_applications
from authenticated;
