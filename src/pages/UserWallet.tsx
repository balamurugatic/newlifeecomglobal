import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Wallet, TrendingUp, ArrowDownLeft } from "lucide-react";

const UserWallet = () => {
  return (
    <UserDashboardLayout>
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground">Earnings & Wallet</h1>

        {/* Balance Card */}
        <Card className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground">
          <CardContent className="p-6 md:p-8">
            <p className="text-sm text-primary-foreground/70">Available Balance</p>
            <p className="text-4xl font-bold mt-1">₹0.00</p>
            <p className="text-xs text-primary-foreground/60 mt-2">Total earnings from referrals and commissions</p>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            { label: "Total Earned", value: "₹0", icon: TrendingUp },
            { label: "Withdrawn", value: "₹0", icon: ArrowDownLeft },
            { label: "Pending", value: "₹0", icon: Wallet },
          ].map(stat => (
            <Card key={stat.label}>
              <CardContent className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <stat.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Transactions */}
        <Card>
          <CardContent className="p-8 text-center">
            <Wallet className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">No transactions yet.</p>
            <p className="text-xs text-muted-foreground mt-1">Your earning history will appear here.</p>
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserWallet;
