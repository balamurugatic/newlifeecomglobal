import { ArrowRight, ShoppingBag, HeartPulse, Briefcase, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import heroBg from "@/assets/newlife-family-premium.jpg?format=webp&quality=85";
import { Button } from "@/components/ui/button";

const pillars = [
  { icon: ShoppingBag, title: "E-Commerce", desc: "Quality products for everyday life" },
  { icon: HeartPulse, title: "Healthcare", desc: "Wellness solutions for a healthier lifestyle" },
  { icon: Briefcase, title: "Business", desc: "Learn, build and grow your business" },
  { icon: TrendingUp, title: "Wealth Creation", desc: "Create opportunities for a stronger future" },
];

const Hero = () => (
  <section className="family-home relative overflow-hidden bg-background">
    <div className="family-hero relative">
      <img src={heroBg} alt="A joyful family sharing a moment together in a sunlit home" width={1920} height={1024} {...{ fetchpriority: "high" }} decoding="async" className="family-hero-photo" />
      <div className="family-hero-wash absolute inset-0 pointer-events-none" />
      <div className="family-hero-inner relative max-w-7xl mx-auto px-6 md:px-10 flex items-center">
        <div className="family-hero-copy animate-hero-fade">
          <p className="luxe-eyebrow">Where Opportunity Meets Growth</p>
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold leading-[1.04] mt-6 mb-5">NEWLIFE<br /><span className="brand-sweep">GLOBAL</span></h1>
          <p className="font-display text-2xl sm:text-3xl font-medium leading-tight mb-5">For the life you love.<br /><span className="text-accent">For the people you love.</span></p>
          <p className="text-base md:text-lg text-muted-foreground leading-relaxed max-w-sm mb-8">Quality essentials, everyday wellbeing and meaningful opportunities — for your family, and your future.</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button asChild size="lg" className="family-shop-button rounded-full px-6 h-12 group"><Link to="/shop">Explore Our Products <ArrowRight className="transition-transform group-hover:translate-x-1" /></Link></Button>
            <Button asChild variant="outline" size="lg" className="rounded-full px-6 h-12 border-accent/50 bg-background/80"><a href="#opportunity">Discover NEWLIFE</a></Button>
          </div>
          <p className="text-xs text-muted-foreground mt-7">NEWLIFE GLOBAL PRIVATE LIMITED</p>
        </div>
      </div>
    </div>
    <div className="relative bg-background border-b border-border">
      <div className="max-w-7xl mx-auto px-6 md:px-10 py-9 grid grid-cols-2 lg:grid-cols-4 gap-8">
        {pillars.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="flex items-start gap-3">
            <Icon className="w-6 h-6 shrink-0 text-accent mt-1" strokeWidth={1.5} />
            <div><h3 className="font-display text-base font-semibold text-foreground mb-1">{title}</h3><p className="text-xs text-muted-foreground leading-relaxed max-w-48">{desc}</p></div>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export default Hero;
