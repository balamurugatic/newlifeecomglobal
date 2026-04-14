import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, Network, User, ChevronDown, ChevronRight, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type MLMNode = {
  id: string;
  user_id: string;
  sponsor_id: string | null;
  placement_parent_id: string | null;
  position: string | null;
  left_bv: number;
  right_bv: number;
  total_left_bv: number;
  total_right_bv: number;
  carry_forward_left_bv: number;
  carry_forward_right_bv: number;
  rank: string;
  status: string;
  join_package: string | null;
  created_at: string;
  daily_income: number;
  last_income_date: string | null;
  total_pairs: number;
  today_pairs: number;
};

const AdminMLMTree = () => {
  const [members, setMembers] = useState<MLMNode[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { full_name: string; mobile: string | null }>>({});
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<MLMNode | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const [{ data: m }, { data: p }] = await Promise.all([
        supabase.from("mlm_members").select("*").order("created_at"),
        supabase.from("profiles").select("user_id, full_name, mobile"),
      ]);
      setMembers((m || []) as MLMNode[]);
      const profileMap: Record<string, { full_name: string; mobile: string | null }> = {};
      (p || []).forEach(pr => { profileMap[pr.user_id] = pr; });
      setProfiles(profileMap);
      setLoading(false);
    };
    fetchData();
  }, []);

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

  const roots = members.filter(m => !m.placement_parent_id);
  const filtered = search
    ? members.filter(m => {
        const name = profiles[m.user_id]?.full_name || "";
        return name.toLowerCase().includes(search.toLowerCase());
      })
    : roots;

  const renderNode = (node: MLMNode, depth: number = 0) => {
    const profile = profiles[node.user_id];
    const children = getChildren(node.id);
    const isExpanded = expanded.has(node.id);
    const team = getTeamCount(node.id);
    const totalLeftBV = Number(node.total_left_bv) + Number(node.carry_forward_left_bv);
    const totalRightBV = Number(node.total_right_bv) + Number(node.carry_forward_right_bv);
    const isBalanced = Math.abs(totalLeftBV - totalRightBV) < 5000;
    const weakLeg = totalLeftBV < totalRightBV ? "left" : "right";

    return (
      <div key={node.id} style={{ marginLeft: depth * 24 }}>
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
          onClick={() => toggleExpand(node.id)}
        >
          {children.length > 0 ? (
            isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />
          ) : (
            <div className="w-4" />
          )}
          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isBalanced ? "bg-green-100" : "bg-red-100"}`}>
            <User className={`w-4 h-4 ${isBalanced ? "text-green-600" : "text-red-600"}`} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{profile?.full_name || "Unknown"}</p>
            <p className="text-[10px] text-muted-foreground">
              {node.position || "root"} • L:{team.left} R:{team.right}
              {!isBalanced && <span className="text-red-500 ml-1">⚠ weak {weakLeg}</span>}
            </p>
          </div>
          <div className="text-right text-[10px] hidden sm:block">
            <p className={totalLeftBV >= totalRightBV ? "text-green-600" : "text-red-500"}>L: ₹{totalLeftBV}</p>
            <p className={totalRightBV >= totalLeftBV ? "text-green-600" : "text-red-500"}>R: ₹{totalRightBV}</p>
          </div>
          <Badge variant={node.status === "active" ? "default" : "destructive"} className="text-[10px]">
            {node.status}
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            className="text-[10px] px-2 h-6"
            onClick={(e) => { e.stopPropagation(); setSelectedNode(node); }}
          >
            View
          </Button>
        </div>
        {isExpanded && children.map(c => renderNode(c, depth + 1))}
      </div>
    );
  };

  const totalPairs = members.reduce((s, m) => s + (m.total_pairs || 0), 0);

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Network className="w-6 h-6" /> MLM Binary Tree
            </h1>
            <p className="text-sm text-muted-foreground">{members.length} total members</p>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input placeholder="Search member..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-64" />
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total Members", value: members.length },
            { label: "Active", value: members.filter(m => m.status === "active").length },
            { label: "Total Pairs Matched", value: totalPairs },
            { label: "Total Left BV", value: `₹${members.reduce((s, m) => s + Number(m.total_left_bv) + Number(m.carry_forward_left_bv), 0)}` },
            { label: "Total Right BV", value: `₹${members.reduce((s, m) => s + Number(m.total_right_bv) + Number(m.carry_forward_right_bv), 0)}` },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="p-3 text-center">
                <p className="text-xl font-bold text-primary">{s.value}</p>
                <p className="text-[10px] text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-[10px]">
            <div className="w-3 h-3 rounded-full bg-green-100 border border-green-300" /> Balanced
          </div>
          <div className="flex items-center gap-1.5 text-[10px]">
            <div className="w-3 h-3 rounded-full bg-red-100 border border-red-300" /> Weak Leg
          </div>
        </div>

        <Card>
          <CardContent className="p-4">
            {loading ? (
              <p className="text-center py-8 text-muted-foreground">Loading network...</p>
            ) : filtered.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">No members found</p>
            ) : (
              <div className="space-y-0.5">
                {filtered.map(node => renderNode(node))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Member Stats Popup */}
        <Dialog open={!!selectedNode} onOpenChange={() => setSelectedNode(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {selectedNode && profiles[selectedNode.user_id]?.full_name || "Member"} — Full Stats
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
                  <p className="text-muted-foreground text-[10px]">Left BV (Active + CF)</p>
                  <p className="font-bold">₹{Number(selectedNode.total_left_bv) + Number(selectedNode.carry_forward_left_bv)}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Right BV (Active + CF)</p>
                  <p className="font-bold">₹{Number(selectedNode.total_right_bv) + Number(selectedNode.carry_forward_right_bv)}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Carry Forward Left</p>
                  <p className="font-bold">₹{selectedNode.carry_forward_left_bv}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Carry Forward Right</p>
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
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Daily Income</p>
                  <p className="font-bold">₹{selectedNode.daily_income}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Joined</p>
                  <p className="font-bold">{new Date(selectedNode.created_at).toLocaleDateString()}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg col-span-2">
                  <p className="text-muted-foreground text-[10px]">Mobile</p>
                  <p className="font-bold">{profiles[selectedNode.user_id]?.mobile || "—"}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default AdminMLMTree;
