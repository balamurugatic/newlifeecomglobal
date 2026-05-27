import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { ShoppingBag, Search, Wallet, Zap, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { toast } from "sonner";

const UserShop = () => {
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [categories, setCategories] = useState<string[]>([]);
  const [walletBalance, setWalletBalance] = useState(0);

  useEffect(() => {
    supabase.from("products").select("*").eq("active", true).order("name").then(({ data }) => {
      if (data) {
        setProducts(data);
        const cats = [...new Set(data.map((p: any) => p.category))];
        setCategories(["All", ...cats]);
      }
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase.rpc("ensure_repurchase_wallet", { p_user_id: user.id }).then(() => {
      supabase.from("repurchase_wallets").select("balance").eq("user_id", user.id).maybeSingle().then(({ data }) => {
        if (data) setWalletBalance(Number(data.balance));
      });
    });
  }, [user]);

  const filtered = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === "All" || p.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const getPrice = (p: any) => p.discount_price || p.price;
  const getDiscount = (mrp: number, price: number) => {
    if (mrp <= 0 || price >= mrp) return 0;
    return Math.round(((mrp - price) / mrp) * 100);
  };

  const quickAdd = (p: any) => {
    addItem({ id: p.id, name: p.name, price: getPrice(p), image: p.image_url }, 1);
    toast.success(`${p.name} added to cart`);
  };

  const buyWithWallet = (p: any) => {
    const price = getPrice(p);
    if (walletBalance < price) {
      toast.error("Insufficient repurchase wallet balance");
      return;
    }
    addItem({ id: p.id, name: p.name, price, image: p.image_url }, 1);
    navigate("/checkout?autoRepurchase=1");
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h1 className="font-display text-2xl font-bold text-foreground">Shop Products</h1>
          <div className="relative max-w-sm w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Repurchase Wallet Summary */}
        <Card className="bg-gradient-to-br from-amber-500/10 via-yellow-500/5 to-primary/5 border-amber-500/20">
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Repurchase Wallet</p>
                <p className="text-2xl font-bold text-foreground">₹{walletBalance.toLocaleString()}</p>
                <p className="text-[11px] text-muted-foreground">Use balance instantly at checkout. Cannot be withdrawn.</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Link to="/dashboard/repurchase-shop">
                <Button size="sm" className="btn-gold rounded-full">
                  <Zap className="w-4 h-4 mr-1" /> Wallet Shop
                </Button>
              </Link>
              <Link to="/dashboard/repurchase-wallet">
                <Button size="sm" variant="outline" className="rounded-full">History</Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-2">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                selectedCategory === cat
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((product) => {
            const price = getPrice(product);
            const discount = getDiscount(product.mrp, price);
            const walletAffordable = walletBalance >= price;
            return (
              <Card key={product.id} className="overflow-hidden hover:shadow-md transition-all flex flex-col">
                <div className="relative aspect-square bg-muted/30">
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ShoppingBag className="w-12 h-12 text-muted-foreground/30" />
                    </div>
                  )}
                  {discount > 0 && (
                    <span className="absolute top-2 right-2 bg-destructive text-destructive-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {discount}% OFF
                    </span>
                  )}
                  {product.pv > 0 && (
                    <span className="absolute top-2 left-2 bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
                      +{product.pv} PV
                    </span>
                  )}
                </div>
                <CardContent className="p-4 space-y-2 flex-1 flex flex-col">
                  <p className="text-xs text-muted-foreground">{product.category}</p>
                  <h3 className="font-display font-bold text-sm text-foreground line-clamp-2">{product.name}</h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-bold text-primary">₹{price.toLocaleString()}</span>
                    {discount > 0 && (
                      <span className="text-sm text-muted-foreground line-through">₹{product.mrp.toLocaleString()}</span>
                    )}
                  </div>
                  <div className="mt-auto pt-2 grid grid-cols-2 gap-2">
                    <Button size="sm" variant="outline" className="rounded-full text-xs" onClick={() => quickAdd(product)}>
                      <Plus className="w-3 h-3 mr-1" /> Cart
                    </Button>
                    <Button
                      size="sm"
                      className="rounded-full text-xs btn-gold"
                      onClick={() => buyWithWallet(product)}
                      disabled={!walletAffordable}
                      title={walletAffordable ? "Buy using repurchase wallet" : "Insufficient wallet balance"}
                    >
                      <Wallet className="w-3 h-3 mr-1" /> Wallet
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No products found.</p>
          </div>
        )}
      </div>
    </UserDashboardLayout>
  );
};

export default UserShop;
