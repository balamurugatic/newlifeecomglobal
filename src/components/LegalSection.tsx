import { Award, Shield, Download, FileCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import certFssai from "@/assets/cert-fssai.jpg";
import certUdyam from "@/assets/cert-udyam.jpg";
import certAward from "@/assets/cert-award.jpg";
import certDpiit from "@/assets/cert-dpiit.jpg";
import certIncorporation from "@/assets/cert-incorporation.jpg";
import certPanGst from "@/assets/cert-pan-gst.jpg";

const documents = [
  { title: "FSSAI License", desc: "Food Safety & Standards Authority of India", img: certFssai, file: "fssai-license.jpg", downloadUrl: "/legal/fssai-license.jpg" },
  { title: "DPIIT Recognition", desc: "Startup India – Certificate of Recognition", img: certDpiit, file: "dpiit-recognition.jpg", downloadUrl: "/legal/dpiit-recognition.jpg" },
  { title: "Certificate of Incorporation", desc: "Ministry of Corporate Affairs, Govt. of India", img: certIncorporation, file: "certificate-of-incorporation.jpg", downloadUrl: "/legal/certificate-of-incorporation.jpg" },
  { title: "UDYAM Registration", desc: "MSME – Micro Enterprise Registration", img: certUdyam, file: "udyam-registration.jpg", downloadUrl: "/legal/udyam-registration.jpg" },
  { title: "PAN & GST Registration", desc: "Income Tax Dept & Goods and Services Tax", img: certPanGst, file: "pan-gst-registration.jpg", downloadUrl: "/legal/pan-gst-registration.jpg" },
  { title: "Aram Virudhugal 2025", desc: "Growing Startup of the Year Award", img: certAward, file: "aram-virudhugal-2025-award.jpg", downloadUrl: "/legal/aram-virudhugal-2025-award.jpg" },
];

const handleDownload = async (url: string, filename: string) => {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  } catch {
    window.open(url, "_blank");
  }
};

const LegalSection = () => {
  const [selected, setSelected] = useState<number | null>(null);
  const ref = useScrollReveal();

  return (
    <section id="legal" className="section-padding bg-background relative leaf-pattern" ref={ref}>
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-12 scroll-reveal">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary uppercase tracking-widest">
            <FileCheck className="w-4 h-4" /> Legal & Compliance
          </span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-4">
            Legal Documents, Certifications & Awards
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            NEWLIFE GLOBAL E-COMMERCE PVT LTD is a fully registered, government-recognized company.
            All our official licenses, registrations and recognitions are publicly available below for download.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {documents.map((doc, i) => (
            <div
              key={doc.title}
              className="scroll-reveal glass-card overflow-hidden group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 flex flex-col"
              style={{ transitionDelay: `${i * 70}ms` }}
            >
              <button
                onClick={() => setSelected(i)}
                className="aspect-[4/3] overflow-hidden bg-white text-left"
                aria-label={`View ${doc.title}`}
              >
                <img
                  src={doc.img}
                  alt={doc.title}
                  className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
              </button>
              <div className="p-5 flex items-start gap-3 flex-1">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                  {i === 5 ? (
                    <Award className="w-5 h-5 text-accent" />
                  ) : (
                    <Shield className="w-5 h-5 text-primary" />
                  )}
                </div>
                <div className="flex-1">
                  <h4 className="font-display font-bold text-foreground text-sm">{doc.title}</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">{doc.desc}</p>
                </div>
              </div>
              <div className="px-5 pb-5">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => handleDownload(doc.downloadUrl, doc.file)}
                >
                  <Download className="w-4 h-4 mr-2" /> Download
                </Button>
              </div>
            </div>
          ))}
        </div>

        {selected !== null && (
          <div
            className="fixed inset-0 bg-black/80 z-50 flex flex-col items-center justify-center p-4"
            onClick={() => setSelected(null)}
          >
            <img
              src={documents[selected].img}
              alt={documents[selected].title}
              className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
            <Button
              className="mt-4 btn-gold"
              onClick={(e) => {
                e.stopPropagation();
                handleDownload(documents[selected].downloadUrl, documents[selected].file);
              }}
            >
              <Download className="w-4 h-4 mr-2" /> Download {documents[selected].title}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export default LegalSection;
