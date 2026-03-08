import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Download, CheckCircle, Smartphone, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import logo from "@/assets/logo.png";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const Install = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => setInstalled(true));
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") setInstalled(true);
    setDeferredPrompt(null);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center space-y-8">
        <img src={logo} alt="NEWLIFE GLOBAL" className="h-20 mx-auto" />

        {installed ? (
          <div className="space-y-4">
            <CheckCircle className="w-16 h-16 text-primary mx-auto" />
            <h1 className="font-display text-2xl font-bold text-foreground">App Installed!</h1>
            <p className="text-muted-foreground">NEWLIFE GLOBAL is now on your home screen. Open it anytime like a real app.</p>
          </div>
        ) : (
          <div className="space-y-6">
            <Smartphone className="w-16 h-16 text-primary mx-auto" />
            <h1 className="font-display text-2xl font-bold text-foreground">Install NEWLIFE App</h1>
            <p className="text-muted-foreground">
              Install our app on your phone for quick access, offline support, and a native app experience.
            </p>

            {deferredPrompt ? (
              <Button onClick={handleInstall} className="btn-gold rounded-full text-lg px-8 py-6 w-full">
                <Download className="w-5 h-5 mr-2" /> Install Now
              </Button>
            ) : (
              <div className="glass-card p-6 text-left space-y-4">
                <p className="font-display font-semibold text-foreground">How to install:</p>
                <div className="space-y-3 text-sm text-muted-foreground">
                  <p><strong>Android (Chrome):</strong> Tap the menu (⋮) → "Add to Home screen"</p>
                  <p><strong>iPhone (Safari):</strong> Tap Share (↑) → "Add to Home Screen"</p>
                </div>
              </div>
            )}
          </div>
        )}

        <Button variant="ghost" onClick={() => navigate("/")} className="text-muted-foreground">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Website
        </Button>
      </div>
    </div>
  );
};

export default Install;
