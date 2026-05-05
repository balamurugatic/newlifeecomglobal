import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Crown, Plus, Trash2, Save, Search, Eye, EyeOff } from "lucide-react";
import { Switch } from "@/components/ui/switch";

type Rank = {
  id: string;
  name: string;
  level: number;
  min_left_bv: number;
  min_right_bv: number;
  min_direct_referrals: number;
  reward: string | null;
  badge_color: string | null;
  description: string | null;
  active: boolean;
};

const empty: Partial<Rank> = {
  name: "", level: 1, min_left_bv: 0, min_right_bv: 0,
  min_direct_referrals: 0, reward: "", badge_color: "#D4AF37", description: "", active: true,
};

const AdminRanks = () => {
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Partial<Rank>>(empty);
  const { toast } = useToast();

  const load = async () => {
    const [{ data: r }, { data: m }, { data: p }] = await Promise.all([
      supabase.from("ranks").select("*").order("level"),
      supabase.from("mlm_members").select("id,user_id,member_code,rank,eligible_rank,rank_status,rank_admin_note,rank_note_visible").order("created_at", { ascending: false }).limit(500),
      supabase.from("profiles").select("user_id,full_name,mobile"),
    ]);
    setRanks(r || []);
    setMembers(m || []);
    const map: Record<string, any> = {};
    (p || []).forEach((x: any) => (map[x.user_id] = x));
    setProfiles(map);
  };

  useEffect(() => { load(); }, []);

  const saveRank = async (rank: Partial<Rank>) => {
    if (!rank.name) return toast({ title: "Name required", variant: "destructive" });
    if (rank.id) {
      const { error } = await supabase.from("ranks").update(rank as any).eq("id", rank.id);
      if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      const { error } = await supabase.from("ranks").insert(rank as any);
      if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
      setDraft(empty);
    }
    toast({ title: "Saved" });
    load();
  };

  const deleteRank = async (id: string) => {
    if (!confirm("Delete this rank?")) return;
    await supabase.from("ranks").delete().eq("id", id);
    toast({ title: "Deleted" });
    load();
  };

  const updateMemberRank = async (memberId: string, patch: any) => {
    const { error } = await supabase.from("mlm_members").update({ ...patch, rank_updated_at: new Date().toISOString() }).eq("id", memberId);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: "Updated" });
    load();
  };

  const filtered = members.filter((m) => {
    const p = profiles[m.user_id];
    const q = search.toLowerCase();
    return !q || m.member_code?.toLowerCase().includes(q) || p?.full_name?.toLowerCase().includes(q) || p?.mobile?.includes(q);
  });

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Crown className="w-6 h-6" /> Rank Eligibility
        </h1>

        <Tabs defaultValue="users">
          <TabsList>
            <TabsTrigger value="users">User Eligibility</TabsTrigger>
            <TabsTrigger value="ranks">Manage Ranks</TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="space-y-3 mt-4">
            <div className="relative max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <Input placeholder="Search by name, code, mobile..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            {filtered.map((m) => {
              const p = profiles[m.user_id];
              return (
                <Card key={m.id}>
                  <CardContent className="p-4 grid md:grid-cols-5 gap-3 items-end">
                    <div className="md:col-span-2">
                      <p className="font-semibold text-sm">{p?.full_name || "—"}</p>
                      <p className="text-xs text-muted-foreground">{m.member_code} · {p?.mobile || "—"}</p>
                      <div className="flex gap-2 mt-1 flex-wrap">
                        <Badge variant="outline">Current: {m.rank || "Starter"}</Badge>
                        {m.eligible_rank && <Badge>Eligible: {m.eligible_rank}</Badge>}
                        <Badge variant="secondary">{m.rank_status || "locked"}</Badge>
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Eligible Rank</Label>
                      <Select value={m.eligible_rank || "none"} onValueChange={(v) => updateMemberRank(m.id, { eligible_rank: v === "none" ? null : v })}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">— None —</SelectItem>
                          {ranks.map((r) => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Status</Label>
                      <Select value={m.rank_status || "locked"} onValueChange={(v) => updateMemberRank(m.id, { rank_status: v })}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="locked">Locked</SelectItem>
                          <SelectItem value="eligible">Eligible</SelectItem>
                          <SelectItem value="achieved">Achieved</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Mark as Current</Label>
                      <Select value={m.rank || "Starter"} onValueChange={(v) => updateMemberRank(m.id, { rank: v })}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {ranks.map((r) => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-5 space-y-2">
                      <Label className="text-xs">Admin Note</Label>
                      <Textarea
                        defaultValue={m.rank_admin_note || ""}
                        onBlur={(e) => e.target.value !== (m.rank_admin_note || "") && updateMemberRank(m.id, { rank_admin_note: e.target.value })}
                        placeholder="Note for the user (e.g. verification details, reward release info)"
                        rows={2}
                        className="text-sm"
                      />
                      <div className="flex items-center justify-between rounded-md border border-border bg-secondary/30 px-3 py-2">
                        <div className="flex items-center gap-2 text-xs">
                          {m.rank_note_visible ? <Eye className="w-3.5 h-3.5 text-green-600" /> : <EyeOff className="w-3.5 h-3.5 text-muted-foreground" />}
                          <span className="font-medium">Show note to user</span>
                          <span className="text-muted-foreground">
                            {m.rank_status === "locked" ? "(also requires status: Eligible or Achieved)" : ""}
                          </span>
                        </div>
                        <Switch
                          checked={!!m.rank_note_visible}
                          onCheckedChange={(v) => updateMemberRank(m.id, { rank_note_visible: v })}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          <TabsContent value="ranks" className="space-y-4 mt-4">
            <Card>
              <CardContent className="p-4 space-y-3">
                <p className="font-semibold text-sm">Add New Rank</p>
                <div className="grid md:grid-cols-4 gap-3">
                  <Input placeholder="Name" value={draft.name || ""} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                  <Input type="number" placeholder="Level" value={draft.level || 1} onChange={(e) => setDraft({ ...draft, level: +e.target.value })} />
                  <Input type="number" placeholder="Min Left BV" value={draft.min_left_bv || 0} onChange={(e) => setDraft({ ...draft, min_left_bv: +e.target.value })} />
                  <Input type="number" placeholder="Min Right BV" value={draft.min_right_bv || 0} onChange={(e) => setDraft({ ...draft, min_right_bv: +e.target.value })} />
                  <Input type="number" placeholder="Min Direct Referrals" value={draft.min_direct_referrals || 0} onChange={(e) => setDraft({ ...draft, min_direct_referrals: +e.target.value })} />
                  <Input placeholder="Reward" value={draft.reward || ""} onChange={(e) => setDraft({ ...draft, reward: e.target.value })} />
                  <Input placeholder="Badge color #hex" value={draft.badge_color || ""} onChange={(e) => setDraft({ ...draft, badge_color: e.target.value })} />
                  <Button onClick={() => saveRank(draft)}><Plus className="w-4 h-4 mr-1" /> Add</Button>
                </div>
                <Textarea placeholder="Description" value={draft.description || ""} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </CardContent>
            </Card>

            {ranks.map((r) => (
              <Card key={r.id}>
                <CardContent className="p-4 grid md:grid-cols-7 gap-2 items-center">
                  <Input value={r.name} onChange={(e) => setRanks(ranks.map(x => x.id === r.id ? { ...x, name: e.target.value } : x))} />
                  <Input type="number" value={r.level} onChange={(e) => setRanks(ranks.map(x => x.id === r.id ? { ...x, level: +e.target.value } : x))} />
                  <Input type="number" value={r.min_left_bv} onChange={(e) => setRanks(ranks.map(x => x.id === r.id ? { ...x, min_left_bv: +e.target.value } : x))} />
                  <Input type="number" value={r.min_right_bv} onChange={(e) => setRanks(ranks.map(x => x.id === r.id ? { ...x, min_right_bv: +e.target.value } : x))} />
                  <Input type="number" value={r.min_direct_referrals} onChange={(e) => setRanks(ranks.map(x => x.id === r.id ? { ...x, min_direct_referrals: +e.target.value } : x))} />
                  <Input value={r.reward || ""} onChange={(e) => setRanks(ranks.map(x => x.id === r.id ? { ...x, reward: e.target.value } : x))} />
                  <div className="flex gap-1">
                    <Button size="sm" onClick={() => saveRank(r)}><Save className="w-3 h-3" /></Button>
                    <Button size="sm" variant="destructive" onClick={() => deleteRank(r.id)}><Trash2 className="w-3 h-3" /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
};

export default AdminRanks;
