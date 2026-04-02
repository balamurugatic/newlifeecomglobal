import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { ShoppingBag, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

const UserShop = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    supabase.from("products").select("*").order("name").then(({ data }) => {
      if (data) {
        setProducts(data);
        const cats = [...new Set(data.map((p: any) => p.category))];
        setCategories(["All", ...cats]);
      }
    });
  }, []);

  const filtered = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === "All" || p.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const getDiscount = (mrp: number, price: number) => {
    if (mrp <= 0 || price >= mrp) return 0;
    return Math.round(((mrp - price) / mrp) * 100);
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
            const discount = getDiscount(product.mrp, product.discount_price || product.price);
            return (
              <Card key={product.id} className="overflow-hidden hover:shadow-md transition-all">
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
                </div>
                <CardContent className="p-4 space-y-2">
                  <p className="text-xs text-muted-foreground">{product.category}</p>
                  <h3 className="font-display font-bold text-sm text-foreground line-clamp-2">{product.name}</h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-bold text-primary">₹{(product.discount_price || product.price).toLocaleString()}</span>
                    {discount > 0 && (
                      <span className="text-sm text-muted-foreground line-through">₹{product.mrp.toLocaleString()}</span>
                    )}
                  </div>
                  <a
                    href={`https://wa.me/919087843077?text=Hi! I want to order: ${product.name} - ₹${(product.discount_price || product.price)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button size="sm" className="w-full btn-gold rounded-lg text-xs font-semibold mt-2">
                      Order on WhatsApp
                    </Button>
                  </a>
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
