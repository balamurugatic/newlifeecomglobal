import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight, ShoppingBag, Sparkles, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import heroBg from "@/assets/newlife-hero.jpg";

const Hero = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const onScroll = () => setOffset(window.scrollY * 0.25);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <section
      ref={ref}
      className="relative min-h-[92vh] flex items-center overflow-hidden bg-[hsl(151,79%,8%)]"
    >
      {/* Cinematic background image with parallax */}
      <div
        className="absolute inset-0 w-full h-[115%]"
        style={{ transform: `translate3d(0, ${offset}px, 0)`, willChange: "transform" }}
      >
        <img
          src={heroBg}
          alt="NEWLIFE Global E-Commerce: families, entrepreneurs, healthcare, asset builder and digital growth"
          width={1920}
          height={1080}
          fetchPriority="high"
          decoding="async"
          className="w-full h-full object-cover scale-105"
        />
      </div>

      {/* Cinematic readability overlay */}
      <div className="absolute inset-0" style={{ background: "var(--gradient-hero)" }} />
      <div className="absolute inset-0" style={{ background: "var(--gradient-radial-gold)" }} />
      <div className="absolute inset-0 bg-gradient-to-t from-[hsl(151,79%,8%)] via-transparent to-transparent" />

      {/* Animated gold particles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className="absolute block rounded-full bg-[hsl(46,65%,62%)] opacity-60 animate-float"
            style={{
              width: `${2 + (i % 4)}px`,
              height: `${2 + (i % 4)}px`,
              top: `${(i * 37) % 100}%`,
              left: `${(i * 53) % 100}%`,
              filter: "blur(0.5px)",
              animationDelay: `${i * 0.4}s`,
              animationDuration: `${4 + (i % 5)}s`,
            }}
          />
        ))}
      </div>

      {/* Soft accent orbs */}
      <div className="absolute top-24 right-10 w-96 h-96 rounded-full blur-3xl animate-bg-drift"
        style={{ background: "hsl(46 65% 52% / 0.18)" }} />
      <div className="absolute bottom-10 left-10 w-[28rem] h-[28rem] rounded-full blur-3xl animate-bg-drift"
        style={{ background: "hsl(151 60% 32% / 0.25)", animationDelay: "-7s" }} />

      <div className="relative z-10 max-w-7xl mx-auto px-6 py-28 w-full">
        <div className="max-w-3xl animate-hero-fade">
          {/* Trust pill */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-dark mb-6">
            <ShieldCheck className="w-4 h-4 text-[hsl(46,65%,62%)]" />
            <span className="text-xs md:text-sm font-medium text-white/90 tracking-wide">
              Government of India Recognized Startup · DPIIT
            </span>
          </div>

          <h1 className="font-display text-4xl md:text-6xl lg:text-7xl font-bold text-white mb-6 leading-[1.05] tracking-tight">
            Empowering Every Family Through{" "}
            <span className="text-gradient-gold">Commerce, Healthcare</span>{" "}
            & Wealth Creation
          </h1>

          <p className="text-lg md:text-xl text-white/75 mb-4 font-body leading-relaxed max-w-2xl">
            India's trusted platform to <span className="text-white font-medium">learn, earn and grow</span> —
            premium products, real opportunity and proven training, built for the next generation of entrepreneurs.
          </p>

          <p className="text-[hsl(46,65%,72%)] font-medium text-base md:text-lg mb-10 flex items-center gap-2">
            <Sparkles className="w-5 h-5" /> Your Growth Is Our Mission.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 animate-hero-fade-delay">
            <Link to="/login?tab=signup">
              <Button size="lg" className="btn-gold rounded-full text-base px-8 py-6 font-semibold group">
                Join Now
                <ArrowRight className="ml-2 w-5 h-5 transition-transform group-hover:translate-x-1" />
              </Button>
            </Link>
            <Link to="/shop">
              <Button
                size="lg"
                variant="outline"
                className="rounded-full border-white/30 text-white bg-white/5 hover:bg-white/10 backdrop-blur-md text-base px-8 py-6 font-semibold"
              >
                <ShoppingBag className="mr-2 w-5 h-5" /> Explore Products
              </Button>
            </Link>
            <a href="#opportunity">
              <Button
                size="lg"
                variant="ghost"
                className="rounded-full text-white hover:bg-white/10 text-base px-6 py-6 font-medium"
              >
                Become a Partner
              </Button>
            </a>
          </div>

          {/* Trust stats strip */}
          <div className="mt-14 grid grid-cols-3 gap-6 max-w-2xl animate-hero-fade-delay-2">
            {[
              { v: "50K+", l: "Active Members" },
              { v: "100%", l: "GST Registered" },
              { v: "24/7", l: "Member Support" },
            ].map((s) => (
              <div key={s.l} className="border-l-2 border-[hsl(46,65%,52%)]/60 pl-4">
                <div className="text-2xl md:text-3xl font-display font-bold text-white">{s.v}</div>
                <div className="text-xs md:text-sm text-white/60 mt-1">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom fade into next section */}
      <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
    </section>
  );
};

export default Hero;
