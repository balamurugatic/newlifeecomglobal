import { Link } from "react-router-dom";
import { HeartPulse, Sparkles, ShoppingBasket, Shirt, Landmark, GraduationCap, Cpu, ArrowUpRight } from "lucide-react";

const categories = [
  { icon: HeartPulse, title: "Healthcare", desc: "Wellness essentials & supplements.", href: "/shop?cat=healthcare", color: "from-rose-500/15 to-rose-500/0" },
  { icon: Sparkles, title: "Personal Care", desc: "Daily luxury for skin & hair.", href: "/shop?cat=personal-care", color: "from-amber-500/15 to-amber-500/0" },
  { icon: ShoppingBasket, title: "Groceries", desc: "Pure, quality kitchen staples.", href: "/shop?cat=groceries", color: "from-emerald-500/15 to-emerald-500/0" },
  { icon: Shirt, title: "Garments", desc: "Premium fashion for every family.", href: "/shop?cat=garments", color: "from-indigo-500/15 to-indigo-500/0" },
  { icon: Landmark, title: "Asset Builder", desc: "DTCP/RERA approved land plots.", href: "#asset-builder", color: "from-yellow-500/15 to-yellow-500/0" },
  { icon: GraduationCap, title: "Education", desc: "Entrepreneur training & webinars.", href: "/webinars", color: "from-sky-500/15 to-sky-500/0" },
  { icon: Cpu, title: "Digital Services", desc: "Tools to grow your digital income.", href: "/dashboard", color: "from-purple-500/15 to-purple-500/0" },
];

const BusinessCategories = () => (
  <section className="relative section-padding bg-secondary/40">
    <div className="max-w-7xl mx-auto">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <p className="text-accent font-semibold text-sm tracking-[0.2em] uppercase mb-3">Business Categories</p>
        <h2 className="font-display text-3xl md:text-5xl font-bold text-foreground mb-4">
          One Platform. <span className="text-gradient">Seven Growth Engines.</span>
        </h2>
        <p className="text-muted-foreground text-base md:text-lg">
          From wellness to wealth, build your income across every category India trusts.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {categories.map((c) => {
          const Wrap = c.href.startsWith("/") ? Link : "a";
          const props: any = c.href.startsWith("/") ? { to: c.href } : { href: c.href };
          return (
            <Wrap
              key={c.title}
              {...props}
              className="premium-card p-6 flex flex-col gap-4 group relative overflow-hidden"
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${c.color} opacity-0 group-hover:opacity-100 transition-opacity`} />
              <div className="relative w-14 h-14 rounded-2xl flex items-center justify-center bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-300">
                <c.icon className="w-7 h-7" />
              </div>
              <div className="relative">
                <h3 className="font-display font-semibold text-lg text-foreground flex items-center gap-1.5">
                  {c.title}
                  <ArrowUpRight className="w-4 h-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-accent" />
                </h3>
                <p className="text-sm text-muted-foreground mt-1">{c.desc}</p>
              </div>
            </Wrap>
          );
        })}
      </div>
    </div>
  </section>
);

export default BusinessCategories;
