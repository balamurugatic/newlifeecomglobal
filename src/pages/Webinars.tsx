import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import TopBar from "@/components/TopBar";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, Mic, Video, Sparkles } from "lucide-react";

interface Webinar {
  id: string;
  title: string;
  description: string | null;
  category: string;
  speaker: string | null;
  banner_url: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  replay_url: string | null;
}

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    weekday: "short", day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });

const Webinars = () => {
  const [webinars, setWebinars] = useState<Webinar[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("webinars")
      .select("id,title,description,category,speaker,banner_url,scheduled_at,duration_minutes,status,replay_url")
      .eq("is_published", true)
      .order("scheduled_at", { ascending: true })
      .then(({ data }) => {
        setWebinars((data as Webinar[]) || []);
        setLoading(false);
      });
  }, []);

  const upcoming = webinars.filter(w => w.status !== "completed" && new Date(w.scheduled_at) >= new Date(Date.now() - 3600_000));
  const past = webinars.filter(w => w.status === "completed" || new Date(w.scheduled_at) < new Date(Date.now() - 3600_000));

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Live Webinars | NEWLIFE Entrepreneurship Community"
        description="Join free live webinars on business opportunity, entrepreneurship training and success stories — every Tuesday, Thursday & Sunday."
        path="/webinars"
      />
      <TopBar />
      <Navbar />

      <section className="section-padding bg-secondary leaf-pattern">
        <div className="max-w-7xl mx-auto text-center">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary uppercase tracking-widest">
            <Sparkles className="w-4 h-4" /> Live Sessions
          </span>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3">
            NEWLIFE <span className="text-gradient">Webinars</span>
          </h1>
          <p className="text-muted-foreground mt-4 max-w-2xl mx-auto">
            Free live training every Tuesday, Thursday & Sunday — business opportunity, entrepreneurship skills, leadership and success stories.
          </p>
        </div>
      </section>

      <section className="section-padding">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-display text-2xl font-bold mb-6">Upcoming Webinars</h2>
          {loading ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : upcoming.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">No upcoming webinars right now — check back soon.</CardContent></Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {upcoming.map(w => (
                <Card key={w.id} className="overflow-hidden hover:shadow-lg transition-all flex flex-col">
                  {w.banner_url && <img src={w.banner_url} alt={w.title} loading="lazy" className="w-full h-44 object-cover" />}
                  <CardContent className="p-6 flex-1 flex flex-col">
                    <Badge variant="secondary" className="w-fit mb-2">{w.category}</Badge>
                    <h3 className="font-display font-bold text-lg text-foreground">{w.title}</h3>
                    {w.description && <p className="text-sm text-muted-foreground mt-2 line-clamp-3">{w.description}</p>}
                    <div className="space-y-2 mt-4 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground"><Calendar className="w-4 h-4 text-primary" />{formatDateTime(w.scheduled_at)}</div>
                      <div className="flex items-center gap-2 text-muted-foreground"><Clock className="w-4 h-4 text-primary" />{w.duration_minutes} mins</div>
                      {w.speaker && <div className="flex items-center gap-2 text-muted-foreground"><Mic className="w-4 h-4 text-primary" />{w.speaker}</div>}
                    </div>
                    <Link to={`/webinars/${w.id}`} className="mt-5">
                      <Button className="w-full btn-gold rounded-full">Register Free</Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {past.length > 0 && (
            <>
              <h2 className="font-display text-2xl font-bold mt-16 mb-6">Past Webinars</h2>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {past.slice(0, 6).map(w => (
                  <Card key={w.id} className="overflow-hidden opacity-90">
                    <CardContent className="p-6">
                      <Badge variant="outline" className="mb-2">{w.category}</Badge>
                      <h3 className="font-display font-bold text-foreground">{w.title}</h3>
                      <p className="text-xs text-muted-foreground mt-2">{formatDateTime(w.scheduled_at)}</p>
                      {w.replay_url && (
                        <a href={w.replay_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary text-sm font-semibold mt-3">
                          <Video className="w-4 h-4" /> Watch Replay
                        </a>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Webinars;
