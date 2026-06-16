import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Home, Package, Truck, MessageCircle } from "lucide-react";
import logo from "@/assets/logo.png";

const OrderSuccess = () => {
  const { orderNumber } = useParams();
  const trackUrl = orderNumber ? `${window.location.origin}/track/${orderNumber}` : "";
  const waMessage = orderNumber
    ? encodeURIComponent(`Hi NEWLIFE, I just placed order *${orderNumber}*. Tracking: ${trackUrl}`)
    : "";
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-3">
          <Link to="/"><img src={logo} alt="NEWLIFE" className="h-10" /></Link>
        </div>
      </header>
      <div className="max-w-xl mx-auto px-6 py-16 text-center">
        <CheckCircle2 className="w-20 h-20 text-primary mx-auto mb-6" />
        <h1 className="font-display text-3xl font-bold text-foreground mb-2">Order Placed Successfully!</h1>
        <p className="text-muted-foreground mb-1">Thank you for shopping with NEWLIFE GLOBAL.</p>
        {orderNumber && (
          <p className="text-sm text-muted-foreground mb-8">
            Order Number: <span className="font-bold text-primary">{orderNumber}</span>
          </p>
        )}
        <div className="glass-card p-6 mb-6 text-left">
          <h2 className="font-display font-bold text-foreground mb-2 flex items-center gap-2"><Package className="w-4 h-4 text-primary" /> What happens next?</h2>
          <ul className="text-sm text-muted-foreground space-y-1.5 list-disc list-inside">
            <li>You'll receive order confirmation shortly</li>
            <li>We'll pack and dispatch within 1–2 business days</li>
            <li>Tracking details will be shared via WhatsApp</li>
          </ul>
        </div>
        <div className="flex gap-3 justify-center flex-wrap">
          {orderNumber && (
            <Link to={`/track/${orderNumber}`}>
              <Button className="btn-gold rounded-full"><Truck className="w-4 h-4 mr-1" /> Track Order</Button>
            </Link>
          )}
          {orderNumber && (
            <a href={`https://wa.me/919087843077?text=${waMessage}`} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" className="rounded-full"><MessageCircle className="w-4 h-4 mr-1" /> Notify on WhatsApp</Button>
            </a>
          )}
          <Link to="/"><Button variant="outline" className="rounded-full"><Home className="w-4 h-4 mr-1" /> Home</Button></Link>
          <Link to="/shop"><Button variant="ghost" className="rounded-full">Continue Shopping</Button></Link>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccess;

