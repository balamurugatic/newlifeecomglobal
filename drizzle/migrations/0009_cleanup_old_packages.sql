-- Delete the only package with zero E-PIN references: SILVER PACKAGE 50PV (backed up in packages_backup_20261109)
DELETE FROM public.package_items WHERE package_id = 'd7242643-b6f5-4775-90ae-11043c6cad03';
DELETE FROM public.packages WHERE id = 'd7242643-b6f5-4775-90ae-11043c6cad03';

-- Deactivate packages whose E-PINs are all consumed (kept for history, hidden from new purchases)
UPDATE public.packages SET active = false, updated_at = now()
WHERE id IN ('83b6661a-ec68-4edc-9a75-d5420b19cd5b','199f611a-582d-4763-9118-a8fc69617f5c','33a0f774-152a-43c4-9f32-3df2ea87f304');