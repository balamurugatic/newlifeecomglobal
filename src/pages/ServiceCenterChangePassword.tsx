import { useState } from "react";
import ServiceCenterLayout from "@/components/ServiceCenterLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { KeyRound, Eye, EyeOff } from "lucide-react";

const ServiceCenterChangePassword = () => {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 6) return toast({ title: "Password must be at least 6 characters", variant: "destructive" });
    if (pw !== confirm) return toast({ title: "Passwords do not match", variant: "destructive" });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return toast({ title: "Update failed", description: error.message, variant: "destructive" });
    toast({ title: "Password updated", description: "Your login password has been changed successfully." });
    setPw(""); setConfirm("");
  };

  return (
    <ServiceCenterLayout>
      <div className="p-4 md:p-6 max-w-xl mx-auto">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-primary" />
              <CardTitle>Change Password</CardTitle>
            </div>
            <CardDescription>Update your Service Center login password. Use at least 6 characters.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>New Password</Label>
                <div className="relative">
                  <Input type={show ? "text" : "password"} value={pw} onChange={e => setPw(e.target.value)} placeholder="Min 6 characters" required />
                  <button type="button" onClick={() => setShow(s => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground">
                    {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <Label>Confirm New Password</Label>
                <Input type={show ? "text" : "password"} value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Re-enter password" required />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>{busy ? "Updating..." : "Update Password"}</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </ServiceCenterLayout>
  );
};

export default ServiceCenterChangePassword;
