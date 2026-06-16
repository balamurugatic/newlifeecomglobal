import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Truck, Package, CheckCircle2, Clock, XCircle, Search, ArrowLeft, ExternalLink } from "lucide-react";
import logo from "@/assets/logo.png";

const STEPS = ["pending", "confirmed", "packed", "shipped", "delivered"] as const;

type Tracking = {
  order_number: string;
  order_status: string;
  payment_status: string;
  payment_method: string | null;
  courier_name: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  status_history: Array<{ at: string; status: string; note?: string }>;
  shipping_city: string | null;
  shipping_state: string | null;
  total: number;
  created_at: string;
  customer_name: string;
};

const TrackOrder = () => {
  const { orderNumber: routeNumber } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(routeNumber || "");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Tracking | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lookup = async (num: string) => {
    if (!num.trim()) return;
    setLoading(true);
    setError(null);
    const { data: rows, error: err } = await supabase.rpc("get_order_tracking", { p_order_number: num.trim() });
    setLoading(false);
    if (err) { setError("Could not look up order. Please try again."); return; }
    const row = (rows as any[])?.[0];
    if (!row) { setData(null); setError("No order found with that number."); return; }
    setData(row as Tracking);
  };

  useEffect(() => { if (routeNumber) lookup(routeNumber); /* eslint-disable-next-line */ }, [routeNumber]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) navigate(`/track/${encodeURIComponent(input.trim())}`);
  };

  const currentIdx = data ? STEPS.indexOf(data.order_status as typeof STEPS[number]) : -1;
  const cancelled = data?.order_status === "cancelled";

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to="/"><img src={logo} alt="NEWLIFE" className="h-10" /></Link>
          <Link to="/shop">
            <Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Continue Shopping</Button>
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="text-center">
          <Truck className="w-10 h-10 text-primary mx-auto mb-2" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground">Track Your Order</h1>
          <p className="text-sm text-muted-foreground">Enter your order number to see live status.</p>
        </div>

        <form onSubmit={onSubmit} className="flex gap-2 max-w-md mx-auto">
          <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="ORD-2606-0001" autoFocus />
          <Button type="submit" disabled={!input.trim() || loading}>
            <Search className="w-4 h-4 mr-1" /> Track
          </Button>
        </form>

        {error && (
          <Card><CardContent className="p-6 text-center text-sm text-destructive">{error}</CardContent></Card>
        )}

        {data && (
          <Card>
            <CardContent className="p-5 sm:p-6 space-y-6">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Order Number</p>
                  <p className="font-bold text-lg text-primary">{data.order_number}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {data.customer_name} • {new Date(data.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="font-bold text-lg">₹{Number(data.total).toLocaleString("en-IN")}</p>
                  <div className="flex gap-1.5 justify-end mt-1">
                    <Badge variant={data.payment_status === "paid" ? "default" : "secondary"}>
                      {data.payment_status}
                    </Badge>
                    {data.payment_method === "cod" && <Badge variant="outline">COD</Badge>}
                  </div>
                </div>
              </div>

              {/* Status timeline */}
              {cancelled ? (
                <div className="flex items-center gap-2 p-4 rounded-xl bg-destructive/10 text-destructive">
                  <XCircle className="w-5 h-5" /> <span className="font-semibold">Order Cancelled</span>
                </div>
              ) : (
                <div>
                  <ol className="relative grid grid-cols-5 gap-1">
                    {STEPS.map((s, i) => {
                      const done = i <= currentIdx;
                      const Icon = i === 0 ? Clock : i === 1 ? CheckCircle2 : i === 2 ? Package : i === 3 ? Truck : CheckCircle2;
                      return (
                        <li key={s} className="text-center">
                          <div className={`mx-auto w-9 h-9 rounded-full flex items-center justify-center border-2 ${done ? "bg-primary border-primary text-primary-foreground" : "bg-background border-border text-muted-foreground"}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <p className={`mt-1.5 text-[10px] sm:text-xs font-medium capitalize ${done ? "text-foreground" : "text-muted-foreground"}`}>{s}</p>
                        </li>
                      );
                    })}
                  </ol>
                  <div className="mt-3 h-1 bg-border rounded-full overflow-hidden">
                    <div className="h-full bg-primary transition-all" style={{ width: `${Math.max(0, currentIdx) / (STEPS.length - 1) * 100}%` }} />
                  </div>
                </div>
              )}

              {(data.courier_name || data.tracking_number) && (
                <div className="rounded-xl border border-border p-4 space-y-1.5 bg-muted/30">
                  <p className="font-semibold text-sm flex items-center gap-2"><Truck className="w-4 h-4 text-primary" /> Shipment</p>
                  {data.courier_name && <p className="text-xs"><span className="text-muted-foreground">Courier:</span> {data.courier_name}</p>}
                  {data.tracking_number && <p className="text-xs"><span className="text-muted-foreground">AWB:</span> <span className="font-mono">{data.tracking_number}</span></p>}
                  {data.tracking_url && (
                    <a href={data.tracking_url} target="_blank" rel="noopener noreferrer"
                       className="text-xs text-primary font-medium inline-flex items-center gap-1 hover:underline">
                      Track on courier site <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {data.shipping_city && (
                <p className="text-xs text-muted-foreground">
                  Shipping to <strong>{data.shipping_city}, {data.shipping_state}</strong>
                </p>
              )}

              {data.status_history?.length > 0 && (
                <details className="text-xs">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Status history</summary>
                  <ul className="mt-2 space-y-1 pl-2 border-l-2 border-border">
                    {[...data.status_history].reverse().map((h, i) => (
                      <li key={i} className="pl-3 -ml-[2px] border-l-2 border-primary/40 py-1">
                        <span className="capitalize font-medium">{h.status}</span>
                        <span className="text-muted-foreground"> • {new Date(h.at).toLocaleString()}</span>
                        {h.note && <span className="text-muted-foreground"> — {h.note}</span>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default TrackOrder;
