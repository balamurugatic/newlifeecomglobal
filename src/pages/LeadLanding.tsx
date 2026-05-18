import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, Star, TrendingUp, Users, Smartphone, Clock, BookOpen, Shield, Infinity, ChevronDown } from "lucide-react";
import SEO from "@/components/SEO";

const ADMIN_WHATSAPP = "919087843077";

const benefits = [
  { icon: Smartphone, text: "Work from Mobile" },
  { icon: Clock, text: "Part-Time / Full-Time Option" },
  { icon: BookOpen, text: "Step-by-Step Training Support" },
  { icon: Shield, text: "Proven Business System" },
  { icon: Infinity, text: "Unlimited Income Potential" },
];

const testimonials = [
  {
    name: "Priya Sharma",
    city: "Chennai",
    result: "Earning ₹25,000/month part-time",
    initials: "PS",
    color: "hsl(145 55% 28%)",
    stars: 5,
  },
  {
    name: "Ramesh Kumar",
    city: "Coimbatore",
    result: "Left 9-to-5, now full-time ₹60,000/month",
    initials: "RK",
    color: "hsl(42 85% 50%)",
    stars: 5,
  },
  {
    name: "Anitha Devi",
    city: "Madurai",
    result: "Started with zero experience, now team leader",
    initials: "AD",
    color: "hsl(200 70% 40%)",
    stars: 5,
  },
];

const incomeProof = [
  { amount: "₹12,500", period: "Week 1", label: "Starter Earnings" },
  { amount: "₹38,000", period: "Month 1", label: "First Month" },
  { amount: "₹85,000", period: "Month 3", label: "Growing Team" },
  { amount: "₹1,50,000+", period: "Month 6", label: "Leadership Bonus" },
];

const LeadLanding = () => {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    city: "",
    source: "",
    interest: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.mobile.trim() || !form.source || !form.interest) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    if (!/^\d{10}$/.test(form.mobile.replace(/\s/g, ""))) {
      toast({ title: "Please enter a valid 10-digit mobile number", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from("distributor_leads").insert({
        full_name: form.name.trim(),
        mobile: form.mobile.trim(),
        city: form.city.trim() || null,
        state: "Tamil Nadu",
        source: form.source,
        interest: form.interest,
        status: "new",
      });
      if (error) throw error;

      // Send admin WhatsApp alert
      const adminMsg = encodeURIComponent(
        `🔔 *New Lead Alert – NEWLIFE*\n\n👤 *Name:* ${form.name}\n📱 *Mobile:* ${form.mobile}\n🏙️ *City:* ${form.city || "N/A"}\n📣 *Source:* ${form.source}\n💼 *Interest:* ${form.interest}\n\nReply quickly! ⚡`
      );
      window.open(`https://wa.me/${ADMIN_WHATSAPP}?text=${adminMsg}`, "_blank");

      setSubmitted(true);
    } catch {
      toast({ title: "Something went wrong. Please try again.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const sendLeadWelcome = () => {
    const num = form.mobile.replace(/\D/g, "");
    const fullNum = num.startsWith("91") ? num : `91${num}`;
    const msg = encodeURIComponent(
      `Hi ${form.name}! 👋\n\nThanks for your interest in *NEWLIFE GLOBAL*! 🌿\n\n✅ Watch this intro video:\nhttps://youtu.be/example\n\n📲 Join our WhatsApp community:\nhttps://chat.whatsapp.com/example\n\n📚 Free Training:\nhttps://newlifeglobalecommerce.lovable.app/training\n\n— Team NEWLIFE 🌱`
    );
    window.open(`https://wa.me/${fullNum}?text=${msg}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-background font-body">
      <SEO
        title="Start Your Own Business from Home | NEWLIFE Opportunity"
        description="Join India's fastest growing wellness business. Get free training, work part-time or full-time and build unlimited income with NEWLIFE."
        path="/leads"
      />
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/95 via-primary to-primary/80 text-primary-foreground py-20 px-4">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 left-10 w-64 h-64 rounded-full bg-accent blur-3xl" />
          <div className="absolute bottom-10 right-10 w-96 h-96 rounded-full bg-white blur-3xl" />
        </div>
        <div className="relative max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 bg-accent/20 border border-accent/40 rounded-full px-4 py-1.5 text-sm font-medium text-accent">
            🌱 India's Fastest Growing Wellness Business
          </div>
          <h1 className="font-display text-4xl md:text-6xl font-bold leading-tight">
            Start Your <span className="text-accent">Digital Income</span> Opportunity with NEWLIFE
          </h1>
          <p className="text-lg md:text-xl text-primary-foreground/80 max-w-2xl mx-auto leading-relaxed">
            Join our digital entrepreneurs community.<br />
            <span className="font-semibold text-primary-foreground">No experience needed. Simple system. Daily support.</span>
          </p>
          <div className="flex flex-col items-center gap-3">
            <a
              href="#apply"
              className="inline-flex items-center gap-2 bg-accent hover:bg-accent/90 text-accent-foreground font-bold text-lg px-10 py-4 rounded-2xl shadow-lg transition-all hover:scale-105 hover:shadow-xl"
            >
              Apply Now →
            </a>
            <p className="text-sm text-primary-foreground/60 flex items-center gap-1">
              ⚡ Limited Seats Available – Get Full Details on WhatsApp
            </p>
          </div>
          <div className="animate-bounce mt-8 text-primary-foreground/40">
            <ChevronDown className="w-6 h-6 mx-auto" />
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="py-16 px-4 bg-card">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="font-display text-3xl font-bold text-foreground">Why Join NEWLIFE?</h2>
            <p className="text-muted-foreground mt-2">Everything you need to build a successful business</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {benefits.map((b, i) => (
              <div key={i} className="flex items-center gap-4 p-5 rounded-2xl border border-border bg-background hover:shadow-md transition-shadow">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <b.icon className="w-6 h-6 text-primary" />
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-primary flex-shrink-0" />
                  <span className="font-semibold text-foreground">{b.text}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* INCOME PROOF */}
      <section className="py-16 px-4 bg-gradient-to-br from-primary/5 to-accent/5">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="font-display text-3xl font-bold text-foreground">Real Income Proof</h2>
            <p className="text-muted-foreground mt-2">Sample earnings from our distributors</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {incomeProof.map((proof, i) => (
              <div key={i} className="bg-card border border-border rounded-2xl p-6 text-center shadow-sm hover:shadow-md transition-shadow">
                <div className="font-display text-2xl md:text-3xl font-bold text-primary">{proof.amount}</div>
                <div className="text-xs text-accent font-semibold mt-1 uppercase tracking-wide">{proof.period}</div>
                <div className="text-sm text-muted-foreground mt-1">{proof.label}</div>
                <div className="mt-3">
                  <TrendingUp className="w-5 h-5 text-primary mx-auto" />
                </div>
              </div>
            ))}
          </div>
          <div className="bg-muted/50 border border-border rounded-xl p-4 text-center">
            <p className="text-xs text-muted-foreground">
              ⚠️ <strong>Disclaimer:</strong> These are sample/illustrative earnings from active distributors. Individual results may vary based on effort, time invested, and market conditions. Income is not guaranteed.
            </p>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-16 px-4 bg-card">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="font-display text-3xl font-bold text-foreground">What Our Members Say</h2>
            <p className="text-muted-foreground mt-2">Real people, real results</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <div key={i} className="bg-background border border-border rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0"
                    style={{ backgroundColor: t.color }}
                  >
                    {t.initials}
                  </div>
                  <div>
                    <p className="font-bold text-foreground text-sm">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.city}</p>
                  </div>
                </div>
                <div className="flex gap-0.5">
                  {Array.from({ length: t.stars }).map((_, s) => (
                    <Star key={s} className="w-4 h-4 fill-accent text-accent" />
                  ))}
                </div>
                <p className="text-sm text-foreground italic">"{t.result}"</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LEAD FORM */}
      <section id="apply" className="py-16 px-4 bg-gradient-to-br from-primary via-primary/90 to-primary/80">
        <div className="max-w-lg mx-auto">
          {submitted ? (
            <div className="bg-card rounded-3xl p-8 text-center shadow-2xl space-y-5">
              <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                <CheckCircle className="w-10 h-10 text-primary" />
              </div>
              <h3 className="font-display text-2xl font-bold text-foreground">🎉 Application Received!</h3>
              <p className="text-muted-foreground">
                Thank you <strong className="text-foreground">{form.name}</strong>! Our team will contact you within 24 hours.
              </p>
              <div className="space-y-3">
                <Button onClick={sendLeadWelcome} className="w-full bg-primary hover:bg-primary/90 rounded-xl py-3">
                  📲 Get Details on WhatsApp
                </Button>
                <a
                  href="/"
                  className="block text-center text-sm text-muted-foreground hover:text-foreground underline"
                >
                  Visit NEWLIFE Website →
                </a>
              </div>
            </div>
          ) : (
            <div className="bg-card rounded-3xl p-8 shadow-2xl">
              <div className="text-center mb-6">
                <h2 className="font-display text-2xl font-bold text-foreground">Apply Now – Free</h2>
                <p className="text-muted-foreground text-sm mt-1">Fill in your details to get started</p>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Full Name *</label>
                  <Input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your full name"
                    className="h-12 rounded-xl border-border bg-background"
                    required
                    maxLength={100}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Mobile Number *</label>
                  <Input
                    name="mobile"
                    value={form.mobile}
                    onChange={handleChange}
                    placeholder="10-digit mobile number"
                    className="h-12 rounded-xl border-border bg-background"
                    required
                    maxLength={10}
                    inputMode="numeric"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">City</label>
                  <Input
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="Your city"
                    className="h-12 rounded-xl border-border bg-background"
                    maxLength={100}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">How did you find us? *</label>
                  <div className="relative">
                    <select
                      name="source"
                      value={form.source}
                      onChange={handleChange}
                      required
                      className="w-full h-12 rounded-xl border border-border bg-background px-3 text-sm text-foreground appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="">Select source</option>
                      <option value="Facebook">Facebook</option>
                      <option value="Instagram">Instagram</option>
                      <option value="YouTube">YouTube</option>
                      <option value="WhatsApp">WhatsApp</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">I'm interested in *</label>
                  <div className="relative">
                    <select
                      name="interest"
                      value={form.interest}
                      onChange={handleChange}
                      required
                      className="w-full h-12 rounded-xl border border-border bg-background px-3 text-sm text-foreground appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="">Select interest</option>
                      <option value="Products">Products</option>
                      <option value="Business">Business Opportunity</option>
                      <option value="Franchise">Franchise</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-14 text-lg font-bold bg-accent hover:bg-accent/90 text-accent-foreground rounded-xl shadow-lg hover:shadow-xl transition-all hover:scale-[1.01]"
                >
                  {submitting ? "Submitting..." : "Apply Now – Get Details on WhatsApp 📲"}
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  🔒 Your information is 100% private and secure
                </p>
              </form>
            </div>
          )}
        </div>
      </section>

      {/* FLOATING WHATSAPP BUTTON */}
      <a
        href={`https://wa.me/${ADMIN_WHATSAPP}`}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[#25D366] hover:bg-[#22c55e] text-white font-semibold py-3 px-5 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 animate-pulse"
      >
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893A11.821 11.821 0 0020.893 3.386"/>
        </svg>
        Talk Now
      </a>

      {/* FOOTER */}
      <footer className="bg-foreground/5 border-t border-border py-8 px-4 text-center">
        <p className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} NEWLIFE GLOBAL E-COMMERCE PVT LTD · All Rights Reserved
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          This is not a get-rich-quick scheme. Results depend on individual effort.
        </p>
      </footer>
    </div>
  );
};

export default LeadLanding;
