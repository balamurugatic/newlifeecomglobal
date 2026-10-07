import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { ShoppingCart, ArrowRight } from "lucide-react";

const RepurchaseWalletCard = () => {
  const { user } = useAuth();
  const [balance, setBalance] = useState(0);
  const [totalCredited, setTotalCredited] = useState(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      await supabase.rpc("ensure_repurchase_wallet", { p_user_id: user.id });
      const { data } = await supabase
        .from("repurchase_wallets")
        .select("balance,total_credited")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        setBalance(Number(data.balance));
        setTotalCredited(Number(data.total_credited));
      }
    })();
  }, [user]);

  return (
    <Card className="member-wallet rounded-lg">
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <ShoppingCart className="w-4 h-4 text-primary" />
              <p className="text-xs font-semibold text-primary uppercase tracking-wider">Repurchase Wallet</p>
            </div>
            <p className="font-display text-4xl sm:text-5xl font-bold text-foreground">₹{balance.toLocaleString()}</p>
            <p className="text-[11px] text-muted-foreground mt-1">
              Total credited: ₹{totalCredited.toLocaleString()}
            </p>
          </div>
          <Link to="/dashboard/repurchase-wallet">
            <Button size="sm" variant="outline" className="wallet-history rounded-lg">
              View History <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};

export default RepurchaseWalletCard;
