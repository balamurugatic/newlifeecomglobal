import { Link } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/ui/PageHeader";
import { Boxes, Crown, Sliders, Percent, BarChart3, Gift } from "lucide-react";

const plans = [
  { label: "Packages", desc: "Configure joining packages, price and total PV.", icon: Boxes, href: "/admin/mlm/packages" },
  { label: "Positions / Ranks", desc: "Rank ladder and qualification rules.", icon: Crown, href: "/admin/mlm/positions" },
  { label: "Pair Matching Slabs", desc: "Slab-wise pair matching payouts.", icon: Sliders, href: "/admin/mlm/slabs" },
  { label: "Commission Settings", desc: "Referral, pair, matching & leadership bonuses.", icon: Percent, href: "/admin/mlm/commission" },
  { label: "Direct Referral", desc: "Direct referral bonus configuration.", icon: Gift, href: "/admin/direct-referral" },
  { label: "MLM Reports", desc: "Analyse plan performance and payouts.", icon: BarChart3, href: "/admin/mlm/reports" },
];

const AdminIncomePlans = () => (
  <AdminLayout>
    <PageHeader title="Income Plans" subtitle="Everything that drives distributor earnings, in one place." />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {plans.map((p) => (
        <Link
          key={p.href}
          to={p.href}
          className="group bg-white border border-[#E5E7EB] rounded-lg p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:border-[#16A34A]/40 hover:shadow-[0_4px_12px_rgba(22,163,74,0.08)] transition"
        >
          <div className="w-10 h-10 rounded-md bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center mb-3">
            <p.icon className="w-5 h-5" />
          </div>
          <p className="text-[15px] font-semibold text-[#111827] group-hover:text-[#15803D]">{p.label}</p>
          <p className="text-sm text-[#6B7280] mt-1">{p.desc}</p>
        </Link>
      ))}
    </div>
  </AdminLayout>
);

export default AdminIncomePlans;
