import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { X } from "lucide-react";

interface GalleryItem {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  sort_order: number;
}

interface TrainingGalleryProps {
  title?: string;
  subtitle?: string;
}

const TrainingGallery = ({ title = "Training & Recognition", subtitle = "Empowering our leaders with knowledge and celebrating success" }: TrainingGalleryProps) => {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [selected, setSelected] = useState<GalleryItem | null>(null);

  useEffect(() => {
    supabase.from("gallery_items").select("*").order("sort_order").then(({ data }) => {
      if (data) setItems(data as GalleryItem[]);
    });
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="py-20 bg-muted/30">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground">{title}</h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">{subtitle}</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map(item => (
            <div
              key={item.id}
              onClick={() => setSelected(item)}
              className="cursor-pointer group relative overflow-hidden rounded-xl aspect-square"
            >
              <img src={item.image_url} alt={item.title} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
                <div>
                  <h3 className="text-white font-semibold text-sm">{item.title}</h3>
                  {item.description && <p className="text-white/80 text-xs mt-0.5 line-clamp-2">{item.description}</p>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Lightbox */}
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-4xl p-0 bg-black/95 border-0">
          {selected && (
            <div className="relative">
              <img src={selected.image_url} alt={selected.title} className="w-full max-h-[80vh] object-contain" />
              <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
                <h3 className="text-white font-display font-bold text-lg">{selected.title}</h3>
                {selected.description && <p className="text-white/80 text-sm mt-1">{selected.description}</p>}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default TrainingGallery;
