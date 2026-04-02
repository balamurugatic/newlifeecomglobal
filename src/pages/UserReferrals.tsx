import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { Users, Link2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

const UserReferrals = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const referralLink = `${window.location.origin}/login?tab=signup&ref=${user?.id?.slice(0, 8)}`;

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    toast({ title: "Copied!", description: "Referral link copied to clipboard." });
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground">Referral & Team</h1>

        {/* Referral Link */}
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Link2 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="font-display font-bold text-foreground">Your Referral Link</p>
                <p className="text-xs text-muted-foreground">Share this link to invite people</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Input value={referralLink} readOnly className="text-xs bg-muted/30" />
              <Button onClick={copyLink} variant="outline" size="icon" className="flex-shrink-0">
                <Copy className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            { label: "Total Referrals", value: "0", desc: "People joined via your link" },
            { label: "Active Team", value: "0", desc: "Currently active members" },
            { label: "Referral Earnings", value: "₹0", desc: "Total referral income" },
          ].map(stat => (
            <Card key={stat.label}>
              <CardContent className="p-5 text-center">
                <p className="text-3xl font-bold text-primary">{stat.value}</p>
                <p className="font-display font-semibold text-sm text-foreground mt-1">{stat.label}</p>
                <p className="text-[10px] text-muted-foreground">{stat.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Team List Placeholder */}
        <Card>
          <CardContent className="p-8 text-center">
            <Users className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">Your team members will appear here.</p>
            <p className="text-xs text-muted-foreground mt-1">Share your referral link to start building your team!</p>
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserReferrals;
