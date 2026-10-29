import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ShoppingCart, ArrowLeft, Filter, Plus, Share2, Copy, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/contexts/CartContext";
import { toast } from "sonner";
import logo from "@/assets/logo.png";
import { useAffiliateCapture } from "@/hooks/useAffiliateRef";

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
import SEO from "@/components/SEO";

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

const Shop = () => {
  useAffiliateCapture();
  const [active, setActive] = useState("All");
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>(["All"]);
  const [isDistributor, setIsDistributor] = useState(false);
  const [memberCode, setMemberCode] = useState<string>("");
  const [shareProduct, setShareProduct] = useState<any | null>(null);
  const { addItem, count } = useCart();

  useEffect(() => {
    (async () => {
      const [prodRes, catRes, userRes] = await Promise.all([
        supabase.from("products").select("*").order("created_at", { ascending: false }),
        supabase.from("product_categories").select("*").order("sort_order"),
        supabase.auth.getUser(),
      ]);
      if (prodRes.data) setProducts(prodRes.data.filter((p: any) => p.active !== false));
      if (catRes.data) setCategories(["All", ...catRes.data.map((c: any) => c.name)]);
      const uid = userRes.data.user?.id;
      if (uid) {
        const { data: m } = await supabase
          .from("mlm_members")
          .select("status, member_code")
          .eq("user_id", uid)
          .eq("status", "active")
          .maybeSingle();
        setIsDistributor(!!m);
        if (m?.member_code) setMemberCode(m.member_code);
      }
    })();
  }, []);

  const filtered = active === "All" ? products : products.filter((p) => p.category === active);

  const getImage = (p: any) => p.image_url || fallbackImages[p.name] || "/placeholder.svg";
  const getCustomerPrice = (p: any) => {
    if (Number(p.customer_price) > 0) return Number(p.customer_price);
    return Number(p.discount_price || p.price);
  };
  const getPrice = (p: any) => {
    if (isDistributor && Number(p.distributor_price) > 0) return Number(p.distributor_price);
    return getCustomerPrice(p);
  };
  const getMrp = (p: any) => Number(p.mrp || 0);
  const discPct = (p: any) => {
    const mrp = getMrp(p), dp = getPrice(p);
    return mrp > 0 && dp < mrp ? Math.round(((mrp - dp) / mrp) * 100) : 0;
  };

  const handleAdd = (p: any) => {
    addItem({ id: p.id, name: p.name, price: getPrice(p), image: getImage(p) });
    toast.success(`${p.name} added to cart`);
  };

  const shareLink = (p: any) =>
    `${window.location.origin}/shop/p/${p.id}${memberCode ? `?aff=${memberCode}` : ""}`;

  const copyShare = (p: any) => {
    navigator.clipboard.writeText(shareLink(p));
    toast.success("Affiliate link copied!");
  };
  const waShare = (p: any) => {
    const earn = Math.round(getCustomerPrice(p) * Number(p.affiliate_percent || 0) / 100);
    const msg = encodeURIComponent(
      `🌿 ${p.name} — ₹${getCustomerPrice(p)}\n\nBuy here: ${shareLink(p)}`
    );
    window.open(`https://wa.me/?text=${msg}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="NEWLIFE" className="h-10" />
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Home</Button>
            </Link>
            <Link to="/cart">
              <Button size="sm" className="btn-gold rounded-full relative">
                <ShoppingCart className="w-4 h-4 mr-1" /> Cart
                {count > 0 && (
                  <span className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                    {count}
                  </span>
                )}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-10">
        <SEO
          title="Shop Health, Personal Care & Wellness Products | NEWLIFE"
          description="Shop NEWLIFE spirulina, herbal hair oil, protein shampoo, Panch Tulsi drops, aloe vera gel, juices and more. Secure online payment and order tracking."
          path="/shop"
        />
        <div className="text-center mb-10">
          <h1 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-3">
            Shop <span className="text-gradient">Now</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Order premium health & wellness products with secure online payment
          </p>
        </div>

        {isDistributor && (
          <div className="mb-6 max-w-2xl mx-auto bg-primary/10 border border-primary/30 text-primary text-sm rounded-xl px-4 py-3 text-center font-medium">
            ✨ Distributor pricing unlocked — your purchases earn PV, and you can share any product to earn affiliate commission.
          </div>
        )}

        <div className="flex items-center justify-center gap-3 mb-10 flex-wrap">
          <Filter className="w-4 h-4 text-muted-foreground" />
          {categories.map((cat) => (
            <Button key={cat} variant={active === cat ? "default" : "outline"} size="sm" onClick={() => setActive(cat)} className="rounded-full">
              {cat}
            </Button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">No products found.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((p) => {
              const pct = discPct(p);
              const price = getPrice(p);
              const mrp = getMrp(p);
              return (
                <div key={p.id} className="glass-card overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1 relative flex flex-col">
                  {pct > 0 && (
                    <Badge className="absolute top-3 right-3 z-10 bg-destructive text-destructive-foreground text-xs font-bold">
                      {pct}% OFF
                    </Badge>
                  )}
                  <Link to={`/shop/p/${p.id}`} className="aspect-square overflow-hidden bg-card flex items-center justify-center">
                    <img src={getImage(p)} alt={p.name} className="w-full h-full object-contain p-4" loading="lazy" />
                  </Link>
                  <div className="p-5 flex flex-col flex-1">
                    <span className="inline-block w-fit text-[10px] font-bold uppercase tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full mb-2">
                      {p.category}
                    </span>
                    <Link to={`/shop/p/${p.id}`}>
                      <h3 className="font-display text-base font-bold text-foreground mb-2 line-clamp-2 hover:text-primary transition-colors">{p.name}</h3>
                    </Link>
                    <div className="flex items-baseline gap-2 mb-2 mt-auto">
                      <p className="text-xl font-bold text-primary">₹{price}</p>
                      {mrp > price && <p className="text-sm text-muted-foreground line-through">₹{mrp}</p>}
                    </div>
                    {isDistributor && Number(p.pv) > 0 && (
                      <span className="inline-block w-fit text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-500/15 px-2 py-0.5 rounded-full mb-3">
                        +{Number(p.pv)} PV
                      </span>
                    )}
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleAdd(p)} className="flex-1 btn-gold rounded-full text-xs">
                        <Plus className="w-3 h-3 mr-1" /> Add to Cart
                      </Button>
                      {isDistributor && p.affiliate_enabled !== false && Number(p.affiliate_percent) > 0 && (
                        <Button size="sm" variant="outline" onClick={() => setShareProduct(p)} className="rounded-full" title="Share & Earn">
                          <Share2 className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                    {isDistributor && Number(p.affiliate_percent) > 0 && (
                      <p className="text-[10px] text-muted-foreground mt-2 text-center">
                        Share & earn ~₹{Math.round(getCustomerPrice(p) * Number(p.affiliate_percent) / 100)} per sale ({Number(p.affiliate_percent)}%)
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={!!shareProduct} onOpenChange={(v) => !v && setShareProduct(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share & Earn — {shareProduct?.name}</DialogTitle>
          </DialogHeader>
          {shareProduct && (
            <div className="space-y-4">
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 text-sm">
                <p className="font-semibold text-primary">
                  Earn {Number(shareProduct.affiliate_percent)}% (~₹{Math.round(getCustomerPrice(shareProduct) * Number(shareProduct.affiliate_percent) / 100)}) per sale
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  When anyone buys via your link, commission is credited to your Affiliate Wallet.
                </p>
              </div>
              <div className="flex gap-2">
                <Input value={shareLink(shareProduct)} readOnly className="text-xs" />
                <Button onClick={() => copyShare(shareProduct)} variant="outline" size="icon"><Copy className="w-4 h-4" /></Button>
              </div>
              <Button onClick={() => waShare(shareProduct)} className="w-full btn-gold rounded-full">
                <MessageCircle className="w-4 h-4 mr-1" /> Share on WhatsApp
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Shop;
