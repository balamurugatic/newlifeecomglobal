import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, User, Phone, Mail, MapPin, Building2, CreditCard, Users as UsersIcon,
  Shield, FileText, Clock, Power, KeyRound, Trash2, ShieldCheck, ShieldX, Download,
  MessageCircle, Send, RefreshCw, IndianRupee, Copy, Eye, Pencil, Save, Undo2,
  TrendingUp, ShoppingCart, Network,
} from "lucide-react";
import { generatePayoutPdfForUser } from "@/lib/payoutReport";
import { DEFAULT_WELCOME_MESSAGE, whatsappLinkFor, credentialWhatsappLinkFor } from "@/lib/memberNotifications";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { businessWeekBounds } from "@/lib/weeklyVoucher";

const Section = ({ title, icon: Icon, children }: any) => (
  <Card>
    <CardHeader className="pb-3">
      <CardTitle className="text-base flex items-center gap-2">
        <Icon className="w-4 h-4 text-primary" /> {title}
      </CardTitle>
    </CardHeader>
    <CardContent className="space-y-2 text-sm">{children}</CardContent>
  </Card>
);

const Row = ({ label, value }: { label: string; value: any }) => (
  <div className="grid grid-cols-3 gap-2">
    <span className="text-muted-foreground">{label}</span>
    <span className="col-span-2 text-foreground break-words">{value || "—"}</span>
  </div>
);

const AdminUserDetail = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>({});
  const [revealedPw, setRevealedPw] = useState<string | null>(null);
  const [activationLinks, setActivationLinks] = useState<{ welcome: string | null; credentials: string | null } | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState<any>({});
  const [saving, setSaving] = useState(false);

  const openEdit = () => {
    setEdit({
      full_name: data.profile?.full_name || "",
      mobile: data.profile?.mobile || "",
      address: data.profile?.address || "",
      date_of_birth: data.profile?.date_of_birth || "",
      join_package: data.member?.join_package || "",
      rank: data.member?.rank || "",
      position: data.member?.position || "",
      status: data.member?.status || "active",
      member_code: data.member?.member_code || "",
      bank_account_holder: data.bank?.account_holder_name || "",
      bank_name: data.bank?.bank_name || "",
      bank_account_number: data.bank?.account_number || "",
      bank_ifsc: data.bank?.ifsc_code || "",
      bank_upi: data.bank?.upi_id || "",
      bank_status: data.bank?.status || "pending",
      kyc_pan: data.kyc?.pan_number || "",
      kyc_aadhaar: data.kyc?.aadhaar_number || "",
      kyc_status: data.kyc?.status || "pending",
    });
    setEditOpen(true);
  };

  const saveEdit = async () => {
    if (!userId) return;
    setSaving(true);
    const becameActive = edit.status === "active" && data.member?.status !== "active";
    try {
      const profileUpd: any = {
        full_name: edit.full_name, mobile: edit.mobile,
        address: edit.address, date_of_birth: edit.date_of_birth || null,
      };
      const memberUpd: any = {
        join_package: edit.join_package || null, rank: edit.rank || "Starter",
        position: edit.position || null, status: edit.status || "active",
        member_code: edit.member_code || null,
      };
      const bankUpd: any = {
        account_holder_name: edit.bank_account_holder, bank_name: edit.bank_name,
        account_number: edit.bank_account_number, ifsc_code: edit.bank_ifsc,
        upi_id: edit.bank_upi || null, status: edit.bank_status,
      };
      const kycUpd: any = {
        pan_number: edit.kyc_pan || null, aadhaar_number: edit.kyc_aadhaar || null,
        status: edit.kyc_status,
      };

      const ops: any[] = [
        supabase.from("profiles").update(profileUpd).eq("user_id", userId),
        supabase.from("mlm_members").update(memberUpd).eq("user_id", userId),
      ];
      if (data.bank) ops.push(supabase.from("user_bank_details").update(bankUpd).eq("user_id", userId));
      else if (edit.bank_account_number) ops.push(supabase.from("user_bank_details").insert({ user_id: userId, ...bankUpd }));
      if (data.kyc) ops.push(supabase.from("user_kyc").update(kycUpd).eq("user_id", userId));
      else if (edit.kyc_pan || edit.kyc_aadhaar) ops.push(supabase.from("user_kyc").insert({ user_id: userId, ...kycUpd }));

      const results = await Promise.all(ops);
      const firstErr = results.find((r: any) => r?.error);
      if (firstErr?.error) throw firstErr.error;
      await logAction("admin_edit_user", { fields: Object.keys(edit) });
      let toastTitle = "Saved";
      if (becameActive) {
        const { data: welcome, error: welcomeError } = await supabase.functions.invoke(
          "send-welcome-email",
          { body: { user_id: userId } },
        );
        if (welcome?.wa_link || welcome?.credentials_wa_link) {
          setActivationLinks({ welcome: welcome.wa_link || null, credentials: welcome.credentials_wa_link || null });
        }
        toastTitle = welcomeError || welcome?.success === false
          ? "Member activated, but a notification was not sent"
          : "Member activated; password unchanged and welcome notification prepared";
      }
      toast({ title: toastTitle });
      setEditOpen(false);
      fetchAll();
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const fetchAll = async () => {
    if (!userId) return;
    setLoading(true);
    const [
      { data: profile }, { data: member }, { data: kyc }, { data: bank },
      { data: nominee }, { data: logs }, { data: actLogs }, { data: roles },
      { data: wallet }, { data: incomes }, { data: settingsRows },
      { data: packagesList }, { count: ordersCount, data: ordersAgg },
      { count: pkgPurchaseCount },
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("mlm_members").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("user_kyc").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("user_bank_details").select("*").eq("user_id", userId).maybeSingle(),
      Promise.resolve({ data: null as any }),
      supabase.from("user_login_logs").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
      supabase.from("admin_activity_logs").select("*").eq("target_user_id", userId).order("created_at", { ascending: false }).limit(20),
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("wallets").select("balance, total_earned, total_withdrawn").eq("user_id", userId).maybeSingle(),
      supabase.from("mlm_income").select("type, amount, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(500),
      supabase.from("mlm_settings").select("setting_key, setting_value"),
      supabase.from("mlm_packages").select("id, name, amount, pv, active").order("amount"),
      supabase.from("orders").select("total", { count: "exact" }).eq("user_id", userId).eq("payment_status", "paid"),
      supabase.from("mlm_package_purchases").select("id", { count: "exact", head: true }).eq("user_id", userId),
    ]);

    let sponsorProfile: any = null;
    let sponsorMember: any = null;
    if (member?.sponsor_id) {
      const { data: sm } = await supabase.from("mlm_members").select("*").eq("id", member.sponsor_id).maybeSingle();
      sponsorMember = sm;
      if (sm?.user_id) {
        const { data: sp } = await supabase.from("profiles").select("full_name, mobile").eq("user_id", sm.user_id).maybeSingle();
        sponsorProfile = sp;
      }
    }

    // Package the member joined with: PV and amount from the E-PIN used, name from Package Master.
    const jp = String(member?.join_package || "");
    const [{ data: usedPin }, { data: pkgRow }] = await Promise.all([
      supabase.from("epins").select("pin_code, package_type, package_amount, package_pv, used_at")
        .eq("used_by_user", userId).eq("status", "used").order("used_at", { ascending: false }).limit(1).maybeSingle(),
      /^[0-9a-f-]{36}$/i.test(jp)
        ? supabase.from("packages").select("name, total_pv, invoice_amount, total_dp").eq("id", jp).maybeSingle()
        : Promise.resolve({ data: null as any }),
    ]);
    const pkgInfo = {
      name: pkgRow?.name || usedPin?.package_type || (/^[0-9a-f-]{36}$/i.test(jp) ? "" : jp),
      pv: Number(usedPin?.package_pv || pkgRow?.total_pv || 0),
      amount: Number(usedPin?.package_amount || pkgRow?.invoice_amount || pkgRow?.total_dp || 0),
      purchasedAt: usedPin?.used_at || null,
      pin: usedPin?.pin_code || "",
    };

    // Downline counts (left/right)
    let leftCount = 0, rightCount = 0;
    if (member?.id) {
      const { data: tree } = await supabase.rpc("get_sponsor_tree_preview", { p_sponsor_member_id: member.id });
      const t: any = tree || {};
      leftCount = Number(t.left_count || 0);
      rightCount = Number(t.right_count || 0);
    }

    const ordersTotal = (ordersAgg || []).reduce((s: number, o: any) => s + Number(o.total || 0), 0);

    const settings: Record<string, string> = {};
    (settingsRows || []).forEach((r: any) => { settings[r.setting_key] = r.setting_value; });

    setData({
      profile, member, kyc, bank, nominee,
      logs: logs || [], actLogs: actLogs || [], roles: roles || [],
      sponsorProfile, sponsorMember, wallet, incomes: incomes || [], settings,
      packagesList: (packagesList || []) as any[],
      ordersCount: ordersCount || 0, ordersTotal,
      pkgPurchaseCount: pkgPurchaseCount || 0,
      pkgInfo,
      leftCount, rightCount,
    });
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, [userId]);

  const logAction = async (action: string, details: any = {}) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !userId) return;
    await supabase.from("admin_activity_logs").insert({
      admin_id: user.id, target_user_id: userId, action, details,
    });
  };

  const toggleSuspend = async () => {
    const isSuspended = !!data.profile?.suspended_at;
    await supabase.from("profiles")
      .update({ suspended_at: isSuspended ? null : new Date().toISOString() })
      .eq("user_id", userId);
    await logAction(isSuspended ? "unsuspend_user" : "suspend_user");
    toast({ title: isSuspended ? "User reactivated" : "User suspended" });
    fetchAll();
  };

  const softDelete = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("profiles")
      .update({ deleted_at: new Date().toISOString(), deleted_by: user?.id })
      .eq("user_id", userId);
    await logAction("soft_delete_user");
    toast({ title: "User moved to Trash (records preserved)" });
    fetchAll();
  };

  const restoreUser = async () => {
    await supabase.from("profiles")
      .update({ deleted_at: null, deleted_by: null })
      .eq("user_id", userId);
    await logAction("restore_user");
    toast({ title: "User restored" });
    fetchAll();
  };

  const setKycStatus = async (status: "approved" | "rejected") => {
    await supabase.from("user_kyc").update({ status }).eq("user_id", userId);
    await logAction(`kyc_${status}`);
    toast({ title: `KYC ${status}` });
    fetchAll();
  };

  const resetPassword = async () => {
    const { error } = await supabase.functions.invoke("admin-reset-password", { body: { user_id: userId } });
    if (error) return toast({ title: "Error", description: error.message, variant: "destructive" });
    toast({ title: "Password reset email sent" });
  };

  const resetAndReveal = async () => {
    const { data: r, error } = await supabase.functions.invoke("admin-reset-password", {
      body: { user_id: userId, generate_and_reveal: true },
    });
    if (error || !r?.password) return toast({ title: "Error", description: error?.message || "Failed", variant: "destructive" });
    setRevealedPw(r.password);
  };

  const resendWelcomeEmail = async () => {
    const { data: result, error } = await supabase.functions.invoke("send-welcome-email", {
      body: { user_id: userId },
    });
    if (error || result?.success === false) {
      return toast({
        title: "Welcome email not sent",
        description: error?.message || result?.error || "The member must be active before the welcome email can be sent.",
        variant: "destructive",
      });
    }
    await logAction("resend_welcome_email");
    toast({ title: "Welcome email re-sent" });
  };

  const regenerateDocs = async () => {
    const pkg = data.member?.join_package || "Starter";
    const amt = pkg === "Gold" || pkg === "9999" ? 9999 : 4999;
    const r = await Promise.allSettled([
      supabase.functions.invoke("generate-user-document", { body: { user_id: userId, document_type: "welcome_letter" } }),
      supabase.functions.invoke("generate-user-document", { body: { user_id: userId, document_type: "gst_invoice", package_name: pkg, amount: amt } }),
    ]);
    await logAction("regenerate_documents", { statuses: r.map(x => x.status) });
    toast({ title: "Documents regenerated" });
    fetchAll();
  };

  const openWhatsApp = () => {
    const mobile = (data.profile?.mobile || "").replace(/\D/g, "");
    if (!mobile) return toast({ title: "No mobile on file", variant: "destructive" });
    const link = whatsappLinkFor(DEFAULT_WELCOME_MESSAGE, {
      mobile,
      memberName: data.profile.full_name,
      memberCode: data.member?.member_code || "Pending",
      email: data.profile?.email,
      sponsorId: data.sponsorMember?.member_code,
      registrationDate: String(data.member?.created_at || "").slice(0, 10),
      status: data.member?.status,
    });
    window.open(link, "_blank", "noopener");
  };

  if (loading) return <AdminLayout><div className="p-12 text-center text-muted-foreground">Loading...</div></AdminLayout>;
  if (!data.profile) return <AdminLayout><div className="p-12 text-center text-muted-foreground">User not found.</div></AdminLayout>;

  const p = data.profile, m = data.member, k = data.kyc, b = data.bank, n = data.nominee;
  const isSuspended = !!p.suspended_at;
  const isDeleted = !!p.deleted_at;
  const activePackages = (data.packagesList || []).filter((x: any) => x.active);

  return (
    <AdminLayout>
      <div className="p-6 space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/admin/users")}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-3">
              {p.photo_url ? (
                <img src={p.photo_url} alt="" className="w-14 h-14 rounded-full object-cover" />
              ) : (
                <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-primary font-bold text-lg">{p.full_name?.charAt(0)?.toUpperCase() || "U"}</span>
                </div>
              )}
              <div>
                <h1 className="font-display text-xl font-bold text-foreground">{p.full_name}</h1>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-xs font-mono text-muted-foreground">{m?.member_code || "—"}</span>
                  {isDeleted && <Badge variant="destructive">Deleted</Badge>}
                  <Badge variant={isSuspended ? "destructive" : (m?.status === "active" ? "default" : "secondary")}>
                    {isSuspended ? "suspended" : (m?.status || "inactive")}
                  </Badge>
                  {data.roles.map((r: any) => (
                    <Badge key={r.role} variant="outline">{r.role}</Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {k?.status === "pending" && (
              <>
                <Button size="sm" variant="default" onClick={() => setKycStatus("approved")}>
                  <ShieldCheck className="w-4 h-4 mr-1" /> Approve KYC
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setKycStatus("rejected")}>
                  <ShieldX className="w-4 h-4 mr-1" /> Reject KYC
                </Button>
              </>
            )}
            <Button size="sm" variant="outline" onClick={async () => {
              try { await generatePayoutPdfForUser(userId!); toast({ title: "PDF downloaded" }); }
              catch (e: any) { toast({ title: "PDF error", description: e.message, variant: "destructive" }); }
            }}>
              <Download className="w-4 h-4 mr-1" /> Payout PDF
            </Button>
            <Button size="sm" variant="outline" onClick={regenerateDocs}>
              <RefreshCw className="w-4 h-4 mr-1" /> Regen Docs
            </Button>
            <Button size="sm" variant="outline" onClick={resendWelcomeEmail}>
              <Send className="w-4 h-4 mr-1" /> Resend Email
            </Button>
            <Button size="sm" variant="outline" onClick={openWhatsApp}>
              <MessageCircle className="w-4 h-4 mr-1" /> WhatsApp
            </Button>
            <Button size="sm" variant="default" onClick={openEdit}>
              <Pencil className="w-4 h-4 mr-1" /> Edit Details
            </Button>
            <Button size="sm" variant="outline" onClick={resetPassword}>
              <KeyRound className="w-4 h-4 mr-1" /> Reset (Email Link)
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Eye className="w-4 h-4 mr-1" /> Requested Password Reset
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Generate a temporary password?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Only continue if the member requested a password reset. The current password cannot be retrieved. A new temporary password will be shown once, the old password will stop working, and the member must change it at next login. This access is recorded in the admin audit log.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={resetAndReveal}>View Temporary Password</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Button size="sm" variant={isSuspended ? "default" : "outline"} onClick={toggleSuspend}>
              <Power className="w-4 h-4 mr-1" /> {isSuspended ? "Reactivate" : "Suspend"}
            </Button>
            {isDeleted ? (
              <Button size="sm" variant="default" onClick={restoreUser}>
                <Undo2 className="w-4 h-4 mr-1" /> Restore User
              </Button>
            ) : (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" variant="destructive">
                    <Trash2 className="w-4 h-4 mr-1" /> Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure you want to delete this user?</AlertDialogTitle>
                    <AlertDialogDescription>
                      <strong>{p.full_name}</strong> will be marked as Deleted but remain visible everywhere. Genealogy, financial records, payouts, and orders are preserved. You can restore them later.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={softDelete}>Mark as Deleted</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>

        {/* Sections */}
        <div className="grid md:grid-cols-2 gap-4">
          <Section title="Basic Information" icon={User}>
            <Row label="Profile ID" value={m?.member_code} />
            <Row label="Full Name" value={p.full_name} />
            <Row label="Mobile" value={p.mobile} />
            <Row label="Status" value={isSuspended ? "Suspended" : m?.status} />
            <Row label="Registration Status" value={m?.registration_status} />
            <Row label="Package" value={data.pkgInfo?.name} />
            <Row label="Package PV" value={data.pkgInfo?.pv ? `${data.pkgInfo.pv} PV` : "—"} />
            <Row label="Package Amount" value={data.pkgInfo?.amount ? `₹${data.pkgInfo.amount.toLocaleString("en-IN")}` : "—"} />
            <Row label="Purchased On" value={data.pkgInfo?.purchasedAt ? new Date(data.pkgInfo.purchasedAt).toLocaleDateString("en-IN") : "—"} />
            <Row label="E-PIN Used" value={data.pkgInfo?.pin} />
            <Row label="Rank" value={m?.rank} />
          </Section>

          <Section title="Personal Information" icon={User}>
            <Row label="Date of Birth" value={p.date_of_birth} />
            <Row label="Address" value={p.address} />
            <Row label="Last Login IP" value={p.last_login_ip} />
            <Row label="Created" value={new Date(p.created_at).toLocaleString()} />
          </Section>

          <Section title="Sponsor Mapping" icon={UsersIcon}>
            <Row label="Sponsor ID" value={data.sponsorMember?.member_code} />
            <Row label="Sponsor Name" value={data.sponsorProfile?.full_name} />
            <Row label="Sponsor Mobile" value={data.sponsorProfile?.mobile} />
            <Row label="Placement ID" value={m?.placement_parent_id ? "Set" : "—"} />
            <Row label="Position" value={m?.position} />
          </Section>

          <Section title="Business Details" icon={TrendingUp}>
            <Row label="Current Rank" value={m?.rank || "Starter"} />
            <Row label="Personal PV" value={data.pkgInfo?.name ? `${data.pkgInfo.pv} PV (${data.pkgInfo.name})` : "—"} />
            <Row label="Left Members" value={Number((m as any)?.left_active_count || 0)} />
            <Row label="Right Members" value={Number((m as any)?.right_active_count || 0)} />
            <Row label="Left Team Count" value={data.leftCount} />
            <Row label="Right Team Count" value={data.rightCount} />
            <Row label="Total Pairs" value={Number((m as any)?.total_matched_pairs || 0)} />
            <Row label="Total Commission" value={`₹${Number((m as any)?.total_pair_commission || 0).toLocaleString("en-IN")}`} />
            <Row label="Active Status" value={m?.status} />
          </Section>

          <Section title="Sales Details" icon={ShoppingCart}>
            <Row label="Total Paid Orders" value={data.ordersCount} />
            <Row label="Total Order Value" value={`₹${Number(data.ordersTotal || 0).toLocaleString("en-IN")}`} />
            <Row label="Package Purchases" value={data.pkgPurchaseCount} />
            <div className="pt-2">
              <Link to={`/admin/orders?user=${userId}`} className="text-xs text-primary underline">View all orders →</Link>
            </div>
          </Section>

          <Section title="Genealogy" icon={Network}>
            <Row label="Member Code" value={m?.member_code} />
            <Row label="Upline (Sponsor)" value={data.sponsorMember?.member_code} />
            <Row label="Direct Position" value={m?.position} />
            <Row label="Total Downline" value={Number(data.leftCount || 0) + Number(data.rightCount || 0)} />
            <div className="pt-2 flex gap-3">
              <Link to={`/admin/mlm/tree?root=${m?.id || ""}`} className="text-xs text-primary underline">Open Binary Tree →</Link>
            </div>
          </Section>


          <Section title="Bank Details" icon={CreditCard}>
            <Row label="Account Holder" value={b?.account_holder_name} />
            <Row label="Bank Name" value={b?.bank_name} />
            <Row label="Account Number" value={b?.account_number} />
            <Row label="IFSC" value={b?.ifsc_code} />
            <Row label="UPI ID" value={b?.upi_id} />
            <Row label="Status" value={b?.status} />
          </Section>

          <Section title="Communication Address" icon={MapPin}>
            <Row label="Address" value={p.address} />
            <Row label="Mobile" value={p.mobile} />
          </Section>

          <Section title="Nominee Information" icon={UsersIcon}>
            <Row label="Name" value={n?.name} />
            <Row label="Relation" value={n?.relation} />
            <Row label="Mobile" value={n?.mobile} />
            <Row label="Date of Birth" value={n?.date_of_birth} />
          </Section>

          <Section title="KYC Documents" icon={FileText}>
            <Row label="PAN" value={k?.pan_number} />
            <Row label="Aadhaar" value={k?.aadhaar_number} />
            <Row label="Status" value={k?.status} />
            {k?.pan_image_url && (
              <a href={k.pan_image_url} target="_blank" rel="noopener" className="text-xs text-primary underline">View PAN</a>
            )}
            {k?.aadhaar_image_url && (
              <a href={k.aadhaar_image_url} target="_blank" rel="noopener" className="text-xs text-primary underline ml-3">View Aadhaar</a>
            )}
          </Section>

          <Section title="Login History" icon={Clock}>
            {data.logs.length === 0 ? (
              <p className="text-xs text-muted-foreground">No login records yet.</p>
            ) : (
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {data.logs.map((l: any) => (
                  <div key={l.id} className="text-xs border-b border-border/50 pb-1">
                    <span className="font-medium">{l.event}</span>{" · "}
                    <span className="text-muted-foreground">{new Date(l.created_at).toLocaleString()}</span>
                    {l.ip_address && <span className="text-muted-foreground"> · {l.ip_address}</span>}
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>

        {/* Income Summary */}
        {(() => {
          const incomes: any[] = data.incomes || [];
          const w = data.wallet || { balance: 0, total_earned: 0, total_withdrawn: 0 };
          const s = data.settings || {};
          const rank = m?.rank || "Starter";
          const dailyCap = Number(s[`daily_cap_${rank}`] ?? s.daily_cap ?? 5000);
          const weeklyCap = Number(s[`weekly_cap_${rank}`] ?? s.weekly_cap ?? dailyCap * 5);
          const today = new Date().toISOString().slice(0, 10);
          const startOfWeek = businessWeekBounds().start;
          const byType: Record<string, number> = {};
          let todayTotal = 0, weekTotal = 0, lifetime = 0;
          incomes.forEach(i => {
            const amt = Number(i.amount || 0);
            byType[i.type] = (byType[i.type] || 0) + amt;
            lifetime += amt;
            const ts = new Date(i.created_at);
            if (i.created_at.slice(0,10) === today) todayTotal += amt;
            if (ts >= startOfWeek) weekTotal += amt;
          });
          return (
            <Section title="Income Summary & Caps" icon={IndianRupee}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                  <p className="text-[10px] uppercase text-muted-foreground">Wallet Balance</p>
                  <p className="text-lg font-bold text-primary">₹{Number(w.balance).toLocaleString("en-IN")}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/40">
                  <p className="text-[10px] uppercase text-muted-foreground">Total Earned</p>
                  <p className="text-lg font-bold">₹{Number(w.total_earned).toLocaleString("en-IN")}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/40">
                  <p className="text-[10px] uppercase text-muted-foreground">Total Withdrawn</p>
                  <p className="text-lg font-bold">₹{Number(w.total_withdrawn).toLocaleString("en-IN")}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/40">
                  <p className="text-[10px] uppercase text-muted-foreground">Lifetime Income</p>
                  <p className="text-lg font-bold">₹{lifetime.toLocaleString("en-IN")}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-[10px] uppercase text-muted-foreground">Today</p>
                  <p className="text-base font-bold">₹{todayTotal.toLocaleString("en-IN")}</p>
                  <p className="text-[10px] text-muted-foreground">Cap: ₹{dailyCap.toLocaleString("en-IN")}</p>
                </div>
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-[10px] uppercase text-muted-foreground">This Week</p>
                  <p className="text-base font-bold">₹{weekTotal.toLocaleString("en-IN")}</p>
                  <p className="text-[10px] text-muted-foreground">Cap: ₹{weeklyCap.toLocaleString("en-IN")}</p>
                </div>
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-[10px] uppercase text-muted-foreground">Rank</p>
                  <p className="text-base font-bold">{rank}</p>
                  <p className="text-[10px] text-muted-foreground">{m?.rank_status || "—"}</p>
                </div>
                <div className="p-3 rounded-lg border border-border">
                  <p className="text-[10px] uppercase text-muted-foreground">Today's Pairs</p>
                  <p className="text-base font-bold">{m?.last_income_date === today ? (m?.today_pairs || 0) : 0}</p>
                  <p className="text-[10px] text-muted-foreground">Total: {m?.total_pairs || 0}</p>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-border">
                <p className="text-[10px] uppercase text-muted-foreground mb-2">By Income Type</p>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(byType).length === 0 && <p className="text-xs text-muted-foreground">No income yet.</p>}
                  {Object.entries(byType).map(([t, v]) => (
                    <Badge key={t} variant="outline" className="font-mono">
                      {t}: ₹{v.toLocaleString("en-IN")}
                    </Badge>
                  ))}
                </div>
              </div>
            </Section>
          );
        })()}

        {/* Admin actions log */}
        <Section title="Admin Activity Log" icon={Shield}>
          {data.actLogs.length === 0 ? (
            <p className="text-xs text-muted-foreground">No admin actions on this user yet.</p>
          ) : (
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {data.actLogs.map((l: any) => (
                <div key={l.id} className="text-xs border-b border-border/50 pb-1 flex justify-between gap-3">
                  <span className="font-medium">{l.action}</span>
                  <span className="text-muted-foreground">{new Date(l.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      <Dialog open={!!activationLinks} onOpenChange={(open) => !open && setActivationLinks(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Member Activated — Send Notifications</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">The member's password is unchanged. Send their welcome below. Only reset their password if they request it.</p>
          <div className="space-y-2">
            {activationLinks?.welcome && <Button asChild variant="outline" className="w-full"><a href={activationLinks.welcome} target="_blank" rel="noopener"><MessageCircle className="w-4 h-4 mr-2" /> Send Welcome via WhatsApp</a></Button>}
            {activationLinks?.credentials && <Button asChild className="w-full"><a href={activationLinks.credentials} target="_blank" rel="noopener"><MessageCircle className="w-4 h-4 mr-2" /> Send Credentials via WhatsApp</a></Button>}
          </div>
        </DialogContent>
      </Dialog>

      {/* Reset & Reveal dialog */}
      <Dialog open={!!revealedPw} onOpenChange={(o) => !o && setRevealedPw(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="w-5 h-5" /> Temporary Password
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              The old password no longer works. Share this temporary password securely; it will not be shown again and must be changed at next login.
            </p>
            <div className="flex items-center gap-2 p-3 bg-muted rounded-lg font-mono text-base break-all">
              <span className="flex-1">{revealedPw}</span>
              <Button size="icon" variant="ghost" onClick={() => {
                if (revealedPw) navigator.clipboard.writeText(revealedPw);
                toast({ title: "Copied" });
              }}>
                <Copy className="w-4 h-4" />
              </Button>
            </div>
            <Button className="w-full" onClick={() => {
              if (!revealedPw) return;
              const link = credentialWhatsappLinkFor({
                mobile: data.profile?.mobile || "",
                memberName: data.profile?.full_name || "NEWLIFE Member",
                memberCode: data.member?.member_code || "",
                temporaryPassword: revealedPw,
              });
              window.open(link, "_blank", "noopener");
            }}>
              <MessageCircle className="w-4 h-4 mr-1" /> Send Credentials via WhatsApp
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit user dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="w-5 h-5" /> Edit User Details
            </DialogTitle>
          </DialogHeader>
          <Tabs defaultValue="profile" className="mt-2">
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="placement">Placement</TabsTrigger>
              <TabsTrigger value="bank">Bank</TabsTrigger>
              <TabsTrigger value="kyc">KYC</TabsTrigger>
            </TabsList>

            <TabsContent value="profile" className="space-y-3 pt-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Full Name</Label><Input value={edit.full_name || ""} onChange={e => setEdit({ ...edit, full_name: e.target.value })} /></div>
                <div><Label>Mobile</Label><Input value={edit.mobile || ""} onChange={e => setEdit({ ...edit, mobile: e.target.value })} /></div>
                <div><Label>Date of Birth</Label><Input type="date" value={edit.date_of_birth || ""} onChange={e => setEdit({ ...edit, date_of_birth: e.target.value })} /></div>
                <div><Label>Member ID</Label><Input value={edit.member_code || ""} onChange={e => setEdit({ ...edit, member_code: e.target.value })} /></div>
                <div className="col-span-2"><Label>Address</Label><Input value={edit.address || ""} onChange={e => setEdit({ ...edit, address: e.target.value })} /></div>
              </div>
            </TabsContent>

            <TabsContent value="placement" className="space-y-3 pt-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Position (Left / Right)</Label>
                  <Select value={edit.position || ""} onValueChange={v => setEdit({ ...edit, position: v })}>
                    <SelectTrigger><SelectValue placeholder="Select position" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="left">Left</SelectItem>
                      <SelectItem value="right">Right</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Status</Label>
                  <Select value={edit.status || "active"} onValueChange={v => setEdit({ ...edit, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="blocked">Blocked</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Join Package</Label>
                  {activePackages.length === 0 ? (
                    <Input value={edit.join_package || ""} onChange={e => setEdit({ ...edit, join_package: e.target.value })} placeholder="No active packages — type manually" />
                  ) : (
                    <Select value={edit.join_package || ""} onValueChange={v => setEdit({ ...edit, join_package: v })}>
                      <SelectTrigger><SelectValue placeholder="Select package" /></SelectTrigger>
                      <SelectContent>
                        {activePackages.map((pk: any) => (
                          <SelectItem key={pk.id} value={String(pk.amount)}>
                            {pk.name} (₹{pk.amount}{pk.pv ? ` · ${pk.pv} PV` : ""})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div><Label>Rank</Label><Input value={edit.rank || ""} onChange={e => setEdit({ ...edit, rank: e.target.value })} /></div>
              </div>
              <p className="text-xs text-muted-foreground">Sponsor: {data.sponsorMember?.member_code || "—"} · {data.sponsorProfile?.full_name || "—"}</p>
            </TabsContent>

            <TabsContent value="bank" className="space-y-3 pt-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Account Holder</Label><Input value={edit.bank_account_holder || ""} onChange={e => setEdit({ ...edit, bank_account_holder: e.target.value })} /></div>
                <div><Label>Bank Name</Label><Input value={edit.bank_name || ""} onChange={e => setEdit({ ...edit, bank_name: e.target.value })} /></div>
                <div><Label>Account Number</Label><Input value={edit.bank_account_number || ""} onChange={e => setEdit({ ...edit, bank_account_number: e.target.value })} /></div>
                <div><Label>IFSC</Label><Input value={edit.bank_ifsc || ""} onChange={e => setEdit({ ...edit, bank_ifsc: e.target.value })} /></div>
                <div><Label>UPI ID</Label><Input value={edit.bank_upi || ""} onChange={e => setEdit({ ...edit, bank_upi: e.target.value })} /></div>
                <div>
                  <Label>Status</Label>
                  <Select value={edit.bank_status || "pending"} onValueChange={v => setEdit({ ...edit, bank_status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="kyc" className="space-y-3 pt-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>PAN Number</Label><Input value={edit.kyc_pan || ""} onChange={e => setEdit({ ...edit, kyc_pan: e.target.value })} /></div>
                <div><Label>Aadhaar Number</Label><Input value={edit.kyc_aadhaar || ""} onChange={e => setEdit({ ...edit, kyc_aadhaar: e.target.value })} /></div>
                <div>
                  <Label>KYC Status</Label>
                  <Select value={edit.kyc_status || "pending"} onValueChange={v => setEdit({ ...edit, kyc_status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </TabsContent>
          </Tabs>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={saveEdit} disabled={saving}>
              <Save className="w-4 h-4 mr-1" /> {saving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminUserDetail;
