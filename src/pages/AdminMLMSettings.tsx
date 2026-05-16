import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Settings, Save } from "lucide-react";

type MLMSetting = {
  id: string;
  setting_key: string;
  setting_value: string;
  description: string | null;
};

const AdminMLMSettings = () => {
  const [settings, setSettings] = useState<MLMSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.from("mlm_settings").select("*").order("setting_key");
      setSettings(data || []);
      setLoading(false);
    };
    fetch();
  }, []);

  const updateValue = (key: string, value: string) => {
    setSettings(prev => prev.map(s => s.setting_key === key ? { ...s, setting_value: value } : s));
  };

  const handleSave = async () => {
    setSaving(true);
    for (const s of settings) {
      await supabase.from("mlm_settings").update({ setting_value: s.setting_value, updated_at: new Date().toISOString() }).eq("id", s.id);
    }
    setSaving(false);
    toast({ title: "MLM Settings saved!" });
  };

  const labelMap: Record<string, string> = {
    direct_referral_percent: "Direct Referral Bonus (%)",
    binary_matching_percent: "Binary Matching Bonus (%)",
    binary_cap_ratio: "Binary Cap Ratio",
    repurchase_percent: "Repurchase Income (%)",
    min_withdrawal: "Minimum Withdrawal (₹)",
    tds_percent: "TDS Deduction (%)",
    admin_charge_percent: "Admin/Service Charge (%)",
    bv_4999: "BV for ₹4999 Starter Package",
    bv_9999: "BV for ₹9999 Gold Package",
    match_income: "Income per Binary Pair Match (₹)",
    daily_cap: "Daily Binary Income Cap — Global Default (₹)",
    weekly_cap: "Weekly Binary Income Cap — Global Default (₹)",
    daily_cap_Starter: "Daily Cap — Starter (₹)",
    weekly_cap_Starter: "Weekly Cap — Starter (₹)",
    daily_cap_Silver: "Daily Cap — Silver (₹)",
    weekly_cap_Silver: "Weekly Cap — Silver (₹)",
    daily_cap_Gold: "Daily Cap — Gold (₹)",
    weekly_cap_Gold: "Weekly Cap — Gold (₹)",
    daily_cap_Diamond: "Daily Cap — Diamond (₹)",
    weekly_cap_Diamond: "Weekly Cap — Diamond (₹)",
    binary_repurchase_deduct_percent: "Repurchase Deduction from Binary Income (%)",
  };

  const groupOf = (k: string): string => {
    if (k.startsWith("daily_cap") || k.startsWith("weekly_cap")) return "Income Ceilings (Daily / Weekly)";
    if (k.startsWith("bv_") || k === "match_income" || k === "binary_repurchase_deduct_percent") return "Binary Plan Values";
    if (k.endsWith("_percent") || k === "min_withdrawal" || k === "binary_cap_ratio") return "Commission & Withdrawal";
    return "Other";
  };
  const grouped = settings.reduce<Record<string, typeof settings>>((acc, s) => {
    const g = groupOf(s.setting_key);
    (acc[g] ||= []).push(s);
    return acc;
  }, {});

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <Settings className="w-6 h-6" /> MLM Plan Settings
          </h1>
          <Button onClick={handleSave} disabled={saving} className="btn-gold rounded-full">
            <Save className="w-4 h-4 mr-1" /> {saving ? "Saving..." : "Save All"}
          </Button>
        </div>

        {loading ? (
          <p className="text-center py-8 text-muted-foreground">Loading...</p>
        ) : (
          <div className="space-y-5">
            {Object.entries(grouped).map(([group, items]) => (
              <Card key={group}>
                <CardContent className="p-6 space-y-5">
                  <h2 className="font-display font-bold text-foreground border-b border-border pb-2">{group}</h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {items.map(s => (
                      <div key={s.setting_key} className="space-y-1.5">
                        <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                          {labelMap[s.setting_key] || s.setting_key}
                        </Label>
                        <Input
                          value={s.setting_value}
                          onChange={e => updateValue(s.setting_key, e.target.value)}
                          className="h-11 bg-secondary border-border rounded-xl"
                        />
                        {s.description && <p className="text-[10px] text-muted-foreground">{s.description}</p>}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminMLMSettings;
