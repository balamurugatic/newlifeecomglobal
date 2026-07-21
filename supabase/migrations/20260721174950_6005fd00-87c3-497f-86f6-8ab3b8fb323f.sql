ALTER TABLE public.epins DISABLE TRIGGER trg_restrict_epin_center_update;

CREATE OR REPLACE FUNCTION public.restrict_epin_center_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Backend/admin maintenance is allowed. Service-role calls do not have auth.uid().
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  -- Non-admins may not change protected E-PIN identity/package fields.
  IF NEW.pin_code IS DISTINCT FROM OLD.pin_code
     OR NEW.assigned_to_center IS DISTINCT FROM OLD.assigned_to_center
     OR NEW.package_type IS DISTINCT FROM OLD.package_type
     OR NEW.package_amount IS DISTINCT FROM OLD.package_amount
     OR NEW.package_id IS DISTINCT FROM OLD.package_id
     OR NEW.package_pv IS DISTINCT FROM OLD.package_pv
     OR NEW.generated_by IS DISTINCT FROM OLD.generated_by
     OR NEW.batch_id IS DISTINCT FROM OLD.batch_id THEN
    RAISE EXCEPTION 'Service centers cannot modify protected e-pin fields';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (OLD.status IN ('available','transferred') AND NEW.status = 'used') THEN
    RAISE EXCEPTION 'Service centers can only mark an assigned e-pin as used';
  END IF;

  RETURN NEW;
END;
$$;

ALTER TABLE public.epins
ADD COLUMN IF NOT EXISTS package_id uuid REFERENCES public.packages(id),
ADD COLUMN IF NOT EXISTS package_pv numeric NOT NULL DEFAULT 0;

UPDATE public.epins e
SET package_id = p.id,
    package_pv = p.total_pv
FROM public.packages p
WHERE e.package_id IS NULL
  AND lower(e.package_type) = lower(p.name);

UPDATE public.epins e
SET package_pv = p.total_pv
FROM public.packages p
WHERE e.package_id = p.id
  AND COALESCE(e.package_pv, 0) <> p.total_pv;

CREATE INDEX IF NOT EXISTS idx_epins_package_id ON public.epins(package_id);
CREATE INDEX IF NOT EXISTS idx_epins_package_pv ON public.epins(package_pv);

ALTER TABLE public.epins ENABLE TRIGGER trg_restrict_epin_center_update;