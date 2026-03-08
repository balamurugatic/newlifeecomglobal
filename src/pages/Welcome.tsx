import { useLocation, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CheckCircle, BookOpen, ShoppingBag, MessageCircle, ArrowLeft } from "lucide-react";
import logo from "@/assets/logo.png";

const Welcome = () => {
  const location = useLocation();
  const name = (location.state as any)?.name || "Partner";
  const whatsapp = (location.state as any)?.whatsapp || "";

  const welcomeMsg = encodeURIComponent(
    `🎉 Welcome to NEWLIFE GLOBAL E-COMMERCE!\n\nDear ${name},\n\nThank you for joining the NEWLIFE family!\n\n📚 Training Portal: ${window.location.origin}/training\n📦 Product Catalogue: ${window.location.origin}/catalogue\n\nFor any queries, contact us anytime.\n\n— Team NEWLIFE`
  );

  const sendWelcomeWhatsApp = () => {
    const number = whatsapp.replace(/\D/g, "");
    const fullNumber = number.startsWith("91") ? number : `91${number}`;
    window.open(`https://wa.me/${fullNumber}?text=${welcomeMsg}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-lg w-full glass-card p-10 text-center space-y-6">
        <img src={logo} alt="NEWLIFE GLOBAL" className="h-16 mx-auto" />

        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
          <CheckCircle className="w-10 h-10 text-primary" />
        </div>

        <h1 className="font-display text-3xl font-bold text-foreground">
          Welcome, <span className="text-gradient">{name}</span>!
        </h1>
        <p className="text-muted-foreground">
          Your application has been received. Welcome to the NEWLIFE family! Here are your next steps:
        </p>

        <div className="space-y-3 text-left">
          <Link to="/training" className="flex items-center gap-3 p-4 rounded-xl bg-secondary hover:bg-secondary/80 transition-colors">
            <BookOpen className="w-5 h-5 text-primary flex-shrink-0" />
            <div>
              <p className="font-semibold text-foreground text-sm">Start Training</p>
              <p className="text-xs text-muted-foreground">Access free training materials & videos</p>
            </div>
          </Link>
          <Link to="/catalogue" className="flex items-center gap-3 p-4 rounded-xl bg-secondary hover:bg-secondary/80 transition-colors">
            <ShoppingBag className="w-5 h-5 text-primary flex-shrink-0" />
            <div>
              <p className="font-semibold text-foreground text-sm">View Product Catalogue</p>
              <p className="text-xs text-muted-foreground">Explore our complete product range</p>
            </div>
          </Link>
        </div>

        {whatsapp && (
          <Button onClick={sendWelcomeWhatsApp} className="w-full btn-gold rounded-full py-5">
            <MessageCircle className="w-5 h-5 mr-2" /> Send Welcome Message via WhatsApp
          </Button>
        )}

        <Link to="/">
          <Button variant="ghost" className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Home
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default Welcome;
