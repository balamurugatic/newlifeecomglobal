import { Button } from "@/components/ui/button";
import { ChevronRight, MessageCircle } from "lucide-react";

const Hero = () => (
  <section className="relative min-h-screen flex items-center overflow-hidden bg-primary">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,hsl(217_72%_52%/0.4),transparent_60%),radial-gradient(ellipse_at_bottom_left,hsl(42_85%_52%/0.15),transparent_60%)]" />
    <div className="absolute top-20 right-10 w-72 h-72 bg-accent/10 rounded-full blur-3xl" />
    <div className="absolute bottom-20 left-10 w-96 h-96 bg-primary-foreground/5 rounded-full blur-3xl" />
    <div className="relative z-10 max-w-7xl mx-auto px-6 py-32 text-center w-full">
      <div className="inline-flex items-center gap-2 bg-primary-foreground/10 backdrop-blur-sm border border-primary-foreground/20 rounded-full px-5 py-2 mb-8">
        <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
        <span className="text-sm font-medium text-primary-foreground/90">Your Growth Is Our Mission</span>
      </div>
      <h1 className="font-display text-4xl md:text-6xl lg:text-7xl font-bold text-primary-foreground mb-4 leading-tight">
        NEWLIFE GLOBAL<br />
        <span className="text-accent">E-COMMERCE</span> PVT LTD
      </h1>
      <p className="text-lg md:text-xl text-primary-foreground/70 max-w-2xl mx-auto mb-4 font-body">
        India's fast-growing e-commerce company in health care and personal care products.
      </p>
      <p className="text-base text-primary-foreground/60 max-w-xl mx-auto mb-10 font-body">
        Join our mission-driven community and build your income with a proven business system.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
          <Button size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90 text-base px-8 py-6 font-semibold shadow-lg">
            <MessageCircle className="mr-2 w-5 h-5" /> Join Now on WhatsApp
          </Button>
        </a>
        <a href="#products">
          <Button size="lg" variant="outline" className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10 text-base px-8 py-6">
            View Products <ChevronRight className="ml-2 w-5 h-5" />
          </Button>
        </a>
      </div>
    </div>
  </section>
);

export default Hero;
