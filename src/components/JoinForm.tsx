import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Send, CheckCircle } from "lucide-react";

const JoinForm = () => {
  const { toast } = useToast();
  const [formData, setFormData] = useState({ name: "", mobile: "", city: "", occupation: "" });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({ title: "Application Submitted!", description: "Welcome to NEWLIFE! We'll contact you soon." });
    setSubmitted(true);
    setFormData({ name: "", mobile: "", city: "", occupation: "" });
    setTimeout(() => setSubmitted(false), 5000);
  };

  return (
    <section id="join" className="section-padding bg-secondary">
      <div className="max-w-7xl mx-auto">
        <div className="grid md:grid-cols-2 gap-16 items-center">
          <div>
            <span className="text-sm font-semibold text-primary uppercase tracking-widest">Join Us</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-6">
              Join <span className="text-gradient">NEWLIFE</span> Today
            </h2>
            <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
              Fill out the form to get started on your journey to financial freedom and personal growth with NEWLIFE.
            </p>
            <div className="space-y-4">
              {[
                "Flexible hours — work from anywhere",
                "Generous income & bonuses",
                "Free training & mentorship",
                "Be part of a growing community",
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
            {submitted ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8 text-primary" />
                </div>
                <h3 className="font-display text-2xl font-bold text-foreground mb-2">Thank You!</h3>
                <p className="text-muted-foreground">Your application has been submitted. We'll reach out to you soon!</p>
              </div>
            ) : (
              <>
                <h3 className="font-display text-2xl font-bold text-foreground mb-2">Apply Now</h3>
                <Input
                  placeholder="Full Name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className="h-12 bg-secondary border-border"
                />
                <Input
                  type="tel"
                  placeholder="Mobile Number"
                  value={formData.mobile}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  required
                  className="h-12 bg-secondary border-border"
                />
                <Input
                  placeholder="City"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  required
                  className="h-12 bg-secondary border-border"
                />
                <Input
                  placeholder="Occupation"
                  value={formData.occupation}
                  onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                  className="h-12 bg-secondary border-border"
                />
                <Button type="submit" size="lg" className="w-full bg-primary text-primary-foreground hover:bg-primary/90 text-base py-6 font-semibold">
                  <Send className="mr-2 w-5 h-5" /> Submit Application
                </Button>
              </>
            )}
          </form>
        </div>
      </div>
    </section>
  );
};

export default JoinForm;
