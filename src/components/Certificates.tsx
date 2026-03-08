import { Award, Shield } from "lucide-react";
import { useState } from "react";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import certFssai from "@/assets/cert-fssai.jpg";
import certUdyam from "@/assets/cert-udyam.jpg";
import certAward from "@/assets/cert-award.jpg";
import certDpiit from "@/assets/cert-dpiit.jpg";
import certIncorporation from "@/assets/cert-incorporation.jpg";
import certPanGst from "@/assets/cert-pan-gst.jpg";

const certificates = [
  { title: "FSSAI License", desc: "Food Safety & Standards Authority of India", img: certFssai },
  { title: "DPIIT Recognition", desc: "Startup India – Certificate of Recognition", img: certDpiit },
  { title: "Certificate of Incorporation", desc: "Ministry of Corporate Affairs, Govt. of India", img: certIncorporation },
  { title: "UDYAM Registration", desc: "MSME – Micro Enterprise Registration", img: certUdyam },
  { title: "PAN & GST Registration", desc: "Income Tax Dept & Goods and Services Tax", img: certPanGst },
  { title: "Aram Virudhugal 2025", desc: "Growing Startup of the Year Award", img: certAward },
];

const Certificates = () => {
  const [selected, setSelected] = useState<number | null>(null);
  const ref = useScrollReveal();

  return (
    <section id="certificates" className="section-padding bg-secondary relative leaf-pattern" ref={ref}>
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-16 scroll-reveal">
          <span className="text-sm font-semibold text-primary uppercase tracking-widest">
            Trust & Credibility
          </span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-4">
            Our Certifications & Awards
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            NEWLIFE is a fully registered and government-recognized company with all necessary licenses and certifications.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {certificates.map((cert, i) => (
            <div
              key={cert.title}
              className="scroll-reveal glass-card overflow-hidden cursor-pointer group hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
              style={{ transitionDelay: `${i * 80}ms` }}
              onClick={() => setSelected(i)}
            >
              <div className="aspect-[4/3] overflow-hidden bg-white">
                <img
                  src={cert.img}
                  alt={cert.title}
                  className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
              </div>
              <div className="p-5 flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                  {i === 5 ? (
                    <Award className="w-5 h-5 text-accent" />
                  ) : (
                    <Shield className="w-5 h-5 text-primary" />
                  )}
                </div>
                <div>
                  <h4 className="font-display font-bold text-foreground text-sm">{cert.title}</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">{cert.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {selected !== null && (
          <div
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 cursor-pointer"
            onClick={() => setSelected(null)}
          >
            <img
              src={certificates[selected].img}
              alt={certificates[selected].title}
              className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
            />
          </div>
        )}
      </div>
    </section>
  );
};

export default Certificates;
