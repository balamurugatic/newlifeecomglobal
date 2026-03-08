import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { BookOpen, Video, FileText, HelpCircle, Bell, Settings, LogOut, GraduationCap, Users, Award, MessageCircle } from "lucide-react";
import logo from "@/assets/logo.png";
import type { Tables } from "@/integrations/supabase/types";

const categoryMeta: Record<string, { icon: any; label: string; color: string }> = {
  beginner: { icon: BookOpen, label: "Beginner Training", color: "bg-emerald-100 text-emerald-700" },
  product: { icon: Video, label: "Product Training", color: "bg-blue-100 text-blue-700" },
  business: { icon: Users, label: "Business Training", color: "bg-amber-100 text-amber-700" },
  leadership: { icon: Award, label: "Leadership Training", color: "bg-purple-100 text-purple-700" },
  meeting: { icon: GraduationCap, label: "Meeting Training", color: "bg-rose-100 text-rose-700" },
};

const TrainingDashboard = () => {
  const { user, isAdmin, signOut, loading } = useAuth();
  const navigate = useNavigate();
  const [announcements, setAnnouncements] = useState<Tables<"announcements">[]>([]);
  const [videoCounts, setVideoCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!loading && !user) navigate("/training/login");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(5)
      .then(({ data }) => setAnnouncements(data || []));

    // Get video counts per category
    supabase.from("training_videos").select("category").then(({ data }) => {
      const counts: Record<string, number> = {};
      (data || []).forEach((v) => { counts[v.category] = (counts[v.category] || 0) + 1; });
      setVideoCounts(counts);
    });
  }, [user]);

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-primary text-primary-foreground py-3 px-6 shadow-lg sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link to="/training/dashboard" className="flex items-center gap-3">
            <img src={logo} alt="NEWLIFE" className="h-9 w-auto brightness-200" />
            <span className="font-display font-bold hidden sm:block">Training Portal</span>
          </Link>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link to="/training/admin">
                <Button variant="ghost" size="sm" className="text-primary-foreground hover:bg-primary-foreground/10">
                  <Settings className="w-4 h-4 mr-1" /> Admin
                </Button>
              </Link>
            )}
            <Button variant="ghost" size="sm" className="text-primary-foreground hover:bg-primary-foreground/10" onClick={() => { signOut(); navigate("/training"); }}>
              <LogOut className="w-4 h-4 mr-1" /> Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-8">
        {/* Welcome */}
        <div className="glass-card p-6">
          <h1 className="font-display text-2xl font-bold mb-1">Welcome back! 👋</h1>
          <p className="text-muted-foreground">Continue your learning journey with NEWLIFE Global.</p>
        </div>

        {/* Announcements */}
        {announcements.length > 0 && (
          <div className="glass-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Bell className="w-5 h-5 text-accent" />
              <h2 className="font-display text-xl font-bold">Announcements</h2>
            </div>
            <div className="space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="border-l-4 border-accent pl-4 py-2">
                  <h3 className="font-semibold text-sm">{a.title}</h3>
                  <p className="text-muted-foreground text-sm">{a.content}</p>
                  <span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Training Categories */}
        <div>
          <h2 className="font-display text-xl font-bold mb-4">Training Categories</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(categoryMeta).map(([key, meta]) => {
              const Icon = meta.icon;
              return (
                <Link key={key} to={`/training/category/${key}`} className="glass-card p-5 hover:shadow-xl transition-all group">
                  <div className={`inline-flex p-3 rounded-xl ${meta.color} mb-3`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-display font-semibold mb-1 group-hover:text-primary transition-colors">{meta.label}</h3>
                  <p className="text-sm text-muted-foreground">{videoCounts[key] || 0} videos available</p>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Quick Links */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Link to="/training/materials" className="glass-card p-4 text-center hover:shadow-lg transition-shadow">
            <FileText className="w-8 h-8 text-primary mx-auto mb-2" />
            <span className="text-sm font-medium">Materials</span>
          </Link>
          <Link to="/training/quizzes" className="glass-card p-4 text-center hover:shadow-lg transition-shadow">
            <HelpCircle className="w-8 h-8 text-primary mx-auto mb-2" />
            <span className="text-sm font-medium">Quizzes</span>
          </Link>
          <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer" className="glass-card p-4 text-center hover:shadow-lg transition-shadow">
            <MessageCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
            <span className="text-sm font-medium">WhatsApp</span>
          </a>
          <Link to="/" className="glass-card p-4 text-center hover:shadow-lg transition-shadow">
            <BookOpen className="w-8 h-8 text-primary mx-auto mb-2" />
            <span className="text-sm font-medium">Main Site</span>
          </Link>
        </div>
      </main>
    </div>
  );
};

export default TrainingDashboard;
