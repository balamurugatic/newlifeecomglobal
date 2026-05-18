import { Button } from "@/components/ui/button";
import { ChevronRight, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import heroBg from "@/assets/hero-bg.jpg";

const Hero = () => (
  <section className="relative min-h-[85vh] flex items-center overflow-hidden bg-[hsl(145,55%,18%)]">
    {/* Background image: nature scene blended right, darker left */}
    <img
      src={heroBg}
      alt=""
      aria-hidden="true"
      width={1920}
      height={1080}
      fetchPriority="high"
      decoding="async"
      className="absolute inset-0 w-full h-full object-cover"
    />
    {/* Left-side darkening gradient for text clarity */}
    <div className="absolute inset-0 bg-gradient-to-r from-[hsl(145,60%,10%)] via-[hsl(145,55%,18%)/0.85] to-transparent" />
    {/* Subtle bottom vignette */}
    <div className="absolute inset-0 bg-gradient-to-t from-[hsl(145,60%,10%)/0.4] via-transparent to-transparent" />

    {/* Soft gradient orbs */}
    <div className="absolute top-20 right-10 w-80 h-80 bg-[hsl(42,85%,50%,0.08)] rounded-full blur-3xl animate-bg-drift" />
    <div className="absolute bottom-20 left-10 w-96 h-96 bg-[hsl(155,50%,40%,0.1)] rounded-full blur-3xl animate-bg-drift" style={{ animationDelay: '-7s' }} />

    <div className="relative z-10 max-w-7xl mx-auto px-6 py-24 w-full">
      <div className="max-w-2xl">
        <p className="text-accent font-semibold text-sm md:text-base mb-3 tracking-wide uppercase">
          Welcome to
        </p>
        <h1 className="font-display text-3xl md:text-5xl lg:text-6xl font-bold text-white mb-4 leading-tight">
          NEWLIFE GLOBAL E-COMMERCE{" "}
          <span className="text-accent">PRIVATE LIMITED</span>
        </h1>
        <h2 className="font-display text-xl md:text-2xl font-semibold text-white/90 mb-4">
          Government of India Recognized Startup (DPIIT)
        </h2>
        <p className="text-white/70 text-base md:text-lg mb-3 font-body leading-relaxed">
          Government of India Recognized Startup (DPIIT) 🇮🇳
        </p>
        <p className="text-white/60 text-sm md:text-base mb-8 font-body">
          India's Trusted Platform to Learn, Build, and Grow Your Digital Income.
        </p>
        <p className="text-accent/90 font-medium text-base mb-8">
          👉 Your Growth Starts with NEWLIFE
        </p>
        <div className="flex flex-col sm:flex-row gap-4">
          <a href="#about">
            <Button size="lg" className="btn-gold rounded-full text-base px-8 py-6 shadow-lg font-semibold">
              About Us
            </Button>
          </a>
          <a href="#contact">
            <Button size="lg" variant="outline" className="rounded-full border-white/30 text-white hover:bg-white/10 text-base px-8 py-6 font-semibold">
              Contact Us <ChevronRight className="ml-2 w-5 h-5" />
            </Button>
          </a>
        </div>
      </div>
    </div>
  </section>
);

export default Hero;
