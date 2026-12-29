import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, FileDown, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { registeredGstin, verifiedLetterhead } from "@/components/user/CompanyLetterhead";
import { currentWeekStart, fetchWeeklyVoucher, fmtVoucherDate, isCurrentFormat, isIsoDate, shiftWeek, weekRangeOf, weekStartOf } from "@/lib/weeklyVoucher";
import type { VoucherCompany } from "@/lib/weeklyVoucherPdf";
import WeeklyVoucherDocument from "./WeeklyVoucherDocument";

const COMPANY_NAME = "NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED";

/** Week picker, Print / PDF buttons and the voucher itself. `memberCode` is for admins only. */
export default function WeeklyVoucherPanel({ memberCode }: { memberCode?: string }) {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [saving, setSaving] = useState(false);
  const thisWeek = currentWeekStart();
  const raw = params.get("week");
  const week = isIsoDate(raw) && weekStartOf(raw) <= thisWeek ? weekStartOf(raw) : thisWeek;
  const weekEnd = weekRangeOf(week).end;
  const setWeek = (w: string) => setParams(prev => { const p = new URLSearchParams(prev); p.set("week", w); return p; }, { replace: true });

  const voucher = useQuery({
    queryKey: ["weekly-voucher", user?.id, week, memberCode || "self"],
    queryFn: () => fetchWeeklyVoucher(week, memberCode),
    enabled: !!user,
  });
  const companyQuery = useQuery({
    queryKey: ["voucher-company"],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase.from("company_settings_public").select("company_address,whatsapp_number").limit(1).maybeSingle();
      return data;
    },
  });
  const company: VoucherCompany = {
    name: COMPANY_NAME,
    address: companyQuery.data?.company_address || verifiedLetterhead.company_address,
    phone: (companyQuery.data?.whatsapp_number || verifiedLetterhead.whatsapp_number || "").replace(/\D/g, "") || null,
    gstin: registeredGstin,
  };

  const print = () => {
    // A4 page rule only while the voucher prints, so other printed documents keep their own page setup.
    const page = document.createElement("style");
    page.textContent = "@page { size: A4 portrait; margin: 10mm; }";
    document.head.appendChild(page);
    document.body.classList.add("printing-voucher");
    const done = () => { document.body.classList.remove("printing-voucher"); page.remove(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
  };
  const pdf = async () => {
    if (!voucher.data) return;
    setSaving(true);
    try {
      const { downloadVoucherPdf } = await import("@/lib/weeklyVoucherPdf");
      await downloadVoucherPdf(voucher.data, company);
    } catch {
      toast.error("The PDF could not be created. Please try again.");
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <Button variant="outline" size="sm" onClick={() => setWeek(shiftWeek(week, -1))}><ChevronLeft className="w-4 h-4" /> Previous week</Button>
        <div>
          <Label htmlFor="voucher-week" className="text-xs">Any date in the week</Label>
          <Input id="voucher-week" type="date" className="h-9 w-40" value={week} max={shiftWeek(thisWeek, 1)}
            onChange={e => { if (isIsoDate(e.target.value)) setWeek(weekStartOf(e.target.value)); }} />
        </div>
        <Button variant="outline" size="sm" disabled={week >= thisWeek} onClick={() => setWeek(shiftWeek(week, 1))}>Next week <ChevronRight className="w-4 h-4" /></Button>
        <p className="text-xs text-muted-foreground basis-full sm:basis-auto sm:ml-2 sm:pb-2">
          Week: <strong className="text-foreground">{fmtVoucherDate(week)} to {fmtVoucherDate(weekEnd)}</strong>
        </p>
        <div className="flex gap-2 sm:ml-auto">
          <Button size="sm" variant="outline" onClick={print} disabled={!voucher.data}><Printer className="w-4 h-4 mr-1" /> Print</Button>
          <Button size="sm" onClick={pdf} disabled={!voucher.data || saving}><FileDown className="w-4 h-4 mr-1" /> {saving ? "Preparing…" : "Download PDF"}</Button>
        </div>
      </div>

      {voucher.isLoading && <p className="text-sm text-muted-foreground" role="status">Loading voucher…</p>}
      {voucher.isError && (
        <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          {(voucher.error as Error).message}
          <Button variant="link" size="sm" className="ml-2 h-auto p-0" onClick={() => voucher.refetch()}>Retry</Button>
        </div>
      )}
      {voucher.data && !isCurrentFormat(voucher.data, week) && (
        <p role="note" className="rounded-md border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          The Sunday-to-Saturday period, Matched PV and Member Address appear once the pending voucher update is approved.
          The figures below are for the week period printed on the voucher.
        </p>
      )}
      {voucher.data && <WeeklyVoucherDocument voucher={voucher.data} company={company} />}
    </div>
  );
}
