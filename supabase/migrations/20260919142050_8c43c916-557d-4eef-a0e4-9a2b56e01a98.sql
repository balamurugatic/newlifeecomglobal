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

  IF position('INSERT INTO repurchase_wallet_transactions(user_id, amount, type, description, status)' in v_definition) = 0 THEN
    RAISE EXCEPTION 'Expected repurchase transaction insert was not found';
  END IF;

  v_definition := replace(
    v_definition,
    'INSERT INTO repurchase_wallet_transactions(user_id, amount, type, description, status)
    VALUES (m.user_id, rp, ''credit'',
            ''Repurchase '' || COALESCE(s.repurchase_deduct_percent,0) || ''% of pair income Rs.'' || gross, ''completed'');',
    'INSERT INTO repurchase_wallet_transactions(user_id, direction, amount, source, reference_id, description)
    VALUES (m.user_id, ''credit'', rp, ''pair_matching'',
            (SELECT id FROM mlm_matching_income_logs
             WHERE user_id = m.user_id AND week_tag = wk
             ORDER BY created_at DESC LIMIT 1),
            ''Repurchase '' || COALESCE(s.repurchase_deduct_percent,0) || ''% of pair income Rs.'' || gross);'
  );

  EXECUTE v_definition;
END
$migration$;