import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSearchParams, Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

const Unsubscribe = () => {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [state, setState] = useState<"loading" | "valid" | "invalid" | "already" | "success" | "error">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) { setState("invalid"); return; }
    const supabaseUrl = (import.meta as any).env.VITE_SUPABASE_URL;
    const anon = (import.meta as any).env.VITE_SUPABASE_PUBLISHABLE_KEY;
    fetch(`${supabaseUrl}/functions/v1/handle-email-unsubscribe?token=${encodeURIComponent(token)}`, { headers: { apikey: anon } })
      .then(r => r.json())
      .then(d => setState(d.valid ? "valid" : d.reason === "already_unsubscribed" ? "already" : "invalid"))
      .catch(() => setState("error"));
  }, [token]);

  const confirm = async () => {
    if (!token) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("handle-email-unsubscribe", { body: { token } });
    setBusy(false);
    if (error) setState("error");
    else setState(data?.success ? "success" : "already");
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <Card className="max-w-md w-full">
        <CardContent className="p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-primary">NEWLIFE GLOBAL</h1>
          {state === "loading" && <div className="flex items-center justify-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Validating…</div>}
          {state === "valid" && (
            <>
              <p>Unsubscribe from NEWLIFE GLOBAL emails?</p>
              <Button onClick={confirm} disabled={busy} className="btn-gold">{busy ? "Processing…" : "Confirm Unsubscribe"}</Button>
            </>
          )}
          {state === "success" && (<><CheckCircle2 className="w-10 h-10 text-green-600 mx-auto" /><p>You've been unsubscribed. You won't receive further emails from us.</p></>)}
          {state === "already" && (<><CheckCircle2 className="w-10 h-10 text-green-600 mx-auto" /><p>You're already unsubscribed.</p></>)}
          {state === "invalid" && (<><XCircle className="w-10 h-10 text-destructive mx-auto" /><p>Invalid or expired unsubscribe link.</p></>)}
          {state === "error" && (<><XCircle className="w-10 h-10 text-destructive mx-auto" /><p>Something went wrong. Please try again later.</p></>)}
          <Link to="/" className="text-sm text-primary hover:underline block">Return to home</Link>
        </CardContent>
      </Card>
    </div>
  );
};

export default Unsubscribe;
