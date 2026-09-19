DO $$
DECLARE
  v_package_id uuid := '199f611a-582d-4763-9118-a8fc69617f5c';
  v_caller_id uuid := 'd56be9ea-1711-4e2f-af8e-ef0097c174e0';
  v_code text := 'EP-ATOMIC-190926';
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.epins WHERE pin_code = v_code
  ) THEN
    INSERT INTO public.epins (
      pin_code,
      package_type,
      package_amount,
      package_id,
      package_pv,
      status,
      locked,
      assigned_to_user,
      batch_id,
      generated_by
    )
    SELECT
      v_code,
      p.name,
      COALESCE(p.invoice_amount, p.total_dp, 0),
      p.id,
      p.total_pv,
      'available',
      false,
      v_caller_id,
      'ATOMIC-REGISTRATION-TEST-190926',
      v_caller_id
    FROM public.packages p
    WHERE p.id = v_package_id
      AND p.active = true
      AND p.total_pv > 0;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Active test package was not found';
    END IF;
  END IF;
END
$$;