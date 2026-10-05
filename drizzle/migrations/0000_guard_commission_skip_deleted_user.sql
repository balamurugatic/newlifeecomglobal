CREATE OR REPLACE FUNCTION public.guard_commission_live_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Skip the commission row for deleted/non-existent users instead of
  -- aborting the caller's transaction (registration, PV matching, payouts).
  IF NOT public.is_live_user(NEW.user_id) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END
$function$;