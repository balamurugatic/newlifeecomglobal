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
    <Card className="bg-gradient-to-br from-amber-500/10 via-yellow-500/5 to-primary/5 border-amber-500/20">
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <ShoppingCart className="w-4 h-4 text-amber-600" />
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Repurchase Wallet</p>
            </div>
            <p className="text-3xl font-bold text-foreground">₹{balance.toLocaleString()}</p>
            <p className="text-[11px] text-muted-foreground mt-1">
              Total credited so far: ₹{totalCredited.toLocaleString()} • Use only at shop checkout
            </p>
          </div>
          <Link to="/dashboard/repurchase-wallet">
            <Button size="sm" variant="outline" className="rounded-full">
              View History <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};

export default RepurchaseWalletCard;
