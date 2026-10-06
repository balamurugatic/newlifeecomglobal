import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import TopBar from "@/components/TopBar";
import SEO from "@/components/SEO";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Products from "@/components/Products";
import GroceriesCatalog from "@/components/GroceriesCatalog";
import FashionCatalog from "@/components/FashionCatalog";
import HealthcareCatalog from "@/components/HealthcareCatalog";

import DistributorJoinForm from "@/components/DistributorJoinForm";
import HomeLeadForm from "@/components/HomeLeadForm";
import Testimonials from "@/components/Testimonials";
import Certificates from "@/components/Certificates";
import LegalSection from "@/components/LegalSection";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import TrainingGallery from "@/components/TrainingGallery";
import TestimonialVideos from "@/components/TestimonialVideos";
import DailyPopup from "@/components/popups/DailyPopup";
import NewLifeChatBot from "@/components/NewLifeChatBot";
import { TrustStrip, ShopByCategory, FeaturedProducts, WhyChoose, OpportunityLuxe, WebinarsCTA, AssetBuilderBanner, FinalCTA } from "@/components/home/LuxeSections";

interface SectionConfig {
  section: string;
  content: any;
  sort_order: number;
}

const Index = () => {
  const [sections, setSections] = useState<SectionConfig[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase.from("site_content").select("section, content, sort_order").eq("page", "home").order("sort_order").then(({ data }) => {
      if (data) setSections(data as SectionConfig[]);
      setLoaded(true);
    });
  }, []);

  const isVisible = (sectionName: string) => {
    if (!loaded) return true; // show all while loading
    const s = sections.find(sec => sec.section === sectionName);
    if (!s) return true;
    return s.content?.visible !== false;
  };

  const getContent = (sectionName: string) => {
    return sections.find(sec => sec.section === sectionName)?.content || {};
  };

  const galleryContent = getContent("training_gallery");
  const videoContent = getContent("testimonial_videos");

  return (
    <div className="min-h-screen theme-luxe bg-background text-foreground">
      <SEO
        title="NEWLIFE Global E-Commerce | Commerce, Healthcare & Wealth Creation"
        description="Your Growth Is Our Mission. Premium healthcare, personal care, groceries, garments and DTCP-approved land investment with a proven business opportunity for Indian families."
        path="/"
      />
      <TopBar />
      <Navbar />
      <Hero />
      <TrustStrip />
      <ShopByCategory />
      <FeaturedProducts />
      <WhyChoose />
      {isVisible("about") && <About />}
      {isVisible("healthcare_catalog") && <HealthcareCatalog />}
      {isVisible("groceries_catalog") && <GroceriesCatalog />}
      {isVisible("fashion_catalog") && <FashionCatalog />}
      
      {isVisible("opportunity") && <OpportunityLuxe />}
      {isVisible("join_form") && <DistributorJoinForm />}
      {isVisible("training_gallery") && (
        <TrainingGallery title={galleryContent.title} subtitle={galleryContent.subtitle} />
      )}
      {isVisible("testimonial_videos") && (
        <TestimonialVideos title={videoContent.title} subtitle={videoContent.subtitle} />
      )}
      {isVisible("testimonials") && <Testimonials />}
      <WebinarsCTA />
      <AssetBuilderBanner />
      
      {isVisible("legal") && <LegalSection />}
      {isVisible("contact") && <Contact />}
      <HomeLeadForm />
      <FinalCTA />
      <Footer />
      <DailyPopup />
      <NewLifeChatBot />
    </div>
  );
};

export default Index;
