import { Button } from "@/components/ui/button";
import { ChevronRight, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";

const Hero = () => (
  <section className="relative min-h-[85vh] flex items-center overflow-hidden bg-gradient-to-br from-[hsl(145,55%,22%)] via-[hsl(145,50%,28%)] to-[hsl(200,60%,25%)]">
    {/* Background pattern */}
    <div className="absolute inset-0 opacity-[0.06]" style={{
      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 500'%3E%3Cpath d='M200 20 L220 40 L250 35 L260 60 L290 70 L300 100 L320 120 L310 150 L330 170 L320 200 L340 230 L330 260 L310 280 L320 310 L300 340 L280 360 L260 380 L240 400 L220 420 L200 440 L180 420 L160 400 L140 380 L120 360 L110 340 L100 310 L90 280 L80 250 L90 220 L80 190 L90 160 L100 130 L120 110 L140 80 L160 50 L180 30Z' fill='white' stroke='white' stroke-width='2'/%3E%3C/svg%3E")`,
      backgroundRepeat: 'no-repeat',
      backgroundPosition: 'center right',
      backgroundSize: '55%',
    }} />

    {/* Gradient orbs */}
    <div className="absolute top-20 right-10 w-80 h-80 bg-[hsl(42,85%,50%,0.1)] rounded-full blur-3xl animate-bg-drift" />
    <div className="absolute bottom-20 left-10 w-96 h-96 bg-[hsl(200,50%,50%,0.08)] rounded-full blur-3xl animate-bg-drift" style={{ animationDelay: '-7s' }} />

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
