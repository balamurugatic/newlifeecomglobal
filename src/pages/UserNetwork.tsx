import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Network, User, ChevronDown, ChevronRight, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type MLMNode = {
  id: string;
  user_id: string;
  sponsor_id: string | null;
  placement_parent_id: string | null;
  position: string | null;
  total_left_bv: number;
  total_right_bv: number;
  rank: string;
  status: string;
};

const UserNetwork = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [myMember, setMyMember] = useState<MLMNode | null>(null);
  const [members, setMembers] = useState<MLMNode[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { full_name: string; mobile: string | null }>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const referralLink = `${window.location.origin}/login?tab=signup&ref=${user?.id?.slice(0, 8)}`;

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      setLoading(true);
      const [{ data: all }, { data: p }] = await Promise.all([
        supabase.from("mlm_members").select("*").order("created_at"),
        supabase.from("profiles").select("user_id, full_name, mobile"),
      ]);
      const allMembers = all || [];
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

  const renderNode = (node: MLMNode, depth: number = 0) => {
    const profile = profiles[node.user_id];
    const children = getChildren(node.id);
    const isExpanded = expanded.has(node.id);
    const isMe = node.user_id === user?.id;

    return (
      <div key={node.id} style={{ marginLeft: depth * 20 }}>
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${isMe ? "bg-primary/10" : "hover:bg-muted/50"}`}
          onClick={() => toggleExpand(node.id)}
        >
          {children.length > 0 ? (
            isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />
          ) : <div className="w-4" />}
          <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="w-3.5 h-3.5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">
              {profile?.full_name || "Unknown"} {isMe && <span className="text-primary text-[10px]">(You)</span>}
            </p>
            <p className="text-[10px] text-muted-foreground">{node.position || "root"} • {node.rank}</p>
          </div>
          <Badge variant={node.status === "active" ? "default" : "secondary"} className="text-[10px]">
            {node.status}
          </Badge>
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

        {/* Stats */}
        <div className="grid sm:grid-cols-4 gap-4">
          {[
            { label: "Direct Referrals", value: directCount },
            { label: "Total Team", value: myMember ? members.filter(m => m.id !== myMember.id).length : 0 },
            { label: "Left BV", value: `₹${myMember?.total_left_bv || 0}` },
            { label: "Right BV", value: `₹${myMember?.total_right_bv || 0}` },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-primary">{s.value}</p>
                <p className="text-[10px] text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tree */}
        <Card>
          <CardContent className="p-4">
            {loading ? (
              <p className="text-center py-8 text-muted-foreground">Loading network...</p>
            ) : !myMember ? (
              <p className="text-center py-8 text-muted-foreground">
                You're not part of the MLM network yet. Purchase a starter package to join.
              </p>
            ) : (
              <div className="space-y-0.5">
                {renderNode(myMember)}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserNetwork;
