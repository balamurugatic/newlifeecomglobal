import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  ShieldCheck, Gem, Lock, Headphones, GraduationCap, ArrowRight, ShoppingCart,
  Award, Laptop, TrendingUp, BookOpen, Hammer, Sprout, Crown, Building2, Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/contexts/CartContext";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import imgFace from "@/assets/prod-face-serum.jpg";
import imgHair from "@/assets/prod-bhringraj-oil.jpg";
import imgBody from "@/assets/prod-body-lotion.jpg";
import imgPersonal from "@/assets/prod-aloe-vera.jpg";
import imgWellness from "@/assets/prod-amrit-boost.jpg";
import imgHealth from "@/assets/prod-protein-powder.jpg";

const Heading = ({ eyebrow, title, sub, center = true }: { eyebrow: string; title: string; sub?: string; center?: boolean }) => (
  <div className={`scroll-reveal mb-12 ${center ? "text-center" : ""}`}>
    <span className="luxe-eyebrow">{eyebrow}</span>
    <h2 className="font-display text-3xl md:text-4xl font-semibold text-foreground mt-4 tracking-tight">{title}</h2>
    {sub && <p className={`text-muted-foreground mt-3 max-w-2xl ${center ? "mx-auto" : ""}`}>{sub}</p>}
  </div>
);

export const TrustStrip = () => (
  <section className="border-y border-border bg-background">
    <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-2 md:grid-cols-5 gap-6">
      {[
        { icon: ShieldCheck, t: "Government Recognized Startup" },
        { icon: Gem, t: "Premium Products" },
        { icon: Lock, t: "Secure Payments" },
        { icon: Headphones, t: "Trusted Service" },
        { icon: GraduationCap, t: "Entrepreneurship Training" },
      ].map(({ icon: I, t }) => (
        <div key={t} className="flex items-center gap-3 group">
          <span className="w-11 h-11 shrink-0 rounded-full border border-accent/50 flex items-center justify-center transition-colors group-hover:bg-cream">
            <I className="w-5 h-5 text-primary" strokeWidth={1.5} />
          </span>
          <span className="text-sm font-medium text-foreground leading-tight">{t}</span>
        </div>
      ))}
    </div>
  </section>
);

const categories = [
  { name: "Face Care", img: imgFace },
  { name: "Hair Care", img: imgHair },
  { name: "Body Care", img: imgBody },
  { name: "Personal Care", img: imgPersonal },
  { name: "Wellness", img: imgWellness },
  { name: "Healthcare", img: imgHealth },
];

export const ShopByCategory = () => {
  const ref = useScrollReveal();
  return (
    <section ref={ref} className="section-padding bg-background">
      <div className="max-w-7xl mx-auto">
        <Heading eyebrow="Shop by Category" title="Curated for Everyday Wellbeing" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
          {categories.map((c, i) => (
            <Link key={c.name} to="/shop" className="scroll-reveal luxe-card overflow-hidden group" style={{ transitionDelay: `${i * 60}ms` }}>
              <div className="aspect-square overflow-hidden bg-secondary">
                <img src={c.img} alt={c.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
              </div>
              <div className="p-4 flex items-center justify-between">
                <span className="text-xs font-semibold tracking-[0.15em] uppercase text-foreground group-hover:text-primary transition-colors">{c.name}</span>
                <ArrowRight className="w-4 h-4 text-accent transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export const FeaturedProducts = () => {
  const ref = useScrollReveal();
  const { addItem } = useCart();
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    supabase.from("products").select("*").order("created_at", { ascending: false }).limit(8)
      .then(({ data }) => setItems(data || []));
  }, []);

  const price = (p: any) => Number(p.customer_price) > 0 ? Number(p.customer_price) : Number(p.discount_price || p.price || 0);
  const memberPrice = (p: any) => Number(p.distributor_price) > 0 ? Number(p.distributor_price) : price(p);

  if (!items.length) return null;

  return (
    <section ref={ref} className="section-padding bg-secondary">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-12">
          <Heading eyebrow="Featured" title="Featured Products" center={false} />
          <Link to="/shop" className="text-sm font-semibold text-primary inline-flex items-center gap-1 hover:gap-2 transition-all mb-12">
            View all products <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((p, i) => {
            const mrp = Number(p.mrp || 0);
            const pr = price(p);
            return (
              <div key={p.id} className="scroll-reveal luxe-card overflow-hidden flex flex-col group" style={{ transitionDelay: `${i * 60}ms` }}>
                <Link to={`/product/${p.id}`} className="aspect-square bg-background overflow-hidden block">
                  <img src={p.image_url || "/placeholder.svg"} alt={p.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                </Link>
                <div className="p-5 flex flex-col flex-1">
                  <h3 className="font-display font-semibold text-foreground line-clamp-1">{p.name}</h3>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2 min-h-[2rem]">{p.description || p.category || "Premium quality, trusted care."}</p>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-lg font-semibold text-foreground">₹{pr.toLocaleString("en-IN")}</span>
                    {mrp > pr && <span className="text-xs text-muted-foreground line-through">MRP ₹{mrp.toLocaleString("en-IN")}</span>}
                  </div>
                  {memberPrice(p) < pr && (
                    <p className="text-xs font-medium text-accent mt-1">Member Price ₹{memberPrice(p).toLocaleString("en-IN")}</p>
                  )}
                  <Button
                    onClick={() => { addItem({ id: p.id, name: p.name, price: pr, image: p.image_url }); toast.success(`${p.name} added to cart`); }}
                    className="btn-gold rounded-full mt-5 text-xs tracking-wider h-10"
                  >
                    <ShoppingCart className="w-4 h-4 mr-2" /> ADD TO CART
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export const WhyChoose = () => {
  const ref = useScrollReveal();
  const items = [
    { icon: Gem, t: "Premium Products", d: "Carefully selected healthcare and personal care essentials." },
    { icon: ShieldCheck, t: "Trusted Platform", d: "DPIIT recognized, FSSAI licensed and Udyam registered." },
    { icon: GraduationCap, t: "Entrepreneurship Training", d: "Structured learning to build real business skills." },
    { icon: Laptop, t: "Digital Business Support", d: "Tools, dashboards and resources for your journey." },
    { icon: Lock, t: "Secure Shopping", d: "Safe checkout with trusted payment options." },
    { icon: TrendingUp, t: "Growth Opportunities", d: "A community designed to help you move forward." },
  ];
  return (
    <section ref={ref} className="section-padding bg-background">
      <div className="max-w-7xl mx-auto">
        <Heading eyebrow="Why NEWLIFE" title="Why Choose NEWLIFE?" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border rounded-2xl overflow-hidden border border-border">
          {items.map(({ icon: I, t, d }, i) => (
            <div key={t} className="scroll-reveal bg-background p-8 group hover:bg-secondary transition-colors" style={{ transitionDelay: `${i * 60}ms` }}>
              <I className="w-8 h-8 text-accent group-hover:text-primary transition-colors" strokeWidth={1.25} />
              <h3 className="font-display text-lg font-semibold text-foreground mt-5">{t}</h3>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const OpportunityLuxe = () => {
  const ref = useScrollReveal();
  const steps = [
    { icon: BookOpen, t: "Learn", d: "Product knowledge and business fundamentals." },
    { icon: Hammer, t: "Build", d: "Set up your customer base with guided tools." },
    { icon: Sprout, t: "Grow", d: "Develop skills and expand at your own pace." },
    { icon: Crown, t: "Lead", d: "Mentor others and shape your community." },
  ];
  return (
    <section ref={ref} id="opportunity" className="section-padding bg-gradient-to-b from-background to-cream">
      <div className="max-w-7xl mx-auto">
        <Heading eyebrow="Entrepreneurship & Business Opportunity" title="Build Your Digital Future With NEWLIFE" sub="A structured path of learning and practice — results depend on individual effort." />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map(({ icon: I, t, d }, i) => (
            <div key={t} className="scroll-reveal luxe-card p-7 relative" style={{ transitionDelay: `${i * 80}ms` }}>
              <span className="absolute top-6 right-6 font-display text-3xl font-semibold text-accent/30">0{i + 1}</span>
              <I className="w-7 h-7 text-primary" strokeWidth={1.5} />
              <h3 className="font-display text-xl font-semibold text-foreground mt-5">{t}</h3>
              <p className="text-sm text-muted-foreground mt-2">{d}</p>
            </div>
          ))}
        </div>
        <div className="text-center mt-12">
          <Link to="/login?tab=signup">
            <Button size="lg" className="btn-gold rounded-full px-10 h-14 text-sm tracking-wider">
              START YOUR JOURNEY <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
};

export const WebinarsCTA = () => (
  <section className="section-padding bg-background">
    <div className="max-w-7xl mx-auto luxe-card p-10 md:p-14 grid md:grid-cols-2 gap-10 items-center">
      <div>
        <span className="luxe-eyebrow">Training & Webinars</span>
        <h2 className="font-display text-3xl md:text-4xl font-semibold text-foreground mt-4">Learn. Build. Grow.</h2>
        <p className="text-muted-foreground mt-3 max-w-md">Join upcoming live webinars and training sessions led by experienced NEWLIFE mentors.</p>
        <Link to="/webinars">
          <Button size="lg" className="btn-gold rounded-full px-8 h-12 mt-8 text-sm tracking-wider">
            VIEW WEBINARS <ArrowRight className="ml-2 w-4 h-4" />
          </Button>
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-4">
        {[{ i: Video, t: "Live Sessions" }, { i: GraduationCap, t: "Certified Training" }, { i: BookOpen, t: "Product Knowledge" }, { i: Award, t: "Skill Growth" }].map(({ i: I, t }) => (
          <div key={t} className="rounded-xl bg-secondary border border-border p-5">
            <I className="w-6 h-6 text-primary" strokeWidth={1.5} />
            <p className="text-sm font-medium text-foreground mt-3">{t}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export const AssetBuilderBanner = () => (
  <section className="px-6 pb-20 md:pb-28 bg-background">
    <div className="max-w-7xl mx-auto relative overflow-hidden rounded-[1.75rem] bg-foreground text-background p-10 md:p-16">
      <div className="absolute inset-y-0 right-0 w-1/2 opacity-[0.07] pointer-events-none"
        style={{ backgroundImage: "repeating-linear-gradient(90deg, hsl(var(--accent)) 0 1px, transparent 1px 48px), repeating-linear-gradient(0deg, hsl(var(--accent)) 0 1px, transparent 1px 48px)" }} />
      <div className="relative grid md:grid-cols-[1fr_auto] gap-8 items-center">
        <div>
          <span className="luxe-eyebrow">Real Estate</span>
          <h2 className="font-display text-3xl md:text-5xl font-semibold mt-4 tracking-tight">
            NEWLIFE <span className="text-accent">ASSET BUILDER</span>
          </h2>
          <p className="text-background/70 mt-4 max-w-xl">DTCP-approved land investment options for families planning long-term assets. Speak with our team for details.</p>
        </div>
        <a href="#contact">
          <Button size="lg" className="btn-gold rounded-full px-8 h-14 text-sm tracking-wider">
            <Building2 className="mr-2 w-4 h-4" /> ENQUIRE NOW
          </Button>
        </a>
      </div>
    </div>
  </section>
);

export const FinalCTA = () => (
  <section className="section-padding bg-secondary text-center">
    <div className="max-w-3xl mx-auto">
      <span className="luxe-eyebrow">NEWLIFE Global</span>
      <h2 className="font-display text-4xl md:text-5xl font-semibold text-foreground mt-5 tracking-tight">Your Growth Is Our Mission.</h2>
      <p className="text-muted-foreground text-lg mt-4">Discover products, knowledge and opportunities designed to help you move forward.</p>
      <div className="flex flex-col sm:flex-row gap-4 justify-center mt-10">
        <Link to="/shop"><Button size="lg" className="btn-gold rounded-full px-10 h-14 text-sm tracking-wider w-full">SHOP NOW</Button></Link>
        <Link to="/login?tab=signup"><Button size="lg" variant="outline" className="rounded-full px-10 h-14 text-sm tracking-wider border-accent bg-background hover:bg-cream w-full">JOIN NEWLIFE</Button></Link>
      </div>
    </div>
  </section>
);
