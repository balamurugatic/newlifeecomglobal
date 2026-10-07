import { ArrowRight, ShoppingBag, HeartPulse, Briefcase, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import heroBg from "@/assets/newlife-hero.jpg";

const pillars = [
  { icon: ShoppingBag, title: "E-Commerce", desc: "Quality products for everyday life" },
  { icon: HeartPulse, title: "Healthcare", desc: "Wellness solutions for a healthier lifestyle" },
  { icon: Briefcase, title: "Business", desc: "Learn, build and grow your business" },
  { icon: TrendingUp, title: "Wealth Creation", desc: "Create opportunities for a stronger future" },
];

const Hero = () => (
  <section className="relative overflow-hidden bg-background">
    <div className="absolute -top-40 -right-40 w-[36rem] h-[36rem] rounded-full bg-cream blur-3xl pointer-events-none" />
    <div className="relative max-w-7xl mx-auto px-6 pt-16 pb-16 md:pt-24 md:pb-20 grid lg:grid-cols-12 gap-14 items-center">
      <div className="lg:col-span-6 animate-hero-fade">
        <p className="brand-sweep font-display text-sm md:text-base font-bold tracking-[0.22em] uppercase">
          NEWLIFE GLOBAL PRIVATE LIMITED
        </p>
        <p className="luxe-eyebrow mt-3">Where Opportunity Meets Growth</p>
        <h1 className="font-display text-[2.1rem] sm:text-5xl lg:text-[3.5rem] font-extrabold leading-[1.1] tracking-tight mt-8 mb-6">
          <span className="text-royal">Empowering Every Family Through</span>{" "}
          <br className="hidden lg:block" />
          <span className="text-emerald">Commerce,</span>{" "}
          <span className="text-primary">Healthcare &amp;</span>{" "}
          <br className="hidden lg:block" />
          <span className="text-royal">Wealth Creation</span>
        </h1>
        <p className="text-lg font-light text-muted-foreground leading-relaxed max-w-lg mb-10">
          A trusted platform for quality products, better opportunities, and meaningful growth for every family.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 animate-hero-fade-delay">
          <Link
            to="/shop"
            className="btn-hero-primary group inline-flex items-center justify-center rounded-xl px-7 h-14 text-sm font-semibold tracking-wide"
          >
            Explore Our Products
            <ArrowRight className="ml-2 w-4 h-4 transition-transform group-hover:translate-x-1" />
          </Link>
          <a
            href="#about"
            className="group inline-flex items-center justify-center rounded-xl px-7 h-14 text-sm font-semibold tracking-wide bg-background border-2 border-royal text-royal transition-all hover:-translate-y-0.5 hover:bg-secondary"
          >
            Discover NEWLIFE
            <ArrowRight className="ml-2 w-4 h-4 transition-transform group-hover:translate-x-1" />
          </a>
        </div>
      </div>

      <div className="lg:col-span-6 relative animate-hero-fade-delay">
        <div className="absolute -inset-6 rounded-[2.5rem] border border-accent/30 pointer-events-none" />
        <div className="relative rounded-[1.75rem] overflow-hidden hero-glow aspect-[4/3] animate-float" style={{ animationDuration: "7s" }}>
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
      </div>
    </div>

    <div className="relative max-w-7xl mx-auto px-6 pb-20 md:pb-28">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {pillars.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="luxe-card !rounded-xl p-6">
            <Icon className="w-7 h-7 text-royal mb-4" strokeWidth={1.5} />
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-foreground mb-2">{title}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export default Hero;
