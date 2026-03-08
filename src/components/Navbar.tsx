import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";

const Navbar = () => {
  const [open, setOpen] = useState(false);

  const links = [
    { href: "#about", label: "About" },
    { href: "#products", label: "Products" },
    { href: "#opportunity", label: "Opportunity" },
    { href: "#join", label: "Join Us" },
    { href: "#contact", label: "Contact" },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-card/90 backdrop-blur-md border-b border-border/50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <a href="#" className="font-display text-xl font-bold text-primary tracking-tight">
          NEW<span className="text-accent">LIFE</span>
          <span className="block text-[10px] font-body font-normal text-muted-foreground tracking-wide -mt-1">GLOBAL E-COMMERCE</span>
        </a>
        <div className="hidden md:flex items-center gap-8 font-body text-sm font-medium">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-muted-foreground hover:text-primary transition-colors">
              {l.label}
            </a>
          ))}
        </div>
        <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer" className="hidden md:block">
          <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90">
            Join Now
          </Button>
        </a>
        <button className="md:hidden text-foreground" onClick={() => setOpen(!open)}>
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden bg-card border-t border-border px-6 py-4 space-y-3">
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block text-sm font-medium text-muted-foreground hover:text-primary">
              {l.label}
            </a>
          ))}
          <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
            <Button size="sm" className="w-full bg-primary text-primary-foreground mt-2">Join Now</Button>
          </a>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
