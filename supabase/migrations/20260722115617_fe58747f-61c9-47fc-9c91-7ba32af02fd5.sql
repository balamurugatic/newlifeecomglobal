
-- Remove fixed 18% GST defaults; add optional manual PV override on package.
ALTER TABLE public.packages ALTER COLUMN gst_percent DROP DEFAULT;
ALTER TABLE public.package_items ALTER COLUMN gst_percent DROP DEFAULT;
ALTER TABLE public.packages ADD COLUMN IF NOT EXISTS pv_override numeric NULL;

CREATE OR REPLACE FUNCTION public.recalc_package_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_pkg uuid;
  v_override numeric;
  v_computed_pv numeric;
BEGIN
  v_pkg := COALESCE(NEW.package_id, OLD.package_id);
  IF v_pkg IS NULL THEN RETURN NULL; END IF;

  IF TG_OP <> 'DELETE' THEN
    NEW.gst_amount := ROUND( (NEW.unit_dp * NEW.quantity) * COALESCE(NEW.gst_percent,0) / 100.0, 2);
    NEW.line_total := ROUND( (NEW.unit_dp * NEW.quantity) + NEW.gst_amount, 2);
  END IF;

  SELECT pv_override INTO v_override FROM public.packages WHERE id = v_pkg;
  SELECT COALESCE(SUM(unit_pv * quantity),0) INTO v_computed_pv
    FROM public.package_items WHERE package_id = v_pkg;

  UPDATE public.packages p SET
    total_mrp      = COALESCE((SELECT SUM(unit_mrp * quantity) FROM public.package_items WHERE package_id = v_pkg),0),
    total_dp       = COALESCE((SELECT SUM(unit_dp  * quantity) FROM public.package_items WHERE package_id = v_pkg),0),
    total_pv       = COALESCE(v_override, v_computed_pv),
    gst_amount     = COALESCE((SELECT SUM(gst_amount) FROM public.package_items WHERE package_id = v_pkg),0),
    invoice_amount = COALESCE((SELECT SUM(line_total) FROM public.package_items WHERE package_id = v_pkg),0),
    updated_at     = now()
  WHERE p.id = v_pkg;

  RETURN COALESCE(NEW, OLD);
END $function$;

-- When pv_override changes on the package itself, re-sync total_pv.
CREATE OR REPLACE FUNCTION public.sync_package_pv_override()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_computed numeric;
BEGIN
  IF NEW.pv_override IS DISTINCT FROM OLD.pv_override THEN
    SELECT COALESCE(SUM(unit_pv * quantity),0) INTO v_computed
      FROM public.package_items WHERE package_id = NEW.id;
    NEW.total_pv := COALESCE(NEW.pv_override, v_computed);
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_packages_pv_override ON public.packages;
CREATE TRIGGER trg_packages_pv_override
BEFORE UPDATE ON public.packages
FOR EACH ROW EXECUTE FUNCTION public.sync_package_pv_override();
