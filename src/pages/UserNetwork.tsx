import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Network, Copy, TrendingUp, Users, IndianRupee, Layers } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import BinaryTreeView, { TreeMember, TreeProfile } from "@/components/mlm/BinaryTreeView";

const UserNetwork = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [myMember, setMyMember] = useState<TreeMember | null>(null);
  const [members, setMembers] = useState<TreeMember[]>([]);
  const [profiles, setProfiles] = useState<Record<string, TreeProfile>>({});
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [totalIncome, setTotalIncome] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      setLoading(true);
      const [{ data: tree }, { data: ownRow }, { data: p }, { data: w }, { data: income }] = await Promise.all([
        supabase.rpc("get_mlm_tree_public"),
        supabase.from("mlm_members").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("profiles").select("user_id, full_name, mobile"),
        supabase.from("wallets").select("balance, total_earned").eq("user_id", user.id).maybeSingle(),
        supabase.from("mlm_income").select("amount").eq("user_id", user.id),
      ]);
      const baseList = (((tree as any[]) || [])).map((m: any) => ({
        ...m,
        total_left_bv: 0, total_right_bv: 0,
        carry_forward_left_bv: 0, carry_forward_right_bv: 0,
        daily_income: 0, total_pairs: 0, today_pairs: 0,
      })) as TreeMember[];
      // Merge in real own-row data (RPC returns zeros for financial fields)
      const merged = ownRow
        ? baseList.map(m => (m.user_id === user.id ? ({ ...m, ...(ownRow as any) } as TreeMember) : m))
        : baseList;
      setMembers(merged);
      const me = merged.find(m => m.user_id === user.id);
      setMyMember(me || null);
      const map: Record<string, TreeProfile> = {};
      (p || []).forEach(pr => { map[pr.user_id] = pr; });
      setProfiles(map);
      setWalletBalance(Number(w?.balance || 0));
      setTotalIncome((income || []).reduce((s, r) => s + Number(r.amount || 0), 0));
      setLoading(false);
    };
    fetchData();
  }, [user]);

  // Compute summary across own subtree
  const computeSubtree = (rootId: string) => {
    const collect = (id: string): TreeMember[] => {
      const kids = members.filter(m => m.placement_parent_id === id);
      return [...kids, ...kids.flatMap(k => collect(k.id))];
    };
    const subtree = collect(rootId);
    const left = subtree.filter(m => {
      // Walk up to find which side of root
      let cur: TreeMember | undefined = m;
      while (cur && cur.placement_parent_id !== rootId) {
        cur = members.find(x => x.id === cur!.placement_parent_id);
      }
      return cur?.position === "left";
    });
    const right = subtree.filter(m => !left.includes(m));
    return { total: subtree.length, leftCount: left.length, rightCount: right.length };
  };

  const summary = myMember ? computeSubtree(myMember.id) : { total: 0, leftCount: 0, rightCount: 0 };
  const totalLeftBV = myMember ? Number(myMember.total_left_bv) + Number(myMember.carry_forward_left_bv) : 0;
  const totalRightBV = myMember ? Number(myMember.total_right_bv) + Number(myMember.carry_forward_right_bv) : 0;

  const referralLink = `${window.location.origin}/login?tab=signup&ref=${myMember?.member_code || ""}`;

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    toast({ title: "Copied!", description: "Referral link copied to clipboard." });
  };

  return (
    <UserDashboardLayout>
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Network className="w-6 h-6 text-primary" /> Binary Genealogy
            </h1>
            <p className="text-xs text-muted-foreground">Your MLM team structure and business volume</p>
          </div>
        </div>

        {/* Top dashboard summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <SummaryCard icon={Layers} label="Total Left BV" value={`₹${totalLeftBV}`} accent="text-foreground" />
          <SummaryCard icon={Layers} label="Total Right BV" value={`₹${totalRightBV}`} accent="text-foreground" />
          <SummaryCard icon={TrendingUp} label="Total Pairs" value={String(myMember?.total_pairs || 0)} accent="text-primary" />
          <SummaryCard icon={IndianRupee} label="Today Income" value={`₹${myMember?.daily_income || 0}`} accent="text-primary" />
          <SummaryCard icon={IndianRupee} label="Total Income" value={`₹${totalIncome}`} accent="text-primary" />
          <SummaryCard icon={Users} label="Team Size" value={String(summary.total)} accent="text-foreground" />
        </div>

        {/* Referral link */}
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-2">Share your referral link to grow your team</p>
            <div className="flex gap-2">
              <Input value={referralLink} readOnly className="text-xs bg-muted/30 font-mono" />
              <Button onClick={copyLink} variant="outline" size="icon"><Copy className="w-4 h-4" /></Button>
            </div>
          </CardContent>
        </Card>

        {/* Tree */}
        <Card>
          <CardContent className="p-3 sm:p-4">
            {loading ? (
              <p className="text-center py-12 text-muted-foreground">Loading your network...</p>
            ) : !myMember ? (
              <p className="text-center py-12 text-muted-foreground">
                You're not part of the network yet. Complete your registration to join.
              </p>
            ) : (
              <BinaryTreeView
                members={members}
                profiles={profiles}
                rootId={myMember.id}
                walletBalances={{ [user!.id]: walletBalance }}
                maxDepth={3}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

const SummaryCard = ({ icon: Icon, label, value, accent }: { icon: any; label: string; value: string; accent: string }) => (
  <Card>
    <CardContent className="p-3">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
        <p className="text-[10px] text-muted-foreground uppercase">{label}</p>
      </div>
      <p className={`text-lg font-bold ${accent}`}>{value}</p>
    </CardContent>
  </Card>
);

export default UserNetwork;
