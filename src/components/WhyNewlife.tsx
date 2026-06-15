import { ShieldCheck, BadgeCheck, Scale, Eye, Award, TrendingUp, Lock, Headphones } from "lucide-react";

const items = [
  { icon: ShieldCheck, title: "Government Recognized", desc: "DPIIT-certified startup, Government of India." },
  { icon: BadgeCheck, title: "GST Registered", desc: "Fully compliant and tax-registered enterprise." },
  { icon: Scale, title: "Legal Direct Selling", desc: "Operates under Direct Selling Guidelines 2021." },
  { icon: Eye, title: "100% Transparent", desc: "Open income plan, traceable wallets and reports." },
  { icon: Award, title: "Quality Products", desc: "Curated healthcare, lifestyle and asset offerings." },
  { icon: TrendingUp, title: "Real Opportunity", desc: "Proven business plan with leadership rewards." },
  { icon: Lock, title: "Secure Payments", desc: "Bank-grade encryption and verified UPI gateway." },
  { icon: Headphones, title: "Fast Support", desc: "Dedicated WhatsApp helpdesk, real humans." },
];

const WhyNewlife = () => (
  <section id="why" className="relative section-padding bg-background">
    <div className="absolute inset-0 leaf-pattern opacity-30 pointer-events-none" />
    <div className="relative max-w-7xl mx-auto">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <p className="text-accent font-semibold text-sm tracking-[0.2em] uppercase mb-3">Why NEWLIFE</p>
        <h2 className="font-display text-3xl md:text-5xl font-bold text-foreground mb-4">
          Built on <span className="text-gradient">Trust, Compliance & Premium Standards</span>
        </h2>
        <p className="text-muted-foreground text-base md:text-lg">
          Every decision is engineered around your safety, growth and long-term wealth.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 md:gap-6">
        {items.map((it, i) => (
          <div
            key={it.title}
            className="premium-card p-6 group"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-all duration-300 group-hover:scale-110"
              style={{ background: "var(--gradient-gold)" }}>
              <it.icon className="w-6 h-6 text-[hsl(151,79%,12%)]" />
            </div>
            <h3 className="font-display font-semibold text-base md:text-lg text-foreground mb-1.5">
              {it.title}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{it.desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export default WhyNewlife;
