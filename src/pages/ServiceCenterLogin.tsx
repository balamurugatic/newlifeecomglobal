import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { Building2 } from "lucide-react";
import logo from "@/assets/logo.png";
import SEO from "@/components/SEO";

const ServiceCenterLogin = () => {
  const [centerCode, setCenterCode] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // 1. Sign in server-side with center code + password
      const { data: resolved, error: resErr } = await supabase.functions.invoke("service-center-admin", {
        body: { action: "login", login_id: centerCode.trim(), password },
      });
      if (resErr || !resolved?.access_token) {
        let msg = resolved?.error; try { msg = msg || (await (resErr as any)?.context?.json?.())?.error; } catch {} toast({ title: "Login failed", description: msg || "Invalid login ID or password", variant: "destructive" });
        setLoading(false);
        return;
      }
      // 2. Store session
      const { data: authData, error } = await supabase.auth.setSession({
        access_token: resolved.access_token, refresh_token: resolved.refresh_token,
      });
      if (error || !authData.user) {
        toast({ title: "Login failed", description: "Could not start session", variant: "destructive" });
        setLoading(false);
        return;
      }
      // 3. Confirm center linkage
      const { data: center } = await supabase
        .from("service_centers").select("id, name, status").eq("user_id", authData.user.id).maybeSingle();
      if (!center || center.status !== "active") {
        await supabase.auth.signOut();
        toast({ title: "Access denied", description: "Center inactive or not linked", variant: "destructive" });
        setLoading(false);
        return;
      }
      toast({ title: `Welcome, ${center.name}!` });
      navigate("/service");
    } catch (err: any) {
      toast({ title: "Login error", description: err.message, variant: "destructive" });
      setLoading(false);
    }
  };

  return (
    <>
      <SEO
        title="Service Center Login | NEWLIFE GLOBAL"
        description="Service Center login portal for NEWLIFE GLOBAL E-Commerce partners. Sign in with your Center Code to manage E-PINs and customers."
        path="/service-center/login"
      />
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <img src={logo} alt="NEWLIFE Service Center Login" className="h-12 mx-auto mb-2" />
          <div className="flex items-center justify-center gap-2 mb-2">
            <Building2 className="w-5 h-5 text-primary" />
            <CardTitle className="text-xl">Service Center Login</CardTitle>
          </div>
          <CardDescription>Sign in with your Login User ID (or Center ID) and password</CardDescription>
        </CardHeader>
        <CardContent>
          <h1 className="sr-only">NEWLIFE Global Service Center Login</h1>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label>Login User ID / Center ID</Label>
              <Input value={centerCode} onChange={e => setCenterCode(e.target.value)} required placeholder="e.g. trichy01 or SC-0001" autoCapitalize="none" />
            </div>
            <div>
              <Label>Password</Label>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
    </>
  );
};

export default ServiceCenterLogin;
