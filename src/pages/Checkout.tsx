import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import logo from "@/assets/logo.png";

declare global {
  interface Window { Razorpay: any; }
}

const SHIPPING_CHARGE = 0; // free shipping for now

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

const Checkout = () => {
  const { items, subtotal, clear } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "", email: "", mobile: "", address: "", city: "", state: "Tamil Nadu", pincode: "", notes: "",
  });

  useEffect(() => {
    if (user) {
      supabase.from("profiles").select("full_name,mobile,address").eq("user_id", user.id).maybeSingle().then(({ data }) => {
        if (data) setForm((f) => ({ ...f, name: data.full_name || "", mobile: data.mobile || "", address: data.address || "", email: user.email || "" }));
      });
    }
  }, [user]);

  useEffect(() => { if (items.length === 0) navigate("/shop"); }, [items.length, navigate]);

  const total = subtotal + SHIPPING_CHARGE;

  const update = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handlePay = async () => {
    if (!form.name || !form.mobile || !form.address || !form.city || !form.state || !form.pincode) {
      toast.error("Please fill all shipping details");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(form.mobile)) {
      toast.error("Enter a valid 10-digit Indian mobile");
      return;
    }
    setLoading(true);
    try {
      const ok = await loadRazorpay();
      if (!ok) throw new Error("Failed to load payment gateway");

      const { data, error } = await supabase.functions.invoke("create-shop-order", {
        body: {
          items: items.map((i) => ({ id: i.id, name: i.name, image: i.image, price: i.price, quantity: i.quantity })),
          shipping: form,
          shipping_charge: SHIPPING_CHARGE,
          notes: form.notes,
        },
      });
      // supabase-js wraps non-2xx responses; try to surface the real error message from the body
      if (error) {
        let msg = error.message || "Could not create order";
        const ctx: any = (error as any).context;
        try {
          if (ctx?.json) {
            const parsed = await ctx.json();
            if (parsed?.error) msg = parsed.error;
          } else if (ctx?.text) {
            const t = await ctx.text();
            try { const p = JSON.parse(t); if (p?.error) msg = p.error; } catch { if (t) msg = t; }
          }
        } catch (_) { /* ignore */ }
        console.error("create-shop-order failed:", error, ctx);
        throw new Error(msg);
      }
      if ((data as any)?.error) throw new Error((data as any).error);

      const rzp = new window.Razorpay({
        key: data.key_id,
        amount: data.amount,
        currency: data.currency,
        name: "NEWLIFE GLOBAL",
        description: `Order ${data.order_number}`,
        order_id: data.razorpay_order_id,
        prefill: { name: form.name, email: form.email, contact: form.mobile },
        theme: { color: "#16a34a" },
        handler: async (resp: any) => {
          const { data: vd, error: vErr } = await supabase.functions.invoke("verify-shop-payment", {
            body: {
              order_id: data.order_id,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            },
          });
          if (vErr || (vd as any)?.error) {
            toast.error("Payment verification failed. Please contact support.");
            return;
          }
          clear();
          toast.success("Order placed successfully!");
          navigate(`/order-success/${data.order_number}`);
        },
        modal: { ondismiss: () => setLoading(false) },
      });
      rzp.open();
    } catch (e: any) {
      toast.error(e.message || "Checkout failed");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2"><img src={logo} alt="NEWLIFE" className="h-10" /></Link>
          <Link to="/cart"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Back to Cart</Button></Link>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-10 grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-6 space-y-4">
          <h1 className="font-display text-2xl font-bold text-foreground mb-2">Shipping Details</h1>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><Label>Full Name *</Label><Input value={form.name} onChange={(e) => update("name", e.target.value)} /></div>
            <div><Label>Mobile *</Label><Input value={form.mobile} onChange={(e) => update("mobile", e.target.value)} maxLength={10} /></div>
            <div className="sm:col-span-2"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} /></div>
            <div className="sm:col-span-2"><Label>Address *</Label><Textarea value={form.address} onChange={(e) => update("address", e.target.value)} rows={2} /></div>
            <div><Label>City *</Label><Input value={form.city} onChange={(e) => update("city", e.target.value)} /></div>
            <div><Label>State *</Label><Input value={form.state} onChange={(e) => update("state", e.target.value)} /></div>
            <div><Label>Pincode *</Label><Input value={form.pincode} onChange={(e) => update("pincode", e.target.value)} maxLength={6} /></div>
            <div className="sm:col-span-2"><Label>Order Notes (optional)</Label><Textarea value={form.notes} onChange={(e) => update("notes", e.target.value)} rows={2} /></div>
          </div>
        </div>

        <div className="glass-card p-6 h-fit space-y-4">
          <h2 className="font-display text-xl font-bold text-foreground">Order Summary</h2>
          <div className="space-y-2 text-sm">
            {items.map((i) => (
              <div key={i.id} className="flex justify-between gap-2">
                <span className="text-muted-foreground truncate">{i.name} × {i.quantity}</span>
                <span className="font-medium text-foreground">₹{(i.price * i.quantity).toLocaleString()}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-border pt-3 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>₹{subtotal.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Shipping</span><span>{SHIPPING_CHARGE === 0 ? "FREE" : `₹${SHIPPING_CHARGE}`}</span></div>
            <div className="flex justify-between text-lg font-bold pt-2 border-t border-border mt-2"><span>Total</span><span className="text-primary">₹{total.toLocaleString()}</span></div>
          </div>
          <Button className="w-full btn-gold rounded-full" onClick={handlePay} disabled={loading}>
            {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</> : `Pay ₹${total.toLocaleString()}`}
          </Button>
          <p className="text-[10px] text-muted-foreground text-center">Secure payment via Razorpay</p>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
