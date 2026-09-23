DO $test$
DECLARE
  v_result jsonb;
  v_member public.mlm_members%ROWTYPE;
  v_epin public.epins%ROWTYPE;
  v_reuse_blocked boolean := false;
BEGIN
  BEGIN
    v_result := public.complete_epin_member_registration(
      '98d5ad20-7288-426a-8892-54f2be31f95d'::uuid,
      '2b257b6a-b79f-4d98-bd2f-8f95fc8156f2'::uuid,
      '192a4bc7-40bd-458a-a043-134dd84b6b9b'::uuid,
      'd05ef206-4f66-41be-9dd8-1cbd7c3ea3c5'::uuid,
      '199f611a-582d-4763-9118-a8fc69617f5c'::uuid,
      'left',
      'NATHIYA S',
      'rollback-test@newlifeecom.shop'
    );

    IF v_result->>'member_code' IS NULL OR v_result->>'epin_status' <> 'used' OR
       (v_result->>'package_pv')::numeric <> 60 THEN
      RAISE EXCEPTION 'Registration did not return a complete success result';
    END IF;

    SELECT * INTO STRICT v_member
    FROM public.mlm_members
    WHERE user_id = '2b257b6a-b79f-4d98-bd2f-8f95fc8156f2'::uuid;

    IF v_member.member_code IS NULL OR v_member.status <> 'active' OR
       v_member.registration_status <> 'approved' OR
       v_member.sponsor_id IS DISTINCT FROM 'd05ef206-4f66-41be-9dd8-1cbd7c3ea3c5'::uuid OR
       v_member.join_package IS DISTINCT FROM '199f611a-582d-4763-9118-a8fc69617f5c' THEN
      RAISE EXCEPTION 'Member record verification failed';
    END IF;

    SELECT * INTO STRICT v_epin
    FROM public.epins
    WHERE id = '98d5ad20-7288-426a-8892-54f2be31f95d'::uuid;

    IF v_epin.status <> 'used' OR
       v_epin.used_by_user IS DISTINCT FROM '2b257b6a-b79f-4d98-bd2f-8f95fc8156f2'::uuid OR
       v_epin.used_at IS NULL THEN
      RAISE EXCEPTION 'E-PIN consumption verification failed';
    END IF;

    BEGIN
      PERFORM public.complete_epin_member_registration(
        '98d5ad20-7288-426a-8892-54f2be31f95d'::uuid,
        '2b257b6a-b79f-4d98-bd2f-8f95fc8156f2'::uuid,
        '192a4bc7-40bd-458a-a043-134dd84b6b9b'::uuid,
        'd05ef206-4f66-41be-9dd8-1cbd7c3ea3c5'::uuid,
        '199f611a-582d-4763-9118-a8fc69617f5c'::uuid,
        'left',
        'NATHIYA S',
        'rollback-test@newlifeecom.shop'
      );
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM = 'E-PIN is no longer available' THEN
        v_reuse_blocked := true;
      ELSE
        RAISE;
      END IF;
    END;

    IF NOT v_reuse_blocked THEN
      RAISE EXCEPTION 'E-PIN reuse was not blocked';
    END IF;

    RAISE EXCEPTION 'ROLLBACK_SUCCESSFUL_REGISTRATION_TEST';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'ROLLBACK_SUCCESSFUL_REGISTRATION_TEST' THEN
      RAISE;
    END IF;
  END;

  IF EXISTS (
    SELECT 1 FROM public.mlm_members
    WHERE user_id = '2b257b6a-b79f-4d98-bd2f-8f95fc8156f2'::uuid
  ) THEN
    RAISE EXCEPTION 'Rollback verification failed: member remained';
  END IF;

  SELECT * INTO STRICT v_epin
  FROM public.epins
  WHERE id = '98d5ad20-7288-426a-8892-54f2be31f95d'::uuid;

  IF v_epin.status <> 'transferred' OR v_epin.used_by_user IS NOT NULL OR v_epin.used_at IS NOT NULL THEN
    RAISE EXCEPTION 'Rollback verification failed: E-PIN changed';
  END IF;
END;
$test$;