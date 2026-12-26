import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/logo.png";
import { MapPin, Phone, ShieldCheck } from "lucide-react";

type Company = { company_name: string | null; company_address: string | null; whatsapp_number: string | null; logo_url: string | null };

// Public letterhead values verified against the existing company master.
// The public view remains the source for editable address, phone, name and logo.
export const registeredGstin = "33ALCN1841Q1Z1";
export const verifiedLetterhead: Company = {
  company_name: "NEWLIFE GLOBAL E-COMMERCE PVT LTD",
  company_address: "No.2/104, North Street, Othakadai Main Road, North Ariyavoor, Tamil Nadu",
  whatsapp_number: "919087843077",
  logo_url: null,
};

export default function CompanyLetterhead() {
  const [company, setCompany] = useState<Company>(verifiedLetterhead);
  useEffect(() => {
    let active = true;
    supabase.from("company_settings_public")
      .select("company_name,company_address,whatsapp_number,logo_url")
      .limit(1).maybeSingle().then(({ data }) => { if (active && data) setCompany(data); });
    return () => { active = false; };
  }, []);

  return (
    <section className="member-company flex flex-col sm:flex-row gap-5 px-5 py-6">
      <img src={company?.logo_url || logo} onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = logo; }}
        alt="NEWLIFE company logo" className="member-logo h-20 w-20 object-contain shrink-0" />
      <div className="min-w-0 space-y-3">
        <h2 className="font-display text-lg font-bold text-primary break-words">{company?.company_name || "NEWLIFE GLOBAL E-COMMERCE PVT LTD"}</h2>
        {company?.company_address && <p className="flex gap-2 text-sm text-muted-foreground"><MapPin className="w-4 h-4 shrink-0 mt-0.5" />{company.company_address}</p>}
        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
          <p className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-accent" />GSTIN: {registeredGstin}</p>
          {company?.whatsapp_number && <a href={`tel:+${company.whatsapp_number.replace(/\D/g, "")}`} className="flex items-center gap-2"><Phone className="w-4 h-4 text-accent" />+{company.whatsapp_number}</a>}
        </div>
      </div>
    </section>
  );
}