DO $migration$
DECLARE
  v_definition text;
BEGIN
  SELECT pg_get_functiondef(p.oid)
    INTO v_definition
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'process_pv_matching'
    AND p.pronargs = 6;

  IF v_definition IS NULL THEN
    RAISE EXCEPTION 'process_pv_matching function not found';
  END IF;

  IF position('total_earned = COALESCE(total_earned,0) + rp' in v_definition) = 0 THEN
    RAISE EXCEPTION 'Expected repurchase wallet update was not found';
  END IF;

  v_definition := replace(
    v_definition,
    'total_earned = COALESCE(total_earned,0) + rp',
    'total_credited = COALESCE(total_credited,0) + rp'
  );

  EXECUTE v_definition;
END
$migration$;