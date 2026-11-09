-- Backup existing packages before the MRP-only redesign (internal tables, no API access needed)
CREATE TABLE public.packages_backup_20261109 AS SELECT * FROM public.packages;
CREATE TABLE public.package_items_backup_20261109 AS SELECT * FROM public.package_items;
COMMENT ON TABLE public.packages_backup_20261109 IS 'Backup of packages before MRP-only redesign (2026-11-09). Internal backup only.';
COMMENT ON TABLE public.package_items_backup_20261109 IS 'Backup of package_items before MRP-only redesign (2026-11-09). Internal backup only.';

-- MRP-only pricing: MRP is GST-inclusive (Indian MRP rule).
-- line_total = MRP x qty; gst_amount = included GST portion of the line.
CREATE OR REPLACE FUNCTION public.package_item_compute_line()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.line_total := ROUND(COALESCE(NEW.unit_mrp,0) * COALESCE(NEW.quantity,0), 2);
  NEW.gst_amount := ROUND(NEW.line_total * COALESCE(NEW.gst_percent,0) / (100.0 + COALESCE(NEW.gst_percent,0)), 2);
  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION public.recalc_package_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
    total_dp       = 0,
    total_pv       = COALESCE(v_override, v_computed_pv),
    gst_amount     = COALESCE((SELECT SUM(gst_amount) FROM public.package_items WHERE package_id = v_pkg),0),
    invoice_amount = COALESCE((SELECT SUM(line_total) FROM public.package_items WHERE package_id = v_pkg),0),
    updated_at     = now()
  WHERE p.id = v_pkg;

  RETURN NULL;
END
$$;

COMMENT ON COLUMN public.packages.total_dp IS 'DEPRECATED: DP pricing removed; package price is MRP (see invoice_amount).';
COMMENT ON COLUMN public.package_items.unit_dp IS 'DEPRECATED: DP pricing removed; pricing is MRP-based (GST-inclusive).';