import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Products from "@/components/Products";
import Opportunity from "@/components/Opportunity";
import DistributorJoinForm from "@/components/DistributorJoinForm";
import Testimonials from "@/components/Testimonials";
import Certificates from "@/components/Certificates";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";

const Index = () => (
  <div className="min-h-screen">
    <Navbar />
    <Hero />
    <About />
    <Products />
    <Opportunity />
    <DistributorJoinForm />
    <Testimonials />
    <Certificates />
    <Contact />
    <Footer />
  </div>
);

export default Index;
