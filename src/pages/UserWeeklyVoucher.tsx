import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import WeeklyVoucherPanel from "@/components/voucher/WeeklyVoucherPanel";
import { ReceiptText } from "lucide-react";

const UserWeeklyVoucher = () => (
  <UserDashboardLayout>
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <h1 className="font-display text-2xl font-bold flex items-center gap-2">
        <ReceiptText className="w-6 h-6 text-primary" /> Weekly Income Voucher
      </h1>
      <WeeklyVoucherPanel />
    </div>
  </UserDashboardLayout>
);

export default UserWeeklyVoucher;
