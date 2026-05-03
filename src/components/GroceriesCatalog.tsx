import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ShoppingBag, ZoomIn } from "lucide-react";
import groceriesCatalog from "@/assets/groceries-catalog.png";

const GroceriesCatalog = () => {
  const [open, setOpen] = useState(false);

  return (
    <section className="py-12 sm:py-16 bg-gradient-to-b from-background to-primary/5">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-6 sm:mb-10">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-primary mb-2">
            Groceries Catalogue
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base">
            Daily essentials for a healthy life — dals, rice, flours, spices & more
          </p>
        </div>

        <div className="glass-card p-3 sm:p-5 rounded-2xl overflow-hidden">
          <button
            onClick={() => setOpen(true)}
            className="relative block w-full group"
            aria-label="View full groceries catalogue"
          >
            <img
              src={groceriesCatalog}
              alt="NEWLIFE Groceries catalogue showing dals, rice, flours, spices and daily essentials"
              loading="lazy"
              className="w-full h-auto rounded-xl transition-transform duration-300 group-hover:scale-[1.01]"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100">
              <span className="bg-white/90 text-primary font-semibold px-4 py-2 rounded-full flex items-center gap-2 text-sm">
                <ZoomIn className="w-4 h-4" /> Click to zoom
              </span>
            </div>
          </button>

          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-5">
            <Link to="/shop">
              <Button className="btn-gold rounded-full w-full sm:w-auto">
                <ShoppingBag className="w-4 h-4 mr-2" /> Shop Groceries
              </Button>
            </Link>
            <a
              href="https://wa.me/919042088688?text=Hi%2C%20I%20would%20like%20to%20order%20from%20the%20Groceries%20catalogue"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" className="rounded-full w-full sm:w-auto">
                Order on WhatsApp
              </Button>
            </a>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-5xl p-2 sm:p-4">
          <img
            src={groceriesCatalog}
            alt="NEWLIFE Groceries catalogue full view"
            className="w-full h-auto rounded-lg"
          />
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default GroceriesCatalog;
