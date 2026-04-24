import { MessageCircle, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import catalogImg from "@/assets/product-catalog.jpg";
import prodBhringraj from "@/assets/prod-bhringraj-oil.jpg";
import prodFaceSerum from "@/assets/prod-face-serum.jpg";
import prodAloeVera from "@/assets/prod-aloe-vera.jpg";
import prodShampoo from "@/assets/prod-shampoo.jpg";
import prodBodyLotion from "@/assets/prod-body-lotion.jpg";
import prodAmritBoost from "@/assets/prod-amrit-boost.jpg";
import prodProtein from "@/assets/prod-protein-powder.jpg";
import prodAntiPain from "@/assets/prod-anti-pain.jpg";
import prodSpirulina from "@/assets/prod-spirulina.jpg";
import prodTulasi from "@/assets/prod-panch-tulasi.jpg";
import prodSaree from "@/assets/prod-saree.jpg";
import prodKurti from "@/assets/prod-kurti.jpg";
import prodMensTshirt from "@/assets/prod-mens-tshirt.jpg";

const products = [
  { name: "Bhringaraj Hair Oil", benefits: ["Strengthens hair roots", "Helps reduce hair fall", "Promotes healthy & shiny hair"], category: "Personal Care", img: prodBhringraj },
  { name: "Face Serum", benefits: ["Brightens skin & improves glow", "Helps reduce dark spots", "Keeps skin hydrated & fresh"], category: "Personal Care", img: prodFaceSerum },
  { name: "Aloe Vera Gel", benefits: ["Soothes & cools skin", "Helps heal dry & irritated skin", "Non-greasy & fast absorbing"], category: "Personal Care", img: prodAloeVera },
  { name: "Protein Shampoo", benefits: ["Gently cleans scalp & hair", "Helps reduce dandruff", "Makes hair soft & smooth"], category: "Personal Care", img: prodShampoo },
  { name: "Body Lotion", benefits: ["Deeply moisturizes dry skin", "Keeps skin soft all day", "Suitable for all skin types"], category: "Personal Care", img: prodBodyLotion },
  { name: "Amrit Boost Juice", benefits: ["Boosts overall immunity", "Rich in natural nutrients", "Supports daily wellness"], category: "Health Care", img: prodAmritBoost },
  { name: "Protein Powder", benefits: ["Supports muscle strength", "Helps daily nutrition needs", "Improves stamina & energy"], category: "Health Care", img: prodProtein },
  { name: "Anti Pain Oil", benefits: ["Helps relieve joint & muscle pain", "Improves blood circulation", "Suitable for daily massage"], category: "Health Care", img: prodAntiPain },
  { name: "Organic Spirulina Capsule", benefits: ["Rich in natural nutrients", "Supports immunity & vitality", "Helps detox the body"], category: "Health Care", img: prodSpirulina },
  { name: "Panch Tulasi Drops", benefits: ["Supports respiratory health", "Helps boost natural immunity", "Easy-to-use herbal drops"], category: "Health Care", img: prodTulasi },
  { name: "Designer Silk Saree", benefits: ["Premium silk fabric", "Elegant traditional design", "Perfect for festive occasions"], category: "Garments", img: prodSaree },
  { name: "Embroidered Kurti", benefits: ["Soft breathable cotton", "Beautiful floral embroidery", "Comfortable everyday wear"], category: "Garments", img: prodKurti },
  { name: "Men's Cotton T-Shirt", benefits: ["100% pure cotton", "Modern regular fit", "Soft & skin-friendly"], category: "Garments", img: prodMensTshirt },
];

const Products = () => {
  const ref = useScrollReveal();

  return (
    <section id="products" className="section-padding bg-secondary relative leaf-pattern" ref={ref}>
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-16 scroll-reveal">
          <span className="text-sm font-semibold text-primary uppercase tracking-widest">Our Products</span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mt-3 mb-4">
            Health & Wellness Products
          </h2>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Premium health care and personal care products for a better life.
          </p>
        </div>

        <div className="scroll-reveal rounded-3xl overflow-hidden shadow-lg mb-16">
          <img src={catalogImg} alt="NEWLIFE GLOBAL product catalog" className="w-full object-cover" />
        </div>

        <h3 className="scroll-reveal font-display text-2xl md:text-3xl font-bold text-foreground text-center mb-10">
          Explore Our Range
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
          {products.map((p, i) => (
            <div key={p.name} className="scroll-reveal glass-card overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1" style={{ transitionDelay: `${i * 60}ms` }}>
              <div className="aspect-square overflow-hidden bg-white flex items-center justify-center">
                <img src={p.img} alt={p.name} className="w-full h-full object-contain p-4" loading="lazy" />
              </div>
              <div className="p-6">
                <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full mb-4">
                  {p.category}
                </span>
                <h4 className="font-display text-lg font-bold text-foreground mb-3">{p.name}</h4>
                <ul className="space-y-2 mb-5">
                  {p.benefits.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Check className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                      {b}
                    </li>
                  ))}
                </ul>
                <a href="https://wa.me/919087843077" target="_blank" rel="noopener noreferrer">
                  <Button size="sm" className="w-full btn-gold rounded-full text-xs">
                    <MessageCircle className="w-3 h-3 mr-1" /> Order on WhatsApp
                  </Button>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Products;
