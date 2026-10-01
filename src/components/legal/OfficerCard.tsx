import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const OfficerCard = ({ type }: { type: "nodal" | "grievance" }) => {
  const [o, setO] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    (supabase.from("compliance_officers" as any) as any)
      .select("name,designation,email,mobile,address,effective_date")
      .eq("officer_type", type).eq("status", "active").maybeSingle()
      .then(({ data }: any) => setO(data));
  }, [type]);
  const label = type === "nodal" ? "Nodal Officer" : "Grievance Redressal Officer";
  if (o === undefined) return null;
  if (!o) return <p className="text-sm text-muted-foreground border rounded-lg p-4">{label} details will be published here once appointed.</p>;
  return (
    <div className="border rounded-lg p-4 text-sm space-y-1">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="font-semibold">{o.name}{o.designation && `, ${o.designation}`}</p>
      {o.email && <p>Email: <a href={`mailto:${o.email}`} className="text-primary">{o.email}</a></p>}
      {o.mobile && <p>Phone: {o.mobile}</p>}
      {o.address && <p className="whitespace-pre-wrap">{o.address}</p>}
      {o.effective_date && <p className="text-xs text-muted-foreground">Effective from {o.effective_date}</p>}
    </div>
  );
};
export default OfficerCard;
