import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTrainingVideoUrl } from "@/hooks/useTrainingVideoUrl";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Play, Clock, CheckCircle2, HelpCircle, Lock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Tables, Enums } from "@/integrations/supabase/types";

const categoryLabels: Record<string, string> = {
  beginner: "Beginner Training",
  product: "Product Training",
  business: "Business Training",
  leadership: "Leadership Training",
  meeting: "Meeting Training",
};

const UserTrainingCategory = () => {
  const { category } = useParams<{ category: string }>();
  const { user } = useAuth();
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [videos, setVideos] = useState<Tables<"training_videos">[]>([]);
  const [selected, setSelected] = useState<Tables<"training_videos"> | null>(null);
  const uploadedVideoUrl = useTrainingVideoUrl(
    selected && !selected.video_url ? selected.storage_path : null,
  );
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user || !category) return;
    const [videosRes, progressRes] = await Promise.all([
      supabase
        .from("training_videos")
        .select("*")
        .eq("category", category as Enums<"training_category">)
        .order("created_at", { ascending: false }),
      supabase.from("video_progress").select("video_id, completed").eq("user_id", user.id).eq("completed", true),
    ]);
    const vids = videosRes.data || [];
    setVideos(vids);
    setCompletedIds(new Set((progressRes.data || []).map((p) => p.video_id)));
    if (vids.length > 0 && !selected) setSelected(vids[0]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, category]);

  const getVideoSrc = (v: Tables<"training_videos">) => {
    if (v.video_url) {
      const yt = v.video_url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]+)/);
      if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
      return v.video_url;
    }
    return uploadedVideoUrl;
  };

  const markCompleted = async (videoId: string, watchedPercent = 100) => {
    if (!user) return;
    const { error } = await supabase.from("video_progress").upsert(
      {
        user_id: user.id,
        video_id: videoId,
        completed: true,
        watched_percent: watchedPercent,
        completed_at: new Date().toISOString(),
      },
      { onConflict: "user_id,video_id" }
    );
    if (error) {
      toast({ title: "Could not save progress", description: error.message, variant: "destructive" });
      return;
    }
    setCompletedIds((prev) => new Set(prev).add(videoId));
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v || !selected || !v.duration || isNaN(v.duration)) return;
    const pct = (v.currentTime / v.duration) * 100;
    if (pct >= 90 && !completedIds.has(selected.id)) {
      markCompleted(selected.id, Math.round(pct));
      toast({ title: "Video completed! ✓", description: "Progress saved automatically." });
    }
  };

  const total = videos.length;
  const done = videos.filter((v) => completedIds.has(v.id)).length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  const unlocked = pct === 100 && total > 0;
  const isYouTube = !!selected?.video_url;

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Link to="/dashboard/training">
            <Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button>
          </Link>
          <div className="flex-1">
            <h1 className="font-display text-2xl font-bold text-foreground">
              {categoryLabels[category || ""] || "Training"}
            </h1>
            <p className="text-sm text-muted-foreground">{done} of {total} completed</p>
          </div>
          <Link to="/training/quizzes">
            <Button variant={unlocked ? "default" : "outline"} disabled={!unlocked} className="gap-2">
              {unlocked ? <HelpCircle className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              {unlocked ? "Take Quiz" : "Quiz Locked"}
            </Button>
          </Link>
        </div>

        {/* Progress */}
        <Card>
          <CardContent className="p-5 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Category Progress</span>
              <span className="font-semibold text-foreground">{pct}%</span>
            </div>
            <Progress value={pct} className="h-2" />
          </CardContent>
        </Card>

        {loading ? (
          <p className="text-center text-muted-foreground py-12">Loading…</p>
        ) : videos.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center text-muted-foreground">
              No videos available in this category yet. Check back soon!
            </CardContent>
          </Card>
        ) : (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Player */}
            <div className="lg:col-span-2 space-y-4">
              {selected && (
                <Card className="overflow-hidden">
                  <div className="aspect-video bg-black">
                    {isYouTube ? (
                      <iframe
                        key={selected.id}
                        src={getVideoSrc(selected)}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        title={selected.title}
                      />
                    ) : selected.storage_path ? (
                      <video
                        key={selected.id}
                        ref={videoRef}
                        src={getVideoSrc(selected) || undefined}
                        controls
                        className="w-full h-full"
                        onTimeUpdate={handleTimeUpdate}
                        onEnded={() => selected && markCompleted(selected.id)}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white">No video source</div>
                    )}
                  </div>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-xl font-bold text-foreground">{selected.title}</h2>
                        {selected.description && (
                          <p className="text-sm text-muted-foreground mt-1">{selected.description}</p>
                        )}
                        {selected.duration && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground mt-2">
                            <Clock className="w-3 h-3" /> {selected.duration}
                          </span>
                        )}
                      </div>
                      {completedIds.has(selected.id) && (
                        <Badge className="gap-1 bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                          <CheckCircle2 className="w-3 h-3" /> Completed
                        </Badge>
                      )}
                    </div>
                    {!completedIds.has(selected.id) && (
                      <Button
                        onClick={() => markCompleted(selected.id)}
                        variant={isYouTube ? "default" : "outline"}
                        className="gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Mark as Completed
                      </Button>
                    )}
                    {isYouTube && !completedIds.has(selected.id) && (
                      <p className="text-xs text-muted-foreground">
                        YouTube videos can't track watch time automatically — click the button above when you finish.
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>

            {/* List */}
            <div className="space-y-2">
              <h3 className="font-display font-semibold text-sm text-muted-foreground uppercase tracking-wide px-1">
                All Videos
              </h3>
              {videos.map((v) => {
                const isDone = completedIds.has(v.id);
                const active = selected?.id === v.id;
                return (
                  <button
                    key={v.id}
                    onClick={() => setSelected(v)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      active ? "border-primary bg-primary/5" : "border-border hover:border-primary/30 bg-card"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                        isDone ? "bg-emerald-100 text-emerald-700" : "bg-primary/10 text-primary"
                      }`}>
                        {isDone ? <CheckCircle2 className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm line-clamp-2 text-foreground">{v.title}</p>
                        {v.duration && <span className="text-xs text-muted-foreground">{v.duration}</span>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </UserDashboardLayout>
  );
};

export default UserTrainingCategory;
