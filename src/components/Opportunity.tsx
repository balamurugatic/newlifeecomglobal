import { Wallet, TrendingUp, GraduationCap, Infinity, Globe, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";

const points = [
  { icon: Wallet, title: "Low Investment Opportunity", desc: "Start your business with minimal investment and maximum potential." },
  { icon: TrendingUp, title: "Proven Growth System", desc: "A tested business model that delivers results consistently." },
  { icon: GraduationCap, title: "Leadership Training & Support", desc: "Comprehensive training to develop your skills and leadership." },
  { icon: Infinity, title: "Unlimited Growth Potential", desc: "No ceiling on your earnings — grow as big as your ambition." },
  { icon: Globe, title: "Work From Anywhere", desc: "Flexible model that lets you work on your own terms." },
];

const Opportunity = () => {
  const ref = useScrollReveal();

  return (
    <section id="opportunity" className="section-padding relative" ref={ref}>
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16 scroll-reveal">
          <span className="text-sm font-semibold text-primary uppercase tracking-widest">Business Opportunity</span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-4">
            Why Join <span className="text-gradient">NEWLIFE</span>?
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          {points.map(({ icon: Icon, title, desc }, i) => (
            <div key={title} className="scroll-reveal glass-card p-6 hover:shadow-lg transition-all duration-300 hover:-translate-y-1" style={{ transitionDelay: `${i * 80}ms` }}>
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                <Icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-display text-lg font-bold text-foreground mb-2">{title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
        <div className="text-center scroll-reveal">
          <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
            <Button size="lg" className="btn-gold rounded-full text-base px-8 py-6 font-semibold animate-float">
              <MessageCircle className="mr-2 w-5 h-5" /> Join Now on WhatsApp
            </Button>
          </a>
        </div>
      </div>
    </section>
  );
};

export default Opportunity;
