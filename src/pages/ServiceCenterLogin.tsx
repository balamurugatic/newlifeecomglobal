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

const ServiceCenterLogin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      toast({ title: "Login failed", description: error.message, variant: "destructive" });
      setLoading(false);
      return;
    }

    // Check if this user is linked to a service center
    const { data: center } = await supabase
      .from("service_centers")
      .select("id, name, status")
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (!center) {
      await supabase.auth.signOut();
      toast({ title: "Access denied", description: "This account is not linked to any Service Center", variant: "destructive" });
      setLoading(false);
      return;
    }

    if (center.status !== "active") {
      await supabase.auth.signOut();
      toast({ title: "Center inactive", description: "Your Service Center has been deactivated. Contact admin.", variant: "destructive" });
      setLoading(false);
      return;
    }

    toast({ title: `Welcome, ${center.name}!` });
    navigate("/service-center/dashboard");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <img src={logo} alt="Logo" className="h-12 mx-auto mb-2" />
          <div className="flex items-center justify-center gap-2 mb-2">
            <Building2 className="w-5 h-5 text-primary" />
            <CardTitle className="text-xl">Service Center Login</CardTitle>
          </div>
          <CardDescription>Sign in to manage your E-PINs and transactions</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label>Email</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="center@example.com" />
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
  );
};

export default ServiceCenterLogin;
