
-- Split package totals recalc: BEFORE trigger computes per-row gst/line_total on NEW;
-- AFTER trigger recomputes package totals (so it sees the just-inserted row).

CREATE OR REPLACE FUNCTION public.package_item_compute_line()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.gst_amount := ROUND( (COALESCE(NEW.unit_dp,0) * COALESCE(NEW.quantity,0)) * COALESCE(NEW.gst_percent,0) / 100.0, 2);
  NEW.line_total := ROUND( (COALESCE(NEW.unit_dp,0) * COALESCE(NEW.quantity,0)) + NEW.gst_amount, 2);
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.recalc_package_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_pkg uuid;
  v_override numeric;
  v_computed_pv numeric;
BEGIN
  v_pkg := COALESCE(NEW.package_id, OLD.package_id);
  IF v_pkg IS NULL THEN RETURN NULL; END IF;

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

  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_package_items_recalc_iu ON public.package_items;
DROP TRIGGER IF EXISTS trg_package_items_recalc_d ON public.package_items;
DROP TRIGGER IF EXISTS trg_package_items_compute ON public.package_items;

CREATE TRIGGER trg_package_items_compute
BEFORE INSERT OR UPDATE ON public.package_items
FOR EACH ROW EXECUTE FUNCTION public.package_item_compute_line();

CREATE TRIGGER trg_package_items_recalc_iud
AFTER INSERT OR UPDATE OR DELETE ON public.package_items
FOR EACH ROW EXECUTE FUNCTION public.recalc_package_totals();

-- Backfill existing packages using current items
UPDATE public.packages p SET
  total_mrp      = COALESCE(sub.mrp,0),
  total_dp       = COALESCE(sub.dp,0),
  total_pv       = COALESCE(p.pv_override, sub.pv, 0),
  gst_amount     = COALESCE(sub.gst,0),
  invoice_amount = COALESCE(sub.tot,0),
  updated_at     = now()
FROM (
  SELECT package_id,
    SUM(unit_mrp * quantity) AS mrp,
    SUM(unit_dp  * quantity) AS dp,
    SUM(unit_pv  * quantity) AS pv,
    SUM(ROUND((unit_dp * quantity) * COALESCE(gst_percent,0)/100.0, 2)) AS gst,
    SUM(ROUND((unit_dp * quantity) + ROUND((unit_dp * quantity) * COALESCE(gst_percent,0)/100.0, 2), 2)) AS tot
  FROM public.package_items GROUP BY package_id
) sub
WHERE sub.package_id = p.id;
