import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, ArrowLeft, Plus, Share2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/contexts/CartContext";
import { toast } from "sonner";
import logo from "@/assets/logo.png";
import { useAffiliateCapture } from "@/hooks/useAffiliateRef";
import SEO, { SITE_URL } from "@/components/SEO";

const ProductDetail = () => {
  useAffiliateCapture();
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem, count } = useCart();
  const [product, setProduct] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDistributor, setIsDistributor] = useState(false);

  useEffect(() => {
    (async () => {
      if (!id) return;
      const [{ data: p }, userRes] = await Promise.all([
        supabase.from("products").select("*").eq("id", id).maybeSingle(),
        supabase.auth.getUser(),
      ]);
      setProduct(p);
      const uid = userRes.data.user?.id;
      if (uid) {
        const { data: m } = await supabase
          .from("mlm_members")
          .select("status")
          .eq("user_id", uid)
          .eq("status", "active")
          .maybeSingle();
        setIsDistributor(!!m);
      }
      setLoading(false);
    })();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!product) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <p className="text-muted-foreground">Product not found.</p>
        <Link to="/shop"><Button variant="outline"><ArrowLeft className="w-4 h-4 mr-1" /> Back to Shop</Button></Link>
      </div>
    );
  }

  const customerPrice = Number(product.customer_price) > 0
    ? Number(product.customer_price)
    : Number(product.discount_price || product.price);
  const price = isDistributor && Number(product.distributor_price) > 0
    ? Number(product.distributor_price)
    : customerPrice;
  const mrp = Number(product.mrp || 0);
  const discPct = mrp > 0 && price < mrp ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const image = product.image_url || "/placeholder.svg";

  const handleAdd = () => {
    addItem({ id: product.id, name: product.name, price, image });
    toast.success(`${product.name} added to cart`);
  };

  const handleBuyNow = () => {
    addItem({ id: product.id, name: product.name, price, image });
    navigate("/checkout");
  };

  const plainDesc = String(product.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const seoDesc = (plainDesc || `Buy ${product.name} online from NEWLIFE Global E-Commerce, Trichy. Secure checkout and order tracking.`).slice(0, 158);
  const absImage = image.startsWith("http") ? image : `${SITE_URL}${image}`;

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={`${product.name} | Buy Online | NEWLIFE`}
        description={seoDesc}
        path={`/shop/p/${product.id}`}
        type="product"
        image={absImage}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          image: [absImage],
          description: seoDesc,
          brand: { "@type": "Brand", name: "NEWLIFE" },
          offers: {
            "@type": "Offer",
            url: `${SITE_URL}/shop/p/${product.id}`,
            priceCurrency: "INR",
            price: customerPrice.toFixed(2),
            availability: "https://schema.org/InStock",
          },
        }}
      />
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2"><img src={logo} alt="NEWLIFE" className="h-10" /></Link>
          <div className="flex items-center gap-2">
            <Link to="/shop">
              <Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Shop</Button>
            </Link>
            <Link to="/cart">
              <Button size="sm" className="btn-gold rounded-full relative">
                <ShoppingCart className="w-4 h-4 mr-1" /> Cart
                {count > 0 && (
                  <span className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">{count}</span>
                )}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-10 grid md:grid-cols-2 gap-10">
        <div className="bg-card rounded-2xl overflow-hidden flex items-center justify-center aspect-square relative">
          {discPct > 0 && (
            <Badge className="absolute top-4 right-4 bg-destructive text-destructive-foreground font-bold">{discPct}% OFF</Badge>
          )}
          <img src={image} alt={product.name} className="w-full h-full object-contain p-8" />
        </div>

        <div className="flex flex-col gap-5">
          <span className="inline-block w-fit text-[10px] font-bold uppercase tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full">
            {product.category}
          </span>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground">{product.name}</h1>

          <div className="flex items-baseline gap-3">
            <p className="text-3xl font-bold text-primary">₹{price}</p>
            {mrp > price && <p className="text-lg text-muted-foreground line-through">₹{mrp}</p>}
          </div>

          {isDistributor && Number(product.pv) > 0 && (
            <span className="inline-block w-fit text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-500/15 px-3 py-1 rounded-full">
              +{Number(product.pv)} PV on purchase
            </span>
          )}

          {product.description && (
            <p className="text-muted-foreground leading-relaxed">{product.description}</p>
          )}

          <div className="flex gap-3 mt-2">
            <Button size="lg" onClick={handleBuyNow} className="flex-1 btn-gold rounded-full">
              Buy Now
            </Button>
            <Button size="lg" variant="outline" onClick={handleAdd} className="flex-1 rounded-full">
              <Plus className="w-4 h-4 mr-1" /> Add to Cart
            </Button>
          </div>

          {isDistributor && Number(product.affiliate_percent) > 0 && product.affiliate_enabled !== false && (
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-sm mt-4 flex items-start gap-3">
              <Share2 className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-foreground">
                  Share & earn {Number(product.affiliate_percent)}% (~₹{Math.round(customerPrice * Number(product.affiliate_percent) / 100)}) per sale
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Use the share button on the Shop page to generate your affiliate link.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
