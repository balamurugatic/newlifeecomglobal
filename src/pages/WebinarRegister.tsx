import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import TopBar from "@/components/TopBar";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Calendar, Clock, Mic, CheckCircle, Video, ArrowLeft } from "lucide-react";

const interests = [
  "Passive Income", "Entrepreneurship", "Online Business",
  "E-Commerce", "Leadership", "Network Marketing", "Financial Freedom",
];

const professions = [
  "Student", "Job Seeker", "Working Professional", "Business Owner",
  "Housewife", "Freelancer", "Other",
];

const schema = z.object({
  full_name: z.string().trim().min(2, "Name too short").max(100),
  mobile: z.string().trim().regex(/^\d{10}$/, "Enter valid 10-digit mobile"),
  whatsapp_number: z.string().trim().regex(/^\d{10}$/, "Enter valid 10-digit WhatsApp number").or(z.literal("")),
  email: z.string().trim().email("Invalid email").max(255).or(z.literal("")),
  city: z.string().trim().max(80).optional(),
  profession: z.string().max(60).optional(),
  interest: z.string().max(60).optional(),
});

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
  meeting_link: string | null;
  replay_url: string | null;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    weekday: "long", day: "2-digit", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  });

const WebinarRegister = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [webinar, setWebinar] = useState<Webinar | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [adminWa, setAdminWa] = useState("919087843077");

  const [form, setForm] = useState({
    full_name: "", mobile: "", whatsapp_number: "", email: "",
    city: "", profession: "", interest: "Business Opportunity",
  });

  useEffect(() => {
    if (!id) return;
    supabase.from("webinars").select("*").eq("id", id).maybeSingle().then(({ data }) => {
      setWebinar(data as Webinar | null);
      setLoading(false);
    });
    supabase.from("company_settings_public" as any).select("whatsapp_number").maybeSingle().then(({ data }: any) => {
      if (data?.whatsapp_number) setAdminWa(data.whatsapp_number);
    });
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast({ title: "Check the form", description: parsed.error.errors[0].message, variant: "destructive" });
      return;
    }
    if (!webinar) return;

    setSubmitting(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("webinar_registrations").insert({
      webinar_id: webinar.id,
      user_id: user?.id ?? null,
      full_name: form.full_name.trim(),
      mobile: form.mobile.trim(),
      whatsapp_number: (form.whatsapp_number || form.mobile).trim(),
      email: form.email.trim() || null,
      city: form.city.trim() || null,
      profession: form.profession || null,
      interest: form.interest || null,
      source: "webinar_page",
    });
    setSubmitting(false);

    if (error) {
      const dup = error.message.toLowerCase().includes("duplicate") || error.code === "23505";
      toast({
        title: dup ? "You're already registered" : "Registration failed",
        description: dup ? "This mobile number is already registered for this webinar." : error.message,
        variant: dup ? "default" : "destructive",
      });
      if (dup) setDone(true);
      return;
    }

    setDone(true);
    // WhatsApp confirmation to admin
    const msg = encodeURIComponent(
      `🎯 New Webinar Registration\n\nWebinar: ${webinar.title}\nDate: ${fmt(webinar.scheduled_at)}\n\nName: ${form.full_name}\nMobile: ${form.mobile}\nWhatsApp: ${form.whatsapp_number || form.mobile}\nCity: ${form.city}\nProfession: ${form.profession}\nInterest: ${form.interest}`
    );
    window.open(`https://wa.me/${adminWa}?text=${msg}`, "_blank");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><p>Loading…</p></div>;
  if (!webinar) return (
    <div className="min-h-screen bg-background">
      <TopBar /><Navbar />
      <div className="max-w-3xl mx-auto p-12 text-center">
        <h1 className="font-display text-2xl font-bold">Webinar not found</h1>
        <Link to="/webinars"><Button className="mt-4">Back to webinars</Button></Link>
      </div>
      <Footer />
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <SEO title={`Register: ${webinar.title} | NEWLIFE Webinar`} description={webinar.description ?? "Free live webinar"} path={`/webinars/${webinar.id}`} />
      <TopBar /><Navbar />

      <section className="section-padding bg-secondary leaf-pattern">
        <div className="max-w-6xl mx-auto">
          <Link to="/webinars" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary mb-4">
            <ArrowLeft className="w-4 h-4" /> All webinars
          </Link>
          <div className="grid md:grid-cols-2 gap-10 items-start">
            <div>
              {webinar.banner_url && <img src={webinar.banner_url} alt={webinar.title} className="w-full rounded-2xl shadow-lg mb-6" />}
              <Badge variant="secondary" className="mb-3">{webinar.category}</Badge>
              <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground">{webinar.title}</h1>
              {webinar.description && <p className="text-muted-foreground mt-4 leading-relaxed whitespace-pre-line">{webinar.description}</p>}
              <div className="mt-6 space-y-2 text-sm">
                <div className="flex items-center gap-2"><Calendar className="w-5 h-5 text-primary" /><span className="font-semibold">{fmt(webinar.scheduled_at)}</span></div>
                <div className="flex items-center gap-2"><Clock className="w-5 h-5 text-primary" /><span>{webinar.duration_minutes} minutes</span></div>
                {webinar.speaker && <div className="flex items-center gap-2"><Mic className="w-5 h-5 text-primary" /><span>{webinar.speaker}</span></div>}
              </div>
            </div>

            <Card className="glass-card">
              <CardContent className="p-6 md:p-8">
                {done ? (
                  <div className="text-center py-8">
                    <CheckCircle className="w-14 h-14 text-primary mx-auto mb-3" />
                    <h3 className="font-display text-2xl font-bold">You're registered! 🎉</h3>
                    <p className="text-muted-foreground mt-2">We'll send you a WhatsApp reminder before the session starts.</p>
                    {webinar.meeting_link && (
                      <a href={webinar.meeting_link} target="_blank" rel="noopener noreferrer">
                        <Button className="mt-5 btn-gold rounded-full"><Video className="w-4 h-4 mr-2" />Save Meeting Link</Button>
                      </a>
                    )}
                    <div className="mt-6">
                      <Button variant="outline" onClick={() => navigate("/webinars")}>View other webinars</Button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <h3 className="font-display text-2xl font-bold">Register Free</h3>
                    <p className="text-sm text-muted-foreground">Limited seats — confirm yours now.</p>

                    <div className="space-y-1.5">
                      <Label>Full Name *</Label>
                      <Input value={form.full_name} maxLength={100} onChange={e => setForm({ ...form, full_name: e.target.value })} required />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Mobile *</Label>
                        <Input type="tel" value={form.mobile} maxLength={10} onChange={e => setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") })} required />
                      </div>
                      <div className="space-y-1.5">
                        <Label>WhatsApp</Label>
                        <Input type="tel" value={form.whatsapp_number} maxLength={10} onChange={e => setForm({ ...form, whatsapp_number: e.target.value.replace(/\D/g, "") })} placeholder="If different" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Email</Label>
                      <Input type="email" value={form.email} maxLength={255} onChange={e => setForm({ ...form, email: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>City</Label>
                        <Input value={form.city} maxLength={80} onChange={e => setForm({ ...form, city: e.target.value })} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Profession</Label>
                        <select value={form.profession} onChange={e => setForm({ ...form, profession: e.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                          <option value="">Select</option>
                          {professions.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>I'm most interested in</Label>
                      <select value={form.interest} onChange={e => setForm({ ...form, interest: e.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                        {interests.map(i => <option key={i} value={i}>{i}</option>)}
                      </select>
                    </div>

                    <Button type="submit" disabled={submitting} size="lg" className="w-full btn-gold rounded-full font-semibold">
                      {submitting ? "Registering…" : "Confirm My Free Seat"}
                    </Button>
                    <p className="text-xs text-center text-muted-foreground">By registering you agree to receive reminders on WhatsApp.</p>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default WebinarRegister;
