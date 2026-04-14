import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Network, User, ChevronDown, ChevronRight, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type MLMNode = {
  id: string;
  user_id: string;
  sponsor_id: string | null;
  placement_parent_id: string | null;
  position: string | null;
  total_left_bv: number;
  total_right_bv: number;
  carry_forward_left_bv: number;
  carry_forward_right_bv: number;
  rank: string;
  status: string;
  daily_income: number;
  last_income_date: string | null;
  total_pairs: number;
  today_pairs: number;
  join_package: string | null;
  left_bv: number;
  right_bv: number;
  created_at: string;
};

const UserNetwork = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [myMember, setMyMember] = useState<MLMNode | null>(null);
  const [members, setMembers] = useState<MLMNode[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { full_name: string; mobile: string | null }>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<MLMNode | null>(null);

  const referralLink = `${window.location.origin}/login?tab=signup&ref=${user?.id?.slice(0, 8)}`;

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      setLoading(true);
      const [{ data: all }, { data: p }] = await Promise.all([
        supabase.from("mlm_members").select("*").order("created_at"),
        supabase.from("profiles").select("user_id, full_name, mobile"),
      ]);
      const allMembers = (all || []) as MLMNode[];
      setMembers(allMembers);
      const me = allMembers.find(m => m.user_id === user.id);
      setMyMember(me || null);
      const map: Record<string, { full_name: string; mobile: string | null }> = {};
      (p || []).forEach(pr => { map[pr.user_id] = pr; });
      setProfiles(map);
      if (me) setExpanded(new Set([me.id]));
      setLoading(false);
    };
    fetchData();
  }, [user]);

  const toggleExpand = (id: string) => {
    const next = new Set(expanded);
    next.has(id) ? next.delete(id) : next.add(id);
    setExpanded(next);
  };

  const getChildren = (parentId: string) => members.filter(m => m.placement_parent_id === parentId);

  const getTeamCount = (nodeId: string): { left: number; right: number } => {
    const children = getChildren(nodeId);
    let left = 0, right = 0;
    children.forEach(c => {
      const sub = getTeamCount(c.id);
      const count = 1 + sub.left + sub.right;
      if (c.position === "left") left += count;
      else right += count;
    });
    return { left, right };
  };

  const renderNode = (node: MLMNode, depth: number = 0) => {
    const profile = profiles[node.user_id];
    const children = getChildren(node.id);
    const isExpanded = expanded.has(node.id);
    const isMe = node.user_id === user?.id;
    const team = getTeamCount(node.id);
    const totalLeftBV = Number(node.total_left_bv) + Number(node.carry_forward_left_bv);
    const totalRightBV = Number(node.total_right_bv) + Number(node.carry_forward_right_bv);
    const isBalanced = Math.abs(totalLeftBV - totalRightBV) < 5000;
    const weakLeg = totalLeftBV < totalRightBV ? "left" : "right";

    return (
      <div key={node.id} style={{ marginLeft: depth * 20 }}>
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${isMe ? "bg-primary/10 border border-primary/20" : "hover:bg-muted/50"}`}
          onClick={() => toggleExpand(node.id)}
        >
          {children.length > 0 ? (
            isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />
          ) : <div className="w-4" />}
          <div className={`w-7 h-7 rounded-full flex items-center justify-center ${isBalanced ? "bg-green-100" : "bg-red-100"}`}>
            <User className={`w-3.5 h-3.5 ${isBalanced ? "text-green-600" : "text-red-600"}`} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">
              {profile?.full_name || "Unknown"} {isMe && <span className="text-primary text-[10px]">(You)</span>}
            </p>
            <p className="text-[10px] text-muted-foreground">
              {node.position || "root"} • L:{team.left} R:{team.right}
              {!isBalanced && <span className="text-red-500 ml-1">⚠ weak {weakLeg}</span>}
            </p>
          </div>
          <Badge variant={node.status === "active" ? "default" : "secondary"} className="text-[10px]">
            {node.status}
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            className="text-[10px] px-2 h-6"
            onClick={(e) => { e.stopPropagation(); setSelectedNode(node); }}
          >
            Stats
          </Button>
        </div>
        {isExpanded && children.map(c => renderNode(c, depth + 1))}
      </div>
    );
  };

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    toast({ title: "Copied!", description: "Referral link copied" });
  };

  const directCount = myMember ? members.filter(m => m.sponsor_id === myMember.id).length : 0;
  const myTeam = myMember ? getTeamCount(myMember.id) : { left: 0, right: 0 };
  const myLeftBV = Number(myMember?.total_left_bv || 0) + Number(myMember?.carry_forward_left_bv || 0);
  const myRightBV = Number(myMember?.total_right_bv || 0) + Number(myMember?.carry_forward_right_bv || 0);

  return (
    <UserDashboardLayout>
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
          <Network className="w-6 h-6" /> My Network
        </h1>

        {/* Referral Link */}
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-2">Share your referral link to build your team</p>
            <div className="flex gap-2">
              <Input value={referralLink} readOnly className="text-xs bg-muted/30" />
              <Button onClick={copyLink} variant="outline" size="icon"><Copy className="w-4 h-4" /></Button>
            </div>
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Direct Referrals", value: directCount },
            { label: "Left Team", value: myTeam.left },
            { label: "Right Team", value: myTeam.right },
            { label: "Total Pairs", value: myMember?.total_pairs || 0 },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="p-3 text-center">
                <p className="text-xl font-bold text-primary">{s.value}</p>
                <p className="text-[10px] text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* BV Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className={`border-l-4 ${myLeftBV >= myRightBV ? "border-l-green-500" : "border-l-red-500"}`}>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-foreground">₹{myLeftBV}</p>
              <p className="text-[10px] text-muted-foreground">Left BV (Total)</p>
            </CardContent>
          </Card>
          <Card className={`border-l-4 ${myRightBV >= myLeftBV ? "border-l-green-500" : "border-l-red-500"}`}>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-foreground">₹{myRightBV}</p>
              <p className="text-[10px] text-muted-foreground">Right BV (Total)</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-foreground">₹{myMember?.carry_forward_left_bv || 0}</p>
              <p className="text-[10px] text-muted-foreground">Left Carry Forward</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-foreground">₹{myMember?.carry_forward_right_bv || 0}</p>
              <p className="text-[10px] text-muted-foreground">Right Carry Forward</p>
            </CardContent>
          </Card>
        </div>

        {/* Income Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-primary">₹{myMember?.daily_income || 0}</p>
              <p className="text-[10px] text-muted-foreground">Today's Income</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-foreground">{myMember?.today_pairs || 0}</p>
              <p className="text-[10px] text-muted-foreground">Today's Pairs</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-foreground">{myMember?.rank || "Starter"}</p>
              <p className="text-[10px] text-muted-foreground">Rank</p>
            </CardContent>
          </Card>
        </div>

        {/* Tree */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex items-center gap-1.5 text-[10px]">
                <div className="w-3 h-3 rounded-full bg-green-100 border border-green-300" /> Balanced
              </div>
              <div className="flex items-center gap-1.5 text-[10px]">
                <div className="w-3 h-3 rounded-full bg-red-100 border border-red-300" /> Weak Leg
              </div>
            </div>
            {loading ? (
              <p className="text-center py-8 text-muted-foreground">Loading network...</p>
            ) : !myMember ? (
              <p className="text-center py-8 text-muted-foreground">
                You're not part of the network yet. Purchase a starter package to join.
              </p>
            ) : (
              <div className="space-y-0.5">
                {renderNode(myMember)}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Member Stats Popup */}
        <Dialog open={!!selectedNode} onOpenChange={() => setSelectedNode(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <User className="w-5 h-5" />
                {selectedNode && profiles[selectedNode.user_id]?.full_name || "Member Stats"}
              </DialogTitle>
            </DialogHeader>
            {selectedNode && (
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Position</p>
                  <p className="font-bold">{selectedNode.position || "Root"}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Status</p>
                  <p className="font-bold capitalize">{selectedNode.status}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Rank</p>
                  <p className="font-bold">{selectedNode.rank}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Package</p>
                  <p className="font-bold">{selectedNode.join_package || "—"}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Left BV</p>
                  <p className="font-bold">₹{Number(selectedNode.total_left_bv) + Number(selectedNode.carry_forward_left_bv)}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Right BV</p>
                  <p className="font-bold">₹{Number(selectedNode.total_right_bv) + Number(selectedNode.carry_forward_right_bv)}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Carry Forward L</p>
                  <p className="font-bold">₹{selectedNode.carry_forward_left_bv}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Carry Forward R</p>
                  <p className="font-bold">₹{selectedNode.carry_forward_right_bv}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Total Pairs</p>
                  <p className="font-bold">{selectedNode.total_pairs}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Today's Pairs</p>
                  <p className="font-bold">{selectedNode.today_pairs}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg col-span-2">
                  <p className="text-muted-foreground text-[10px]">Joined</p>
                  <p className="font-bold">{new Date(selectedNode.created_at).toLocaleDateString()}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </UserDashboardLayout>
  );
};

export default UserNetwork;
