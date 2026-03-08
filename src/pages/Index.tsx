import { useState } from "react";
import heroBg from "@/assets/hero-bg.jpg";
import productsImg from "@/assets/products-hero.jpg";
import { Leaf, Users, TrendingUp, ShieldCheck, Mail, Phone, MapPin, Send, ChevronRight, Star, Heart, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

const Navbar = () => (
  <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border/50">
    <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
      <a href="#" className="font-display text-2xl font-bold text-primary tracking-tight">
        NEW<span className="text-gradient">LIFE</span>
      </a>
      <div className="hidden md:flex items-center gap-8 font-body text-sm font-medium">
        <a href="#about" className="text-muted-foreground hover:text-primary transition-colors">About</a>
        <a href="#products" className="text-muted-foreground hover:text-primary transition-colors">Products</a>
        <a href="#join" className="text-muted-foreground hover:text-primary transition-colors">Join Us</a>
        <a href="#contact" className="text-muted-foreground hover:text-primary transition-colors">Contact</a>
      </div>
      <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90">
        Get Started
      </Button>
    </div>
  </nav>
);

const Hero = () => (
  <section className="relative min-h-screen flex items-center overflow-hidden">
    <div className="absolute inset-0">
      <img src={heroBg} alt="" className="w-full h-full object-cover" />
      <div className="absolute inset-0 bg-foreground/60" />
    </div>
    <div className="relative z-10 max-w-7xl mx-auto px-6 py-32 text-center">
      <div className="inline-flex items-center gap-2 bg-primary/20 backdrop-blur-sm border border-primary-foreground/20 rounded-full px-4 py-2 mb-8">
        <Sparkles className="w-4 h-4 text-accent" />
        <span className="text-sm font-medium text-primary-foreground/90">Transform Your Life Today</span>
      </div>
      <h1 className="font-display text-5xl md:text-7xl font-bold text-primary-foreground mb-6 leading-tight">
        Your Journey to a<br />
        <span className="text-accent">New Life</span> Starts Here
      </h1>
      <p className="text-lg md:text-xl text-primary-foreground/80 max-w-2xl mx-auto mb-10 font-body">
        Join thousands of entrepreneurs building financial freedom through premium wellness products and a proven business model.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
        <Button size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90 text-base px-8 py-6 font-semibold shadow-lg">
          Join NEWLIFE Today <ChevronRight className="ml-2 w-5 h-5" />
        </Button>
        <Button size="lg" variant="outline" className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10 text-base px-8 py-6">
          Explore Products
        </Button>
      </div>
    </div>
  </section>
);

const stats = [
  { value: "50K+", label: "Active Members" },
  { value: "30+", label: "Countries" },
  { value: "100+", label: "Premium Products" },
  { value: "$2M+", label: "Paid to Partners" },
];

const About = () => (
  <section id="about" className="section-padding">
    <div className="max-w-7xl mx-auto">
      <div className="grid md:grid-cols-2 gap-16 items-center">
        <div>
          <span className="text-sm font-semibold text-primary uppercase tracking-widest">About Us</span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-6">
            Empowering Lives Through <span className="text-gradient">Wellness & Opportunity</span>
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed mb-6">
            NEWLIFE E-Commerce is a network marketing company dedicated to providing premium health, beauty, and wellness products while empowering individuals to build their own businesses from anywhere in the world.
          </p>
          <p className="text-muted-foreground leading-relaxed mb-8">
            Our mission is simple: help people live healthier, wealthier lives. With a transparent compensation plan, world-class training, and products people love, NEWLIFE is more than a business—it's a movement.
          </p>
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: Leaf, text: "Natural Products" },
              { icon: Users, text: "Strong Community" },
              { icon: TrendingUp, text: "Growth Focused" },
              { icon: ShieldCheck, text: "Trusted Brand" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 p-3 rounded-lg bg-secondary">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <span className="font-medium text-sm text-foreground">{text}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {stats.map((s) => (
            <div key={s.label} className="glass-card rounded-2xl p-8 text-center">
              <div className="font-display text-3xl md:text-4xl font-bold text-primary mb-2">{s.value}</div>
              <div className="text-sm text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </section>
);

const products = [
  { name: "Vitality Boost", desc: "Premium daily supplements for energy & immunity", price: "$49.99", icon: Sparkles },
  { name: "Glow Serum", desc: "Advanced anti-aging skincare with natural extracts", price: "$64.99", icon: Star },
  { name: "Pure Detox", desc: "Organic cleanse formula for total body wellness", price: "$39.99", icon: Leaf },
  { name: "Radiance Pack", desc: "Complete beauty & wellness starter bundle", price: "$129.99", icon: Heart },
];

const Products = () => (
  <section id="products" className="section-padding bg-secondary">
    <div className="max-w-7xl mx-auto">
      <div className="text-center mb-16">
        <span className="text-sm font-semibold text-primary uppercase tracking-widest">Our Products</span>
        <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-4">
          Premium Wellness Products
        </h2>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          Carefully formulated with the finest natural ingredients for your health and beauty.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {products.map(({ name, desc, price, icon: Icon }) => (
          <div key={name} className="glass-card rounded-2xl p-6 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-5 group-hover:bg-primary/20 transition-colors">
              <Icon className="w-7 h-7 text-primary" />
            </div>
            <h3 className="font-display text-xl font-bold text-foreground mb-2">{name}</h3>
            <p className="text-muted-foreground text-sm mb-4 leading-relaxed">{desc}</p>
            <div className="flex items-center justify-between">
              <span className="font-display text-2xl font-bold text-primary">{price}</span>
              <Button size="sm" variant="outline" className="text-primary border-primary/30 hover:bg-primary hover:text-primary-foreground">
                Details
              </Button>
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-3xl overflow-hidden shadow-lg">
        <img src={productsImg} alt="NEWLIFE premium wellness products" className="w-full h-64 md:h-80 object-cover" />
      </div>
    </div>
  </section>
);

const JoinForm = () => {
  const { toast } = useToast();
  const [formData, setFormData] = useState({ name: "", email: "", phone: "", message: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({ title: "Application Submitted!", description: "We'll be in touch soon. Welcome to NEWLIFE!" });
    setFormData({ name: "", email: "", phone: "", message: "" });
  };

  return (
    <section id="join" className="section-padding">
      <div className="max-w-7xl mx-auto">
        <div className="grid md:grid-cols-2 gap-16 items-center">
          <div>
            <span className="text-sm font-semibold text-primary uppercase tracking-widest">Join Us</span>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-6">
              Start Your <span className="text-gradient">NEWLIFE</span> Journey
            </h2>
            <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
              Whether you're looking for extra income or a full-time career, NEWLIFE gives you the tools, training, and community to succeed. Fill out the form and a team leader will reach out to you.
            </p>
            <div className="space-y-4">
              {[
                "Flexible hours — work from anywhere",
                "Generous compensation & bonuses",
                "Free training & mentorship",
                "Be part of a global community",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                    <ChevronRight className="w-4 h-4 text-primary-foreground" />
                  </div>
                  <span className="text-foreground">{item}</span>
                </div>
              ))}
            </div>
          </div>
          <form onSubmit={handleSubmit} className="glass-card rounded-3xl p-8 md:p-10 space-y-5">
            <h3 className="font-display text-2xl font-bold text-foreground mb-2">Apply Now</h3>
            <Input
              placeholder="Full Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              className="h-12 bg-secondary border-border"
            />
            <Input
              type="email"
              placeholder="Email Address"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
              className="h-12 bg-secondary border-border"
            />
            <Input
              type="tel"
              placeholder="Phone Number"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="h-12 bg-secondary border-border"
            />
            <Textarea
              placeholder="Tell us about yourself and why you want to join..."
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              rows={4}
              className="bg-secondary border-border"
            />
            <Button type="submit" size="lg" className="w-full bg-primary text-primary-foreground hover:bg-primary/90 text-base py-6 font-semibold">
              <Send className="mr-2 w-5 h-5" /> Submit Application
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
};

const Contact = () => (
  <section id="contact" className="section-padding bg-secondary">
    <div className="max-w-7xl mx-auto text-center">
      <span className="text-sm font-semibold text-primary uppercase tracking-widest">Contact Us</span>
      <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-12">
        Get In Touch
      </h2>
      <div className="grid sm:grid-cols-3 gap-8 max-w-3xl mx-auto">
        {[
          { icon: Mail, title: "Email", detail: "info@newlife-ecommerce.com" },
          { icon: Phone, title: "Phone", detail: "+1 (800) 555-LIFE" },
          { icon: MapPin, title: "Office", detail: "123 Wellness Blvd, Suite 200" },
        ].map(({ icon: Icon, title, detail }) => (
          <div key={title} className="glass-card rounded-2xl p-8">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Icon className="w-7 h-7 text-primary" />
            </div>
            <h3 className="font-display text-lg font-bold text-foreground mb-2">{title}</h3>
            <p className="text-muted-foreground text-sm">{detail}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

const Footer = () => (
  <footer className="bg-foreground text-primary-foreground py-12 px-6">
    <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
      <span className="font-display text-xl font-bold">
        NEW<span className="text-accent">LIFE</span>
      </span>
      <p className="text-primary-foreground/60 text-sm">
        © 2026 NEWLIFE E-Commerce. All rights reserved.
      </p>
    </div>
  </footer>
);

const Index = () => (
  <div className="min-h-screen">
    <Navbar />
    <Hero />
    <About />
    <Products />
    <JoinForm />
    <Contact />
    <Footer />
  </div>
);

export default Index;
