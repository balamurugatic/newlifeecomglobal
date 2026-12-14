import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ShoppingBag, ZoomIn } from "lucide-react";
import healthcareCatalog from "@/assets/healthcare-catalog.png?format=webp&quality=90";

const HealthcareCatalog = () => {
  const [open, setOpen] = useState(false);

  return (
    <section className="py-12 sm:py-16 bg-gradient-to-b from-background to-primary/5">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-6 sm:mb-10">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-primary mb-2">
            Ayurvedic Health Care & Personal Care
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base">
            Natural Care for a Better Life — 100% Natural, Chemical Free, Safe & Effective
          </p>
        </div>

        <div className="glass-card p-3 sm:p-5 rounded-2xl overflow-hidden">
          <button
            onClick={() => setOpen(true)}
            className="relative block w-full group"
            aria-label="View full healthcare catalogue"
          >
            <img
              src={healthcareCatalog}
              alt="NEWLIFE Ayurvedic Health Care and Personal Care product range"
              loading="lazy"
              className="w-full h-auto rounded-xl transition-transform duration-300 group-hover:scale-[1.01]"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100">
              <span className="bg-white/90 text-primary font-semibold px-4 py-2 rounded-full flex items-center gap-2 text-sm">
                <ZoomIn className="w-4 h-4" /> Click to zoom
              </span>
            </div>
          </button>

          <div className="flex justify-center mt-5">
            <Link to="/shop">
              <Button className="btn-gold rounded-full w-full sm:w-auto">
                <ShoppingBag className="w-4 h-4 mr-2" /> Shop Health Care
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl p-2 sm:p-4">
          <img
            src={healthcareCatalog}
            alt="NEWLIFE Healthcare catalogue full view"
            className="w-full h-auto rounded-lg"
          />
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default HealthcareCatalog;
