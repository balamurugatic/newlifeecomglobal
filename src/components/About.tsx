import { Target, Users, TrendingUp, ShieldCheck } from "lucide-react";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";

const About = () => {
  const ref = useScrollReveal();

  return (
    <section id="about" className="section-padding relative leaf-pattern" ref={ref}>
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid md:grid-cols-2 gap-16 items-center">
          <div className="scroll-reveal">
            <span className="text-sm font-semibold text-primary uppercase tracking-widest">About Us</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-6">
              About <span className="text-gradient">NEWLIFE</span>
            </h2>
            <p className="text-muted-foreground text-lg leading-relaxed mb-6">
              NEWLIFE GLOBAL E-COMMERCE PVT LTD is a fast-growing Indian e-commerce company focused on high-quality health care and personal care products.
            </p>
            <p className="text-muted-foreground leading-relaxed mb-4">
              Our mission is to empower individuals with financial growth, leadership development, and business opportunities through a transparent and ethical system.
            </p>
            <p className="text-muted-foreground leading-relaxed">
              We provide training, support, and a strong platform for people to succeed.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: Target, title: "Mission Driven", desc: "Empowering lives through opportunity" },
              { icon: Users, title: "Strong Community", desc: "Growing network across India" },
              { icon: TrendingUp, title: "Proven System", desc: "Transparent growth model" },
              { icon: ShieldCheck, title: "Ethical Business", desc: "Trust & integrity first" },
            ].map(({ icon: Icon, title, desc }, i) => (
              <div key={title} className="scroll-reveal glass-card p-6 text-center hover:shadow-lg transition-all duration-300 hover:-translate-y-1" style={{ transitionDelay: `${i * 100}ms` }}>
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                  <Icon className="w-6 h-6 text-primary" />
                </div>
                <h3 className="font-display text-base font-bold text-foreground mb-1">{title}</h3>
                <p className="text-muted-foreground text-xs">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
