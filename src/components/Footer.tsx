import { Facebook, Instagram, Twitter, Youtube } from "lucide-react";
import logo from "@/assets/logo.png";

const Footer = () => (
  <footer className="bg-foreground text-primary-foreground py-12 px-6">
    <div className="max-w-7xl mx-auto text-center">
      <img src={logo} alt="NEWLIFE GLOBAL" className="h-16 w-auto mx-auto mb-4" />
      <p className="text-accent/80 text-sm font-medium mb-6">Your Growth Is Our Mission</p>
      <div className="flex items-center justify-center gap-4 mb-8">
        {[Facebook, Instagram, Twitter, Youtube].map((Icon, i) => (
          <a key={i} href="#" className="w-10 h-10 rounded-full bg-primary-foreground/10 flex items-center justify-center hover:bg-primary-foreground/20 transition-colors">
            <Icon className="w-5 h-5 text-primary-foreground/70" />
          </a>
        ))}
      </div>
      <p className="text-primary-foreground/40 text-xs">
        © 2026 NEWLIFE GLOBAL E-COMMERCE PVT LTD. All rights reserved.
      </p>
    </div>
  </footer>
);

export default Footer;
