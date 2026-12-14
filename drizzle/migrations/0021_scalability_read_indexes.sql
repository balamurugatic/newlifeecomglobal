CREATE INDEX IF NOT EXISTS idx_products_created_at_id ON public.products (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_site_content_page_sort_order_id ON public.site_content (page, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_gallery_items_sort_order_id ON public.gallery_items (sort_order, id);
CREATE INDEX IF NOT EXISTS idx_epins_center_status_locked_created ON public.epins (assigned_to_center, status, locked, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_epins_user_locked_created ON public.epins (assigned_to_user, locked, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_mlm_members_sponsor_id ON public.mlm_members (sponsor_id);
CREATE INDEX IF NOT EXISTS idx_mlm_income_user_created_id ON public.mlm_income (user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_user_created_id ON public.withdrawal_requests (user_id, created_at DESC, id DESC);