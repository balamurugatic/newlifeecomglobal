import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Search, Users, Shield, UserCheck, UserX, Power } from "lucide-react";

type UserProfile = {
  id: string;
  user_id: string;
  full_name: string;
  mobile: string | null;
  created_at: string;
};

type UserRole = {
  user_id: string;
  role: string;
};

const AdminUsers = () => {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [members, setMembers] = useState<{ user_id: string; status: string; member_code: string | null }[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchData = async () => {
    setLoading(true);
    const [{ data: p }, { data: r }, { data: m }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("*"),
      supabase.from("mlm_members").select("user_id, status, member_code"),
    ]);
    setProfiles(p || []);
    setRoles(r || []);
    setMembers(m || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const getUserRoles = (userId: string) => roles.filter(r => r.user_id === userId).map(r => r.role);
  const getMember = (userId: string) => members.find(m => m.user_id === userId);

  const toggleRole = async (userId: string, role: string) => {
    const existing = roles.find(r => r.user_id === userId && r.role === role);
    if (existing) {
      await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role as any);
      toast({ title: `Removed ${role} role` });
    } else {
      await supabase.from("user_roles").insert({ user_id: userId, role: role as any });
      toast({ title: `Added ${role} role` });
    }
    fetchData();
  };

  const toggleAccountStatus = async (userId: string, currentStatus: string) => {
    const newStatus = currentStatus === "active" ? "inactive" : "active";
    const { error } = await supabase.from("mlm_members").update({
      status: newStatus,
      registration_status: newStatus === "active" ? "approved" : "pending",
    }).eq("user_id", userId);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      if (newStatus === "active") {
        supabase.functions.invoke("generate-user-document", {
          body: { user_id: userId, document_type: "gst_invoice" },
        }).catch((e) => console.warn("invoice queued:", e));
      }
      toast({ title: `Account ${newStatus === "active" ? "activated & invoice generated" : "deactivated"}` });
      fetchData();
    }
  };

  const filtered = profiles.filter(p =>
    p.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    p.mobile?.includes(search)
  );

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Users className="w-6 h-6" /> User Management
            </h1>
            <p className="text-sm text-muted-foreground">{profiles.length} registered users</p>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input
              placeholder="Search users..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 w-64"
            />
          </div>
        </div>

        {loading ? (
          <p className="text-muted-foreground text-center py-12">Loading users...</p>
        ) : (
          <div className="grid gap-3">
            {filtered.map(profile => {
              const userRoles = getUserRoles(profile.user_id);
              const member = getMember(profile.user_id);
              return (
                <Card key={profile.id}>
                  <CardContent className="p-4 flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-primary font-bold text-sm">
                          {profile.full_name?.charAt(0)?.toUpperCase() || "U"}
                        </span>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground text-sm">{profile.full_name || "No Name"}</p>
                        <p className="text-xs text-muted-foreground">
                          {profile.mobile || "No mobile"} {member?.member_code && `· ${member.member_code}`}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          Joined: {new Date(profile.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {userRoles.map(r => (
                        <Badge key={r} variant={r === "admin" ? "destructive" : r === "staff" ? "default" : "secondary"}>
                          {r}
                        </Badge>
                      ))}
                      {member && (
                        <Badge variant={member.status === "active" ? "default" : "secondary"}>
                          {member.status}
                        </Badge>
                      )}
                      {member && (
                        <Button
                          size="sm"
                          variant={member.status === "active" ? "destructive" : "default"}
                          onClick={() => toggleAccountStatus(profile.user_id, member.status)}
                          className="text-xs h-7"
                        >
                          <Power className="w-3 h-3 mr-1" />
                          {member.status === "active" ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant={userRoles.includes("admin") ? "destructive" : "outline"}
                        onClick={() => toggleRole(profile.user_id, "admin")}
                        className="text-xs h-7"
                      >
                        <Shield className="w-3 h-3 mr-1" />
                        {userRoles.includes("admin") ? "Remove Admin" : "Make Admin"}
                      </Button>
                      <Button
                        size="sm"
                        variant={userRoles.includes("staff") ? "destructive" : "outline"}
                        onClick={() => toggleRole(profile.user_id, "staff")}
                        className="text-xs h-7"
                      >
                        {userRoles.includes("staff") ? <UserX className="w-3 h-3 mr-1" /> : <UserCheck className="w-3 h-3 mr-1" />}
                        {userRoles.includes("staff") ? "Remove Staff" : "Make Staff"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminUsers;
