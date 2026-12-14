import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { Users, Link2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useDirectReferrals, useMemberDashboardMetrics } from "@/hooks/useMemberDashboardMetrics";

const UserReferrals = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const metrics = useMemberDashboardMetrics(user?.id);
  const directReferrals = useDirectReferrals(user?.id);
  const referralLink = `${window.location.origin}/login?tab=signup&ref=${user?.id?.slice(0, 8)}`;

  const { data: referralEarnings = 0 } = useQuery({
    queryKey: ["referral-earnings", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase.from("mlm_income").select("type,amount").eq("user_id", user!.id);
      if (error) throw error;
      return (data || [])
        .filter((row) => /referral|direct/i.test(row.type || ""))
        .reduce((sum, row) => sum + Number(row.amount || 0), 0);
    },
  });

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
            { label: "Total Referrals", value: String(metrics.total_direct_referrals), desc: "People joined via your link" },
            { label: "Active Team", value: String(metrics.total_active_members), desc: "Currently active members" },
            { label: "Referral Earnings", value: `₹${referralEarnings.toLocaleString("en-IN")}`, desc: "Total referral income" },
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

        {/* Direct referral list */}
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            {directReferrals.length === 0 ? (
              <div className="p-8 text-center">
                <Users className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                <p className="text-muted-foreground text-sm">No direct referrals yet.</p>
                <p className="text-xs text-muted-foreground mt-1">Share your referral link to start building your team!</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    {["Member ID", "Name", "Joining Date", "Package", "Account Status"].map((head) => (
                      <th key={head} className="whitespace-nowrap px-3 py-2 text-left font-medium">{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {directReferrals.map((row) => (
                    <tr key={row.member_code} className="border-t hover:bg-muted/30">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{row.member_code}</td>
                      <td className="whitespace-nowrap px-3 py-2">{row.full_name || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2">{new Date(row.joining_date).toLocaleDateString("en-IN")}</td>
                      <td className="whitespace-nowrap px-3 py-2">{row.package || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge variant={row.account_status === "active" ? "default" : "secondary"}>{row.account_status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserReferrals;
