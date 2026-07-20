import { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  delta?: string;
  icon?: LucideIcon;
  tone?: "default" | "positive" | "negative";
}

const StatCard = ({ label, value, delta, icon: Icon, tone = "default" }: StatCardProps) => (
  <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
    <div className="flex items-start justify-between">
      <p className="text-sm text-[#6B7280]">{label}</p>
      {Icon && (
        <span className="w-8 h-8 rounded-md bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center">
          <Icon className="w-4 h-4" />
        </span>
      )}
    </div>
    <p className="mt-2 text-2xl font-semibold text-[#111827]">{value}</p>
    {delta && (
      <p
        className={
          tone === "positive"
            ? "mt-1 text-xs text-[#16A34A]"
            : tone === "negative"
            ? "mt-1 text-xs text-red-600"
            : "mt-1 text-xs text-[#6B7280]"
        }
      >
        {delta}
      </p>
    )}
  </div>
);

export default StatCard;
