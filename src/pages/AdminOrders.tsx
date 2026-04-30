import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShoppingBag, Search, Package, Truck, CheckCircle } from "lucide-react";

const AdminOrders = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [items, setItems] = useState<Record<string, any[]>>({});
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchData = async () => {
    setLoading(true);
    const { data: o } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    setOrders(o || []);
    if (o && o.length) {
      const { data: it } = await supabase.from("order_items").select("*").in("order_id", o.map((x) => x.id));
      const map: Record<string, any[]> = {};
      (it || []).forEach((row) => { (map[row.order_id] = map[row.order_id] || []).push(row); });
      setItems(map);
      const userIds = o.filter((x) => x.user_id).map((x) => x.user_id);
      if (userIds.length) {
        const { data: p } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
        const pmap: Record<string, string> = {};
        (p || []).forEach((pr) => { pmap[pr.user_id] = pr.full_name; });
        setProfiles(pmap);
      }
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const updateStatus = async (id: string, order_status: string) => {
    const { error } = await supabase.from("orders").update({ order_status }).eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: `Order ${order_status}` }); fetchData(); }
  };

  const filtered = orders.filter((o) => {
    const name = o.user_id ? profiles[o.user_id] : o.guest_name;
    return o.order_number.toLowerCase().includes(search.toLowerCase()) ||
      (name || "").toLowerCase().includes(search.toLowerCase());
  });

  const stats = {
    total: orders.length,
    placed: orders.filter((o) => o.order_status === "placed").length,
    shipped: orders.filter((o) => o.order_status === "shipped").length,
    delivered: orders.filter((o) => o.order_status === "delivered").length,
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <ShoppingBag className="w-6 h-6" /> Order Management
          </h1>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input placeholder="Search orders..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 w-64" />
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          {[
            { label: "Total Orders", value: stats.total, icon: ShoppingBag },
            { label: "New", value: stats.placed, icon: Package },
            { label: "Shipped", value: stats.shipped, icon: Truck },
            { label: "Delivered", value: stats.delivered, icon: CheckCircle },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-4 text-center">
                <s.icon className="w-5 h-5 mx-auto mb-1 text-primary" />
                <p className="text-xl font-bold text-foreground">{s.value}</p>
                <p className="text-[10px] text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {loading ? (
          <p className="text-center py-8 text-muted-foreground">Loading orders...</p>
        ) : filtered.length === 0 ? (
          <Card><CardContent className="p-8 text-center text-muted-foreground">No orders found</CardContent></Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((order) => {
              const name = order.user_id ? profiles[order.user_id] : order.guest_name;
              return (
                <Card key={order.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <p className="font-semibold text-foreground text-sm">{order.order_number}</p>
                        <p className="text-xs text-muted-foreground">
                          {name || "Guest"} • {order.guest_mobile || ""} • {order.shipping_city}, {order.shipping_state}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{new Date(order.created_at).toLocaleString()}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <p className="text-lg font-bold text-primary">₹{order.total}</p>
                        <Badge variant={order.payment_status === "paid" ? "default" : "secondary"}>{order.payment_status}</Badge>
                        <Select value={order.order_status} onValueChange={(v) => updateStatus(order.id, v)}>
                          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {["placed", "confirmed", "shipped", "delivered", "cancelled"].map((s) => (
                              <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {items[order.id]?.length > 0 && (
                      <div className="text-xs text-muted-foreground border-t border-border pt-2">
                        {items[order.id].map((it) => (
                          <span key={it.id} className="mr-3">{it.product_name} × {it.quantity}</span>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">📍 {order.shipping_address}, {order.shipping_pincode}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminOrders;
