import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import logo from "@/assets/logo.png";

const Cart = () => {
  const { items, updateQty, removeItem, subtotal, count } = useCart();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="NEWLIFE" className="h-10" />
          </Link>
          <Link to="/shop">
            <Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Continue Shopping</Button>
          </Link>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl font-bold text-foreground mb-6">Your Cart ({count})</h1>

        {items.length === 0 ? (
          <div className="glass-card p-12 text-center">
            <ShoppingBag className="w-12 h-12 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-muted-foreground mb-4">Your cart is empty.</p>
            <Link to="/shop"><Button className="btn-gold rounded-full">Start Shopping</Button></Link>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((it) => (
              <div key={it.id} className="glass-card p-4 flex items-center gap-4">
                <img src={it.image || "/placeholder.svg"} alt={it.name} className="w-20 h-20 object-contain bg-card rounded-lg" />
                <div className="flex-1 min-w-0">
                  <h3 className="font-display font-bold text-foreground truncate">{it.name}</h3>
                  <p className="text-primary font-bold mt-1">₹{it.price}</p>
                </div>
                <div className="flex items-center gap-1 border border-border rounded-full px-1">
                  <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full" onClick={() => updateQty(it.id, it.quantity - 1)}><Minus className="w-3 h-3" /></Button>
                  <span className="w-8 text-center text-sm font-semibold">{it.quantity}</span>
                  <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full" onClick={() => updateQty(it.id, it.quantity + 1)}><Plus className="w-3 h-3" /></Button>
                </div>
                <p className="font-bold text-foreground w-24 text-right">₹{(it.price * it.quantity).toLocaleString()}</p>
                <Button size="icon" variant="ghost" onClick={() => removeItem(it.id)} className="text-destructive hover:text-destructive"><Trash2 className="w-4 h-4" /></Button>
              </div>
            ))}

            <div className="glass-card p-6 mt-6">
              <div className="flex justify-between text-lg mb-2">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-bold text-foreground">₹{subtotal.toLocaleString()}</span>
              </div>
              <p className="text-xs text-muted-foreground mb-4">Shipping calculated at checkout.</p>
              <Button className="w-full btn-gold rounded-full" onClick={() => navigate("/checkout")}>
                Proceed to Checkout
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Cart;
