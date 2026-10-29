import { Facebook, Instagram, Twitter, Youtube, Phone, MapPin, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import logo from "@/assets/logo.png";

const Footer = () => (
  <footer className="bg-[hsl(210,24%,12%)] text-white border-t-2 border-accent">
    {/* Contact Strip */}
    <div className="border-b border-white/10 py-6 px-6">
      <div className="max-w-7xl mx-auto grid sm:grid-cols-3 gap-6 text-center sm:text-left">
        <div className="flex items-center gap-3 justify-center sm:justify-start">
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
            <Phone className="w-5 h-5 text-accent" />
          </div>
          <div>
            <p className="text-xs text-white/60">Phone</p>
            <a href="tel:+91043130890446" className="text-sm font-semibold hover:text-accent transition-colors">0431-30890446</a>
          </div>
        </div>
        <div className="flex items-center gap-3 justify-center">
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
            <MapPin className="w-5 h-5 text-accent" />
          </div>
          <div>
            <p className="text-xs text-white/60">Address</p>
            <p className="text-xs font-medium">NO 2/104, Othakadai Main Road, North Ariyavoor, Trichy - 620009</p>
          </div>
        </div>
        <div className="flex items-center gap-3 justify-center sm:justify-end">
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
            <Mail className="w-5 h-5 text-accent" />
          </div>
          <div>
            <p className="text-xs text-white/60">Email</p>
            <a href="mailto:contactus@newlifeecom.com" className="text-sm font-semibold hover:text-accent transition-colors">contactus@newlifeecom.com</a>
          </div>
        </div>
      </div>
    </div>

    {/* Main Footer */}
    <div className="max-w-7xl mx-auto px-6 py-12 grid md:grid-cols-3 gap-10">
      {/* Brand */}
      <div>
        <img src={logo} alt="NEWLIFE GLOBAL" className="h-16 w-auto mb-4" />
        <p className="text-accent/90 text-sm font-medium mb-2">Your Growth Is Our Mission</p>
        <p className="text-white/50 text-xs leading-relaxed">
          NEWLIFE Global E-Commerce is a digital commerce platform offering health and personal care products.
          DPIIT Registered Startup.
        </p>
      </div>

      {/* Quick Links */}
      <div>
        <h3 className="font-display font-bold text-base mb-4">Quick Links</h3>
        <div className="space-y-2">
          {[
            { label: "Home", href: "/" },
            { label: "About Us", href: "/#about" },
            { label: "Products", href: "/catalogue" },
            { label: "Shop Online", href: "/shop" },
            { label: "Contact Us", href: "/#contact" },
            { label: "Sign In", href: "/login" },
            { label: "Sign Up", href: "/login?tab=signup" },
            { label: "Terms & Conditions", href: "/terms" },
            { label: "Privacy Policy", href: "/privacy" },
            { label: "All Policies", href: "/legal" },
            { label: "Grievance Redressal", href: "/grievance" },
          ].map(link => (
            <Link key={link.label} to={link.href} className="block text-sm text-white/60 hover:text-accent transition-colors">
              {link.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Newsletter / Social */}
      <div>
        <h3 className="font-display font-bold text-base mb-4">Follow Us</h3>
        <p className="text-white/50 text-xs mb-4">Stay connected with us on social media.</p>
        <div className="flex items-center gap-3">
          {[Facebook, Instagram, Twitter, Youtube].map((Icon, i) => (
            <a key={i} href="#" className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-accent/20 hover:text-accent transition-all duration-300">
              <Icon className="w-5 h-5 text-white/70" />
            </a>
          ))}
        </div>
      </div>
    </div>

    {/* Grievance & Nodal Officer (Consumer Protection (Direct Selling) Rules, 2021) */}
    <div className="border-t border-white/10 py-6 px-6">
      <div className="max-w-7xl mx-auto grid sm:grid-cols-2 gap-4 text-xs text-white/70">
        <div>
          <p className="font-semibold text-accent mb-1">Grievance Officer &amp; Nodal Officer</p>
          <p>JFM. B. BALAMURUGAN, Managing Director</p>
          <p>No.2/104, North Street, Othakadai Main Road, North Ariyavoor, Trichy - 620009</p>
          <p>
            Phone / WhatsApp: <a href="tel:+919087843077" className="hover:text-accent">+91 90878 43077</a> · Email:{" "}
            <a href="mailto:contactus@newlifeecom.com" className="hover:text-accent">contactus@newlifeecom.com</a>
          </p>
        </div>
        <div>
          <p>Complaints are acknowledged within 48 hours and resolved within one month.</p>
          <p>
            File or track a complaint: <Link to="/grievance" className="underline hover:text-accent">Grievance Redressal</Link>
          </p>
          <p className="mt-1 text-white/50">Earnings depend on genuine product sales; no income is guaranteed.</p>
        </div>
      </div>
    </div>

    {/* Bottom Bar */}
    <div className="border-t border-white/10 py-4 px-6">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <p className="text-white/40 text-xs">
          © 2026 NEWLIFE GLOBAL E-COMMERCE PVT LTD. All rights reserved.
        </p>
        <div className="flex items-center gap-4 text-xs">
          <Link to="/service-center/login" className="text-white/40 hover:text-accent transition-colors">
            Service Center Login
          </Link>
          <span className="text-white/20">|</span>
          <Link to="/admin/login" className="text-white/40 hover:text-accent transition-colors">
            Admin Login
          </Link>
        </div>
      </div>
    </div>
  </footer>
);

export default Footer;
