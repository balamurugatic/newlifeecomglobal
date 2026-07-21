import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Pkg = {
  id: string;
  name: string;
  category: string;
  image_url: string | null;
  description: string | null;
  total_pv: number;
  total_mrp: number;
  total_dp: number;
  invoice_amount: number;
  active: boolean;
};

const CATEGORY_LABELS: Record<string, string> = {
  health_care: "Health Care Combo",
  personal_care: "Personal Care Combo",
  garments: "Garments Combo",
  grocery: "Grocery Combo",
  wellness: "Wellness Combo",
  beauty: "Beauty Combo",
  other: "Other",
};

const money = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export interface PackagePickerProps {
  value?: string | null;              // selected package id
  onChange: (pkg: Pkg | null) => void;
  disabled?: boolean;
  allowedPv?: number | null;
}

/**
 * Two-step selector: PV level → package combo.
 * Reads exclusively from the unified `packages` table.
 */
const PackagePicker = ({ value, onChange, disabled, allowedPv }: PackagePickerProps) => {
  const [packages, setPackages] = useState<Pkg[]>([]);
  const [loading, setLoading] = useState(true);
  const [pv, setPv] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("packages" as any)
        .select("id,name,category,image_url,description,total_pv,total_mrp,total_dp,invoice_amount,active")
        .eq("active", true)
        .order("total_pv", { ascending: true })
        .order("sort_order", { ascending: true });
      const list = ((data as any) ?? []) as Pkg[];
      setPackages(list);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visiblePackages = useMemo(
    () => allowedPv == null ? packages : packages.filter((p) => Number(p.total_pv) === Number(allowedPv)),
    [packages, allowedPv]
  );

  useEffect(() => {
    if (loading) return;
    if (value) {
      const p = packages.find((x) => x.id === value);
      if (p) {
        setPv(Number(p.total_pv));
        return;
      }
    }
    if (allowedPv != null) {
      setPv(Number(allowedPv));
    } else if (visiblePackages.length) {
      setPv(Number(visiblePackages[0].total_pv));
    }
  }, [loading, value, allowedPv, packages, visiblePackages]);

  const pvLevels = useMemo(
    () => Array.from(new Set(visiblePackages.map((p) => Number(p.total_pv)))).sort((a, b) => a - b),
    [visiblePackages]
  );
  const forPv = useMemo(() => visiblePackages.filter((p) => Number(p.total_pv) === pv), [visiblePackages, pv]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 text-[#6B7280]">
        <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading packages…
      </div>
    );
  }

  if (packages.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-[#6B7280] border border-dashed border-[#E5E7EB] rounded-lg">
        No active packages yet. Create one in <span className="font-medium">Package Master</span>.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Step 1: PV chips */}
      <div>
        <div className="text-xs font-medium text-[#6B7280] uppercase tracking-wide mb-2">Step 1 · Select PV</div>
        {allowedPv != null && (
          <div className="mb-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs font-medium text-[#15803D]">
            E-PIN PV locked: {Number(allowedPv).toLocaleString("en-IN")} PV. Only matching packages are shown.
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {pvLevels.map((v) => (
            <button
              key={v}
              type="button"
              disabled={disabled}
              onClick={() => setPv(v)}
              className={cn(
                "px-4 py-2 rounded-lg text-sm font-semibold border transition",
                pv === v
                  ? "bg-[#16A34A] text-white border-[#16A34A]"
                  : "bg-white text-[#111827] border-[#E5E7EB] hover:border-[#16A34A]"
              )}
            >
              {v} PV
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Combo cards */}
      <div>
        <div className="text-xs font-medium text-[#6B7280] uppercase tracking-wide mb-2">
          Step 2 · Select Combo {pv != null && <span className="text-[#111827]">({forPv.length} available)</span>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {forPv.map((p) => {
            const active = value === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={disabled}
                onClick={() => onChange(p)}
                className={cn(
                  "text-left rounded-lg border p-4 transition bg-white",
                  active
                    ? "border-[#16A34A] ring-2 ring-[#16A34A]/20 shadow-sm"
                    : "border-[#E5E7EB] hover:border-[#16A34A]"
                )}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="font-semibold text-[#111827] leading-tight">{p.name}</div>
                    <div className="text-xs text-[#6B7280] mt-0.5">{CATEGORY_LABELS[p.category] ?? p.category}</div>
                  </div>
                  {active && (
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#16A34A] text-white">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <div className="flex items-baseline justify-between mt-3">
                  <div className="text-xl font-bold text-[#15803D]">{money(p.invoice_amount || p.total_dp)}</div>
                  <div className="text-xs text-[#6B7280]">{Number(p.total_pv).toFixed(0)} PV</div>
                </div>
                {p.total_mrp > 0 && p.total_mrp !== p.total_dp && (
                  <div className="text-xs text-[#6B7280] mt-1">MRP {money(p.total_mrp)}</div>
                )}
              </button>
            );
          })}
          {forPv.length === 0 && (
            <div className="col-span-full text-center py-6 text-sm text-[#6B7280] border border-dashed border-[#E5E7EB] rounded-lg">
              No combos configured for {pv} PV.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PackagePicker;
export type { Pkg as PackageOption };
