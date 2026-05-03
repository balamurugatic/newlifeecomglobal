import { useState } from "react";
import { Search, Briefcase, TrendingUp, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";

const SITE = "newlifeecom.shop";
const PRESETS = [
  { label: "Job Opportunity", icon: Briefcase, q: "job opportunity" },
  { label: "Income Opportunity", icon: TrendingUp, q: "income opportunity" },
  { label: "Business Opportunity", icon: Building2, q: "business opportunity" },
];

const OpportunitySearch = () => {
  const ref = useScrollReveal();
  const [q, setQ] = useState("");

  const search = (term: string) => {
    const query = encodeURIComponent(`${term} site:${SITE} OR NEWLIFE E-Commerce`);
    window.open(`https://www.google.com/search?q=${query}`, "_blank", "noopener,noreferrer");
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    search(q.trim() || "business opportunity");
  };

  return (
    <section id="opportunity-search" className="section-padding bg-gradient-to-br from-primary/5 via-background to-accent/5" ref={ref}>
      <div className="max-w-4xl mx-auto text-center scroll-reveal">
        <span className="text-sm font-semibold text-primary uppercase tracking-widest">Find Your Opportunity</span>
        <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground mt-3 mb-3">
          Search <span className="text-gradient">Job, Income &amp; Business</span> Opportunities
        </h2>
        <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
          Search Google for the latest job, income and business opportunities with NEWLIFE E-Commerce.
        </p>

        <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-3 max-w-2xl mx-auto mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search jobs, income or business opportunity…"
              className="pl-10 h-12 rounded-full bg-card border-primary/20 focus-visible:ring-primary"
              aria-label="Search opportunities on Google"
            />
          </div>
          <Button type="submit" size="lg" className="btn-gold rounded-full px-8 font-semibold">
            <Search className="w-4 h-4 mr-2" /> Search
          </Button>
        </form>

        <div className="flex flex-wrap justify-center gap-3">
          {PRESETS.map(({ label, icon: Icon, q: term }) => (
            <button
              key={label}
              onClick={() => search(term)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card border border-primary/20 text-sm font-medium text-foreground hover:bg-primary/10 hover:border-primary/40 transition-all"
            >
              <Icon className="w-4 h-4 text-primary" /> {label}
            </button>
          ))}
        </div>

        <p className="text-xs text-muted-foreground mt-6">Powered by Google Search · Opens in a new tab</p>
      </div>
    </section>
  );
};

export default OpportunitySearch;
