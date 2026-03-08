import { Facebook, Instagram, Twitter, Youtube } from "lucide-react";
import logo from "@/assets/logo.png";

const Footer = () => (
  <footer className="bg-[hsl(145,55%,15%)] text-white py-12 px-6">
    <div className="max-w-7xl mx-auto text-center">
      <img src={logo} alt="NEWLIFE GLOBAL" className="h-16 w-auto mx-auto mb-4" />
      <p className="text-accent/90 text-sm font-medium mb-2">Your Growth Is Our Mission</p>
      <p className="text-white/60 text-xs mb-1">No.2/104, North Street, Othakadai Main Road, North Ariyavoor, Trichy - 620009</p>
      <p className="text-accent/80 text-xs font-semibold mb-6">DPIIT Registered Startup</p>
      <div className="flex items-center justify-center gap-4 mb-8">
        {[Facebook, Instagram, Twitter, Youtube].map((Icon, i) => (
          <a key={i} href="#" className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors duration-300">
            <Icon className="w-5 h-5 text-white/70" />
          </a>
        ))}
      </div>
      <p className="text-white/40 text-xs">
        © 2026 NEWLIFE GLOBAL E-COMMERCE PVT LTD. All rights reserved.
      </p>
    </div>
  </footer>
);

export default Footer;
