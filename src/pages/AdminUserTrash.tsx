import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Trash2, RotateCcw, AlertTriangle, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const AdminUserTrash = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const fetch = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("profiles").select("*")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false });
    setUsers(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetch();
    if (user) {
      supabase.rpc("has_role", { _user_id: user.id, _role: "super_admin" as any })
        .then(({ data }) => setIsSuperAdmin(!!data));
    }
  }, [user]);

  const restore = async (userId: string) => {
    const { error } = await supabase.from("profiles")
      .update({ deleted_at: null, deleted_by: null, delete_reason: null })
      .eq("user_id", userId);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    await supabase.from("admin_activity_logs").insert({
      admin_id: user!.id, target_user_id: userId, action: "restore_user",
    });
    toast({ title: "User restored" });
    fetch();
  };

  const permanentDelete = async (userId: string) => {
    if (!isSuperAdmin) return toast({ title: "Forbidden", description: "Only super admin can permanently delete.", variant: "destructive" });
    // Hard delete profile row only (auth user requires service role)
    const { error } = await supabase.from("profiles").delete().eq("user_id", userId);
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    await supabase.from("admin_activity_logs").insert({
      admin_id: user!.id, target_user_id: userId, action: "permanent_delete_user",
    });
    toast({ title: "User permanently deleted" });
    fetch();
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-4 max-w-6xl mx-auto">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin/users")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Trash2 className="w-6 h-6" /> Trash
            </h1>
            <p className="text-sm text-muted-foreground">{users.length} deleted users</p>
          </div>
        </div>

        {!isSuperAdmin && (
          <Card className="bg-amber-500/5 border-amber-500/30">
            <CardContent className="p-3 flex items-center gap-2 text-sm text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              Only a super admin can permanently delete users.
            </CardContent>
          </Card>
        )}

        {loading ? (
          <p className="text-muted-foreground text-center py-12">Loading...</p>
        ) : users.length === 0 ? (
          <Card><CardContent className="p-12 text-center text-muted-foreground">Trash is empty.</CardContent></Card>
        ) : (
          <div className="grid gap-2">
            {users.map(u => (
              <Card key={u.id}>
                <CardContent className="p-4 flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
                      <span className="text-destructive font-bold text-sm">
                        {u.full_name?.charAt(0)?.toUpperCase() || "U"}
                      </span>
                    </div>
                    <div>
                      <p className="font-semibold text-foreground text-sm">{u.full_name}</p>
                      <p className="text-xs text-muted-foreground">{u.mobile || "No mobile"}</p>
                      <p className="text-[10px] text-muted-foreground">
                        Deleted: {new Date(u.deleted_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => restore(u.user_id)}>
                      <RotateCcw className="w-3 h-3 mr-1" /> Restore
                    </Button>
                    {isSuperAdmin && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="destructive">
                            <Trash2 className="w-3 h-3 mr-1" /> Delete Forever
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Permanently delete this user?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This action <strong>cannot be undone</strong>. The user's profile record will be removed forever.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => permanentDelete(u.user_id)}>
                              Delete Forever
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminUserTrash;
