import UserDashboardLayout from "@/components/user/UserDashboardLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { IndianRupee, TrendingUp, Gift, RefreshCw } from "lucide-react";

type Income = {
  id: string;
  type: string;
  amount: number;
  description: string | null;
  status: string;
  created_at: string;
};

const typeLabels: Record<string, { label: string; icon: any; color: string }> = {
  direct_referral: { label: "Direct Referral Bonus", icon: Gift, color: "text-green-600" },
  binary_matching: { label: "Binary Matching Bonus", icon: TrendingUp, color: "text-blue-600" },
  repurchase: { label: "Repurchase Income", icon: RefreshCw, color: "text-purple-600" },
};

const UserIncome = () => {
  const { user } = useAuth();
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data } = await supabase
        .from("mlm_income")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setIncomes(data || []);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const totalByType = (type: string) => incomes.filter(i => i.type === type).reduce((s, i) => s + Number(i.amount), 0);
  const totalIncome = incomes.reduce((s, i) => s + Number(i.amount), 0);

  return (
    <UserDashboardLayout>
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
          <IndianRupee className="w-6 h-6" /> My Income
        </h1>

        <div className="grid sm:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-primary">₹{totalIncome}</p>
              <p className="text-xs text-muted-foreground">Total Income</p>
            </CardContent>
          </Card>
          {Object.entries(typeLabels).map(([key, { label }]) => (
            <Card key={key}>
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-foreground">₹{totalByType(key)}</p>
                <p className="text-[10px] text-muted-foreground">{label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardContent className="p-4">
            {loading ? (
              <p className="text-center py-8 text-muted-foreground">Loading...</p>
            ) : incomes.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">No income transactions yet. Start building your network!</p>
            ) : (
              <div className="space-y-2">
                {incomes.map(income => {
                  const typeInfo = typeLabels[income.type] || { label: income.type, icon: IndianRupee, color: "text-foreground" };
                  return (
                    <div key={income.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <typeInfo.icon className={`w-4 h-4 ${typeInfo.color}`} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{typeInfo.label}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {income.description || ""} • {new Date(income.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-primary">+₹{income.amount}</p>
                        <Badge variant="secondary" className="text-[10px]">{income.status}</Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </UserDashboardLayout>
  );
};

export default UserIncome;
