import { useEffect, useState } from "react";
import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShoppingBag } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

const UserOrders = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [items, setItems] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: o } = await supabase.from("orders").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
      setOrders(o || []);
      if (o?.length) {
        const { data: it } = await supabase.from("order_items").select("*").in("order_id", o.map((x) => x.id));
        const map: Record<string, any[]> = {};
        (it || []).forEach((row) => { (map[row.order_id] = map[row.order_id] || []).push(row); });
        setItems(map);
      }
      setLoading(false);
    })();
  }, [user]);

  return (
    <UserDashboardLayout>
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground">My Orders</h1>

        {loading ? (
          <p className="text-center text-muted-foreground py-8">Loading...</p>
        ) : orders.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <ShoppingBag className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">No orders yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {orders.map((o) => (
              <Card key={o.id}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <p className="font-bold text-sm text-foreground">{o.order_number}</p>
                      <p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString()}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={o.payment_status === "paid" ? "default" : "secondary"}>{o.payment_status}</Badge>
                      <Badge variant="outline">{o.order_status}</Badge>
                      <p className="font-bold text-primary">₹{o.total}</p>
                    </div>
                  </div>
                  {items[o.id]?.length > 0 && (
                    <div className="text-xs text-muted-foreground border-t border-border pt-2">
                      {items[o.id].map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>{it.product_name} × {it.quantity}</span>
                          <span>₹{it.line_total}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </UserDashboardLayout>
  );
};

export default UserOrders;
