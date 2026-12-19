CREATE OR REPLACE FUNCTION public.admin_delete_package(p_package_id uuid, p_confirm_name text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pkg public.packages%ROWTYPE; v_pins integer; v_items integer; v_replacements integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501'; END IF;
  IF NOT public.admin_2fa_satisfied() THEN RAISE EXCEPTION 'Admin two-factor verification required' USING ERRCODE='42501'; END IF;
  SELECT * INTO v_pkg FROM public.packages WHERE id=p_package_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Package not found'; END IF;
  SELECT count(*) INTO v_pins FROM public.epins WHERE package_id=p_package_id;
  SELECT count(*) INTO v_items FROM public.package_items WHERE package_id=p_package_id;
  SELECT count(*) INTO v_replacements FROM public.packages WHERE id<>p_package_id AND active AND total_pv=v_pkg.total_pv;
  IF p_confirm_name IS NULL THEN
    RETURN jsonb_build_object('id',v_pkg.id,'name',v_pkg.name,'pv',v_pkg.total_pv,'linked_epins',v_pins,'items',v_items,'replacement_packages',v_replacements);
  END IF;
  IF p_confirm_name IS DISTINCT FROM v_pkg.name THEN RAISE EXCEPTION 'Type the exact package name to confirm deletion'; END IF;
  UPDATE public.epins SET package_id=NULL WHERE package_id=p_package_id;
  GET DIAGNOSTICS v_pins = ROW_COUNT;
  DELETE FROM public.packages WHERE id=p_package_id;
  INSERT INTO public.admin_activity_logs(admin_id,action,details) VALUES(auth.uid(),'permanent_delete_package',jsonb_build_object('package_id',v_pkg.id,'package_name',v_pkg.name,'pv',v_pkg.total_pv,'detached_epins',v_pins,'removed_items',v_items,'restorable',false));
  RETURN jsonb_build_object('ok',true,'detached_epins',v_pins,'removed_items',v_items);
END; $$;
REVOKE ALL ON FUNCTION public.admin_delete_package(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_package(uuid,text) TO authenticated;
COMMENT ON FUNCTION public.admin_delete_package(uuid,text) IS 'Admin-only preview and confirmed atomic Package Master deletion; preserves E-PIN snapshots and history.';