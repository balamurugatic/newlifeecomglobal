import { csvCell } from "@/lib/exportUtils";
import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ShoppingBag, Search, Package, Truck, CheckCircle, Download, Printer, MessageCircle, Wallet } from "lucide-react";

const ORDER_STATUSES = ["pending", "confirmed", "packed", "shipped", "delivered", "cancelled"] as const;
const PAYMENT_STATUSES = ["pending", "paid", "failed"] as const;

type Order = any;

const csvEscape = (v: any) => csvCell(v);
const esc = (v: any) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const AdminOrders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<Record<string, any[]>>({});
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Order | null>(null);
  const [tracking, setTracking] = useState({ courier_name: "", tracking_number: "", tracking_url: "" });
  const { toast } = useToast();
  const { user } = useAuth();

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

  useEffect(() => {
    if (selected) {
      setTracking({
        courier_name: selected.courier_name || "",
        tracking_number: selected.tracking_number || "",
        tracking_url: selected.tracking_url || "",
      });
    }
  }, [selected]);

  const appendHistory = (order: Order, entry: { status: string; note?: string }) => {
    const prev = Array.isArray(order.status_history) ? order.status_history : [];
    return [...prev, { ...entry, at: new Date().toISOString(), by: user?.id || "admin" }];
  };

  const updateStatus = async (order: Order, order_status: string) => {
    const status_history = appendHistory(order, { status: order_status, note: `Status set to ${order_status}` });
    const { error } = await supabase.from("orders").update({ order_status, status_history }).eq("id", order.id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: `Order ${order_status}` });
    if (selected?.id === order.id) setSelected({ ...order, order_status, status_history });
    fetchData();
  };

  const updatePayment = async (order: Order, payment_status: string) => {
    const status_history = appendHistory(order, { status: order.order_status, note: `Payment ${payment_status}` });
    const { error } = await supabase.from("orders").update({ payment_status, status_history }).eq("id", order.id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: `Payment marked ${payment_status}` });
    if (selected?.id === order.id) setSelected({ ...order, payment_status, status_history });
    fetchData();
  };

  const saveTracking = async () => {
    if (!selected) return;
    const status_history = appendHistory(selected, {
      status: selected.order_status,
      note: `Tracking: ${tracking.courier_name || "—"} ${tracking.tracking_number || ""}`.trim(),
    });
    const { error } = await supabase.from("orders").update({ ...tracking, status_history }).eq("id", selected.id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Tracking saved" });
    setSelected({ ...selected, ...tracking, status_history });
    fetchData();
  };

  const filtered = useMemo(() => orders.filter((o) => {
    const name = o.user_id ? profiles[o.user_id] : o.guest_name;
    const matchesSearch = !search ||
      o.order_number.toLowerCase().includes(search.toLowerCase()) ||
      (name || "").toLowerCase().includes(search.toLowerCase()) ||
      (o.guest_mobile || "").includes(search);
    const matchesStatus = statusFilter === "all" || o.order_status === statusFilter;
    return matchesSearch && matchesStatus;
  }), [orders, search, statusFilter, profiles]);

  const stats = {
    total: orders.length,
    pending: orders.filter((o) => o.order_status === "pending" || o.order_status === "confirmed").length,
    shipped: orders.filter((o) => o.order_status === "shipped" || o.order_status === "packed").length,
    delivered: orders.filter((o) => o.order_status === "delivered").length,
  };

  const exportCsv = () => {
    const header = "order_number,date,customer,mobile,city,state,total,payment_status,payment_method,order_status,courier,tracking\n";
    const rows = filtered.map((o) => {
      const name = o.user_id ? profiles[o.user_id] : o.guest_name;
      return [
        o.order_number, new Date(o.created_at).toLocaleString(),
        name || "Guest", o.guest_mobile || "",
        o.shipping_city || "", o.shipping_state || "",
        o.total, o.payment_status, o.payment_method || "online", o.order_status,
        o.courier_name || "", o.tracking_number || "",
      ].map(csvEscape).join(",");
    }).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `orders-${Date.now()}.csv`;
    a.click();
  };

  const printInvoice = (o: Order) => {
    const name = o.user_id ? profiles[o.user_id] : o.guest_name;
    const lineItems = (items[o.id] || []).map((it) => `
      <tr>
        <td>${esc(it.product_name)}</td>
        <td style="text-align:center">${it.quantity}</td>
        <td style="text-align:right">₹${Number(it.unit_price).toLocaleString("en-IN")}</td>
        <td style="text-align:right">₹${Number(it.line_total).toLocaleString("en-IN")}</td>
      </tr>`).join("");
    const html = `<!doctype html><html><head><title>${esc(o.order_number)}</title>
      <style>body{font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a}
      h1{margin:0;color:#0B5D3B}table{width:100%;border-collapse:collapse;margin-top:16px}
      th,td{border-bottom:1px solid #e5e7eb;padding:8px;font-size:13px;text-align:left}
      .totals{margin-top:16px;text-align:right;font-size:14px}
      .totals div{margin:2px 0}.totals .grand{font-size:18px;font-weight:700;color:#0B5D3B}
      </style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0B5D3B;padding-bottom:12px">
        <div><h1>NEWLIFE GLOBAL E-COMMERCE PVT LTD</h1>
          <small>No. 2/104, Othakadai Main Rd, North Ariyavoor, Trichy 620009</small></div>
        <div style="text-align:right"><h2 style="margin:0">INVOICE</h2>
          <strong>${esc(o.order_number)}</strong><br/><small>${new Date(o.created_at).toLocaleString()}</small></div>
      </div>
      <div style="margin-top:16px;display:flex;gap:24px;font-size:13px">
        <div><strong>Bill To</strong><br/>${esc(name || "Guest")}<br/>${esc(o.guest_mobile || "")}<br/>${esc(o.guest_email || "")}</div>
        <div><strong>Shipping</strong><br/>${esc(o.shipping_address || "")}<br/>${esc(o.shipping_address_line2 || "")}<br/>${esc(o.shipping_city)}, ${esc(o.shipping_state)} - ${esc(o.shipping_pincode)}<br/>${esc(o.shipping_country || "India")}</div>
      </div>
      <table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr></thead>
      <tbody>${lineItems}</tbody></table>
      <div class="totals">
        <div>Subtotal: ₹${Number(o.subtotal).toLocaleString("en-IN")}</div>
        <div>Shipping: ${Number(o.shipping_charge) === 0 ? "FREE" : "₹" + Number(o.shipping_charge).toLocaleString("en-IN")}</div>
        ${Number(o.repurchase_used) > 0 ? `<div>Repurchase Wallet: −₹${Number(o.repurchase_used).toLocaleString("en-IN")}</div>` : ""}
        <div class="grand">Total: ₹${Number(o.total).toLocaleString("en-IN")}</div>
        <div style="margin-top:8px"><small>Payment: ${esc(o.payment_method || "online")} — ${esc(o.payment_status)}</small></div>
      </div>
      <script>window.print()</script></body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.open(); w.document.write(html); w.document.close(); }
  };

  const whatsappCustomer = (o: Order) => {
    const num = (o.guest_mobile || "").replace(/\D/g, "");
    if (!num) { toast({ title: "No mobile on order", variant: "destructive" }); return; }
    const trackUrl = `${window.location.origin}/track/${o.order_number}`;
    const msg = encodeURIComponent(
      `Hi ${(o.user_id ? profiles[o.user_id] : o.guest_name) || "there"}! Your NEWLIFE order *${o.order_number}* status is *${o.order_status}*. ` +
      (o.tracking_number ? `Courier: ${o.courier_name || ""} | AWB: ${o.tracking_number}. ` : "") +
      `Track: ${trackUrl}`
    );
    window.open(`https://wa.me/91${num}?text=${msg}`, "_blank");
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <ShoppingBag className="w-6 h-6" /> E-Commerce Orders
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {ORDER_STATUSES.map((s) => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <Input placeholder="Search orders, name, mobile..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 w-64" />
            </div>
            <Button variant="outline" size="sm" onClick={exportCsv}><Download className="w-4 h-4 mr-1" /> Export CSV</Button>
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          {[
            { label: "Total Orders", value: stats.total, icon: ShoppingBag },
            { label: "Pending / Confirmed", value: stats.pending, icon: Package },
            { label: "Packed / Shipped", value: stats.shipped, icon: Truck },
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
                <Card key={order.id} className="cursor-pointer hover:border-primary/40 transition" onClick={() => setSelected(order)}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <p className="font-semibold text-foreground text-sm">{order.order_number}</p>
                        <p className="text-xs text-muted-foreground">
                          {name || "Guest"} • {order.guest_mobile || ""} • {order.shipping_city}, {order.shipping_state}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{new Date(order.created_at).toLocaleString()}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap" onClick={(e) => e.stopPropagation()}>
                        <p className="text-lg font-bold text-primary">₹{Number(order.total).toLocaleString("en-IN")}</p>
                        <Badge variant={order.payment_status === "paid" ? "default" : order.payment_status === "failed" ? "destructive" : "secondary"}>
                          {order.payment_status}
                        </Badge>
                        {order.payment_method === "cod" && <Badge variant="outline" className="gap-1"><Wallet className="w-3 h-3" /> COD</Badge>}
                        <Select value={order.order_status} onValueChange={(v) => updateStatus(order, v)}>
                          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {ORDER_STATUSES.map((s) => (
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
                    <p className="text-xs text-muted-foreground">
                      📍 {order.shipping_address}{order.shipping_address_line2 ? `, ${order.shipping_address_line2}` : ""}, {order.shipping_pincode}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="overflow-y-auto w-full sm:max-w-lg">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle className="text-base">Order {selected.order_number}</SheetTitle>
              </SheetHeader>
              <div className="mt-4 space-y-5 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <Button size="sm" variant="outline" onClick={() => printInvoice(selected)}><Printer className="w-4 h-4 mr-1" /> Print Invoice</Button>
                  <Button size="sm" variant="outline" onClick={() => whatsappCustomer(selected)}><MessageCircle className="w-4 h-4 mr-1" /> WhatsApp Update</Button>
                </div>

                <section>
                  <p className="font-semibold mb-1">Customer</p>
                  <p>{selected.user_id ? profiles[selected.user_id] : selected.guest_name} • {selected.guest_mobile}</p>
                  {selected.guest_email && <p className="text-muted-foreground text-xs">{selected.guest_email}</p>}
                </section>

                <section>
                  <p className="font-semibold mb-1">Shipping</p>
                  <p className="text-xs">{selected.shipping_address}</p>
                  {selected.shipping_address_line2 && <p className="text-xs">{selected.shipping_address_line2}</p>}
                  <p className="text-xs">{selected.shipping_city}, {selected.shipping_state} - {selected.shipping_pincode}</p>
                  <p className="text-xs">{selected.shipping_country || "India"}</p>
                </section>

                <section>
                  <p className="font-semibold mb-1">Items</p>
                  <div className="space-y-1">
                    {(items[selected.id] || []).map((it) => (
                      <div key={it.id} className="flex justify-between text-xs">
                        <span>{it.product_name} × {it.quantity}</span>
                        <span>₹{Number(it.line_total).toLocaleString("en-IN")}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 pt-2 border-t border-border space-y-0.5 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>₹{Number(selected.subtotal).toLocaleString("en-IN")}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Shipping</span><span>₹{Number(selected.shipping_charge).toLocaleString("en-IN")}</span></div>
                    {Number(selected.repurchase_used) > 0 && (
                      <div className="flex justify-between text-amber-600"><span>Repurchase</span><span>−₹{Number(selected.repurchase_used).toLocaleString("en-IN")}</span></div>
                    )}
                    <div className="flex justify-between font-bold pt-1"><span>Total</span><span className="text-primary">₹{Number(selected.total).toLocaleString("en-IN")}</span></div>
                  </div>
                </section>

                <section className="space-y-2">
                  <p className="font-semibold">Payment</p>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Method: {selected.payment_method || "online"}</span>
                    <Select value={selected.payment_status} onValueChange={(v) => updatePayment(selected, v)}>
                      <SelectTrigger className="w-36 h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PAYMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </section>

                <section className="space-y-2">
                  <p className="font-semibold">Shipment Tracking</p>
                  <Input placeholder="Courier name (e.g. Delhivery)" value={tracking.courier_name}
                    onChange={(e) => setTracking((t) => ({ ...t, courier_name: e.target.value }))} />
                  <Input placeholder="Tracking number / AWB" value={tracking.tracking_number}
                    onChange={(e) => setTracking((t) => ({ ...t, tracking_number: e.target.value }))} />
                  <Input placeholder="Tracking URL (optional)" value={tracking.tracking_url}
                    onChange={(e) => setTracking((t) => ({ ...t, tracking_url: e.target.value }))} />
                  <Button size="sm" onClick={saveTracking}>Save Tracking</Button>
                </section>

                {Array.isArray(selected.status_history) && selected.status_history.length > 0 && (
                  <section>
                    <p className="font-semibold mb-1">History</p>
                    <ul className="space-y-1 text-xs">
                      {[...selected.status_history].reverse().map((h: any, i: number) => (
                        <li key={i} className="border-l-2 border-primary/40 pl-2">
                          <span className="capitalize font-medium">{h.status}</span>
                          <span className="text-muted-foreground"> • {new Date(h.at).toLocaleString()}</span>
                          {h.note && <div className="text-muted-foreground">{h.note}</div>}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </AdminLayout>
  );
};

export default AdminOrders;
