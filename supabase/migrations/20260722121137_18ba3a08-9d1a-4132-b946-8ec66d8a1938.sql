ALTER TABLE public.packages ALTER COLUMN gst_percent SET DEFAULT 0;
UPDATE public.packages SET gst_percent = 0 WHERE gst_percent IS NULL;