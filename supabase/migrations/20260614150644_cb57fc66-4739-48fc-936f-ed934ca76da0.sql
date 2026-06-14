
-- 1. Revoke gstin column from anon
REVOKE SELECT (gstin) ON public.company_settings FROM anon;

-- 2. Fix payment-proofs INSERT policy: enforce path ownership
DROP POLICY IF EXISTS "Authenticated users can upload payment proofs" ON storage.objects;
CREATE POLICY "Authenticated users can upload payment proofs"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'payment-proofs'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

-- 3. Fix user-documents INSERT policy: restrict to service_role only (server-side writes)
DROP POLICY IF EXISTS "Service can write user-documents" ON storage.objects;
CREATE POLICY "Service can write user-documents"
ON storage.objects FOR INSERT TO service_role
WITH CHECK (bucket_id = 'user-documents');

-- 4. Add RLS policy on realtime.messages requiring authentication
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='realtime' AND tablename='messages') THEN
    EXECUTE 'ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated users can use realtime" ON realtime.messages';
    EXECUTE 'CREATE POLICY "Authenticated users can use realtime" ON realtime.messages FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL)';
    EXECUTE 'DROP POLICY IF EXISTS "Authenticated users can send realtime" ON realtime.messages';
    EXECUTE 'CREATE POLICY "Authenticated users can send realtime" ON realtime.messages FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL)';
  END IF;
END $$;
