import { Button } from "@/components/ui/button";
import { ChevronRight, MessageCircle } from "lucide-react";

const Hero = () => (
  <section className="relative min-h-screen flex items-center overflow-hidden bg-gradient-to-br from-[hsl(145,55%,22%)] via-[hsl(145,50%,28%)] to-[hsl(155,45%,20%)] wave-divider">
    {/* India map watermark */}
    <div className="absolute inset-0 opacity-[0.04]" style={{
      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 500'%3E%3Cpath d='M200 20 L220 40 L250 35 L260 60 L290 70 L300 100 L320 120 L310 150 L330 170 L320 200 L340 230 L330 260 L310 280 L320 310 L300 340 L280 360 L260 380 L240 400 L220 420 L200 440 L180 420 L160 400 L140 380 L120 360 L110 340 L100 310 L90 280 L80 250 L90 220 L80 190 L90 160 L100 130 L120 110 L140 80 L160 50 L180 30Z' fill='white' stroke='white' stroke-width='2'/%3E%3C/svg%3E")`,
      backgroundRepeat: 'no-repeat',
      backgroundPosition: 'center',
      backgroundSize: '50%',
    }} />

    {/* Animated gradient orbs */}
    <div className="absolute top-20 right-10 w-80 h-80 bg-[hsl(42,85%,50%,0.1)] rounded-full blur-3xl animate-bg-drift" />
    <div className="absolute bottom-20 left-10 w-96 h-96 bg-[hsl(120,40%,50%,0.08)] rounded-full blur-3xl animate-bg-drift" style={{ animationDelay: '-7s' }} />
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[hsl(145,55%,35%,0.15)] rounded-full blur-3xl animate-bg-drift" style={{ animationDelay: '-14s' }} />

    {/* Leaf pattern overlay */}
    <div className="absolute inset-0 leaf-pattern opacity-30" />

    <div className="relative z-10 max-w-7xl mx-auto px-6 py-32 text-center w-full">
      <div className="animate-hero-fade inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-5 py-2 mb-8">
        <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
        <span className="text-sm font-medium text-white/90">Your Growth Is Our Mission</span>
      </div>
      <h1 className="animate-hero-fade-delay font-display text-4xl md:text-6xl lg:text-7xl font-bold text-white mb-4 leading-tight">
        NEWLIFE GLOBAL<br />
        <span className="bg-clip-text text-transparent" style={{ backgroundImage: 'linear-gradient(135deg, hsl(42,85%,50%), hsl(38,90%,62%))' }}>E-COMMERCE</span> PVT LTD
      </h1>
      <p className="animate-hero-fade-delay-2 text-lg md:text-xl text-white/75 max-w-2xl mx-auto mb-4 font-body">
        India's fast-growing e-commerce company in health care and personal care products.
      </p>
      <p className="animate-hero-fade-delay-2 text-base text-white/60 max-w-xl mx-auto mb-10 font-body">
        Join our mission-driven community and build your income with a proven business system.
      </p>
      <div className="animate-hero-fade-delay-2 flex flex-col sm:flex-row items-center justify-center gap-4">
        <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
          <Button size="lg" className="animate-float btn-gold rounded-full text-base px-8 py-6 shadow-lg">
            <MessageCircle className="mr-2 w-5 h-5" /> Join Now on WhatsApp
          </Button>
        </a>
        <a href="#products">
          <Button size="lg" variant="outline" className="rounded-full border-white/30 text-white hover:bg-white/10 text-base px-8 py-6">
            View Products <ChevronRight className="ml-2 w-5 h-5" />
          </Button>
        </a>
      </div>
    </div>
  </section>
);

export default Hero;
