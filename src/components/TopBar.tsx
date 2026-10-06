import { Phone, Mail, ShieldCheck } from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";

const TopBar = () => (
  <div className="bg-secondary border-b border-accent/30 text-secondary-foreground text-xs py-2 px-4">
    <div className="max-w-7xl mx-auto flex items-center justify-center md:justify-between gap-4">
      <div className="hidden md:flex items-center gap-6 text-muted-foreground">
        <a href="tel:+91043130890446" className="flex items-center gap-1.5 hover:text-primary transition-colors">
          <Phone className="w-3 h-3" /> 0431-30890446
        </a>
        <a href="mailto:contactus@newlifeecom.com" className="flex items-center gap-1.5 hover:text-primary transition-colors">
          <Mail className="w-3 h-3" /> contactus@newlifeecom.com
        </a>
      </div>
      <p className="flex items-center gap-2 font-medium tracking-wide">
        <ShieldCheck className="w-3.5 h-3.5 text-accent" />
        Government of India Recognized Startup <span className="text-primary">•</span> DPIIT
      </p>
      <div className="hidden md:block">
        <LanguageSwitcher compact />
      </div>
    </div>
  </div>
);

export default TopBar;
