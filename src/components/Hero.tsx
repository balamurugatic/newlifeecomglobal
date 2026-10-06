import { Button } from "@/components/ui/button";
import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import heroBg from "@/assets/newlife-hero.jpg";

const Hero = () => (
  <section className="relative overflow-hidden bg-background">
    <div className="absolute -top-40 -right-40 w-[36rem] h-[36rem] rounded-full bg-cream blur-3xl pointer-events-none" />
    <div className="relative max-w-7xl mx-auto px-6 pt-14 pb-20 md:pt-20 md:pb-28 grid lg:grid-cols-12 gap-12 items-center">
      <div className="lg:col-span-6 animate-hero-fade">
        <span className="luxe-eyebrow mb-6">Est. India · Your Growth Is Our Mission</span>
        <h1 className="font-display text-4xl md:text-5xl lg:text-[3.6rem] font-semibold text-foreground leading-[1.08] tracking-tight mt-5 mb-6">
          Empowering Every Family Through Commerce,{" "}
          <span className="text-primary">Healthcare</span> &amp;{" "}
          <span className="text-primary">Wealth Creation</span>
        </h1>
        <p className="text-lg text-muted-foreground leading-relaxed max-w-xl mb-10">
          India's trusted platform to learn, earn and grow — premium products, real opportunities and proven
          training for the next generation of entrepreneurs.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 animate-hero-fade-delay">
          <Link to="/shop">
            <Button size="lg" className="btn-gold rounded-full px-8 h-14 text-sm tracking-wider font-semibold group w-full sm:w-auto">
              EXPLORE PRODUCTS
              <ArrowRight className="ml-2 w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Button>
          </Link>
          <Link to="/login?tab=signup">
            <Button size="lg" variant="outline" className="rounded-full px-8 h-14 text-sm tracking-wider font-semibold border-accent text-foreground bg-background hover:bg-cream hover:border-primary transition-all w-full sm:w-auto">
              JOIN NEWLIFE
            </Button>
          </Link>
        </div>
        <div className="mt-10 flex items-center gap-3 text-sm text-muted-foreground">
          <ShieldCheck className="w-5 h-5 text-accent" />
          Government of India Recognized Startup · DPIIT
        </div>
      </div>

      <div className="lg:col-span-6 relative animate-hero-fade-delay">
        <div className="absolute -inset-3 rounded-[2rem] border border-accent/40 translate-x-4 translate-y-4" />
        <div className="relative rounded-[1.75rem] overflow-hidden shadow-[var(--shadow-elevated)] aspect-[4/3]">
          <img
            src={heroBg}
            alt="NEWLIFE Global families, entrepreneurs and healthcare"
            width={1920}
            height={1080}
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="absolute -bottom-6 left-6 luxe-card px-5 py-4 flex items-center gap-3 animate-float">
          <span className="w-10 h-10 rounded-full bg-cream flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-primary" />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">Learn · Earn · Grow</p>
            <p className="text-xs text-muted-foreground">Premium products & training</p>
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default Hero;
