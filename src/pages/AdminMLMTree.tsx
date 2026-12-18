import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Network, UserPlus, Users, Search, Home, MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import BinaryTreeView, { TreeMember, TreeProfile } from "@/components/mlm/BinaryTreeView";
import { withPlacementRetry } from "@/lib/placementRetry";

const AdminMLMTree = () => {
  const [members, setMembers] = useState<TreeMember[]>([]);
  const [profiles, setProfiles] = useState<Record<string, TreeProfile>>({});
  const [wallets, setWallets] = useState<Record<string, number>>({});
  const [rootId, setRootId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const { toast } = useToast();

  // Manual placement form
  const [placementParentId, setPlacementParentId] = useState<string | null>(null);
  const [placementPosition, setPlacementPosition] = useState<"left" | "right">("left");
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newMobile, setNewMobile] = useState("");
  const [newSponsorCode, setNewSponsorCode] = useState("");
  const [newPackage, setNewPackage] = useState<"4999" | "9999">("4999");
  const [creating, setCreating] = useState(false);
  const [sponsorPreview, setSponsorPreview] = useState<{ name: string; code: string; id: string } | null>(null);
  const [notificationLinks, setNotificationLinks] = useState<{
    memberCode: string; welcome: string | null; credentials: string | null;
  } | null>(null);

  const fetchData = async () => {
    setLoading(true);
    const [{ data: m }, { data: p }, { data: w }] = await Promise.all([
      supabase.from("mlm_members").select("*").order("created_at"),
      supabase.from("profiles").select("user_id, full_name, mobile"),
      supabase.from("wallets").select("user_id, balance"),
    ]);
    const all = (m || []) as TreeMember[];
    setMembers(all);
    const profileMap: Record<string, TreeProfile> = {};
    (p || []).forEach(pr => { profileMap[pr.user_id] = pr; });
    setProfiles(profileMap);
    const walletMap: Record<string, number> = {};
    (w || []).forEach(x => { walletMap[x.user_id] = Number(x.balance || 0); });
    setWallets(walletMap);
    // Default root: first member without parent
    if (!rootId) {
      const root = all.find(x => !x.placement_parent_id);
      if (root) setRootId(root.id);
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleAddMember = (parentMemberId: string, position: "left" | "right") => {
    const parent = members.find(x => x.id === parentMemberId);
    if (!parent) return;
    setPlacementParentId(parentMemberId);
    setPlacementPosition(position);
    setNewSponsorCode(parent.member_code || "");
    setSponsorPreview({
      name: profiles[parent.user_id]?.full_name || "Member",
      code: parent.member_code || "",
      id: parent.id,
    });
    setShowCreateDialog(true);
  };

  const handleBlockToggle = async (member: TreeMember) => {
    const newStatus = member.status === "blocked" ? "active" : "blocked";
    const { error } = await supabase
      .from("mlm_members")
      .update({ status: newStatus })
      .eq("id", member.id);
    if (error) {
      toast({ title: "Failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: `Member ${newStatus}`, description: `${profiles[member.user_id]?.full_name || "Member"} is now ${newStatus}.` });
    fetchData();
  };

  const lookupSponsor = async () => {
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

  const handleCreateUser = async () => {
    if (!newName || !newEmail || !sponsorPreview) {
      toast({ title: "Missing fields", description: "Fill required fields and verify sponsor.", variant: "destructive" });
      return;
    }
    setCreating(true);
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    const tempPassword = Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => A[n % A.length]).join("") + "@9";
    try {
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: newEmail,
        password: tempPassword,
        options: {
          data: {
            full_name: newName,
            mobile: newMobile,
            sponsor_id: sponsorPreview.id,
            preferred_position: placementPosition,
          },
        },
      });
      if (authErr) throw authErr;
      if (!authData.user) throw new Error("User creation failed");

      const { data: memberId, error: placeErr } = await withPlacementRetry(() => supabase.rpc("auto_place_member", {
        p_sponsor_id: sponsorPreview.id,
        p_user_id: authData.user.id,
        p_package: newPackage,
        p_preferred_position: placementPosition,
      }));
      if (placeErr) throw placeErr;

      const { data: newMember } = await supabase
        .from("mlm_members").select("member_code").eq("id", memberId).maybeSingle();

      const { data: notification } = await supabase.functions.invoke("send-welcome-email", {
        body: { user_id: authData.user.id },
      });
      if (notification?.wa_link || notification?.credentials_wa_link) {
        setNotificationLinks({
          memberCode: newMember?.member_code || "",
          welcome: notification.wa_link || null,
          credentials: notification.credentials_wa_link || null,
        });
      }

      toast({
        title: "🎉 Member Added",
        description: notification?.skipped === "member_not_active"
          ? `${newName} was placed. The welcome will be sent after activation without changing their password.`
          : (notification?.wa_link || notification?.credentials_wa_link)
            ? `${newName} (${newMember?.member_code || ""}) was placed. Send their welcome; their password is unchanged.`
            : `${newName} was placed. Only issue temporary credentials if the member requests a password reset.`,
      });

      setShowCreateDialog(false);
      setNewName(""); setNewEmail(""); setNewMobile(""); setNewSponsorCode(""); setSponsorPreview(null);
      fetchData();
    } catch (err: any) {
      toast({ title: "Creation failed", description: err.message, variant: "destructive" });
    }
    setCreating(false);
  };

  const totalPairs = members.reduce((s, m) => s + ((m as any).total_matched_pairs || 0), 0);
  const totalCommission = members.reduce((s, m) => s + Number((m as any).total_pair_commission || 0), 0);
  const root = members.find(x => !x.placement_parent_id);

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Network className="w-6 h-6 text-primary" /> MLM Binary Genealogy
            </h1>
            <p className="text-xs text-muted-foreground">
              {members.length} total members • Viewing root: {rootId === root?.id ? "Company Root" : (members.find(m => m.id === rootId)?.member_code || "—")}
            </p>
          </div>
          <div className="flex gap-2">
            {root && rootId !== root.id && (
              <Button variant="outline" size="sm" onClick={() => setRootId(root.id)} className="gap-1.5">
                <Home className="w-4 h-4" /> Back to Root
              </Button>
            )}
            <Button onClick={() => { setPlacementParentId(null); setShowCreateDialog(true); }} className="gap-1.5">
              <UserPlus className="w-4 h-4" /> Manual Placement
            </Button>
          </div>
        </div>

        {/* Top Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Total Members", value: members.length },
            { label: "Active", value: members.filter(m => m.status === "active").length },
            { label: "Total Pairs", value: totalPairs },
            { label: "Total Commission", value: `₹${totalCommission.toLocaleString("en-IN")}` },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="p-3 text-center">
                <p className="text-xl font-bold text-primary">{s.value}</p>
                <p className="text-[10px] text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardContent className="p-3 sm:p-4">
            {loading ? (
              <p className="text-center py-12 text-muted-foreground">Loading network...</p>
            ) : !rootId ? (
              <p className="text-center py-12 text-muted-foreground">No members in the network yet.</p>
            ) : (
              <BinaryTreeView
                members={members}
                profiles={profiles}
                rootId={rootId}
                walletBalances={wallets}
                isAdmin
                maxDepth={3}
                onSetRoot={setRootId}
                onBlockToggle={handleBlockToggle}
                onAddMember={handleAddMember}
              />
            )}
          </CardContent>
        </Card>

        {/* Manual Placement / Create User Dialog */}
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="w-5 h-5" /> Add Member
                {placementParentId && (
                  <span className="text-xs font-normal text-muted-foreground">
                    → {placementPosition.toUpperCase()} under {sponsorPreview?.code}
                  </span>
                )}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm">Full Name *</Label>
                <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Member name" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Email *</Label>
                <Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="member@example.com" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Mobile</Label>
                <Input value={newMobile} onChange={e => setNewMobile(e.target.value)} placeholder="+91 9876543210" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Sponsor ID *</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={newSponsorCode}
                      onChange={e => { setNewSponsorCode(e.target.value); setSponsorPreview(null); }}
                      placeholder="NL1000"
                      className="pl-10"
                      disabled={!!placementParentId}
                    />
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={lookupSponsor} disabled={!!placementParentId} className="h-10 px-3">
                    <Search className="w-4 h-4" />
                  </Button>
                </div>
                {sponsorPreview && (
                  <p className="text-xs text-green-600 font-medium">✅ {sponsorPreview.name} ({sponsorPreview.code})</p>
                )}
              </div>

              {!placementParentId && (
                <div className="space-y-2">
                  <Label className="text-sm">Position</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["left", "right"] as const).map(p => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPlacementPosition(p)}
                        className={`py-2 rounded-lg text-sm font-semibold border-2 transition-all ${
                          placementPosition === p ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/50"
                        }`}
                      >
                        {p === "left" ? "⬅️ Left" : "➡️ Right"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label className="text-sm">Package</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(["4999", "9999"] as const).map(pkg => (
                    <button
                      key={pkg}
                      type="button"
                      onClick={() => setNewPackage(pkg)}
                      className={`py-2 rounded-lg text-sm font-semibold border-2 transition-all ${
                        newPackage === pkg ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/50"
                      }`}
                    >
                      ₹{pkg}
                    </button>
                  ))}
                </div>
              </div>

              <Button onClick={handleCreateUser} disabled={creating} className="w-full">
                {creating ? "Creating..." : "Create & Place Member"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={!!notificationLinks} onOpenChange={(open) => !open && setNotificationLinks(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Member Notifications for {notificationLinks?.memberCode}</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">Send the welcome first, then send the separate temporary credentials.</p>
            <div className="space-y-2">
              {notificationLinks?.welcome && (
                <Button asChild variant="outline" className="w-full">
                  <a href={notificationLinks.welcome} target="_blank" rel="noopener"><MessageCircle className="w-4 h-4 mr-2" /> Send Welcome via WhatsApp</a>
                </Button>
              )}
              {notificationLinks?.credentials && (
                <Button asChild className="w-full">
                  <a href={notificationLinks.credentials} target="_blank" rel="noopener"><MessageCircle className="w-4 h-4 mr-2" /> Send Credentials via WhatsApp</a>
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default AdminMLMTree;
