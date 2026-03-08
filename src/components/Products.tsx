import { MessageCircle, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import catalogImg from "@/assets/product-catalog.jpg";

const products = [
  {
    name: "Bhringaraj Hair Oil",
    benefits: ["Strengthens hair roots", "Helps reduce hair fall", "Promotes healthy & shiny hair"],
    category: "Personal Care",
  },
  {
    name: "Face Serum",
    benefits: ["Brightens skin & improves glow", "Helps reduce dark spots", "Keeps skin hydrated & fresh"],
    category: "Personal Care",
  },
  {
    name: "Aloe Vera Gel",
    benefits: ["Soothes & cools skin", "Helps heal dry & irritated skin", "Non-greasy & fast absorbing"],
    category: "Personal Care",
  },
  {
    name: "Protein Shampoo",
    benefits: ["Gently cleans scalp & hair", "Helps reduce dandruff", "Makes hair soft & smooth"],
    category: "Personal Care",
  },
  {
    name: "Body Lotion",
    benefits: ["Deeply moisturizes dry skin", "Keeps skin soft all day", "Suitable for all skin types"],
    category: "Personal Care",
  },
  {
    name: "Amrit Boost Juice",
    benefits: ["Boosts overall immunity", "Rich in natural nutrients", "Supports daily wellness"],
    category: "Health Care",
  },
  {
    name: "Protein Powder",
    benefits: ["Supports muscle strength", "Helps daily nutrition needs", "Improves stamina & energy"],
    category: "Health Care",
  },
  {
    name: "Anti Pain Oil",
    benefits: ["Helps relieve joint & muscle pain", "Improves blood circulation", "Suitable for daily massage"],
    category: "Health Care",
  },
  {
    name: "Organic Spirulina Capsule",
    benefits: ["Rich in natural nutrients", "Supports immunity & vitality", "Helps detox the body"],
    category: "Health Care",
  },
  {
    name: "Panch Tulasi Drops",
    benefits: ["Supports respiratory health", "Helps boost natural immunity", "Easy-to-use herbal drops"],
    category: "Health Care",
  },
];

const Products = () => (
  <section id="products" className="section-padding bg-secondary">
    <div className="max-w-7xl mx-auto">
      <div className="text-center mb-16">
        <span className="text-sm font-semibold text-primary uppercase tracking-widest">Our Products</span>
        <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-4">
          Health & Wellness Products
        </h2>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          Premium health care and personal care products for a better life.
        </p>
      </div>

      {/* Full Catalog Image */}
      <div className="rounded-3xl overflow-hidden shadow-lg mb-16">
        <img src={catalogImg} alt="NEWLIFE GLOBAL product catalog" className="w-full object-cover" />
      </div>

      {/* Individual Product Cards */}
      <h3 className="font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-10">
        Explore Our Range
      </h3>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
        {products.map((p) => (
          <div key={p.name} className="glass-card p-6 hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
            <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-accent bg-accent/10 px-3 py-1 rounded-full mb-4">
              {p.category}
            </span>
            <h4 className="font-display text-lg font-bold text-foreground mb-3">{p.name}</h4>
            <ul className="space-y-2 mb-5">
              {p.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <Check className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                  {b}
                </li>
              ))}
            </ul>
            <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
              <Button size="sm" className="w-full bg-accent text-accent-foreground hover:bg-accent/90 text-xs">
                <MessageCircle className="w-3 h-3 mr-1" /> Order on WhatsApp
              </Button>
            </a>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export default Products;
