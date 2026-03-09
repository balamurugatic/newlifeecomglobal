import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Play, MapPin } from "lucide-react";

interface TestimonialVideo {
  id: string;
  name: string;
  city: string | null;
  review_text: string | null;
  video_url: string | null;
  video_type: string;
  thumbnail_url: string | null;
}

interface TestimonialVideosProps {
  title?: string;
  subtitle?: string;
}

const getYouTubeId = (url: string) => {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/))([^&?\s]+)/);
  return match ? match[1] : null;
};

const TestimonialVideos = ({ title = "Success Stories & Testimonials", subtitle = "Real results from our NEWLIFE family" }: TestimonialVideosProps) => {
  const [items, setItems] = useState<TestimonialVideo[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    supabase.from("testimonial_videos").select("*").order("sort_order").then(({ data }) => {
      if (data) setItems(data as TestimonialVideo[]);
    });
  }, []);

  if (items.length === 0) return null;

  const playingItem = items.find(i => i.id === playingId);

  return (
    <section className="py-20 bg-background">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground">{title}</h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">{subtitle}</p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map(item => {
            const ytId = item.video_type === "youtube" && item.video_url ? getYouTubeId(item.video_url) : null;
            const thumb = item.thumbnail_url || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null);

            return (
              <div key={item.id} className="bg-card rounded-xl overflow-hidden border border-border shadow-sm hover:shadow-md transition-shadow">
                <div
                  className="relative aspect-video bg-muted cursor-pointer group"
                  onClick={() => setPlayingId(item.id)}
                >
                  {thumb ? (
                    <img src={thumb} alt={item.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-primary/5">
                      <Play className="w-12 h-12 text-primary" />
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition-colors">
                    <div className="w-14 h-14 rounded-full bg-primary/90 flex items-center justify-center shadow-lg">
                      <Play className="w-6 h-6 text-primary-foreground ml-1" />
                    </div>
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="font-display font-bold text-foreground">{item.name}</h3>
                  {item.city && (
                    <p className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                      <MapPin className="w-3 h-3" /> {item.city}
                    </p>
                  )}
                  {item.review_text && <p className="text-sm text-muted-foreground mt-2 line-clamp-3">{item.review_text}</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Video Player Modal */}
      <Dialog open={!!playingId} onOpenChange={() => setPlayingId(null)}>
        <DialogContent className="max-w-3xl p-0 bg-black border-0">
          {playingItem && (
            <div className="aspect-video">
              {playingItem.video_type === "youtube" && playingItem.video_url ? (
                <iframe
                  src={`https://www.youtube.com/embed/${getYouTubeId(playingItem.video_url)}?autoplay=1`}
                  className="w-full h-full"
                  allow="autoplay; encrypted-media"
                  allowFullScreen
                />
              ) : playingItem.video_url ? (
                <video src={playingItem.video_url} controls autoPlay className="w-full h-full" />
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default TestimonialVideos;
