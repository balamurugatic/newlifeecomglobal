import { Heart, Sparkles, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const categories = [
  {
    title: "Health Care Products",
    desc: "High-quality wellness products designed to support immunity, energy, and overall health.",
    icon: Heart,
    products: [
      { name: "Immunity Booster", price: "₹999" },
      { name: "Energy Supplement", price: "₹799" },
      { name: "Daily Wellness Pack", price: "₹1,299" },
    ],
  },
  {
    title: "Personal Care Products",
    desc: "Premium daily-use personal care products with safe and effective ingredients.",
    icon: Sparkles,
    products: [
      { name: "Skin Glow Cream", price: "₹599" },
      { name: "Hair Care Serum", price: "₹499" },
      { name: "Complete Care Kit", price: "₹1,499" },
    ],
  },
];

const Products = () => (
  <section id="products" className="section-padding bg-secondary">
    <div className="max-w-7xl mx-auto">
      <div className="text-center mb-16">
        <span className="text-sm font-semibold text-primary uppercase tracking-widest">Our Products</span>
        <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-4">
          Our Products
        </h2>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          Premium health care and personal care products for a better life.
        </p>
      </div>
      <div className="grid md:grid-cols-2 gap-8 mb-8">
        {categories.map((cat) => (
          <div key={cat.title} className="glass-card p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <cat.icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-display text-2xl font-bold text-foreground">{cat.title}</h3>
            </div>
            <p className="text-muted-foreground mb-6">{cat.desc}</p>
            <div className="space-y-3">
              {cat.products.map((p) => (
                <div key={p.name} className="flex items-center justify-between bg-secondary rounded-xl px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-primary/5 flex items-center justify-center">
                      <cat.icon className="w-5 h-5 text-primary/60" />
                    </div>
                    <div>
                      <span className="font-medium text-foreground text-sm">{p.name}</span>
                      <span className="block text-accent font-bold text-base">{p.price}</span>
                    </div>
                  </div>
                  <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
                    <Button size="sm" className="bg-accent text-accent-foreground hover:bg-accent/90 text-xs">
                      <MessageCircle className="w-3 h-3 mr-1" /> Order
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export default Products;
