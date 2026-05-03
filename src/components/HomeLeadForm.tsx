import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Send, User, Phone, MapPin, Sparkles } from "lucide-react";

const interests = ["Business Opportunity", "Health Care Products", "Personal Care Products", "Become Distributor", "General Inquiry"];

const HomeLeadForm = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ full_name: "", mobile: "", city: "", interest: "Business Opportunity", notes: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.mobile.trim()) {
      toast({ title: "Name & mobile are required", variant: "destructive" });
      return;
    }
    if (!/^\d{10}$/.test(form.mobile.trim())) {
      toast({ title: "Enter valid 10-digit mobile", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("distributor_leads").insert({
      full_name: form.full_name.trim(),
      mobile: form.mobile.trim(),
      whatsapp_number: form.mobile.trim(),
      city: form.city.trim(),
      state: "Tamil Nadu",
      interested_products: form.interest,
      interest: form.interest,
      notes: form.notes.trim() || null,
      source: "HomePage Lead Form",
    });
    setLoading(false);
    if (error) {
      toast({ title: "Submission failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Thank you! 🎉", description: "Our team will contact you shortly." });
    setForm({ full_name: "", mobile: "", city: "", interest: "Business Opportunity", notes: "" });
  };

  return (
    <section id="get-in-touch" className="section-padding bg-background">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary uppercase tracking-widest">
            <Sparkles className="w-4 h-4" /> Get In Touch
          </span>
          <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mt-3">
            Quick <span className="text-gradient">Enquiry Form</span>
          </h2>
          <p className="text-muted-foreground mt-3">Share your details — we'll get back within 24 hours.</p>
        </div>

        <form onSubmit={handleSubmit} className="glass-card p-6 md:p-8 space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Full Name *</Label>
              <div className="relative">
                <User className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                <Input value={form.full_name} maxLength={100} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Your name" className="h-12 pl-10" required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mobile *</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                <Input type="tel" value={form.mobile} maxLength={10} onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") })} placeholder="10-digit mobile" className="h-12 pl-10" required />
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">City</Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                <Input value={form.city} maxLength={80} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Your city" className="h-12 pl-10" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Interested In</Label>
              <select value={form.interest} onChange={(e) => setForm({ ...form, interest: e.target.value })} className="h-12 w-full rounded-md border border-input bg-background px-3 text-sm">
                {interests.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Message (optional)</Label>
            <Textarea value={form.notes} maxLength={500} rows={3} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Tell us a bit about what you're looking for..." />
          </div>

          <Button type="submit" size="lg" disabled={loading} className="w-full btn-gold rounded-full text-base py-6 font-semibold">
            <Send className="mr-2 w-5 h-5" /> {loading ? "Submitting..." : "Submit Enquiry"}
          </Button>
          <p className="text-xs text-center text-muted-foreground">Your details are secure and go directly to our admin team.</p>
        </form>
      </div>
    </section>
  );
};

export default HomeLeadForm;
