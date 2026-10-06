import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";
import {
  Sliders, Wallet, Network, ShoppingBag, UserPlus, Coins,
  TrendingUp, ShieldCheck, BarChart3, Save, RotateCcw, ExternalLink, Loader2,
} from "lucide-react";

/** Generic key/value settings registry persisted to mlm_settings table. */
type KV = Record<string, string>;

const DEFAULTS: KV = {
  // Withdrawal
  wd_min_amount: "1000",
  wd_max_amount: "100000",
  wd_days: "Mon,Tue,Wed,Thu,Fri",
  wd_window_start: "10:00",
  wd_window_end: "18:00",
  wd_admin_charge_percent: "5",
  wd_tds_percent: "5",
  wd_processing_charge: "0",
  wd_auto_payout: "true",
  // Binary
  bin_matching_pv: "1",
  bin_pair_amount: "500",
  first_pair_ratio: "2:1",
  subsequent_pair_ratio: "1:1",
  rising_star_amount: "200",
  shining_star_amount: "400",
  star_bonus_start_date: "2026-10-05",
  star_admin_percent: "8",
  star_tds_percent: "2",
  weekly_closing_time: "23:59",
  bin_flush_type: "carry_weaker",
  bin_capping_type: "daily",
  bin_ceiling_pairs: "20",
  bin_carry_forward: "true",
  bin_pair_release: "instant",
  // Repurchase
  rep_deduction_enabled: "true",
  rep_percent: "10",
  rep_wallet_enabled: "true",
  rep_monthly_condition: "500",
  rep_auto_deduct_payout: "true",
  rep_eligible_category: "Health Care",
  // E-commerce
  ec_delivery_charge: "60",
  ec_gst_percent: "18",
  ec_offer_enabled: "false",
  ec_cashback_percent: "2",
  ec_coupon_enabled: "true",
  // Registration
  reg_auto_id: "true",
  reg_custom_username: "false",
  reg_sponsor_validation: "true",
  reg_otp_verification: "true",
  reg_welcome_email: "true",
  reg_welcome_whatsapp: "true",
  reg_idcard_auto: "true",
  reg_invoice_auto: "true",
  // Wallets
  w_main_enabled: "true",
  w_repurchase_enabled: "true",
  w_cashback_enabled: "true",
  w_reward_enabled: "false",
  w_fund_transfer_enabled: "true",
  // Income types
  inc_direct: "true",
  inc_level: "true",
  inc_royalty: "false",
  inc_reward: "false",
  inc_leadership: "false",
  inc_salary: "false",
  // Security
  sec_subadmin_enabled: "false",
  sec_activity_logs: "true",
  sec_login_otp: "false",
  sec_strong_password: "true",
};

const AdminControlPanel = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [kv, setKv] = useState<KV>({ ...DEFAULTS });
  const [baseline, setBaseline] = useState<KV>({ ...DEFAULTS });
  const [confirmReset, setConfirmReset] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("mlm_settings").select("setting_key, setting_value");
      const next = { ...DEFAULTS };
      (data || []).forEach((r: any) => { next[r.setting_key] = r.setting_value; });
      setKv(next);
      setBaseline(next);
      setLoading(false);
    })();
  }, []);

  const isDirty = useMemo(
    () => Object.keys({ ...kv, ...baseline }).some(k => (kv[k] ?? "") !== (baseline[k] ?? "")),
    [kv, baseline]
  );

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = "You have unsaved changes. Do you really want to leave?";
      return e.returnValue;
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const set = (k: string, v: string | boolean) =>
    setKv(prev => ({ ...prev, [k]: typeof v === "boolean" ? String(v) : v }));

  const bool = (k: string) => kv[k] === "true";

  const saveAll = async () => {
    if (savingRef.current || !isDirty) return;
    savingRef.current = true;
    setSaving(true);
    const rows = Object.entries(kv).map(([setting_key, setting_value]) => ({ setting_key, setting_value }));
    const { error } = await supabase.from("mlm_settings").upsert(rows, { onConflict: "setting_key" });
    setSaving(false);
    savingRef.current = false;
    if (error) {
      toast({ title: "Save failed", description: error.message || "Please try again.", variant: "destructive" });
    } else {
      setBaseline({ ...kv });
      toast({ title: "Withdrawal settings saved successfully." });
    }
  };

  const doReset = () => {
    setKv({ ...baseline });
    setConfirmReset(false);
    toast({ title: "Unsaved changes discarded" });
  };


  const Field = ({ k, label, type = "text", placeholder }: { k: string; label: string; type?: string; placeholder?: string }) => (
    <div className="space-y-1.5">
      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</Label>
      <Input
        type={type}
        value={kv[k] ?? ""}
        placeholder={placeholder}
        onChange={(e) => set(k, e.target.value)}
        className="h-11 bg-secondary border-border rounded-xl"
      />
    </div>
  );

  const Toggle = ({ k, label, hint }: { k: string; label: string; hint?: string }) => (
    <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-secondary/50">
      <div>
        <p className="text-sm font-semibold text-foreground">{label}</p>
        {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      </div>
      <Switch checked={bool(k)} onCheckedChange={(v) => set(k, v)} />
    </div>
  );

  const SelectField = ({ k, label, options }: { k: string; label: string; options: { value: string; label: string }[] }) => (
    <div className="space-y-1.5">
      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</Label>
      <Select value={kv[k]} onValueChange={(v) => set(k, v)}>
        <SelectTrigger className="h-11 bg-secondary border-border rounded-xl"><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  const tabs = [
    { v: "withdrawal", label: "Withdrawal", icon: Wallet },
    { v: "binary", label: "Binary", icon: Network },
    { v: "repurchase", label: "Repurchase", icon: TrendingUp },
    { v: "ecommerce", label: "E-Commerce", icon: ShoppingBag },
    { v: "registration", label: "Registration", icon: UserPlus },
    { v: "wallets", label: "Wallets", icon: Coins },
    { v: "income", label: "Income", icon: TrendingUp },
    { v: "security", label: "Security", icon: ShieldCheck },
    { v: "reports", label: "Reports", icon: BarChart3 },
  ];

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-5">
        {/* Header */}
        <div className="rounded-2xl p-5 md:p-6 bg-gradient-to-r from-primary/15 via-purple-500/10 to-primary/5 border border-border backdrop-blur-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground flex items-center gap-2">
                <Sliders className="w-6 h-6 text-primary" /> Admin Control Panel
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                NEWLIFE • Full control over withdrawal, binary, repurchase, e-commerce, registration, wallets, income, security & reports.
              </p>
            </div>
            <div className="hidden md:flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setConfirmReset(true)}
                disabled={!isDirty || saving}
                className="rounded-full border-border text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="w-4 h-4 mr-1" /> Reset
              </Button>
              <Button onClick={saveAll} disabled={saving || loading || !isDirty} className="btn-gold rounded-full">
                {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Save className="w-4 h-4 mr-1" />}
                {saving ? "Saving..." : "Save All"}
              </Button>
            </div>
          </div>
        </div>

        {loading ? (
          <p className="text-center py-12 text-muted-foreground">Loading control panel…</p>
        ) : (
          <Tabs defaultValue="withdrawal" className="space-y-4">
            <div className="overflow-x-auto -mx-1 px-1">
              <TabsList className="inline-flex w-max bg-secondary border border-border rounded-xl p-1">
                {tabs.map(t => (
                  <TabsTrigger key={t.v} value={t.v} className="rounded-lg gap-1.5 whitespace-nowrap">
                    <t.icon className="w-3.5 h-3.5" /> {t.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            {/* 1. Withdrawal */}
            <TabsContent value="withdrawal">
              <Card><CardContent className="p-5 md:p-6 space-y-5">
                <h2 className="font-display font-bold text-foreground border-b border-border pb-2">Withdrawal Settings</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field k="wd_min_amount" label="Minimum Withdrawal (₹)" type="number" />
                  <Field k="wd_max_amount" label="Maximum Withdrawal (₹)" type="number" />
                  <Field k="wd_days" label="Withdrawal Days (comma separated)" placeholder="Mon,Tue,Wed" />
                  <div className="grid grid-cols-2 gap-3">
                    <Field k="wd_window_start" label="Window Start" type="time" />
                    <Field k="wd_window_end" label="Window End" type="time" />
                  </div>
                  <Field k="wd_admin_charge_percent" label="Admin Charge (%)" type="number" />
                  <Field k="wd_tds_percent" label="TDS (%)" type="number" />
                  <Field k="wd_processing_charge" label="Processing Charge (₹)" type="number" />
                </div>
                <Toggle k="wd_auto_payout" label="Auto Payout" hint="Process eligible payouts automatically every cycle." />
              </CardContent></Card>
            </TabsContent>

            {/* 2. Binary */}
            <TabsContent value="binary">
              <Card><CardContent className="p-5 md:p-6 space-y-5">
                <h2 className="font-display font-bold text-foreground border-b border-border pb-2">Binary Income Settings</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field k="bin_matching_pv" label="Matching PV (pair ratio)" type="number" />
                  <Field k="bin_pair_amount" label="Pair Match Amount (₹)" type="number" />
                  <Field k="first_pair_ratio" label="First Pair Matching Ratio (e.g. 2:1)" />
                  <Field k="subsequent_pair_ratio" label="Subsequent Pair Matching Ratio (e.g. 1:1)" />
                  <Field k="rising_star_amount" label="Rising Star Bonus (₹)" type="number" />
                  <Field k="shining_star_amount" label="Shining Star Bonus (₹)" type="number" />
                  <Field k="star_bonus_start_date" label="Star Bonus Eligible From (join date)" type="date" />
                  <Field k="star_admin_percent" label="Star Bonus Admin Charge (%)" type="number" />
                  <Field k="star_tds_percent" label="Star Bonus TDS (%)" type="number" />
                  <Field k="weekly_closing_time" label="Saturday Weekly Closing Time (IST, HH:MM)" />
                  <SelectField k="bin_flush_type" label="Flush Out Type" options={[
                    { value: "carry_weaker", label: "Carry Weaker Leg" },
                    { value: "flush_daily", label: "Flush Daily" },
                    { value: "flush_weekly", label: "Flush Weekly" },
                  ]} />
                  <SelectField k="bin_capping_type" label="Binary Capping Type" options={[
                    { value: "daily", label: "Daily" },
                    { value: "weekly", label: "Weekly" },
                    { value: "monthly", label: "Monthly" },
                  ]} />
                  <Field k="bin_ceiling_pairs" label="Ceiling Pair Limit" type="number" />
                  <SelectField k="bin_pair_release" label="Pair Release" options={[
                    { value: "instant", label: "Instant" },
                    { value: "eod", label: "End of Day" },
                    { value: "weekly", label: "Weekly Batch" },
                  ]} />
                </div>
                <Toggle k="bin_carry_forward" label="Carry Forward BV" hint="Unused weaker-leg BV rolls to next cycle." />
                <p className="text-[11px] text-muted-foreground">
                  Per-rank daily/weekly ceilings can be edited in <Link to="/admin/mlm/commission" className="text-primary underline">Commission Settings</Link>.
                </p>
              </CardContent></Card>
            </TabsContent>

            {/* 3. Repurchase */}
            <TabsContent value="repurchase">
              <Card><CardContent className="p-5 md:p-6 space-y-5">
                <h2 className="font-display font-bold text-foreground border-b border-border pb-2">Repurchase Settings</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field k="rep_percent" label="Repurchase Income (%)" type="number" />
                  <Field k="rep_monthly_condition" label="Monthly Repurchase BV Condition" type="number" />
                  <Field k="rep_eligible_category" label="Eligible Product Category" />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Toggle k="rep_deduction_enabled" label="Repurchase Deduction" />
                  <Toggle k="rep_wallet_enabled" label="Repurchase Wallet" />
                  <Toggle k="rep_auto_deduct_payout" label="Auto Deduct During Payout" />
                </div>
              </CardContent></Card>
            </TabsContent>

            {/* 4. E-commerce */}
            <TabsContent value="ecommerce">
              <Card><CardContent className="p-5 md:p-6 space-y-5">
                <h2 className="font-display font-bold text-foreground border-b border-border pb-2">E-Commerce Settings</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field k="ec_delivery_charge" label="Delivery Charge (₹)" type="number" />
                  <Field k="ec_gst_percent" label="Default GST (%)" type="number" />
                  <Field k="ec_cashback_percent" label="Cashback (%)" type="number" />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Toggle k="ec_offer_enabled" label="Product Offers" />
                  <Toggle k="ec_coupon_enabled" label="Coupons" />
                </div>
              </CardContent></Card>
            </TabsContent>

            {/* 5. Registration */}
            <TabsContent value="registration">
              <Card><CardContent className="p-5 md:p-6 space-y-5">
                <h2 className="font-display font-bold text-foreground border-b border-border pb-2">User Registration Settings</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Toggle k="reg_auto_id" label="Auto ID Generation" />
                  <Toggle k="reg_custom_username" label="Allow Custom Username" />
                  <Toggle k="reg_sponsor_validation" label="Sponsor ID Validation" />
                  <Toggle k="reg_otp_verification" label="OTP Verification (Email)" />
                  <Toggle k="reg_welcome_email" label="Welcome Email" />
                  <Toggle k="reg_welcome_whatsapp" label="Welcome WhatsApp" />
                  <Toggle k="reg_idcard_auto" label="Auto Generate ID Card" />
                  <Toggle k="reg_invoice_auto" label="Auto Generate GST Invoice" />
                </div>
              </CardContent></Card>
            </TabsContent>

            {/* 6. Wallets */}
            <TabsContent value="wallets">
              <Card><CardContent className="p-5 md:p-6 space-y-5">
                <h2 className="font-display font-bold text-foreground border-b border-border pb-2">Wallet Settings</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Toggle k="w_main_enabled" label="Main Wallet" />
                  <Toggle k="w_repurchase_enabled" label="Repurchase Wallet" />
                  <Toggle k="w_cashback_enabled" label="Cashback Wallet" />
                  <Toggle k="w_reward_enabled" label="Reward Wallet" />
                  <Toggle k="w_fund_transfer_enabled" label="Fund Transfer (User-to-User)" />
                </div>
              </CardContent></Card>
            </TabsContent>

            {/* 7. Income */}
            <TabsContent value="income">
              <Card><CardContent className="p-5 md:p-6 space-y-5">
                <h2 className="font-display font-bold text-foreground border-b border-border pb-2">Income Settings</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Toggle k="inc_direct" label="Direct Income" />
                  <Toggle k="inc_level" label="Level Income" />
                  <Toggle k="inc_royalty" label="Royalty Income" />
                  <Toggle k="inc_reward" label="Reward Income" />
                  <Toggle k="inc_leadership" label="Leadership Bonus" />
                  <Toggle k="inc_salary" label="Salary Income" />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Percent values and per-rank caps live in <Link to="/admin/mlm/commission" className="text-primary underline">Commission Settings</Link>.
                </p>
              </CardContent></Card>
            </TabsContent>

            {/* 8. Security */}
            <TabsContent value="security">
              <Card><CardContent className="p-5 md:p-6 space-y-5">
                <h2 className="font-display font-bold text-foreground border-b border-border pb-2">Security & Access</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Toggle k="sec_subadmin_enabled" label="Sub-Admin Roles" hint="Allow staff/sub-admin role assignment." />
                  <Toggle k="sec_activity_logs" label="Activity Logs" />
                  <Toggle k="sec_login_otp" label="Login OTP (2FA)" />
                  <Toggle k="sec_strong_password" label="Enforce Strong Password" />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Manage admin & staff roles in <Link to="/admin/users" className="text-primary underline">User Management</Link>.
                </p>
              </CardContent></Card>
            </TabsContent>

            {/* 9. Reports */}
            <TabsContent value="reports">
              <Card><CardContent className="p-5 md:p-6 space-y-4">
                <h2 className="font-display font-bold text-foreground border-b border-border pb-2">Reports Center</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[
                    { to: "/admin/payouts", label: "Payout Reports" },
                    { to: "/admin/users", label: "Joining Reports" },
                    { to: "/admin/repurchase-wallet", label: "Repurchase Reports" },
                    { to: "/admin/reports", label: "GST / Tax Reports" },
                    { to: "/admin/payout-management", label: "Withdrawal Reports" },
                    { to: "/admin/orders", label: "Order Reports" },
                  ].map(r => (
                    <Link key={r.to} to={r.to}
                      className="flex items-center justify-between p-4 rounded-xl border border-border bg-secondary/50 hover:bg-secondary transition">
                      <span className="text-sm font-semibold text-foreground">{r.label}</span>
                      <ExternalLink className="w-4 h-4 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              </CardContent></Card>
            </TabsContent>
          </Tabs>
        )}

        {/* Spacer for mobile sticky footer */}
        <div className="h-20 md:hidden" />
      </div>

      {/* Sticky mobile action footer */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur p-3 flex gap-2">
        <Button
          variant="outline"
          onClick={() => setConfirmReset(true)}
          disabled={!isDirty || saving}
          className="flex-1 rounded-full"
        >
          <RotateCcw className="w-4 h-4 mr-1" /> Reset
        </Button>
        <Button onClick={saveAll} disabled={saving || loading || !isDirty} className="btn-gold rounded-full flex-1">
          {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Save className="w-4 h-4 mr-1" />}
          {saving ? "Saving..." : "Save All"}
        </Button>
      </div>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to reset all withdrawal settings?</AlertDialogTitle>
            <AlertDialogDescription>
              This will discard all unsaved changes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={doReset} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
};

export default AdminControlPanel;
