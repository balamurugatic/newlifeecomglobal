import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Network, User, ChevronDown, ChevronRight } from "lucide-react";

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
  rank: string;
  status: string;
  join_package: string | null;
  created_at: string;
  profile?: { full_name: string; mobile: string | null };
};

const AdminMLMTree = () => {
  const [members, setMembers] = useState<MLMNode[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { full_name: string; mobile: string | null }>>({});
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const [{ data: m }, { data: p }] = await Promise.all([
        supabase.from("mlm_members").select("*").order("created_at"),
        supabase.from("profiles").select("user_id, full_name, mobile"),
      ]);
      setMembers(m || []);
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

  const getChildren = (parentId: string) =>
    members.filter(m => m.placement_parent_id === parentId);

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
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{profile?.full_name || "Unknown"}</p>
            <p className="text-[10px] text-muted-foreground">{profile?.mobile || ""} • {node.position || "root"}</p>
          </div>
          <Badge variant="secondary" className="text-[10px]">{node.rank}</Badge>
          <div className="text-right text-[10px]">
            <p className="text-muted-foreground">L: ₹{node.total_left_bv}</p>
            <p className="text-muted-foreground">R: ₹{node.total_right_bv}</p>
          </div>
          <Badge variant={node.status === "active" ? "default" : "destructive"} className="text-[10px]">
            {node.status}
          </Badge>
        </div>
        {isExpanded && children.map(c => renderNode(c, depth + 1))}
      </div>
    );
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Network className="w-6 h-6" /> MLM Network Tree
            </h1>
            <p className="text-sm text-muted-foreground">{members.length} total members</p>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input placeholder="Search member..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-64" />
          </div>
        </div>

        {/* Stats */}
        <div className="grid sm:grid-cols-4 gap-4">
          {[
            { label: "Total Members", value: members.length },
            { label: "Active", value: members.filter(m => m.status === "active").length },
            { label: "Total Left BV", value: `₹${members.reduce((s, m) => s + Number(m.total_left_bv), 0)}` },
            { label: "Total Right BV", value: `₹${members.reduce((s, m) => s + Number(m.total_right_bv), 0)}` },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-primary">{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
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
      </div>
    </AdminLayout>
  );
};

export default AdminMLMTree;
