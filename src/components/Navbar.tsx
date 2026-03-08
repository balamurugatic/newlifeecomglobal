import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, X, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import logo from "@/assets/logo.png";

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const { isAdmin } = useAuth();

  const links = [
    { href: "#about", label: "About" },
    { href: "#products", label: "Products" },
    { href: "/catalogue", label: "Catalogue" },
    { href: "#opportunity", label: "Opportunity" },
    { href: "#distributor-join", label: "Join Us" },
    { href: "#certificates", label: "Certificates" },
    { href: "#contact", label: "Contact" },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-card/90 backdrop-blur-md border-b border-border/50 shadow-sm">
      <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
        <a href="#" className="flex items-center gap-2">
          <img src={logo} alt="NEWLIFE GLOBAL" className="h-12 w-auto" />
        </a>
        <div className="hidden md:flex items-center gap-8 font-body text-sm font-medium">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-muted-foreground hover:text-primary transition-colors duration-300">
              {l.label}
            </a>
          ))}
        </div>
        <div className="hidden md:flex items-center gap-2">
          {isAdmin && (
            <Link to="/admin">
              <Button size="sm" variant="ghost" className="rounded-full text-sm font-medium text-muted-foreground hover:text-primary">
                <ShieldCheck className="w-4 h-4 mr-1" /> Admin
              </Button>
            </Link>
          )}
          <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
            <Button size="sm" className="btn-gold rounded-full">
              Join Now
            </Button>
          </a>
        </div>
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
          {isAdmin && (
            <Link to="/admin" onClick={() => setOpen(false)} className="block text-sm font-medium text-muted-foreground hover:text-primary flex items-center gap-1">
              <ShieldCheck className="w-4 h-4" /> Admin
            </Link>
          )}
          <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
            <Button size="sm" className="w-full btn-gold rounded-full mt-2">Join Now</Button>
          </a>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
