import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { KeyRound, Eye, EyeOff, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import logo from "@/assets/logo.png";

const ChangePassword = () => {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const required = user?.app_metadata?.must_change_password === true;

  useEffect(() => {
    if (!loading && !user) navigate("/login", { replace: true });
  }, [loading, user, navigate]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    if (password !== confirm) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { data, error } = await supabase.functions.invoke("member-change-password", {
      body: { new_password: password },
    });
    if (error || !data?.success) {
      setSaving(false);
      toast({ title: "Password not updated", description: error?.message || data?.error || "Please try again.", variant: "destructive" });
      return;
    }
    await supabase.auth.refreshSession();
    setSaving(false);
    setPassword("");
    setConfirm("");
    toast({ title: "Password updated", description: "Your new password is active." });
    navigate("/dashboard", { replace: true });
  };

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-muted-foreground">Loading…</p></div>;
  }

  return (
    <main className="theme-member min-h-screen bg-background flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <Link to="/" className="inline-block"><img src={logo} alt="NEWLIFE GLOBAL" className="h-14 mx-auto" /></Link>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><KeyRound className="w-5 h-5 text-primary" /> Choose a New Password</CardTitle>
            <CardDescription>
              {required
                ? "Your temporary password must be replaced before you can open the member dashboard."
                : "Update your member login password."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-member-password">New Password</Label>
                <div className="relative">
                  <Input id="new-member-password" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required autoComplete="new-password" className="pr-10" />
                  <button type="button" onClick={() => setShow((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-label={show ? "Hide password" : "Show password"}>
                    {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-member-password">Confirm New Password</Label>
                <Input id="confirm-member-password" type={show ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={6} required autoComplete="new-password" />
              </div>
              <Button type="submit" className="w-full" disabled={saving}>{saving ? "Updating…" : "Update Password & Continue"}</Button>
              <Button type="button" variant="ghost" className="w-full" onClick={async () => { await signOut(); navigate("/login"); }}>
                <LogOut className="w-4 h-4 mr-2" /> Sign Out
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
};

export default ChangePassword;
