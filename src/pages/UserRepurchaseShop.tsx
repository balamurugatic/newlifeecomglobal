import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { supabase } from "@/integrations/supabase/client";
import { ShoppingBag, Wallet, Zap, Search, ArrowRight } from "lucide-react";
import { toast } from "sonner";

const UserRepurchaseShop = () => {
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      await supabase.rpc("ensure_repurchase_wallet", { p_user_id: user.id });
      const [{ data: w }, { data: p }] = await Promise.all([
        supabase.from("repurchase_wallets").select("balance").eq("user_id", user.id).maybeSingle(),
        supabase.from("products").select("*").eq("active", true).order("price"),
      ]);
      if (w) setBalance(Number(w.balance));
      setProducts(p || []);
      setLoading(false);
    })();
  }, [user]);

  const getPrice = (p: any) => p.discount_price || p.price;

  const affordable = useMemo(
    () =>
      products
        .filter((p) => getPrice(p) > 0 && getPrice(p) <= balance)
        .filter((p) => p.name.toLowerCase().includes(search.toLowerCase())),
    [products, balance, search],
  );

  const buyNow = (p: any) => {
    addItem({ id: p.id, name: p.name, price: getPrice(p), image: p.image_url }, 1);
    navigate("/checkout?autoRepurchase=1");
  };

  const addAndContinue = (p: any) => {
    addItem({ id: p.id, name: p.name, price: getPrice(p), image: p.image_url }, 1);
    toast.success(`${p.name} added to cart`);
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Zap className="w-6 h-6 text-amber-600" /> Repurchase Wallet Shop
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Buy products instantly using your repurchase wallet balance — wallet is applied automatically at checkout.
            </p>
          </div>
          <Link to="/dashboard/repurchase-wallet">
            <Button size="sm" variant="outline" className="rounded-full">
              View Wallet History <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
          </Link>
        </div>

        <Card className="bg-gradient-to-br from-amber-500/10 via-yellow-500/5 to-primary/5 border-amber-500/20">
          <CardContent className="p-5 flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Available Balance</p>
                <p className="text-3xl font-bold text-amber-600">₹{balance.toLocaleString()}</p>
              </div>
            </div>
            <Badge variant="secondary" className="text-xs">
              {affordable.length} products you can buy now
            </Badge>
          </CardContent>
        </Card>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search wallet-eligible products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {loading ? (
          <p className="text-center py-12 text-muted-foreground">Loading...</p>
        ) : balance <= 0 ? (
          <Card>
            <CardContent className="p-10 text-center text-muted-foreground space-y-3">
              <Wallet className="w-12 h-12 mx-auto opacity-30" />
              <p>Your repurchase wallet is empty.</p>
              <p className="text-xs">Earn wallet credits automatically from your MLM income, then come back to shop free.</p>
              <Link to="/dashboard/shop">
                <Button size="sm" variant="outline" className="rounded-full">Go to Full Shop</Button>
              </Link>
            </CardContent>
          </Card>
        ) : affordable.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center text-muted-foreground space-y-3">
              <ShoppingBag className="w-12 h-12 mx-auto opacity-30" />
              <p>No products match your current wallet balance.</p>
              <Link to="/dashboard/shop">
                <Button size="sm" variant="outline" className="rounded-full">Browse All Products</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {affordable.map((product) => {
              const price = getPrice(product);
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
                    <span className="absolute top-2 right-2 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      Wallet OK
                    </span>
                    {product.pv > 0 && (
                      <span className="absolute top-2 left-2 bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
                        +{product.pv} PV
                      </span>
                    )}
                  </div>
                  <CardContent className="p-4 space-y-2 flex-1 flex flex-col">
                    <p className="text-xs text-muted-foreground">{product.category}</p>
                    <h3 className="font-display font-bold text-sm text-foreground line-clamp-2">{product.name}</h3>
                    <p className="text-lg font-bold text-primary">₹{price.toLocaleString()}</p>
                    <div className="mt-auto pt-2 grid grid-cols-2 gap-2">
                      <Button size="sm" variant="outline" className="rounded-full text-xs" onClick={() => addAndContinue(product)}>
                        Add
                      </Button>
                      <Button size="sm" className="rounded-full text-xs btn-gold" onClick={() => buyNow(product)}>
                        <Zap className="w-3 h-3 mr-1" /> Buy
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </UserDashboardLayout>
  );
};

export default UserRepurchaseShop;
