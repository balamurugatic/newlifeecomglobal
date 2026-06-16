import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Loader2, ChevronDown, ChevronUp, ShieldCheck, ShoppingCart, CreditCard, Banknote } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getAffiliateRef, clearAffiliateRef } from "@/hooks/useAffiliateRef";
import logo from "@/assets/logo.png";

declare global {
  interface Window { Razorpay: any; }
}

const SHIPPING_CHARGE = 0;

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
  const [searchParams] = useSearchParams();
  const autoRepurchase = searchParams.get("autoRepurchase") === "1";
  const [loading, setLoading] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"online" | "cod">("online");
  const [form, setForm] = useState({
    name: "", email: "", mobile: "",
    address: "", address2: "",
    city: "", state: "Tamil Nadu", pincode: "", country: "India",
    notes: "",
  });

  // Repurchase wallet
  const [repurchaseBalance, setRepurchaseBalance] = useState(0);
  const [useRepurchase, setUseRepurchase] = useState(false);
  const [repurchaseAmount, setRepurchaseAmount] = useState("");

  useEffect(() => {
    if (user) {
      supabase.from("profiles").select("full_name,mobile,address").eq("user_id", user.id).maybeSingle().then(({ data }) => {
        if (data) setForm((f) => ({ ...f, name: data.full_name || "", mobile: data.mobile || "", address: data.address || "", email: user.email || "" }));
      });
      supabase.rpc("ensure_repurchase_wallet", { p_user_id: user.id }).then(() => {
        supabase.from("repurchase_wallets").select("balance").eq("user_id", user.id).maybeSingle().then(({ data }) => {
          if (data) {
            const bal = Number(data.balance);
            setRepurchaseBalance(bal);
            if (autoRepurchase && bal > 0) {
              setUseRepurchase(true);
              setRepurchaseAmount(String(Math.min(bal, subtotal + SHIPPING_CHARGE)));
            }
          }
        });
      });
    }
  }, [user]);

  useEffect(() => { loadRazorpay(); }, []);
  useEffect(() => { if (items.length === 0) navigate("/shop"); }, [items.length, navigate]);

  const total = subtotal + SHIPPING_CHARGE;
  const requestedRepurchase = useRepurchase
    ? Math.max(0, Math.min(Number(repurchaseAmount || 0), repurchaseBalance, total))
    : 0;
  const payable = Math.max(0, total - requestedRepurchase);

  const update = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handlePay = async () => {
    if (!form.name || !form.mobile || !form.address || !form.city || !form.state || !form.pincode) {
      toast.error("Please fill all shipping details"); return;
    }
    if (!/^[6-9]\d{9}$/.test(form.mobile)) {
      toast.error("Enter a valid 10-digit Indian mobile"); return;
    }
    if (!/^\d{6}$/.test(form.pincode)) {
      toast.error("Enter a valid 6-digit pincode"); return;
    }
    if (useRepurchase && !user) {
      toast.error("Please log in to use Repurchase Wallet"); return;
    }
    setLoading(true);
    try {
      const isCOD = paymentMethod === "cod" && payable > 0;
      const needsRazorpay = payable > 0 && !isCOD;
      if (needsRazorpay) {
        const ok = await loadRazorpay();
        if (!ok) throw new Error("Failed to load payment gateway");
      }

      const { data, error } = await supabase.functions.invoke("create-shop-order", {
        body: {
          items: items.map((i) => ({ id: i.id, name: i.name, image: i.image, price: i.price, quantity: i.quantity })),
          shipping: form,
          shipping_charge: SHIPPING_CHARGE,
          notes: form.notes,
          repurchase_amount: requestedRepurchase,
          affiliate_ref: getAffiliateRef(),
          payment_method: isCOD ? "cod" : "online",
        },
      });
      if (error) {
        let msg = error.message || "Could not create order";
        const ctx: any = (error as any).context;
        try {
          if (ctx?.json) { const parsed = await ctx.json(); if (parsed?.error) msg = parsed.error; }
          else if (ctx?.text) { const t = await ctx.text(); try { const p = JSON.parse(t); if (p?.error) msg = p.error; } catch { if (t) msg = t; } }
        } catch (_) {}
        throw new Error(msg);
      }
      if ((data as any)?.error) throw new Error((data as any).error);

      // wallet-only path: order is paid
      if ((data as any).wallet_only) {
        clear();
        clearAffiliateRef();
        toast.success("Order placed using Repurchase Wallet!");
        navigate(`/order-success/${data.order_number}`);
        return;
      }

      // COD path: order placed, no gateway
      if ((data as any).cod) {
        clear();
        clearAffiliateRef();
        toast.success("Order placed! Pay cash on delivery.");
        navigate(`/order-success/${data.order_number}`);
        return;
      }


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
          setLoading(true);
          const { data: vd, error: vErr } = await supabase.functions.invoke("verify-shop-payment", {
            body: {
              order_id: data.order_id,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            },
          });
          if (vErr || (vd as any)?.error) {
            setLoading(false);
            toast.error("Payment verification failed. Please contact support.");
            return;
          }
          clear();
          clearAffiliateRef();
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
    <div className="min-h-screen bg-background pb-32 lg:pb-10">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2"><img src={logo} alt="NEWLIFE" className="h-8 sm:h-10" /></Link>
          <Link to="/cart">
            <Button variant="ghost" size="sm" className="text-xs sm:text-sm">
              <ArrowLeft className="w-4 h-4 sm:mr-1" />
              <span className="hidden sm:inline">Back to Cart</span>
            </Button>
          </Link>
        </div>
      </header>

      <div className="lg:hidden bg-card/60 border-b border-border">
        <button onClick={() => setShowSummary((s) => !s)} className="w-full px-4 py-3 flex items-center justify-between text-sm">
          <span className="flex items-center gap-1 text-primary font-medium">
            {showSummary ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            {showSummary ? "Hide" : "Show"} order summary
          </span>
          <span className="font-bold text-foreground tabular-nums">₹{payable.toLocaleString()}</span>
        </button>
        {showSummary && (
          <div className="px-4 pb-4 space-y-2 text-sm border-t border-border pt-3">
            {items.map((i) => (
              <div key={i.id} className="flex justify-between gap-2">
                <span className="text-muted-foreground truncate">{i.name} × {i.quantity}</span>
                <span className="font-medium text-foreground tabular-nums">₹{(i.price * i.quantity).toLocaleString()}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2 border-t border-border">
              <span className="text-muted-foreground">Shipping</span>
              <span>{SHIPPING_CHARGE === 0 ? "FREE" : `₹${SHIPPING_CHARGE}`}</span>
            </div>
            {requestedRepurchase > 0 && (
              <div className="flex justify-between text-amber-600">
                <span>Repurchase Wallet</span>
                <span>−₹{requestedRepurchase.toLocaleString()}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-10 grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-4 sm:p-6 space-y-4">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-foreground mb-2">Shipping Details</h1>
            <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
              <div><Label>Full Name *</Label><Input value={form.name} onChange={(e) => update("name", e.target.value)} autoComplete="name" /></div>
              <div><Label>Mobile *</Label><Input type="tel" inputMode="numeric" value={form.mobile} onChange={(e) => update("mobile", e.target.value.replace(/\D/g, ""))} maxLength={10} autoComplete="tel" /></div>
              <div className="sm:col-span-2"><Label>Email</Label><Input type="email" inputMode="email" value={form.email} onChange={(e) => update("email", e.target.value)} autoComplete="email" /></div>
              <div className="sm:col-span-2"><Label>Address Line 1 *</Label><Textarea value={form.address} onChange={(e) => update("address", e.target.value)} rows={2} autoComplete="address-line1" /></div>
              <div className="sm:col-span-2"><Label>Address Line 2</Label><Input value={form.address2} onChange={(e) => update("address2", e.target.value)} autoComplete="address-line2" placeholder="Apartment, suite, landmark (optional)" /></div>
              <div><Label>City *</Label><Input value={form.city} onChange={(e) => update("city", e.target.value)} autoComplete="address-level2" /></div>
              <div><Label>State *</Label><Input value={form.state} onChange={(e) => update("state", e.target.value)} autoComplete="address-level1" /></div>
              <div><Label>Pincode *</Label><Input inputMode="numeric" value={form.pincode} onChange={(e) => update("pincode", e.target.value.replace(/\D/g, ""))} maxLength={6} autoComplete="postal-code" /></div>
              <div><Label>Country *</Label><Input value={form.country} onChange={(e) => update("country", e.target.value)} autoComplete="country-name" /></div>
              <div className="sm:col-span-2"><Label>Order Notes (optional)</Label><Textarea value={form.notes} onChange={(e) => update("notes", e.target.value)} rows={2} /></div>
            </div>
          </div>

          {/* Payment method selector */}
          {payable > 0 && (
            <div className="glass-card p-4 sm:p-6 space-y-3">
              <h2 className="font-display font-bold text-foreground flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-primary" /> Payment Method
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <button type="button" onClick={() => setPaymentMethod("online")}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${paymentMethod === "online" ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <CreditCard className="w-4 h-4 text-primary" />
                    <span className="font-semibold text-sm">Pay Online</span>
                  </div>
                  <p className="text-xs text-muted-foreground">UPI, Cards, Wallets, Net Banking via Razorpay</p>
                </button>
                <button type="button" onClick={() => setPaymentMethod("cod")}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${paymentMethod === "cod" ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <Banknote className="w-4 h-4 text-amber-600" />
                    <span className="font-semibold text-sm">Cash on Delivery</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Pay in cash when your order arrives</p>
                </button>
              </div>
            </div>
          )}

          {user && repurchaseBalance > 0 && (
            <div className="glass-card p-4 sm:p-6 space-y-3 border border-amber-500/20">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-amber-600" />
                <h2 className="font-display font-bold text-foreground">Use Repurchase Wallet</h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Available balance: <strong className="text-amber-600">₹{repurchaseBalance.toLocaleString()}</strong> · Order total: ₹{total.toLocaleString()}
              </p>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={useRepurchase} onCheckedChange={(v) => {
                  const on = !!v;
                  setUseRepurchase(on);
                  if (on) setRepurchaseAmount(String(Math.min(repurchaseBalance, total)));
                  else setRepurchaseAmount("");
                }} />
                <span className="text-sm">Apply Repurchase Wallet to this order</span>
              </label>
              {useRepurchase && (
                <div className="grid sm:grid-cols-[1fr_auto] gap-2 items-end">
                  <div>
                    <Label className="text-xs">Amount to use (₹)</Label>
                    <Input type="number" min="1" max={Math.min(repurchaseBalance, total)} value={repurchaseAmount}
                      onChange={(e) => setRepurchaseAmount(e.target.value)} />
                  </div>
                  <Button type="button" variant="outline" size="sm"
                    onClick={() => setRepurchaseAmount(String(Math.min(repurchaseBalance, total)))}>
                    Use Max
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="hidden lg:block glass-card p-6 h-fit space-y-4 sticky top-20">
          <h2 className="font-display text-xl font-bold text-foreground">Order Summary</h2>
          <div className="space-y-2 text-sm max-h-64 overflow-y-auto pr-1">
            {items.map((i) => (
              <div key={i.id} className="flex justify-between gap-2">
                <span className="text-muted-foreground truncate">{i.name} × {i.quantity}</span>
                <span className="font-medium text-foreground tabular-nums">₹{(i.price * i.quantity).toLocaleString()}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-border pt-3 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums">₹{subtotal.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Shipping</span><span>{SHIPPING_CHARGE === 0 ? "FREE" : `₹${SHIPPING_CHARGE}`}</span></div>
            {requestedRepurchase > 0 && (
              <div className="flex justify-between text-amber-600">
                <span>Repurchase Wallet</span>
                <span>−₹{requestedRepurchase.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold pt-2 border-t border-border mt-2">
              <span>{payable > 0 ? (paymentMethod === "cod" ? "Pay on Delivery" : "Pay Online") : "Total"}</span>
              <span className="text-primary tabular-nums">₹{payable.toLocaleString()}</span>
            </div>
          </div>
          <Button className="w-full btn-gold rounded-full" onClick={handlePay} disabled={loading}>
            {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</>
              : payable === 0 ? `Place Order (Wallet)`
              : paymentMethod === "cod" ? `Place COD Order — ₹${payable.toLocaleString()}`
              : `Pay ₹${payable.toLocaleString()}`}
          </Button>
          <p className="text-[10px] text-muted-foreground text-center flex items-center justify-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Secure payment via Razorpay
          </p>
        </div>
      </div>

      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button className="w-full btn-gold rounded-full h-12 text-base" onClick={handlePay} disabled={loading}>
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</>
            : payable === 0 ? <>Place Order (Wallet)</>
            : paymentMethod === "cod" ? <>Place COD Order — ₹{payable.toLocaleString()}</>
            : <>Pay ₹{payable.toLocaleString()}</>}
        </Button>
        <p className="text-[10px] text-muted-foreground text-center mt-1.5 flex items-center justify-center gap-1">
          <ShieldCheck className="w-3 h-3" /> Secure payment
        </p>
      </div>
    </div>
  );
};

export default Checkout;
