import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { ShieldCheck, Loader2 } from "lucide-react";

const Admin2FAChallenge = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      if (!user) return;
      const { data } = await supabase.from("admin_2fa").select("enabled").eq("user_id", user.id).maybeSingle();
      if (!data?.enabled) {
        sessionStorage.setItem("admin_2fa_passed_at", String(Date.now()));
        navigate("/admin");
      }
    })();
  }, [user, navigate]);

  const verify = async () => {
    if (!code) return;
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("admin-2fa-verify", { body: { code, mode: "challenge" } });
    setLoading(false);
    if (error || data?.error) {
      toast({ title: "Invalid code", variant: "destructive" });
      return;
    }
    sessionStorage.setItem("admin_2fa_passed_at", String(Date.now()));
    navigate("/admin");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6">
      <div className="w-full max-w-sm bg-white/95 backdrop-blur rounded-2xl p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-2">
            <ShieldCheck className="w-6 h-6 text-primary" />
          </div>
          <h1 className="font-display text-xl font-bold">Two-Factor Verification</h1>
          <p className="text-sm text-muted-foreground">Enter the 6-digit code from your authenticator app, or a backup code.</p>
        </div>
        <Input
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && verify()}
          placeholder="123456"
          className="text-center font-mono text-2xl tracking-widest h-14"
        />
        <Button onClick={verify} disabled={loading || code.length < 6} className="w-full mt-3">
          {loading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
          Verify
        </Button>
        <button
          onClick={async () => { await supabase.auth.signOut(); navigate("/admin/login"); }}
          className="block mt-3 text-xs text-muted-foreground hover:text-foreground mx-auto"
        >
          Sign out
        </button>
      </div>
    </div>
  );
};

export default Admin2FAChallenge;
