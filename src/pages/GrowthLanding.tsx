import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  GraduationCap, Users, MessageSquare, Briefcase, ShoppingBag, Home, Heart,
  Sparkles, TrendingUp, Award, Rocket, Target, Globe, Phone, Mail, MapPin,
  Facebook, Instagram, Youtube, ArrowRight, CheckCircle2, Play, Star,
  Lightbulb, Network, Wallet, BookOpen, Loader2
} from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import SEO from "@/components/SEO";

/* ---------- Animated Counter ---------- */
const Counter = ({ end, suffix = "", duration = 1800 }: { end: number; suffix?: string; duration?: number }) => {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !started.current) {
        started.current = true;
        const start = performance.now();
        const tick = (t: number) => {
          const p = Math.min((t - start) / duration, 1);
          setVal(Math.floor(p * end));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.4 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [end, duration]);
  return <span ref={ref}>{val.toLocaleString()}{suffix}</span>;
};

/* ---------- Reveal wrapper ---------- */
const Reveal: React.FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({ children, delay = 0, className = "" }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        el.style.opacity = "1";
        el.style.transform = "translateY(0)";
      }
    }, { threshold: 0.15 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      style={{ opacity: 0, transform: "translateY(28px)", transition: `opacity .8s ease ${delay}ms, transform .8s ease ${delay}ms` }}
      className={className}
    >
      {children}
    </div>
  );
};

const features = [
  { icon: GraduationCap, title: "Entrepreneurship Training", desc: "Step-by-step programs to launch and run your own venture." },
  { icon: Award, title: "Leadership Development", desc: "Build the mindset & habits of confident, modern leaders." },
  { icon: MessageSquare, title: "Communication Skills", desc: "Pitch, present and connect with clarity and impact." },
  { icon: Briefcase, title: "Business Opportunities", desc: "Online & offline opportunities aligned to today's market." },
  { icon: ShoppingBag, title: "E-Commerce System", desc: "A complete digital storefront and order workflow." },
  { icon: Home, title: "Work From Home", desc: "Flexible hours, work on your own terms from anywhere." },
  { icon: Network, title: "Mentorship & Community", desc: "Guidance from achievers and a supportive peer network." },
  { icon: Globe, title: "Digital Marketing Learning", desc: "Modern social, content & funnel skills that convert." },
];

const categories = [
  { icon: ShoppingBag, title: "Groceries", desc: "Everyday essentials, fresh & affordable.", img: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=900&q=70" },
  { icon: Sparkles, title: "Garments", desc: "Modern apparel for every occasion.", img: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=900&q=70" },
  { icon: Heart, title: "Healthcare", desc: "Wellness products that care for you.", img: "https://images.unsplash.com/photo-1505751172876-fa1923c5c528?w=900&q=70" },
  { icon: Sparkles, title: "Personal Care", desc: "Premium daily personal care range.", img: "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=900&q=70" },
  { icon: Home, title: "Home & Lifestyle", desc: "Make your home beautiful & smart.", img: "https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?w=900&q=70" },
  { icon: ShoppingBag, title: "Daily Use", desc: "Trusted picks for everyday needs.", img: "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=900&q=70" },
];

const whyChoose = [
  { icon: Rocket, title: "Smart Business Opportunities" },
  { icon: TrendingUp, title: "Personal Growth" },
  { icon: Wallet, title: "Financial Growth" },
  { icon: Home, title: "Flexible Working System" },
  { icon: Lightbulb, title: "Skill Development" },
  { icon: Users, title: "Community Support" },
  { icon: Globe, title: "Modern E-Commerce Platform" },
];

const training = [
  { icon: Play, title: "Weekly Webinars", desc: "Live sessions every week with industry mentors." },
  { icon: Target, title: "Business Orientation", desc: "Understand the model end-to-end before you start." },
  { icon: Award, title: "Leadership Workshops", desc: "Practical leadership labs led by top achievers." },
  { icon: BookOpen, title: "Skill Development", desc: "Curated courses for tomorrow's entrepreneurs." },
  { icon: Globe, title: "Digital Business Guidance", desc: "From idea to online execution with full support." },
];

const testimonials = [
  { name: "Karthik R.", role: "Coimbatore", text: "The training gave me clarity and direction. In 6 months I built a real digital business while studying." },
  { name: "Divya M.", role: "Madurai", text: "As a homemaker, NEWLIFE gave me independence and a community that genuinely supports growth." },
  { name: "Surya P.", role: "Chennai", text: "Communication and leadership workshops transformed how I pitch and lead my team today." },
];

/* ---------- Lead Capture ---------- */
const leadSchema = z.object({
  full_name: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name too long"),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  interest: z.string().trim().min(1, "Please select a goal").max(80),
});

const GOAL_OPTIONS = [
  "Start My Own Business",
  "Earn Extra Income",
  "Learn Digital Skills",
  "Become a Leader",
  "Explore Products",
];

const LeadCaptureSection = () => {
  const { toast } = useToast();
  const [form, setForm] = useState({ full_name: "", mobile: "", interest: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = leadSchema.safeParse(form);
    if (!parsed.success) {
      const fe: any = {};
      parsed.error.issues.forEach(i => { fe[i.path[0] as string] = i.message; });
      setErrors(fe);
      return;
    }
    setErrors({});
    setSubmitting(true);
    const { error } = await supabase.from("distributor_leads").insert({
      full_name: parsed.data.full_name,
      mobile: parsed.data.mobile,
      interest: parsed.data.interest,
      state: "Tamil Nadu",
      source: "GrowthLanding",
      status: "new",
    });
    setSubmitting(false);
    if (error) {
      toast({ title: "Couldn't submit", description: error.message, variant: "destructive" });
      return;
    }
    setDone(true);
    setForm({ full_name: "", mobile: "", interest: "" });
    toast({ title: "Thank you!", description: "Our team will reach out to you shortly." });
  };

  return (
    <section id="get-started" className="py-24 px-6 bg-gradient-to-br from-emerald-50 via-white to-sky-50">
      <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-10 items-center">
        <Reveal>
          <div>
            <span className="text-emerald-700 text-xs font-bold uppercase tracking-widest">Get Started</span>
            <h2 className="font-display text-3xl md:text-5xl font-extrabold mt-3 text-slate-900 leading-tight">
              Tell us your <span className="text-emerald-700">goal</span> — we'll guide the rest.
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed">
              Share a few details and our mentors will reach out with a free orientation matched to your goal.
            </p>
            <div className="mt-6 space-y-3">
              {["100% free orientation call", "No spam — only what's relevant", "Local Tamil-speaking mentors"].map(t => (
                <div key={t} className="flex items-center gap-2 text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" /> {t}
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal delay={150}>
          <form
            onSubmit={submit}
            className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 md:p-8 border border-emerald-100 shadow-2xl shadow-emerald-500/10"
          >
            {done ? (
              <div className="text-center py-10">
                <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                </div>
                <h3 className="font-display font-bold text-2xl mt-4 text-slate-900">You're in!</h3>
                <p className="mt-2 text-slate-600">We'll call you very soon. Talk to you on WhatsApp meanwhile?</p>
                <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
                  <Button className="mt-5 bg-gradient-to-r from-emerald-600 to-sky-600 text-white rounded-full">
                    Open WhatsApp
                  </Button>
                </a>
                <button type="button" onClick={() => setDone(false)} className="block mx-auto mt-4 text-sm text-slate-500 hover:text-emerald-700">
                  Submit another response
                </button>
              </div>
            ) : (
              <>
                <h3 className="font-display font-bold text-xl text-slate-900">Free Orientation Signup</h3>
                <p className="text-sm text-slate-500 mt-1">Takes less than 30 seconds.</p>

                <div className="mt-5 space-y-4">
                  <div>
                    <Label htmlFor="lead-name" className="text-slate-700">Your Name</Label>
                    <Input
                      id="lead-name"
                      placeholder="Full name"
                      value={form.full_name}
                      onChange={e => setForm({ ...form, full_name: e.target.value })}
                      className="mt-1.5 bg-white border-slate-200 focus-visible:ring-emerald-500"
                      maxLength={100}
                    />
                    {errors.full_name && <p className="text-xs text-red-600 mt-1">{errors.full_name}</p>}
                  </div>

                  <div>
                    <Label htmlFor="lead-phone" className="text-slate-700">Phone Number</Label>
                    <Input
                      id="lead-phone"
                      type="tel"
                      inputMode="numeric"
                      placeholder="10-digit mobile"
                      value={form.mobile}
                      onChange={e => setForm({ ...form, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                      className="mt-1.5 bg-white border-slate-200 focus-visible:ring-emerald-500"
                    />
                    {errors.mobile && <p className="text-xs text-red-600 mt-1">{errors.mobile}</p>}
                  </div>

                  <div>
                    <Label className="text-slate-700">Preferred Goal</Label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {GOAL_OPTIONS.map(g => {
                        const active = form.interest === g;
                        return (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setForm({ ...form, interest: g })}
                            className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-all ${
                              active
                                ? "bg-gradient-to-r from-emerald-600 to-sky-600 text-white border-transparent shadow-md shadow-emerald-500/30"
                                : "bg-white text-slate-700 border-slate-200 hover:border-emerald-400 hover:text-emerald-700"
                            }`}
                          >
                            {g}
                          </button>
                        );
                      })}
                    </div>
                    {errors.interest && <p className="text-xs text-red-600 mt-1">{errors.interest}</p>}
                  </div>

                  <Button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-gradient-to-r from-emerald-600 to-sky-600 hover:shadow-2xl hover:shadow-emerald-500/40 text-white rounded-full h-12 font-semibold"
                  >
                    {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending…</> : <>Get Free Orientation <ArrowRight className="w-4 h-4 ml-1" /></>}
                  </Button>
                  <p className="text-[11px] text-slate-400 text-center">By submitting you agree to be contacted by NEWLIFE about your goal.</p>
                </div>
              </>
            )}
          </form>
        </Reveal>
      </div>
    </section>
  );
};

const GrowthLanding = () => {
  return (
    <div className="min-h-screen bg-white text-slate-900 font-body overflow-x-hidden">
      <SEO
        title="NEWLIFE E-Commerce — Build Your Own Future | Entrepreneurship Training in Tamil Nadu"
        description="Empowering Tamil Nadu youth with entrepreneurship training, leadership development, and digital business opportunities. Learn, grow and lead with NEWLIFE E-Commerce."
        path="/growth"
      />

      {/* Top utility bar */}
      <div className="hidden md:block bg-gradient-to-r from-emerald-700 via-emerald-600 to-sky-600 text-white text-xs">
        <div className="max-w-7xl mx-auto px-6 py-2 flex justify-between">
          <div className="flex gap-6">
            <a href="tel:+919087843077" className="flex items-center gap-1.5 hover:text-amber-200"><Phone className="w-3 h-3" /> 90878 43077</a>
            <a href="mailto:newlifeecommerce7@gmail.com" className="flex items-center gap-1.5 hover:text-amber-200"><Mail className="w-3 h-3" /> newlifeecommerce7@gmail.com</a>
          </div>
          <span className="opacity-80">DPIIT Recognized Startup 🇮🇳</span>
        </div>
      </div>

      {/* Navbar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <a href="#top" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-sky-600 flex items-center justify-center text-white font-bold shadow-lg shadow-emerald-500/30">N</div>
            <div className="leading-tight">
              <div className="font-display font-bold text-slate-900">NEWLIFE</div>
              <div className="text-[10px] uppercase tracking-wider text-emerald-700">E-Commerce</div>
            </div>
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#about" className="hover:text-emerald-700 transition">About</a>
            <a href="#features" className="hover:text-emerald-700 transition">Features</a>
            <a href="#products" className="hover:text-emerald-700 transition">Products</a>
            <a href="#training" className="hover:text-emerald-700 transition">Training</a>
            <a href="#contact" className="hover:text-emerald-700 transition">Contact</a>
          </nav>
          <Link to="/login?tab=signup">
            <Button className="bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-700 hover:to-sky-700 text-white rounded-full px-5 shadow-lg shadow-emerald-500/30">
              Register Now <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </div>
      </header>

      {/* HERO */}
      <section id="top" className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-50 via-white to-sky-50" />
        <div className="absolute -top-32 -right-32 w-[28rem] h-[28rem] bg-emerald-400/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-32 -left-32 w-[28rem] h-[28rem] bg-sky-400/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />

        <div className="relative max-w-7xl mx-auto px-6 py-20 md:py-28 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <Reveal>
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/70 backdrop-blur border border-emerald-200 text-emerald-700 text-xs font-semibold uppercase tracking-wider shadow-sm">
                <Sparkles className="w-3.5 h-3.5" /> Your Growth Is Our Mission
              </span>
            </Reveal>
            <Reveal delay={100}>
              <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-extrabold mt-6 leading-[1.1] tracking-tight text-slate-900">
                Build Your Own Future with{" "}
                <span className="bg-gradient-to-r from-emerald-600 via-teal-500 to-sky-600 bg-clip-text text-transparent">
                  Smart Entrepreneurship
                </span>{" "}
                Opportunities
              </h1>
            </Reveal>
            <Reveal delay={200}>
              <p className="mt-5 text-lg font-semibold text-emerald-700">Learn • Grow • Lead with NEWLIFE E-Commerce</p>
            </Reveal>
            <Reveal delay={300}>
              <p className="mt-3 text-slate-600 text-base md:text-lg leading-relaxed max-w-xl">
                Empowering ambitious individuals across Tamil Nadu through entrepreneurship training, digital business opportunities, leadership development, and multiple high-demand product categories.
              </p>
            </Reveal>
            <Reveal delay={400}>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/login?tab=signup">
                  <Button size="lg" className="bg-gradient-to-r from-emerald-600 to-sky-600 hover:shadow-2xl hover:shadow-emerald-500/40 text-white rounded-full px-7 h-12 transition-all hover:-translate-y-0.5">
                    Register Now <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
                <a href="#training">
                  <Button size="lg" variant="outline" className="rounded-full border-2 border-emerald-600 text-emerald-700 hover:bg-emerald-50 h-12 px-7">
                    Join Free Training
                  </Button>
                </a>
                <a href="#about">
                  <Button size="lg" variant="ghost" className="rounded-full text-slate-700 hover:bg-slate-100 h-12 px-7">
                    Learn More
                  </Button>
                </a>
              </div>
            </Reveal>

            <Reveal delay={500}>
              <div className="mt-10 flex items-center gap-6 text-sm text-slate-500">
                <div className="flex -space-x-2">
                  {[1,2,3,4].map(i => (
                    <div key={i} className={`w-9 h-9 rounded-full border-2 border-white bg-gradient-to-br ${
                      ['from-emerald-400 to-emerald-600','from-sky-400 to-sky-600','from-amber-400 to-orange-500','from-teal-400 to-emerald-600'][i-1]
                    }`} />
                  ))}
                </div>
                <div className="flex flex-col">
                  <div className="flex gap-0.5">{[1,2,3,4,5].map(i => <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />)}</div>
                  <span className="font-medium text-slate-700">Trusted by 1000+ entrepreneurs</span>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Hero visual */}
          <Reveal delay={300}>
            <div className="relative">
              <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-emerald-500/20 ring-1 ring-white/60">
                <img
                  src="https://images.unsplash.com/photo-1573164713988-8665fc963095?w=1100&q=75"
                  alt="Young Tamil Nadu entrepreneur working on digital business"
                  className="w-full h-[480px] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-tr from-emerald-900/40 via-transparent to-sky-900/30" />
              </div>
              {/* Floating cards */}
              <div className="absolute -left-4 top-10 bg-white/90 backdrop-blur-xl rounded-2xl p-4 shadow-xl border border-white animate-float">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center"><TrendingUp className="w-5 h-5 text-emerald-700" /></div>
                  <div>
                    <div className="text-xs text-slate-500">Growth</div>
                    <div className="font-bold text-slate-900">+248% YoY</div>
                  </div>
                </div>
              </div>
              <div className="absolute -right-4 bottom-10 bg-white/90 backdrop-blur-xl rounded-2xl p-4 shadow-xl border border-white animate-float" style={{ animationDelay: '0.8s' }}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-100 flex items-center justify-center"><Users className="w-5 h-5 text-sky-700" /></div>
                  <div>
                    <div className="text-xs text-slate-500">Community</div>
                    <div className="font-bold text-slate-900">1000+ Members</div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Counters */}
        <div className="relative max-w-7xl mx-auto px-6 pb-16">
          <Reveal>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-white/80 backdrop-blur-xl rounded-3xl border border-emerald-100 shadow-xl shadow-emerald-500/10 p-6 md:p-8">
              {[
                { v: 1000, s: "+", label: "Members" },
                { v: 500, s: "+", label: "Training Sessions" },
                { v: 6, s: "+", label: "Product Categories" },
                { v: 100, s: "%", label: "Growth Mindset" },
              ].map(c => (
                <div key={c.label} className="text-center">
                  <div className="font-display text-3xl md:text-4xl font-extrabold bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent">
                    <Counter end={c.v} suffix={c.s} />
                  </div>
                  <div className="text-xs md:text-sm text-slate-600 mt-1 font-medium">{c.label}</div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="py-24 px-6 bg-white">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-14 items-center">
          <Reveal>
            <div className="relative">
              <div className="absolute -inset-4 bg-gradient-to-br from-emerald-200 to-sky-200 rounded-3xl blur-2xl opacity-50" />
              <img src="https://images.unsplash.com/photo-1552664730-d307ca884978?w=1000&q=75" alt="NEWLIFE entrepreneurs collaborating" className="relative rounded-3xl shadow-2xl w-full h-[460px] object-cover" />
            </div>
          </Reveal>
          <Reveal delay={150}>
            <div>
              <span className="text-emerald-700 text-xs font-bold uppercase tracking-widest">About NEWLIFE</span>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold mt-3 text-slate-900 leading-tight">
                A modern platform for <span className="text-emerald-700">ambitious minds</span>
              </h2>
              <p className="mt-5 text-slate-600 leading-relaxed">
                NEWLIFE E-Commerce is a modern business platform helping people develop entrepreneurial skills, financial growth, leadership qualities, and digital business knowledge. We build futures — one entrepreneur at a time.
              </p>
              <div className="mt-6 space-y-3">
                {["Practical training led by real achievers","Real e-commerce platform with multiple categories","Mentorship, community and lifelong learning"].map(t => (
                  <div key={t} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span className="text-slate-700">{t}</span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-24 px-6 bg-gradient-to-b from-slate-50 to-white">
        <div className="max-w-7xl mx-auto">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="text-emerald-700 text-xs font-bold uppercase tracking-widest">What We Offer</span>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold mt-3 text-slate-900">Everything you need to grow</h2>
              <p className="mt-4 text-slate-600">A complete ecosystem of learning, mentorship and digital business tools.</p>
            </div>
          </Reveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={i * 60}>
                <div className="group relative bg-white rounded-2xl p-6 border border-slate-200/70 hover:border-emerald-300 shadow-sm hover:shadow-2xl hover:shadow-emerald-500/10 transition-all hover:-translate-y-1 h-full">
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-emerald-50/0 to-sky-50/0 group-hover:from-emerald-50 group-hover:to-sky-50 transition-all" />
                  <div className="relative">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30 group-hover:scale-110 transition-transform">
                      <f.icon className="w-6 h-6" />
                    </div>
                    <h3 className="mt-4 font-display font-bold text-lg text-slate-900">{f.title}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* PRODUCTS */}
      <section id="products" className="py-24 px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="text-emerald-700 text-xs font-bold uppercase tracking-widest">Product Categories</span>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold mt-3 text-slate-900">Sell what people love everyday</h2>
              <p className="mt-4 text-slate-600">Multiple high-demand categories built for modern Indian households.</p>
            </div>
          </Reveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((c, i) => (
              <Reveal key={c.title} delay={i * 80}>
                <div className="group relative rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl transition-all cursor-pointer">
                  <img src={c.img} alt={c.title} className="w-full h-64 object-cover group-hover:scale-110 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
                  <div className="absolute top-4 left-4 w-11 h-11 rounded-xl bg-white/95 backdrop-blur flex items-center justify-center text-emerald-700 shadow-lg">
                    <c.icon className="w-5 h-5" />
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                    <h3 className="font-display font-bold text-xl">{c.title}</h3>
                    <p className="text-white/80 text-sm mt-1">{c.desc}</p>
                    <div className="mt-3 flex items-center gap-1 text-amber-300 text-sm font-semibold opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all">
                      Explore <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE */}
      <section className="py-24 px-6 bg-gradient-to-br from-emerald-900 via-emerald-800 to-sky-900 text-white relative overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-400/20 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-sky-400/20 rounded-full blur-3xl" />
        <div className="relative max-w-7xl mx-auto">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="text-amber-300 text-xs font-bold uppercase tracking-widest">Why NEWLIFE</span>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold mt-3">Why choose NEWLIFE</h2>
              <p className="mt-4 text-white/70">Seven reasons people across Tamil Nadu trust us with their growth journey.</p>
            </div>
          </Reveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {whyChoose.map((w, i) => (
              <Reveal key={w.title} delay={i * 60}>
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-6 hover:bg-white/10 hover:border-amber-300/40 transition-all hover:-translate-y-1 h-full">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/30">
                    <w.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="mt-4 font-display font-bold text-lg">{w.title}</h3>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* TRAINING */}
      <section id="training" className="py-24 px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="text-emerald-700 text-xs font-bold uppercase tracking-widest">Free Program</span>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold mt-3 text-slate-900">Free Entrepreneurship Training Program</h2>
              <p className="mt-4 text-slate-600">Live, practical and led by people who have actually done it.</p>
            </div>
          </Reveal>
          <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-5">
            {training.map((t, i) => (
              <Reveal key={t.title} delay={i * 80}>
                <div className="relative bg-gradient-to-br from-white to-emerald-50/50 border border-emerald-100 rounded-2xl p-6 hover:shadow-xl hover:shadow-emerald-500/10 transition-all hover:-translate-y-1 h-full">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center text-white shadow-md">
                    <t.icon className="w-6 h-6" />
                  </div>
                  <h3 className="mt-4 font-display font-bold text-slate-900">{t.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal delay={200}>
            <div className="mt-10 text-center">
              <Link to="/login?tab=signup">
                <Button size="lg" className="bg-gradient-to-r from-emerald-600 to-sky-600 hover:shadow-2xl hover:shadow-emerald-500/40 text-white rounded-full px-8 h-12">
                  Join Free Training <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-24 px-6 bg-gradient-to-b from-slate-50 to-white">
        <div className="max-w-7xl mx-auto">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="text-emerald-700 text-xs font-bold uppercase tracking-widest">Success Stories</span>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold mt-3 text-slate-900">Real entrepreneurs. Real growth.</h2>
            </div>
          </Reveal>
          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 100}>
                <div className="relative bg-white rounded-3xl p-8 border border-slate-200 shadow-sm hover:shadow-2xl hover:shadow-emerald-500/10 transition-all hover:-translate-y-1 h-full">
                  <div className="flex gap-0.5 mb-4">{[1,2,3,4,5].map(i => <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />)}</div>
                  <p className="text-slate-700 leading-relaxed">"{t.text}"</p>
                  <div className="mt-6 flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center text-white font-bold">{t.name[0]}</div>
                    <div>
                      <div className="font-display font-bold text-slate-900">{t.name}</div>
                      <div className="text-xs text-emerald-700 font-semibold">{t.role}</div>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* LEAD CAPTURE */}
      <LeadCaptureSection />

      {/* CTA BANNER */}
      <section className="py-20 px-6">
        <div className="max-w-6xl mx-auto relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-sky-700 p-10 md:p-16 text-white shadow-2xl shadow-emerald-500/30">
          <div className="absolute -top-20 -right-20 w-80 h-80 bg-amber-400/30 rounded-full blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-sky-400/30 rounded-full blur-3xl" />
          <div className="relative grid md:grid-cols-2 gap-8 items-center">
            <div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold leading-tight">Start Your Growth Journey Today!</h2>
              <p className="mt-4 text-white/85 text-lg">Join 1000+ entrepreneurs already building their future with NEWLIFE.</p>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <Link to="/login?tab=signup">
                <Button size="lg" className="bg-white text-emerald-700 hover:bg-amber-50 rounded-full h-12 px-7 font-semibold shadow-xl">
                  Register Now <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
              <a href="#training">
                <Button size="lg" variant="outline" className="rounded-full border-2 border-white/80 text-white bg-white/10 hover:bg-white/20 h-12 px-7 backdrop-blur">
                  Join Free Training
                </Button>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT */}
      <section id="contact" className="py-24 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-12">
              <span className="text-emerald-700 text-xs font-bold uppercase tracking-widest">Get in Touch</span>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold mt-3 text-slate-900">Let's build your future together</h2>
            </div>
          </Reveal>
          <div className="grid md:grid-cols-3 gap-5">
            {[
              { icon: Phone, label: "Phone", value: "9087843077", href: "tel:+919087843077" },
              { icon: Mail, label: "Email", value: "newlifeecommerce7@gmail.com", href: "mailto:newlifeecommerce7@gmail.com" },
              { icon: Globe, label: "Website", value: "www.newlifeecom.shop", href: "https://www.newlifeecom.shop" },
            ].map((c, i) => (
              <Reveal key={c.label} delay={i * 100}>
                <a href={c.href} className="group block bg-gradient-to-br from-white to-emerald-50/40 border border-emerald-100 rounded-3xl p-8 text-center hover:shadow-2xl hover:shadow-emerald-500/10 transition-all hover:-translate-y-1">
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                    <c.icon className="w-6 h-6" />
                  </div>
                  <div className="mt-4 text-xs uppercase tracking-wider text-slate-500 font-semibold">{c.label}</div>
                  <div className="mt-1 font-display font-bold text-slate-900 break-all">{c.value}</div>
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-slate-950 text-slate-300 pt-16 pb-8 px-6 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-px bg-gradient-to-r from-transparent via-emerald-500/50 to-transparent" />
        <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center text-white font-bold">N</div>
              <div>
                <div className="font-display font-bold text-white text-lg">NEWLIFE E-Commerce</div>
                <div className="text-xs text-emerald-400">Your Growth Is Our Mission.</div>
              </div>
            </div>
            <p className="mt-4 text-sm text-slate-400 max-w-md leading-relaxed">
              Empowering Tamil Nadu youth through entrepreneurship training, leadership development and digital business opportunities.
            </p>
            <div className="mt-5 flex gap-3">
              {[Facebook, Instagram, Youtube].map((Icon, i) => (
                <a key={i} href="#" className="w-10 h-10 rounded-full bg-white/5 hover:bg-emerald-500 hover:text-white flex items-center justify-center transition-all">
                  <Icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          </div>
          <div>
            <h4 className="font-display font-bold text-white mb-4">Quick Links</h4>
            <div className="space-y-2 text-sm">
              {[
                { l: "About", h: "#about" },
                { l: "Features", h: "#features" },
                { l: "Products", h: "#products" },
                { l: "Training", h: "#training" },
                { l: "Contact", h: "#contact" },
              ].map(l => (
                <a key={l.l} href={l.h} className="block text-slate-400 hover:text-emerald-400 transition">{l.l}</a>
              ))}
            </div>
          </div>
          <div>
            <h4 className="font-display font-bold text-white mb-4">Contact</h4>
            <div className="space-y-3 text-sm text-slate-400">
              <a href="tel:+919087843077" className="flex items-start gap-2 hover:text-emerald-400"><Phone className="w-4 h-4 mt-0.5" /> 9087843077</a>
              <a href="mailto:newlifeecommerce7@gmail.com" className="flex items-start gap-2 hover:text-emerald-400 break-all"><Mail className="w-4 h-4 mt-0.5 flex-shrink-0" /> newlifeecommerce7@gmail.com</a>
              <a href="https://www.newlifeecom.shop" className="flex items-start gap-2 hover:text-emerald-400"><Globe className="w-4 h-4 mt-0.5" /> www.newlifeecom.shop</a>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-12 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-3 text-xs text-slate-500">
          <p>© 2026 NEWLIFE GLOBAL E-COMMERCE PVT LTD. All rights reserved.</p>
          <p className="text-emerald-400 font-semibold">Your Growth Is Our Mission.</p>
        </div>
      </footer>
    </div>
  );
};

export default GrowthLanding;
