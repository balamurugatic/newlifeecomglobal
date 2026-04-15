import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Search, Network, User, ChevronDown, ChevronRight, UserPlus, Users } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

type MLMNode = {
  id: string;
  user_id: string;
  member_code: string | null;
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
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const { toast } = useToast();

  // Create test user form
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newMobile, setNewMobile] = useState("");
  const [newSponsorCode, setNewSponsorCode] = useState("");
  const [newPosition, setNewPosition] = useState<"left" | "right">("left");
  const [newPackage, setNewPackage] = useState<"4999" | "9999">("4999");
  const [creating, setCreating] = useState(false);
  const [sponsorPreview, setSponsorPreview] = useState<{ name: string; code: string; id: string } | null>(null);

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

  useEffect(() => { fetchData(); }, []);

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
        const code = m.member_code || "";
        return name.toLowerCase().includes(search.toLowerCase()) || code.toLowerCase().includes(search.toLowerCase());
      })
    : roots;

  // Lookup sponsor for test user creation
  const lookupSponsorForCreate = async () => {
    if (!newSponsorCode.trim()) return;
    const { data } = await supabase
      .from("mlm_members")
      .select("id, user_id, member_code")
      .eq("member_code", newSponsorCode.trim().toUpperCase())
      .eq("status", "active")
      .maybeSingle();
    if (data) {
      const { data: prof } = await supabase.from("profiles").select("full_name").eq("user_id", data.user_id).maybeSingle();
      setSponsorPreview({ name: prof?.full_name || "Member", code: data.member_code || "", id: data.id });
    } else {
      setSponsorPreview(null);
      toast({ title: "Sponsor not found", description: `No active member with code ${newSponsorCode}`, variant: "destructive" });
    }
  };

  // Create test user via admin
  const handleCreateTestUser = async () => {
    if (!newName || !newEmail || !sponsorPreview) {
      toast({ title: "Missing fields", description: "Fill all required fields and verify sponsor.", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      // Create auth user with auto-confirm
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: newEmail,
        password: "Test@1234",
        options: {
          data: {
            full_name: newName,
            mobile: newMobile,
            sponsor_id: sponsorPreview.id,
            preferred_position: newPosition,
          },
        },
      });

      if (authErr) throw authErr;
      if (!authData.user) throw new Error("User creation failed");

      // Place in binary tree
      const { data: memberId, error: placeErr } = await supabase.rpc("auto_place_member", {
        p_sponsor_id: sponsorPreview.id,
        p_user_id: authData.user.id,
        p_package: newPackage,
        p_preferred_position: newPosition,
      });

      if (placeErr) throw placeErr;

      // Get assigned member code
      const { data: newMember } = await supabase
        .from("mlm_members")
        .select("member_code")
        .eq("id", memberId)
        .maybeSingle();

      toast({
        title: "🎉 ID Created Successfully!",
        description: `${newName} (${newMember?.member_code || ""}) placed ${newPosition.toUpperCase()} under ${sponsorPreview.code}. Password: Test@1234`,
      });

      setShowCreateDialog(false);
      setNewName("");
      setNewEmail("");
      setNewMobile("");
      setNewSponsorCode("");
      setSponsorPreview(null);
      fetchData();
    } catch (err: any) {
      toast({ title: "Creation failed", description: err.message, variant: "destructive" });
    }
    setCreating(false);
  };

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
            <p className="text-sm font-semibold text-foreground truncate">
              {profile?.full_name || "Unknown"} <span className="text-primary font-mono text-xs">({node.member_code || "—"})</span>
            </p>
            <p className="text-[10px] text-muted-foreground">
              {node.position || "ROOT"} • L:{team.left} R:{team.right}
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
            <p className="text-sm text-muted-foreground">{members.length} total members • Root: NL1000</p>
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <Input placeholder="Search by name or ID..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-64" />
            </div>
            <Button onClick={() => setShowCreateDialog(true)} className="gap-1.5">
              <UserPlus className="w-4 h-4" /> Create Test User
            </Button>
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
                {selectedNode && profiles[selectedNode.user_id]?.full_name || "Member"} — {selectedNode?.member_code || ""}
              </DialogTitle>
            </DialogHeader>
            {selectedNode && (
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Member Code</p>
                  <p className="font-bold text-primary">{selectedNode.member_code || "—"}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Position</p>
                  <p className="font-bold">{selectedNode.position || "ROOT"}</p>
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
                  <p className="font-bold">₹{selectedNode.join_package || "—"}</p>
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
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-muted-foreground text-[10px]">Mobile</p>
                  <p className="font-bold">{profiles[selectedNode.user_id]?.mobile || "—"}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Create Test User Dialog */}
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="w-5 h-5" /> Create Test User
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Full Name *</Label>
                <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Test User Name" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Email *</Label>
                <Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="test@example.com" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Mobile</Label>
                <Input value={newMobile} onChange={e => setNewMobile(e.target.value)} placeholder="+91 9876543210" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Sponsor ID *</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input value={newSponsorCode} onChange={e => { setNewSponsorCode(e.target.value); setSponsorPreview(null); }} placeholder="NL1000" className="pl-10" />
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={lookupSponsorForCreate} className="h-10 px-3">
                    <Search className="w-4 h-4" />
                  </Button>
                </div>
                {sponsorPreview && (
                  <p className="text-xs text-green-600 font-medium">✅ {sponsorPreview.name} ({sponsorPreview.code})</p>
                )}
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Position</Label>
                <div className="flex gap-2">
                  {(["left", "right"] as const).map(pos => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setNewPosition(pos)}
                      className={`flex-1 py-2 rounded-lg text-xs font-semibold border-2 transition-all ${
                        newPosition === pos
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-secondary/50 text-muted-foreground"
                      }`}
                    >
                      {pos === "left" ? "⬅️ Left" : "➡️ Right"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Package</Label>
                <div className="flex gap-2">
                  {([{ v: "4999", l: "Starter ₹4999" }, { v: "9999", l: "Gold ₹9999" }] as const).map(pkg => (
                    <button
                      key={pkg.v}
                      type="button"
                      onClick={() => setNewPackage(pkg.v as "4999" | "9999")}
                      className={`flex-1 py-2 rounded-lg text-xs font-semibold border-2 transition-all ${
                        newPackage === pkg.v
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-secondary/50 text-muted-foreground"
                      }`}
                    >
                      {pkg.l}
                    </button>
                  ))}
                </div>
              </div>
              <Button onClick={handleCreateTestUser} className="w-full" disabled={creating || !sponsorPreview}>
                {creating ? "Creating..." : "Create & Place in Tree"}
              </Button>
              <p className="text-[10px] text-muted-foreground text-center">Default password: Test@1234</p>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default AdminMLMTree;
