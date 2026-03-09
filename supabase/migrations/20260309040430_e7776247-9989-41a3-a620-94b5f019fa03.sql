
-- Add source and interest columns to distributor_leads
ALTER TABLE public.distributor_leads 
  ADD COLUMN IF NOT EXISTS source text DEFAULT 'WhatsApp',
  ADD COLUMN IF NOT EXISTS interest text DEFAULT 'Business';
