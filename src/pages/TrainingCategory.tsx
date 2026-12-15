import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTrainingVideoUrl } from "@/hooks/useTrainingVideoUrl";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Play, Clock } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import type { Enums } from "@/integrations/supabase/types";
import logo from "@/assets/logo.png";

const categoryLabels: Record<string, string> = {
  beginner: "Beginner Training",
  product: "Product Training",
  business: "Business Training",
  leadership: "Leadership Training",
  meeting: "Meeting Training",
};

const TrainingCategory = () => {
  const { category } = useParams<{ category: string }>();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [videos, setVideos] = useState<Tables<"training_videos">[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<Tables<"training_videos"> | null>(null);
  const uploadedVideoUrl = useTrainingVideoUrl(
    selectedVideo && !selectedVideo.video_url ? selectedVideo.storage_path : null,
  );

  useEffect(() => {
    if (!loading && !user) navigate("/training/login");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user || !category) return;
    supabase
      .from("training_videos")
      .select("*")
      .eq("category", category as Enums<"training_category">)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setVideos(data || []);
        if (data && data.length > 0) setSelectedVideo(data[0]);
      });
  }, [user, category]);

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  const getVideoSrc = (v: Tables<"training_videos">) => {
    if (v.video_url) {
      // Convert YouTube URL to embed
      const yt = v.video_url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]+)/);
      if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
      return v.video_url;
    }
    return uploadedVideoUrl;
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground py-3 px-6 shadow-lg sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Link to="/training/dashboard">
            <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-primary-foreground/10">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <img src={logo} alt="NEWLIFE" className="h-8 w-auto brightness-200" />
          <span className="font-display font-bold">{categoryLabels[category || ""] || "Training"}</span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6">
        {videos.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <p className="text-lg">No videos available in this category yet.</p>
            <Link to="/training/dashboard">
              <Button variant="outline" className="mt-4">Back to Dashboard</Button>
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Video Player */}
            <div className="lg:col-span-2">
              {selectedVideo && (
                <div>
                  <div className="rounded-xl overflow-hidden bg-black aspect-video mb-4">
                    {selectedVideo.video_url ? (
                      <iframe
                        src={getVideoSrc(selectedVideo)}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        title={selectedVideo.title}
                      />
                    ) : selectedVideo.storage_path ? (
                      <video src={getVideoSrc(selectedVideo) || undefined} controls className="w-full h-full" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white">No video source</div>
                    )}
                  </div>
                  <h2 className="font-display text-xl font-bold mb-1">{selectedVideo.title}</h2>
                  {selectedVideo.description && <p className="text-muted-foreground text-sm mb-2">{selectedVideo.description}</p>}
                  {selectedVideo.duration && (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" /> {selectedVideo.duration}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Video List */}
            <div className="space-y-3">
              <h3 className="font-display font-semibold text-sm text-muted-foreground uppercase tracking-wide">All Videos</h3>
              {videos.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelectedVideo(v)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    selectedVideo?.id === v.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Play className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium text-sm line-clamp-2">{v.title}</p>
                      {v.duration && <span className="text-xs text-muted-foreground">{v.duration}</span>}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default TrainingCategory;
