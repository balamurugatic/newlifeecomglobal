import { Phone, MessageCircle, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";

const Contact = () => {
  const ref = useScrollReveal();

  return (
    <section id="contact" className="section-padding bg-secondary" ref={ref}>
      <div className="max-w-7xl mx-auto text-center">
        <div className="scroll-reveal">
          <span className="text-sm font-semibold text-primary uppercase tracking-widest">Get In Touch</span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-12">
            Contact Us
          </h2>
        </div>
        <div className="scroll-reveal glass-card max-w-lg mx-auto p-10 text-center">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
            <User className="w-10 h-10 text-primary" />
          </div>
          <h3 className="font-display text-2xl font-bold text-foreground mb-1">JFM.B.BALAMURUGAN</h3>
          <p className="text-accent font-semibold text-sm mb-2">Founder & Managing Director</p>
          <p className="text-muted-foreground text-xs mb-1">No.2/104, North Street, Othakadai Main Road, North Ariyavoor, Trichy - 620009</p>
          <p className="text-primary font-semibold text-xs mb-6">DPIIT Registered Startup</p>
          <div className="flex items-center justify-center gap-2 text-muted-foreground mb-6">
            <Phone className="w-4 h-4 text-primary" />
            <span className="font-medium">0431-30890446</span>
          </div>
          <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
            <Button size="lg" className="btn-gold rounded-full text-base px-8 py-6 font-semibold">
              <MessageCircle className="mr-2 w-5 h-5" /> Chat on WhatsApp
            </Button>
          </a>
        </div>
      </div>
    </section>
  );
};

export default Contact;
