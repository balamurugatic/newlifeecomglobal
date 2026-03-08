import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MessageCircle, Check, ArrowLeft, Filter } from "lucide-react";
import logo from "@/assets/logo.png";
import prodBhringraj from "@/assets/prod-bhringraj-oil.jpg";
import prodFaceSerum from "@/assets/prod-face-serum.jpg";
import prodAloeVera from "@/assets/prod-aloe-vera.png";
import prodShampoo from "@/assets/prod-shampoo.jpg";
import prodBodyLotion from "@/assets/prod-body-lotion.png";
import prodAmritBoost from "@/assets/prod-amrit-boost.jpg";
import prodProtein from "@/assets/prod-protein-powder.jpg";
import prodAntiPain from "@/assets/prod-anti-pain.jpg";
import prodSpirulina from "@/assets/prod-spirulina.jpg";
import prodTulasi from "@/assets/prod-panch-tulasi.jpg";

const products = [
  { name: "Bhringaraj Hair Oil", price: 399, benefits: ["Strengthens hair roots", "Reduces hair fall", "Promotes healthy hair"], category: "Personal Care", img: prodBhringraj },
  { name: "Face Serum", price: 599, benefits: ["Brightens skin", "Reduces dark spots", "Hydrates skin"], category: "Personal Care", img: prodFaceSerum },
  { name: "Aloe Vera Gel", price: 299, benefits: ["Soothes skin", "Heals irritated skin", "Fast absorbing"], category: "Personal Care", img: prodAloeVera },
  { name: "Protein Shampoo", price: 349, benefits: ["Cleans scalp", "Reduces dandruff", "Makes hair soft"], category: "Personal Care", img: prodShampoo },
  { name: "Body Lotion", price: 449, benefits: ["Deep moisturizing", "Soft skin all day", "All skin types"], category: "Personal Care", img: prodBodyLotion },
  { name: "Amrit Boost Juice", price: 699, benefits: ["Boosts immunity", "Rich nutrients", "Daily wellness"], category: "Health Care", img: prodAmritBoost },
  { name: "Protein Powder", price: 899, benefits: ["Muscle strength", "Daily nutrition", "Energy boost"], category: "Health Care", img: prodProtein },
  { name: "Anti Pain Oil", price: 349, benefits: ["Joint pain relief", "Blood circulation", "Daily massage"], category: "Health Care", img: prodAntiPain },
  { name: "Organic Spirulina", price: 799, benefits: ["Natural nutrients", "Immunity support", "Body detox"], category: "Health Care", img: prodSpirulina },
  { name: "Panch Tulasi Drops", price: 249, benefits: ["Respiratory health", "Immunity booster", "Herbal drops"], category: "Health Care", img: prodTulasi },
];

const categories = ["All", "Health Care", "Personal Care"];

const ProductCatalogue = () => {
  const [active, setActive] = useState("All");
  const filtered = active === "All" ? products : products.filter((p) => p.category === active);

  const orderOnWhatsApp = (name: string, price: number) => {
    const msg = encodeURIComponent(`Hi! I'm interested in ordering:\n\n🛒 *${name}*\n💰 Price: ₹${price}\n\nPlease share details.`);
    window.open(`https://wa.me/919087843077?text=${msg}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="NEWLIFE" className="h-10" />
          </Link>
          <Link to="/">
            <Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Home</Button>
          </Link>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="text-center mb-10">
          <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-3">
            Product <span className="text-gradient">Catalogue</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Premium health & wellness products for a better life
          </p>
        </div>

        {/* Category filter */}
        <div className="flex items-center justify-center gap-3 mb-10 flex-wrap">
          <Filter className="w-4 h-4 text-muted-foreground" />
          {categories.map((cat) => (
            <Button key={cat} variant={active === cat ? "default" : "outline"} size="sm" onClick={() => setActive(cat)} className={active === cat ? "rounded-full" : "rounded-full"}>
              {cat}
            </Button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((p) => (
            <div key={p.name} className="glass-card overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
              <div className="aspect-square overflow-hidden bg-card flex items-center justify-center">
                <img src={p.img} alt={p.name} className="w-full h-full object-contain p-4" loading="lazy" />
              </div>
              <div className="p-6">
                <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full mb-3">
                  {p.category}
                </span>
                <h3 className="font-display text-lg font-bold text-foreground mb-1">{p.name}</h3>
                <p className="text-2xl font-bold text-primary mb-3">₹{p.price}</p>
                <ul className="space-y-1.5 mb-5">
                  {p.benefits.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Check className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" /> {b}
                    </li>
                  ))}
                </ul>
                <Button size="sm" onClick={() => orderOnWhatsApp(p.name, p.price)} className="w-full btn-gold rounded-full text-xs">
                  <MessageCircle className="w-3 h-3 mr-1" /> Order on WhatsApp
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ProductCatalogue;
