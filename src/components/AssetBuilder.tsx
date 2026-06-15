import { Button } from "@/components/ui/button";
import { FileCheck2, Landmark, TrendingUp, CalendarClock, MapPin, ArrowRight } from "lucide-react";

const features = [
  { icon: FileCheck2, t: "Clear Legal Documents", d: "Patta, sale deed and EC verified." },
  { icon: Landmark, t: "DTCP / RERA Approved", d: "Government-approved layouts only." },
  { icon: TrendingUp, t: "Strong Appreciation", d: "Locations chosen for growth corridors." },
  { icon: CalendarClock, t: "Flexible EMI", d: "Pay monthly, own outright." },
];

const AssetBuilder = () => (
  <section id="asset-builder" className="relative section-padding overflow-hidden bg-[hsl(151,79%,8%)]">
    {/* Atmospheric backdrop */}
    <div className="absolute inset-0 opacity-40"
      style={{ background: "radial-gradient(ellipse at 80% 20%, hsl(46 65% 52% / 0.35), transparent 55%)" }} />
    <div className="absolute inset-0 opacity-30"
      style={{ background: "radial-gradient(ellipse at 10% 80%, hsl(151 60% 32% / 0.6), transparent 60%)" }} />

    <div className="relative max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
      <div>
        <p className="text-[hsl(46,65%,68%)] font-semibold text-sm tracking-[0.2em] uppercase mb-4">
          NEWLIFE Asset Builder
        </p>
        <h2 className="font-display text-4xl md:text-6xl font-bold text-white leading-[1.05] mb-6">
          Own Land. <br />
          Build Wealth. <br />
          <span className="text-gradient-gold">Secure Your Future.</span>
        </h2>
        <p className="text-white/70 text-lg mb-8 max-w-lg">
          Invest in premium, legally-clear land plots across India's fastest-growing corridors —
          backed by DTCP / RERA approval and transparent paperwork.
        </p>

        <div className="grid sm:grid-cols-2 gap-4 mb-10">
          {features.map((f) => (
            <div key={f.t} className="glass-dark p-4 flex gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "var(--gradient-gold)" }}>
                <f.icon className="w-5 h-5 text-[hsl(151,79%,12%)]" />
              </div>
              <div>
                <div className="font-display font-semibold text-white">{f.t}</div>
                <div className="text-sm text-white/60">{f.d}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <a
            href="https://wa.me/919087843077?text=I%20want%20to%20book%20a%20site%20visit%20for%20NEWLIFE%20Asset%20Builder"
            target="_blank" rel="noopener noreferrer"
          >
            <Button size="lg" className="btn-gold rounded-full text-base px-8 py-6 font-semibold">
              <MapPin className="mr-2 w-5 h-5" /> Book Site Visit
            </Button>
          </a>
          <a href="#contact">
            <Button size="lg" variant="outline"
              className="rounded-full border-white/30 text-white bg-white/5 hover:bg-white/10 text-base px-8 py-6 font-semibold">
              Talk to an Advisor <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </a>
        </div>
      </div>

      {/* Visual stat card stack */}
      <div className="relative">
        <div className="absolute -inset-6 rounded-[2rem] blur-2xl opacity-50"
          style={{ background: "var(--gradient-gold)" }} />
        <div className="relative glass-dark p-8 rounded-3xl">
          <div className="text-sm text-white/60 uppercase tracking-widest mb-2">Featured Layout</div>
          <div className="font-display text-3xl md:text-4xl font-bold text-white mb-1">
            NEWLIFE Greens, Trichy
          </div>
          <div className="text-[hsl(46,65%,68%)] font-medium mb-6">DTCP Approved · From ₹2,499/sqft</div>
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[
              { v: "120+", l: "Plots Sold" },
              { v: "18%", l: "Avg Annual ROI" },
              { v: "0%", l: "Hidden Charges" },
            ].map((s) => (
              <div key={s.l} className="text-center">
                <div className="text-2xl font-display font-bold text-white">{s.v}</div>
                <div className="text-[11px] text-white/55 mt-1 uppercase tracking-wider">{s.l}</div>
              </div>
            ))}
          </div>
          <div className="h-44 rounded-2xl bg-gradient-to-br from-[hsl(151,60%,32%)] to-[hsl(151,79%,18%)] flex items-center justify-center border border-white/10">
            <Landmark className="w-20 h-20 text-[hsl(46,65%,62%)]/70" />
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default AssetBuilder;
