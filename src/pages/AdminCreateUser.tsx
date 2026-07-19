import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  UserPlus, Search, ArrowLeft, CheckCircle2, Copy, MessageCircle, ExternalLink, Eye, EyeOff, AlertTriangle,
} from "lucide-react";

const AdminCreateUser = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [sponsorInput, setSponsorInput] = useState("");
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorValid, setSponsorValid] = useState<boolean | null>(null);
  const [sponsorLoading, setSponsorLoading] = useState(false);
  const [position, setPosition] = useState<"auto" | "left" | "right">("auto");
  const [pkg, setPkg] = useState<string>("");
  const [packages, setPackages] = useState<Array<{ id: string; name: string; amount: number; pv: number }>>([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("mlm_packages")
        .select("id,name,amount,pv,active,sort_order")
        .eq("active", true)
        .order("sort_order", { ascending: true })
        .order("amount", { ascending: true });
      const list = (data || []).map((p: any) => ({ id: p.id, name: p.name, amount: Number(p.amount), pv: Number(p.pv) }));
      setPackages(list);
      if (list.length && !pkg) setPkg(String(list[0].amount));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [customPassword, setCustomPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [sendEmail, setSendEmail] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    user_id: string; member_code: string; password: string; wa_link: string;
  } | null>(null);

  const lookupSponsor = async (codeArg?: string) => {
    const raw = (codeArg ?? sponsorInput).trim();
    if (!raw) return;
    setSponsorLoading(true);
    const code = raw.toUpperCase();
    const { data } = await supabase
      .from("mlm_members")
      .select("id, user_id, member_code")
      .eq("member_code", code)
      .maybeSingle();
    if (!data) {
      setSponsorValid(false); setSponsorName("");
    } else {
      const { data: p } = await supabase
        .from("profiles").select("full_name").eq("user_id", data.user_id).maybeSingle();
      setSponsorValid(true); setSponsorName(p?.full_name || "Sponsor");
    }
    setSponsorLoading(false);
  };

  // Auto-lookup sponsor as user types (debounced)
  useEffect(() => {
    if (!sponsorInput.trim()) { setSponsorValid(null); setSponsorName(""); return; }
    const t = setTimeout(() => lookupSponsor(sponsorInput), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sponsorInput]);

  const missingFields = (() => {
    const m: string[] = [];
    if (!fullName.trim()) m.push("Full Name");
    if (!email.trim()) m.push("Email");
    if (!sponsorInput.trim()) m.push("Sponsor ID");
    else if (sponsorValid !== true) m.push("Valid Sponsor");
    if (!pkg) m.push("Package");
    if (customPassword && customPassword !== confirmPassword) m.push("Matching Password");
    return m;
  })();

  const passwordsMatch = !customPassword || customPassword === confirmPassword;

  const submit = async () => {
    if (!fullName.trim() || !email.trim() || sponsorValid !== true) {
      toast({ title: "Missing details", description: "Name, email and a valid sponsor are required.", variant: "destructive" });
      return;
    }
    if (customPassword && customPassword !== confirmPassword) {
      toast({ title: "Passwords don't match", description: "Please re-enter the same password in both fields.", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-create-user", {
        body: {
          full_name: fullName.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          sponsor_id_input: sponsorInput.trim().toUpperCase(),
          position,
          package: pkg,
          password: customPassword.trim() || undefined,
          send_email: sendEmail,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setResult(data);
      toast({ title: "User created!", description: `Member ID: ${data.member_code}` });
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const copy = (t: string, label: string) => {
    navigator.clipboard.writeText(t);
    toast({ title: `${label} copied` });
  };

  if (result) {
    return (
      <AdminLayout>
        <div className="p-6 max-w-2xl mx-auto space-y-6">
          <Card className="border-emerald-500/30 bg-emerald-500/5">
            <CardContent className="p-6 text-center space-y-3">
              <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
              <h2 className="text-2xl font-bold">User created successfully</h2>
              <p className="text-muted-foreground text-sm">
                Welcome Letter & GST Invoice are generated and saved in their dashboard.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Login Credentials</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Row label="Member ID" value={result.member_code} onCopy={() => copy(result.member_code, "Member ID")} />
              <Row label="Email" value={email} onCopy={() => copy(email, "Email")} />
              <Row label="Password" value={result.password} mono onCopy={() => copy(result.password, "Password")} />
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <a href={result.wa_link} target="_blank" rel="noopener">
                <MessageCircle className="w-4 h-4 mr-1" /> Send via WhatsApp
              </a>
            </Button>
            <Button variant="outline" onClick={() => navigate(`/admin/users/${result.user_id}`)}>
              <ExternalLink className="w-4 h-4 mr-1" /> View profile
            </Button>
            <Button variant="ghost" onClick={() => {
              setResult(null); setFullName(""); setEmail(""); setMobile("");
              setSponsorInput(""); setSponsorName(""); setSponsorValid(null);
              setCustomPassword("");
            }}>
              <UserPlus className="w-4 h-4 mr-1" /> Create another
            </Button>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin/users")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <UserPlus className="w-6 h-6" /> Create New User
            </h1>
            <p className="text-sm text-muted-foreground">
              Runs the full automation: account → MLM placement → welcome letter + GST invoice → email + WhatsApp.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Personal Information</CardTitle></CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="John Doe" maxLength={100} />
            </div>
            <div className="space-y-1.5">
              <Label>Mobile</Label>
              <Input value={mobile} onChange={e => setMobile(e.target.value)} placeholder="+91 98765 43210" maxLength={15} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Email *</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="user@example.com" maxLength={255} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Sponsor & Placement</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Sponsor ID *</Label>
              <div className="flex gap-2">
                <Input
                  value={sponsorInput}
                  onChange={e => { setSponsorInput(e.target.value); setSponsorValid(null); setSponsorName(""); }}
                  placeholder="e.g. NL1000"
                />
                <Button variant="outline" onClick={() => lookupSponsor()} disabled={!sponsorInput.trim() || sponsorLoading}>
                  <Search className="w-4 h-4" />
                </Button>
              </div>
              {sponsorValid === true && (
                <p className="text-xs text-emerald-600 font-medium">✓ {sponsorName} ({sponsorInput.toUpperCase()})</p>
              )}
              {sponsorValid === false && (
                <p className="text-xs text-destructive">Sponsor not found.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Position</Label>
              <div className="flex gap-2">
                {(["auto", "left", "right"] as const).map(opt => (
                  <button key={opt} type="button" onClick={() => setPosition(opt)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border-2 transition-all ${
                      position === opt ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/50"
                    }`}>
                    {opt === "auto" ? "🤖 Auto" : opt === "left" ? "⬅ Left" : "Right ➡"}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Package & Credentials</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Package *</Label>
              {!packages.length ? (
                <div className="rounded-lg border-2 border-dashed border-border p-6 text-center">
                  <p className="text-sm text-muted-foreground">
                    No packages available. Please create a package from{" "}
                    <button
                      type="button"
                      onClick={() => navigate("/admin/mlm/packages")}
                      className="text-primary underline font-medium"
                    >
                      Package Management
                    </button>
                    .
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {packages.map((p) => {
                    const selected = pkg === String(p.amount);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPkg(String(p.amount))}
                        className={`text-left p-4 rounded-lg border-2 transition-all ${
                          selected
                            ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                            : "border-border bg-secondary/30 hover:border-primary/50"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-sm">{p.name}</span>
                          {selected && <CheckCircle2 className="w-4 h-4 text-primary" />}
                        </div>
                        <div className="text-lg font-bold text-primary">
                          ₹{p.amount.toLocaleString("en-IN")}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          PV: {p.pv.toLocaleString("en-IN")} · BV: {(p.pv * 100).toLocaleString("en-IN")}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Password <Badge variant="outline" className="ml-2 text-[10px]">Optional</Badge></Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={customPassword}
                  onChange={e => setCustomPassword(e.target.value)}
                  placeholder="Leave blank to auto-generate a secure password"
                  minLength={6}
                  className="pr-10"
                />
                <button type="button" onClick={() => setShowPassword(s => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Toggle password visibility">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Confirm Password</Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter the password"
                  className={`pr-10 ${customPassword && !passwordsMatch ? "border-destructive focus-visible:ring-destructive" : customPassword && passwordsMatch ? "border-green-500" : ""}`}
                  disabled={!customPassword}
                />
                {customPassword && confirmPassword && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                    {passwordsMatch
                      ? <CheckCircle2 className="w-4 h-4 text-green-600" />
                      : <AlertTriangle className="w-4 h-4 text-destructive" />}
                  </div>
                )}
              </div>
              {customPassword && confirmPassword && !passwordsMatch && (
                <p className="text-xs text-destructive flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Passwords do not match</p>
              )}
              {customPassword && confirmPassword && passwordsMatch && (
                <p className="text-xs text-green-600 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Passwords match</p>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={sendEmail} onChange={e => setSendEmail(e.target.checked)} />
              Send branded welcome email automatically
            </label>
          </CardContent>
        </Card>

        {missingFields.length > 0 && (
          <p className="text-xs text-amber-600 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Missing: {missingFields.join(", ")}</p>
        )}
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate("/admin/users")} className="flex-1">
            Cancel
          </Button>
          <Button onClick={submit} disabled={loading || missingFields.length > 0} className="flex-1">
            {loading ? "Creating..." : "Create & Run Automation"}
          </Button>
        </div>
      </div>
    </AdminLayout>
  );
};

const Row = ({ label, value, mono, onCopy }: { label: string; value: string; mono?: boolean; onCopy: () => void }) => (
  <div className="flex items-center justify-between gap-3 border-b border-border/50 pb-2 last:border-0">
    <span className="text-muted-foreground">{label}</span>
    <span className={`flex-1 text-right ${mono ? "font-mono" : ""} break-all`}>{value}</span>
    <Button variant="ghost" size="icon" onClick={onCopy}><Copy className="w-3.5 h-3.5" /></Button>
  </div>
);

export default AdminCreateUser;
