ALTER TABLE public.admin_2fa ADD COLUMN IF NOT EXISTS verified_session_id text;

CREATE OR REPLACE FUNCTION public.admin_2fa_satisfied()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NOT EXISTS (SELECT 1 FROM admin_2fa a WHERE a.user_id = auth.uid() AND a.enabled)
      OR EXISTS (SELECT 1 FROM admin_2fa a WHERE a.user_id = auth.uid() AND a.enabled
                 AND a.verified_session_id IS NOT NULL
                 AND a.verified_session_id = (auth.jwt() ->> 'session_id')
                 AND a.verified_at > now() - interval '12 hours');
$$;
REVOKE EXECUTE ON FUNCTION public.admin_2fa_satisfied() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_2fa_satisfied() TO authenticated, service_role;

DO $$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.admin_business_report(timestamptz,timestamptz)'::regprocedure);
  d := replace(d, E'RAISE EXCEPTION ''Not authorized'';\n  END IF;',
    E'RAISE EXCEPTION ''Not authorized'';\n  END IF;\n  IF NOT public.admin_2fa_satisfied() THEN\n    RAISE EXCEPTION ''Two-factor verification required'';\n  END IF;');
  IF position('admin_2fa_satisfied' in d) = 0 THEN RAISE EXCEPTION 'patch failed'; END IF;
  EXECUTE d;
END $$;