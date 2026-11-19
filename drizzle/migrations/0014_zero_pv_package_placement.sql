CREATE OR REPLACE FUNCTION public.package_pv_configured(p_package text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_uuid uuid;
BEGIN
  IF p_package IS NULL OR btrim(p_package) = '' THEN RETURN false; END IF;
  IF COALESCE(public.get_package_pv(p_package),0) > 0 THEN RETURN true; END IF;
  BEGIN
    v_uuid := btrim(p_package)::uuid;
    IF EXISTS (SELECT 1 FROM public.packages WHERE id=v_uuid AND active AND total_pv IS NOT NULL AND total_pv >= 0) THEN RETURN true; END IF;
  EXCEPTION WHEN OTHERS THEN NULL; END;
  RETURN EXISTS (SELECT 1 FROM public.packages WHERE lower(name)=lower(btrim(p_package)) AND active AND total_pv IS NOT NULL AND total_pv >= 0);
END $$;
REVOKE ALL ON FUNCTION public.package_pv_configured(text) FROM anon;

DO $do$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.auto_place_member(uuid,uuid,text,text)'::regprocedure);
  d := replace(d, 'IF COALESCE(v_package_pv, 0) <= 0 THEN', 'IF NOT public.package_pv_configured(p_package) THEN');
  IF position('package_pv_configured' in d) = 0 THEN RAISE EXCEPTION 'patch failed'; END IF;
  EXECUTE d;
END $do$;