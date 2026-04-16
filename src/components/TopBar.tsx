import { Phone, Mail } from "lucide-react";

const TopBar = () => (
  <div className="bg-primary text-primary-foreground text-xs py-2 px-4 hidden md:block">
    <div className="max-w-7xl mx-auto flex items-center justify-between">
      <div className="flex items-center gap-6">
        <a href="tel:+91043130890446" className="flex items-center gap-1.5 hover:text-accent transition-colors">
          <Phone className="w-3 h-3" /> 0431-30890446
        </a>
        <span className="text-primary-foreground/30">|</span>
        <a href="mailto:contactus@newlifeecom.com" className="flex items-center gap-1.5 hover:text-accent transition-colors">
          <Mail className="w-3 h-3" /> contactus@newlifeecom.com
        </a>
      </div>
      <p className="text-primary-foreground/70">DPIIT Recognized Startup 🇮🇳</p>
    </div>
  </div>
);

export default TopBar;
