import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Video, Users, Award, GraduationCap, CheckCircle2, Lock } from "lucide-react";

const categoryMeta: Record<string, { icon: any; label: string; color: string }> = {
  beginner: { icon: BookOpen, label: "Beginner Training", color: "from-emerald-500 to-emerald-600" },
  product: { icon: Video, label: "Product Training", color: "from-blue-500 to-blue-600" },
  business: { icon: Users, label: "Business Training", color: "from-amber-500 to-amber-600" },
  leadership: { icon: Award, label: "Leadership Training", color: "from-purple-500 to-purple-600" },
  meeting: { icon: GraduationCap, label: "Meeting Training", color: "from-rose-500 to-rose-600" },
};

type CategoryStats = { total: number; completed: number };

const UserTraining = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<Record<string, CategoryStats>>({});
  const [profileName, setProfileName] = useState<string>("");
  const [memberCode, setMemberCode] = useState<string>("");
  const [memberStatus, setMemberStatus] = useState<string>("active");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [videosRes, progressRes, profileRes, memberRes] = await Promise.all([
        supabase.from("training_videos").select("id, category"),
        supabase.from("video_progress").select("video_id, completed").eq("user_id", user.id).eq("completed", true),
        supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle(),
        supabase.from("mlm_members").select("member_code, status").eq("user_id", user.id).maybeSingle(),
      ]);
      const videos = videosRes.data || [];
      const completedIds = new Set((progressRes.data || []).map((p) => p.video_id));
      const next: Record<string, CategoryStats> = {};
      Object.keys(categoryMeta).forEach((k) => (next[k] = { total: 0, completed: 0 }));
      videos.forEach((v) => {
        const k = v.category as string;
        if (!next[k]) next[k] = { total: 0, completed: 0 };
        next[k].total += 1;
        if (completedIds.has(v.id)) next[k].completed += 1;
      });
      setStats(next);
      setProfileName(profileRes.data?.full_name || "Member");
      setMemberCode(memberRes.data?.member_code || "—");
      setMemberStatus(memberRes.data?.status || "active");
      setLoading(false);
    };
    load();
  }, [user]);

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Profile Summary */}
        <Card>
          <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Welcome back</p>
              <h1 className="font-display text-2xl font-bold text-foreground">{profileName} 👋</h1>
              <p className="text-sm text-muted-foreground mt-1">User ID: <span className="font-mono">{memberCode}</span></p>
            </div>
            <Badge variant={memberStatus === "active" ? "default" : "secondary"} className="capitalize w-fit">
              {memberStatus}
            </Badge>
          </CardContent>
        </Card>

        {/* Training Categories */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-foreground">Training Categories</h2>
              <p className="text-sm text-muted-foreground">Watch videos and unlock the quiz when you reach 100%.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(categoryMeta).map(([key, meta]) => {
              const Icon = meta.icon;
              const s = stats[key] || { total: 0, completed: 0 };
              const pct = s.total === 0 ? 0 : Math.round((s.completed / s.total) * 100);
              const unlocked = pct === 100 && s.total > 0;
              return (
                <Link key={key} to={`/dashboard/training/${key}`}>
                  <Card className="hover:shadow-md transition-all hover:-translate-y-0.5 h-full">
                    <CardContent className="p-5 space-y-4">
                      <div className="flex items-start justify-between">
                        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${meta.color} flex items-center justify-center shadow-sm`}>
                          <Icon className="w-6 h-6 text-white" />
                        </div>
                        {unlocked ? (
                          <Badge className="gap-1 bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                            <CheckCircle2 className="w-3 h-3" /> Quiz Unlocked
                          </Badge>
                        ) : s.total > 0 ? (
                          <Badge variant="secondary" className="gap-1">
                            <Lock className="w-3 h-3" /> Quiz Locked
                          </Badge>
                        ) : null}
                      </div>
                      <div>
                        <h3 className="font-display font-semibold text-foreground">{meta.label}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {s.total} {s.total === 1 ? "video" : "videos"} · {s.completed} completed
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <Progress value={pct} className="h-2" />
                        <p className="text-xs text-muted-foreground text-right">{pct}%</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>

        {loading && <p className="text-sm text-muted-foreground text-center">Loading…</p>}
      </div>
    </UserDashboardLayout>
  );
};

export default UserTraining;
