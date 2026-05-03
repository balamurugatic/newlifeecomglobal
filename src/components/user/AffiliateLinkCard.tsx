import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Link2, Copy, Share2, MessageCircle } from "lucide-react";

const AffiliateLinkCard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [memberCode, setMemberCode] = useState<string>("");

  useEffect(() => {
    if (!user) return;
    supabase.from("mlm_members").select("member_code").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => setMemberCode(data?.member_code || ""));
  }, [user]);

  const link = memberCode
    ? `${window.location.origin}/login?tab=signup&ref=${memberCode}`
    : `${window.location.origin}/login?tab=signup`;

  const copy = () => {
    navigator.clipboard.writeText(link);
    toast({ title: "Link copied!", description: "Share it to start earning affiliate income." });
  };

  const shareWhatsApp = () => {
    const msg = encodeURIComponent(
      `🌿 Join NEWLIFE GLOBAL — India's fastest-growing wellness & business community!\n\nSign up using my referral link:\n${link}`
    );
    window.open(`https://wa.me/?text=${msg}`, "_blank");
  };

  const nativeShare = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: "Join NEWLIFE", text: "Sign up using my link", url: link }); } catch {}
    } else {
      copy();
    }
  };

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <CardContent className="p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Link2 className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1">
            <p className="font-display font-bold text-foreground">Your Affiliate Link</p>
            <p className="text-xs text-muted-foreground">
              Share to earn — admin-defined commission credited to your Affiliate Wallet
              {memberCode && <> · Code: <span className="font-bold text-primary">{memberCode}</span></>}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Input value={link} readOnly className="text-xs bg-muted/30" />
          <Button onClick={copy} variant="outline" size="icon" className="flex-shrink-0" title="Copy">
            <Copy className="w-4 h-4" />
          </Button>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button onClick={shareWhatsApp} size="sm" className="btn-gold rounded-full flex-1">
            <MessageCircle className="w-4 h-4 mr-1" /> Share on WhatsApp
          </Button>
          <Button onClick={nativeShare} size="sm" variant="outline" className="rounded-full">
            <Share2 className="w-4 h-4 mr-1" /> Share
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default AffiliateLinkCard;
