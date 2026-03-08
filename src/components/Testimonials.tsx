import { Star, Quote } from "lucide-react";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";

const testimonials = [
  {
    name: "Priya Sharma",
    role: "Team Leader",
    text: "NEWLIFE changed my life. I started with zero experience and now I lead a team of 50+ members. The training and support system is incredible.",
  },
  {
    name: "Rajesh Kumar",
    role: "Senior Partner",
    text: "The products are genuine and the business model is transparent. In just 8 months, I achieved financial freedom. Highly recommended!",
  },
  {
    name: "Anitha Devi",
    role: "Star Achiever",
    text: "As a homemaker, NEWLIFE gave me the opportunity to earn independently. The flexible work model is perfect for anyone looking to grow.",
  },
];

const Testimonials = () => {
  const ref = useScrollReveal();

  return (
    <section className="section-padding relative" ref={ref}>
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16 scroll-reveal">
          <span className="text-sm font-semibold text-primary uppercase tracking-widest">Testimonials</span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-4">
            Success Stories
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {testimonials.map((t, i) => (
            <div key={t.name} className="scroll-reveal glass-card p-8 relative hover:shadow-lg transition-all duration-300" style={{ transitionDelay: `${i * 100}ms` }}>
              <Quote className="w-8 h-8 text-primary/15 absolute top-6 right-6" />
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center font-display font-bold text-primary text-lg">
                  {t.name[0]}
                </div>
                <div>
                  <h4 className="font-display font-bold text-foreground text-sm">{t.name}</h4>
                  <span className="text-xs text-accent font-semibold">{t.role}</span>
                </div>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed mb-4">{t.text}</p>
              <div className="flex gap-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-accent text-accent" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
