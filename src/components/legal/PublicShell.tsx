import { ReactNode } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import TopBar from "@/components/TopBar";
import SEO from "@/components/SEO";
import { LEGAL_DISCLAIMER } from "@/lib/legal";

const PublicShell = ({ title, description, path, children }: { title: string; description: string; path: string; children: ReactNode }) => (
  <div className="min-h-screen flex flex-col">
    <SEO title={`${title} | NEWLIFE GLOBAL E-Commerce`} description={description} path={path} />
    <TopBar />
    <Navbar />
    <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-12">
      {children}
      <p className="text-[11px] text-muted-foreground mt-12 border-t pt-4">{LEGAL_DISCLAIMER}</p>
    </main>
    <Footer />
  </div>
);
export default PublicShell;
