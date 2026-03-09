
-- Site content CMS table
CREATE TABLE public.site_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page text NOT NULL,
  section text NOT NULL,
  content jsonb NOT NULL DEFAULT '{}',
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  UNIQUE(page, section)
);

ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read site content" ON public.site_content
FOR SELECT USING (true);

CREATE POLICY "Admins can manage site content" ON public.site_content
FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Gallery items
CREATE TABLE public.gallery_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  image_url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view gallery" ON public.gallery_items
FOR SELECT USING (true);

CREATE POLICY "Admins can manage gallery" ON public.gallery_items
FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Testimonial videos
CREATE TABLE public.testimonial_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  city text,
  review_text text,
  video_url text,
  video_type text NOT NULL DEFAULT 'youtube',
  thumbnail_url text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

ALTER TABLE public.testimonial_videos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view testimonial videos" ON public.testimonial_videos
FOR SELECT USING (true);

CREATE POLICY "Admins can manage testimonial videos" ON public.testimonial_videos
FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('gallery-images', 'gallery-images', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('testimonial-videos', 'testimonial-videos', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('site-content', 'site-content', true);

-- Storage policies for gallery-images
CREATE POLICY "Public gallery images read" ON storage.objects FOR SELECT USING (bucket_id = 'gallery-images');
CREATE POLICY "Admin upload gallery images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'gallery-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin update gallery images" ON storage.objects FOR UPDATE USING (bucket_id = 'gallery-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin delete gallery images" ON storage.objects FOR DELETE USING (bucket_id = 'gallery-images' AND public.has_role(auth.uid(), 'admin'));

-- Storage policies for testimonial-videos
CREATE POLICY "Public testimonial videos read" ON storage.objects FOR SELECT USING (bucket_id = 'testimonial-videos');
CREATE POLICY "Admin upload testimonial videos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'testimonial-videos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin update testimonial videos" ON storage.objects FOR UPDATE USING (bucket_id = 'testimonial-videos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin delete testimonial videos" ON storage.objects FOR DELETE USING (bucket_id = 'testimonial-videos' AND public.has_role(auth.uid(), 'admin'));

-- Storage policies for site-content
CREATE POLICY "Public site content read" ON storage.objects FOR SELECT USING (bucket_id = 'site-content');
CREATE POLICY "Admin upload site content" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'site-content' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin update site content" ON storage.objects FOR UPDATE USING (bucket_id = 'site-content' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin delete site content" ON storage.objects FOR DELETE USING (bucket_id = 'site-content' AND public.has_role(auth.uid(), 'admin'));

-- Seed default home page content
INSERT INTO public.site_content (page, section, content, sort_order) VALUES
('home', 'hero', '{"title": "Welcome to NEWLIFE GLOBAL", "subtitle": "Transform Your Health & Wealth", "slogan": "Pure Ayurvedic Products | Business Opportunity", "banner_url": "", "join_link": "#join", "shop_link": "/catalogue"}', 1),
('home', 'about', '{"visible": true}', 2),
('home', 'products', '{"visible": true}', 3),
('home', 'opportunity', '{"visible": true}', 4),
('home', 'join_form', '{"visible": true}', 5),
('home', 'training_gallery', '{"title": "Training & Recognition", "subtitle": "Empowering our leaders with knowledge and celebrating success", "visible": true}', 6),
('home', 'testimonial_videos', '{"title": "Success Stories & Testimonials", "subtitle": "Real results from our NEWLIFE family", "visible": true}', 7),
('home', 'testimonials', '{"visible": true}', 8),
('home', 'certificates', '{"visible": true}', 9),
('home', 'contact', '{"visible": true}', 10);

-- Page content for editable pages
INSERT INTO public.site_content (page, section, content, sort_order) VALUES
('about', 'main', '{"title": "About NEWLIFE GLOBAL", "body": ""}', 1),
('opportunity', 'main', '{"title": "Business Opportunity", "body": ""}', 1),
('join', 'main', '{"title": "Join Us", "body": ""}', 1),
('certificates', 'main', '{"title": "Certificates & Awards", "body": ""}', 1),
('contact', 'main', '{"title": "Contact Us", "body": ""}', 1);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.site_content;
ALTER PUBLICATION supabase_realtime ADD TABLE public.gallery_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.testimonial_videos;
