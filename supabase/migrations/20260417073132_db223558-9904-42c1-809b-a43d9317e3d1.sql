-- User documents table
CREATE TABLE public.user_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  document_type text NOT NULL CHECK (document_type IN ('welcome_letter', 'gst_invoice')),
  document_number text,
  file_path text NOT NULL,
  file_url text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_documents_user ON public.user_documents(user_id);
CREATE INDEX idx_user_documents_type ON public.user_documents(document_type);

ALTER TABLE public.user_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own documents" ON public.user_documents
FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins manage all documents" ON public.user_documents
FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System can insert documents" ON public.user_documents
FOR INSERT WITH CHECK (true);

-- Add GSTIN to company settings
ALTER TABLE public.company_settings
  ADD COLUMN IF NOT EXISTS gstin text DEFAULT '33ALCN1841Q1Z1',
  ADD COLUMN IF NOT EXISTS company_address text DEFAULT 'No.2/104, North Street, Othakadai Main Road, North Ariyavoor, Tamil Nadu',
  ADD COLUMN IF NOT EXISTS welcome_template text DEFAULT 'Welcome to NEWLIFE GLOBAL E-COMMERCE PVT LTD! We are thrilled to have you join our family of digital entrepreneurs. Your journey to financial freedom and personal growth starts today.',
  ADD COLUMN IF NOT EXISTS invoice_gst_percent numeric DEFAULT 18;

UPDATE public.company_settings SET gstin = '33ALCN1841Q1Z1' WHERE gstin IS NULL OR gstin = '';

-- Private storage bucket for user documents
INSERT INTO storage.buckets (id, name, public) VALUES ('user-documents', 'user-documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users read own documents storage" ON storage.objects
FOR SELECT USING (
  bucket_id = 'user-documents' AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Admins manage user-documents storage" ON storage.objects
FOR ALL USING (
  bucket_id = 'user-documents' AND has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Service can write user-documents" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'user-documents');