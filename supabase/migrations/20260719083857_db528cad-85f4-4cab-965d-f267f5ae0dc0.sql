CREATE OR REPLACE FUNCTION public.restrict_epin_center_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  -- Non-admins (service centers) may only mark 'available' -> 'used' and set assigned_to_user/used_at
  IF NEW.pin_code IS DISTINCT FROM OLD.pin_code
     OR NEW.assigned_to_center IS DISTINCT FROM OLD.assigned_to_center
     OR NEW.package_amount IS DISTINCT FROM OLD.package_amount
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.expires_at IS DISTINCT FROM OLD.expires_at THEN
    RAISE EXCEPTION 'Service centers cannot modify protected e-pin fields';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (OLD.status = 'available' AND NEW.status = 'used') THEN
    RAISE EXCEPTION 'Service centers can only transition an e-pin from available to used';
  END IF;
  RETURN NEW;
END;
$$;