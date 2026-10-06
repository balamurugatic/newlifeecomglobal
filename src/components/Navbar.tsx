import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, X, LogIn, UserPlus, User, LogOut, ShoppingCart, Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import logo from "@/assets/logo.png";

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  const links = [
    { href: "/", label: "HOME", isRoute: true },
    { href: "#about", label: "ABOUT US", isRoute: false },
    { href: "/shop", label: "SHOP", isRoute: true },
    { href: "/catalogue", label: "PRODUCTS", isRoute: true },
    { href: "/webinars", label: "WEBINARS", isRoute: true },
    { href: "#legal", label: "LEGAL", isRoute: false },
    { href: "#contact", label: "CONTACT US", isRoute: false },
  ];

  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur-md border-b border-border shadow-[var(--shadow-soft)]">
      <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <img src={logo} alt="NEWLIFE GLOBAL" className="h-12 w-auto" />
        </Link>

        {/* Desktop nav */}
        <div className="hidden lg:flex items-center gap-1">
          {links.map((l) =>
            l.isRoute ? (
              <Link
                key={l.label}
                to={l.href}
                className="px-3 py-2 text-[13px] font-medium tracking-wider text-foreground/80 hover:text-primary transition-colors duration-200"
              >
                {l.label}
              </Link>
            ) : (
              <a
                key={l.label}
                href={l.href}
                className="px-3 py-2 text-[13px] font-medium tracking-wider text-foreground/80 hover:text-primary transition-colors duration-200"
              >
                {l.label}
              </a>
            )
          )}
        </div>

        {/* Desktop actions */}
        <div className="hidden lg:flex items-center gap-2">
          <Link to="/shop" aria-label="Search products" className="p-2 text-foreground/70 hover:text-primary transition-colors">
            <Search className="w-4 h-4" />
          </Link>
          <Link to="/cart">
            <Button size="sm" variant="outline" className="rounded-full relative border-primary/30 text-primary hover:bg-primary/5">
              <ShoppingCart className="w-4 h-4" />
              {count > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">{count}</span>
              )}
            </Button>
          </Link>
          <Link to="/shop">
            <Button size="sm" className="btn-gold rounded-full text-sm font-medium">
              SHOP NOW
            </Button>
          </Link>
          {user ? (
            <div className="flex items-center gap-2">
              <Link to="/dashboard">
                <Button size="sm" variant="outline" className="rounded-full text-sm font-medium border-primary/30 text-primary hover:bg-primary/5">
                  <User className="w-4 h-4 mr-1" /> Dashboard
                </Button>
              </Link>
              <Button size="sm" variant="ghost" onClick={handleLogout} className="rounded-full text-sm text-muted-foreground hover:text-destructive">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <>
              <Link to="/login">
                <Button size="sm" variant="outline" className="rounded-full text-sm font-medium border-primary/30 text-primary hover:bg-primary/5">
                  <LogIn className="w-4 h-4 mr-1" /> Sign In
                </Button>
              </Link>
              <Link to="/login?tab=signup">
                <Button size="sm" className="btn-gold rounded-full text-sm font-medium">
                  <UserPlus className="w-4 h-4 mr-1" /> Sign Up
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button className="lg:hidden text-foreground" onClick={() => setOpen(!open)}>
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="lg:hidden bg-card border-t border-border px-6 py-4 space-y-2 animate-in slide-in-from-top-2">
          {links.map((l) =>
            l.isRoute ? (
              <Link
                key={l.label}
                to={l.href}
                onClick={() => setOpen(false)}
                className="block py-2.5 px-3 text-sm font-semibold text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-lg"
              >
                {l.label}
              </Link>
            ) : (
              <a
                key={l.label}
                href={l.href}
                onClick={() => setOpen(false)}
                className="block py-2.5 px-3 text-sm font-semibold text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-lg"
              >
                {l.label}
              </a>
            )
          )}
          <div className="border-t border-border pt-3 space-y-2">
            {user ? (
              <>
                <Link to="/dashboard" onClick={() => setOpen(false)}>
                  <Button size="sm" variant="outline" className="w-full rounded-lg text-sm font-medium border-primary/30 text-primary">
                    <User className="w-4 h-4 mr-1" /> My Dashboard
                  </Button>
                </Link>
                <Button size="sm" variant="ghost" onClick={() => { handleLogout(); setOpen(false); }} className="w-full rounded-lg text-sm text-muted-foreground hover:text-destructive">
                  <LogOut className="w-4 h-4 mr-1" /> Sign Out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)}>
                  <Button size="sm" variant="outline" className="w-full rounded-lg text-sm font-medium border-primary/30 text-primary">
                    <LogIn className="w-4 h-4 mr-1" /> Sign In
                  </Button>
                </Link>
                <Link to="/login?tab=signup" onClick={() => setOpen(false)}>
                  <Button size="sm" className="w-full btn-gold rounded-lg text-sm font-medium">
                    <UserPlus className="w-4 h-4 mr-1" /> Sign Up
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
