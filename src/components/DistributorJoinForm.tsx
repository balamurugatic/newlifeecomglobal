import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Send, CheckCircle, User, Phone, MapPin, Package } from "lucide-react";

const states = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

const productOptions = [
  "Health Care Products", "Personal Care Products", "Daily Use Products", "All Products",
];

const DistributorJoinForm = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "", mobile: "", whatsapp_number: "", city: "", state: "Tamil Nadu", interested_products: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.full_name.trim() || !formData.mobile.trim()) {
      toast({ title: "Please fill required fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("distributor_leads").insert({
      full_name: formData.full_name.trim(),
      mobile: formData.mobile.trim(),
      whatsapp_number: formData.whatsapp_number.trim() || formData.mobile.trim(),
      city: formData.city.trim(),
      state: formData.state,
      interested_products: formData.interested_products,
    });
    setLoading(false);

    if (error) {
      toast({ title: "Submission failed", description: error.message, variant: "destructive" });
      return;
    }

    // Send WhatsApp notification to admin
    const adminMsg = encodeURIComponent(
      `🆕 New Distributor Lead!\n\nName: ${formData.full_name}\nMobile: ${formData.mobile}\nWhatsApp: ${formData.whatsapp_number || formData.mobile}\nCity: ${formData.city}\nState: ${formData.state}\nInterested: ${formData.interested_products}`
    );
    window.open(`https://wa.me/919087843077?text=${adminMsg}`, "_blank");

    navigate("/welcome", { state: { name: formData.full_name, whatsapp: formData.whatsapp_number || formData.mobile } });
  };

  return (
    <section id="distributor-join" className="section-padding bg-secondary relative leaf-pattern">
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid md:grid-cols-2 gap-16 items-center">
          <div>
            <span className="text-sm font-semibold text-primary uppercase tracking-widest">Become a Distributor</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-6">
              Join <span className="text-gradient">NEWLIFE</span> Family
            </h2>
            <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
              Start your entrepreneurial journey with India's fastest-growing wellness company.
            </p>
            <div className="space-y-4">
              {[
                "Clear, published terms and refund policy",
                "Income depends only on genuine product sales — no guaranteed earnings",
                "Free training & mentorship program",
                "Government recognized company (DPIIT, FSSAI)",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                    <CheckCircle className="w-4 h-4 text-primary-foreground" />
                  </div>
                  <span className="text-foreground text-sm">{item}</span>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="glass-card p-8 md:p-10 space-y-5">
            <h3 className="font-display text-2xl font-bold text-foreground mb-2">Apply as Distributor</h3>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Full Name *</Label>
              <div className="relative">
                <User className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                <Input placeholder="Enter your full name" value={formData.full_name} onChange={(e) => setFormData({ ...formData, full_name: e.target.value })} required className="h-12 pl-10 bg-secondary border-border rounded-xl" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Mobile *</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                  <Input type="tel" placeholder="Mobile" value={formData.mobile} onChange={(e) => setFormData({ ...formData, mobile: e.target.value })} required className="h-12 pl-10 bg-secondary border-border rounded-xl" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">WhatsApp</Label>
                <Input type="tel" placeholder="WhatsApp number" value={formData.whatsapp_number} onChange={(e) => setFormData({ ...formData, whatsapp_number: e.target.value })} className="h-12 bg-secondary border-border rounded-xl" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">City</Label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                  <Input placeholder="City" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className="h-12 pl-10 bg-secondary border-border rounded-xl" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">State</Label>
                <select value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} className="h-12 w-full rounded-xl border border-border bg-secondary px-3 text-sm">
                  {states.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Interested Products</Label>
              <div className="relative">
                <Package className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground" />
                <select value={formData.interested_products} onChange={(e) => setFormData({ ...formData, interested_products: e.target.value })} className="h-12 w-full rounded-xl border border-border bg-secondary pl-10 pr-3 text-sm">
                  <option value="">Select products</option>
                  {productOptions.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            <Button type="submit" size="lg" disabled={loading} className="w-full btn-gold rounded-full text-base py-6 font-semibold">
              <Send className="mr-2 w-5 h-5" /> {loading ? "Submitting..." : "Submit Application"}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
};

export default DistributorJoinForm;
