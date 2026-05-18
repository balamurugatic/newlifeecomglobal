import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Check, ArrowLeft, Filter } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/logo.png";
import SEO from "@/components/SEO";

// Fallback static images mapped by product name
import prodBhringraj from "@/assets/prod-bhringraj-oil.jpg";
import prodFaceSerum from "@/assets/prod-face-serum.jpg";
import prodAloeVera from "@/assets/prod-aloe-vera.jpg";
import prodShampoo from "@/assets/prod-shampoo.jpg";
import prodBodyLotion from "@/assets/prod-body-lotion.jpg";
import prodAmritBoost from "@/assets/prod-amrit-boost.jpg";
import prodProtein from "@/assets/prod-protein-powder.jpg";
import prodAntiPain from "@/assets/prod-anti-pain.jpg";
import prodSpirulina from "@/assets/prod-spirulina.jpg";
import prodTulasi from "@/assets/prod-panch-tulasi.jpg";
import prodSaree from "@/assets/prod-saree.jpg";
import prodKurti from "@/assets/prod-kurti.jpg";
import prodMensTshirt from "@/assets/prod-mens-tshirt.jpg";

const fallbackImages: Record<string, string> = {
  "Bhringaraj Hair Oil": prodBhringraj,
  "Face Serum": prodFaceSerum,
  "Aloe Vera Gel": prodAloeVera,
  "Protein Shampoo": prodShampoo,
  "Body Lotion": prodBodyLotion,
  "Amrit Boost Juice": prodAmritBoost,
  "Protein Powder": prodProtein,
  "Anti Pain Oil": prodAntiPain,
  "Organic Spirulina": prodSpirulina,
  "Panch Tulasi Drops": prodTulasi,
  "Designer Silk Saree": prodSaree,
  "Embroidered Kurti": prodKurti,
  "Men's Cotton T-Shirt": prodMensTshirt,
};

const staticProducts = [
  { name: "Bhringaraj Hair Oil", price: 399, mrp: 499, discount_price: 399, description: "Strengthens hair roots, Reduces hair fall, Promotes healthy hair", category: "Personal Care", image_url: null },
  { name: "Face Serum", price: 599, mrp: 799, discount_price: 599, description: "Brightens skin, Reduces dark spots, Hydrates skin", category: "Personal Care", image_url: null },
  { name: "Aloe Vera Gel", price: 299, mrp: 399, discount_price: 299, description: "Soothes skin, Heals irritated skin, Fast absorbing", category: "Personal Care", image_url: null },
  { name: "Protein Shampoo", price: 349, mrp: 449, discount_price: 349, description: "Cleans scalp, Reduces dandruff, Makes hair soft", category: "Personal Care", image_url: null },
  { name: "Body Lotion", price: 449, mrp: 549, discount_price: 449, description: "Deep moisturizing, Soft skin all day, All skin types", category: "Personal Care", image_url: null },
  { name: "Amrit Boost Juice", price: 699, mrp: 899, discount_price: 699, description: "Boosts immunity, Rich nutrients, Daily wellness", category: "Health Care", image_url: null },
  { name: "Protein Powder", price: 899, mrp: 1099, discount_price: 899, description: "Muscle strength, Daily nutrition, Energy boost", category: "Health Care", image_url: null },
  { name: "Anti Pain Oil", price: 349, mrp: 449, discount_price: 349, description: "Joint pain relief, Blood circulation, Daily massage", category: "Health Care", image_url: null },
  { name: "Organic Spirulina", price: 799, mrp: 999, discount_price: 799, description: "Natural nutrients, Immunity support, Body detox", category: "Health Care", image_url: null },
  { name: "Panch Tulasi Drops", price: 249, mrp: 349, discount_price: 249, description: "Respiratory health, Immunity booster, Herbal drops", category: "Health Care", image_url: null },
  { name: "Designer Silk Saree", price: 1999, mrp: 2999, discount_price: 1999, description: "Premium silk fabric, Elegant traditional design, Perfect for festive occasions", category: "Garments", image_url: null },
  { name: "Embroidered Kurti", price: 899, mrp: 1299, discount_price: 899, description: "Soft breathable cotton, Beautiful floral embroidery, Comfortable everyday wear", category: "Garments", image_url: null },
  { name: "Men's Cotton T-Shirt", price: 499, mrp: 699, discount_price: 499, description: "100% pure cotton, Modern regular fit, Soft & skin-friendly", category: "Garments", image_url: null },
];

const ProductCatalogue = () => {
  const [active, setActive] = useState("All");
  const [products, setProducts] = useState<any[]>(staticProducts);
  const [categories, setCategories] = useState<string[]>(["All", "Health Care", "Personal Care", "Garments", "Daily Use"]);

  useEffect(() => {
    const load = async () => {
      const [prodRes, catRes] = await Promise.all([
        supabase.from("products").select("*").order("created_at", { ascending: false }),
        supabase.from("product_categories").select("*").order("sort_order"),
      ]);
      if (prodRes.data && prodRes.data.length > 0) setProducts(prodRes.data);
      if (catRes.data && catRes.data.length > 0) setCategories(["All", ...catRes.data.map((c: any) => c.name)]);
    };
    load();
  }, []);

  const filtered = active === "All" ? products : products.filter((p) => p.category === active);

  const getImage = (p: any) => p.image_url || fallbackImages[p.name] || "/placeholder.svg";

  const getBenefits = (p: any): string[] => {
    if (p.benefits) return p.benefits;
    if (p.description) return p.description.split(",").map((s: string) => s.trim()).filter(Boolean);
    return [];
  };

  const getDiscountPercent = (p: any) => {
    const mrp = Number(p.mrp);
    const dp = Number(p.discount_price || p.price);
    if (mrp > 0 && dp < mrp) return Math.round(((mrp - dp) / mrp) * 100);
    return 0;
  };

  const getDisplayPrice = (p: any) => Number(p.discount_price || p.price);
  const getMrp = (p: any) => Number(p.mrp || 0);

  const orderOnWhatsApp = (name: string, price: number) => {
    const msg = encodeURIComponent(`Hi! I'm interested in ordering:\n\n🛒 *${name}*\n💰 Price: ₹${price}\n\nPlease share details.`);
    window.open(`https://wa.me/919087843077?text=${msg}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Product Catalogue — Health, Personal Care & Wellness | NEWLIFE"
        description="Browse NEWLIFE's catalogue of health, personal care, ayurvedic and wellness products. Order via WhatsApp with secure delivery across India."
        path="/catalogue"
      />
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

        <div className="flex items-center justify-center gap-3 mb-10 flex-wrap">
          <Filter className="w-4 h-4 text-muted-foreground" />
          {categories.map((cat) => (
            <Button key={cat} variant={active === cat ? "default" : "outline"} size="sm" onClick={() => setActive(cat)} className="rounded-full">
              {cat}
            </Button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((p) => {
            const discPct = getDiscountPercent(p);
            const displayPrice = getDisplayPrice(p);
            const mrp = getMrp(p);
            const benefits = getBenefits(p);

            return (
              <div key={p.name} className="glass-card overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1 relative">
                {discPct > 0 && (
                  <Badge className="absolute top-3 right-3 z-10 bg-destructive text-destructive-foreground text-xs font-bold">
                    {discPct}% OFF
                  </Badge>
                )}
                <div className="aspect-square overflow-hidden bg-card flex items-center justify-center">
                  <img src={getImage(p)} alt={p.name} className="w-full h-full object-contain p-4" loading="lazy" />
                </div>
                <div className="p-6">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full mb-3">
                    {p.category}
                  </span>
                  <h3 className="font-display text-lg font-bold text-foreground mb-1">{p.name}</h3>
                  <div className="flex items-baseline gap-2 mb-3">
                    <p className="text-2xl font-bold text-primary">₹{displayPrice}</p>
                    {mrp > 0 && mrp > displayPrice && (
                      <p className="text-sm text-muted-foreground line-through">₹{mrp}</p>
                    )}
                  </div>
                  {benefits.length > 0 && (
                    <ul className="space-y-1.5 mb-5">
                      {benefits.slice(0, 3).map((b) => (
                        <li key={b} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <Check className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" /> {b}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ProductCatalogue;
