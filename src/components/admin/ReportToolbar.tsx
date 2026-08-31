import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileDown, FileSpreadsheet, Printer, RefreshCw } from "lucide-react";
import { exportToCSV, exportToExcel } from "@/lib/exportUtils";
import {
  PERIOD_OPTIONS,
  PeriodKey,
  Range,
  rangeLabel,
} from "@/lib/reportPeriod";
import { cn } from "@/lib/utils";

interface Props {
  period: PeriodKey;
  onPeriodChange: (p: PeriodKey) => void;
  from: string;
  to: string;
  onFromChange: (v: string) => void;
  onToChange: (v: string) => void;
  range: Range;
  /** Rows exactly as displayed — exports carry the same DB values. */
  exportRows: Record<string, any>[];
  exportName: string;
  onRefresh?: () => void;
  loading?: boolean;
}

const ReportToolbar = ({
  period, onPeriodChange, from, to, onFromChange, onToChange, range,
  exportRows, exportName, onRefresh, loading,
}: Props) => (
  <div className="bg-white border border-[#E5E7EB] rounded-lg p-4 mb-5 print:hidden">
    <div className="flex flex-wrap items-center gap-2">
      {PERIOD_OPTIONS.map((o) => (
        <button
          key={o.key}
          onClick={() => onPeriodChange(o.key)}
          className={cn(
            "px-3 py-1.5 text-sm rounded-md border transition",
            period === o.key
              ? "bg-[#16A34A] text-white border-[#16A34A]"
              : "bg-white text-[#374151] border-[#E5E7EB] hover:border-[#16A34A]/50",
          )}
        >
          {o.label}
        </button>
      ))}
      {period === "custom" && (
        <>
          <Input type="date" value={from} onChange={(e) => onFromChange(e.target.value)} className="w-40" />
          <Input type="date" value={to} onChange={(e) => onToChange(e.target.value)} className="w-40" />
        </>
      )}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-[#F3F4F6]">
      <p className="text-xs text-[#6B7280]">
        Period: <span className="font-medium text-[#111827]">{rangeLabel(range)}</span>
        {" · "}{exportRows.length} row(s)
      </p>
      <div className="flex gap-2">
        {onRefresh && (
          <Button size="sm" variant="outline" onClick={onRefresh} disabled={loading}>
            <RefreshCw className={cn("w-4 h-4 mr-1", loading && "animate-spin")} /> Refresh
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => exportToCSV(exportRows, exportName)}>
          <FileDown className="w-4 h-4 mr-1" /> CSV
        </Button>
        <Button size="sm" variant="outline" onClick={() => exportToExcel(exportRows, exportName)}>
          <FileSpreadsheet className="w-4 h-4 mr-1" /> Excel
        </Button>
        <Button size="sm" variant="outline" onClick={() => window.print()}>
          <Printer className="w-4 h-4 mr-1" /> Print
        </Button>
      </div>
    </div>
  </div>
);

export default ReportToolbar;
