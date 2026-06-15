import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import {
  KeyRound, Search, CheckCircle2, Copy, MessageCircle, UserPlus, ArrowLeft,
} from "lucide-react";

type Epin = {
  id: string; pin_code: string; package_type: string; package_amount: number;
  status: string; locked: boolean;
};

type Props = {
  /** Determines which E-PINs are visible & which back link is used. */
  source: "service-center" | "user";
};

const EpinCreateUserForm = ({ source }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [epins, setEpins] = useState<Epin[]>([]);
  const [pinCode, setPinCode] = useState("");
  const [pickedEpin, setPickedEpin] = useState<Epin | null>(null);

  const [sponsorInput, setSponsorInput] = useState("");
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorValid, setSponsorValid] = useState<boolean | null>(null);
  const [position, setPosition] = useState<"auto" | "left" | "right">("auto");

  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  // Fetch available E-PINs for picker
  useEffect(() => {
    if (!user) return;
    (async () => {
      if (source === "service-center") {
        const { data: c } = await supabase.from("service_centers").select("id").eq("user_id", user.id).maybeSingle();
        if (!c) return;
        const { data } = await supabase.from("epins").select("id,pin_code,package_type,package_amount,status,locked")
          .eq("assigned_to_center", c.id).eq("status", "transferred").eq("locked", false)
          .order("created_at", { ascending: false });
        setEpins(data || []);
      } else {
        const { data } = await supabase.from("epins").select("id,pin_code,package_type,package_amount,status,locked")
          .eq("assigned_to_user", user.id).eq("locked", false).neq("status", "used")
          .order("created_at", { ascending: false });
        setEpins(data || []);
      }
    })();
  }, [user, source]);

  const pickEpin = (e: Epin) => {
    setPickedEpin(e); setPinCode(e.pin_code);
  };

  const lookupSponsor = async () => {
    if (!sponsorInput.trim()) return;
    const { data } = await supabase
      .from("mlm_members").select("id, user_id, member_code")
      .eq("member_code", sponsorInput.trim().toUpperCase()).maybeSingle();
    if (!data) { setSponsorValid(false); setSponsorName(""); return; }
    const { data: p } = await supabase.from("profiles").select("full_name").eq("user_id", data.user_id).maybeSingle();
    setSponsorValid(true); setSponsorName(p?.full_name || "Sponsor");
  };

  const submit = async () => {
    if (!terms) { toast({ title: "Please accept the Terms & Conditions", variant: "destructive" }); return; }
    if (!pinCode) { toast({ title: "Select an E-PIN", variant: "destructive" }); return; }
    if (!fullName || !email || !mobile) { toast({ title: "Name, mobile and email required", variant: "destructive" }); return; }
    if (sponsorValid !== true) { toast({ title: "Verify sponsor first", variant: "destructive" }); return; }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("epin-create-user", {
        body: {
          pin_code: pinCode.trim().toUpperCase(),
          sponsor_id_input: sponsorInput.trim().toUpperCase(),
          position,
          full_name: fullName.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          password: password.trim() || undefined,
          terms_accepted: true,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setResult(data);
      toast({ title: "User created!", description: `Member ID: ${data.member_code}` });
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    } finally { setLoading(false); }
  };

  const copy = (t: string, l: string) => { navigator.clipboard.writeText(t); toast({ title: `${l} copied` }); };
  const backHref = source === "service-center" ? "/service-center/dashboard" : "/dashboard";

  if (result) {
    return (
      <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-6">
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardContent className="p-6 text-center space-y-3">
            <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
            <h2 className="text-2xl font-bold">User created successfully</h2>
            <p className="text-muted-foreground text-sm">
              Welcome email sent. Welcome Letter & GST Invoice are saved to their dashboard.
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
          <Button variant="outline" onClick={() => {
            setResult(null); setFullName(""); setEmail(""); setMobile(""); setPassword("");
            setSponsorInput(""); setSponsorName(""); setSponsorValid(null);
            setPickedEpin(null); setPinCode(""); setTerms(false);
          }}>
            <UserPlus className="w-4 h-4 mr-1" /> Create another
          </Button>
          <Button variant="ghost" onClick={() => navigate(backHref)}>Done</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate(backHref)}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <UserPlus className="w-6 h-6" /> Create New User with E-PIN
          </h1>
          <p className="text-sm text-muted-foreground">
            Use one of your E-PINs to instantly create a new member ID.
          </p>
        </div>
      </div>

      {/* E-PIN selection */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><KeyRound className="w-4 h-4" /> Select E-PIN</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>Enter E-PIN Code</Label>
            <Input value={pinCode} onChange={e => { setPinCode(e.target.value.toUpperCase()); setPickedEpin(null); }}
              placeholder="e.g. NLPIN-XXXXXX" autoCapitalize="characters" />
          </div>
          {epins.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground mb-2">Or pick from available E-PINs:</p>
              <div className="grid sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                {epins.map(e => (
                  <button key={e.id} type="button" onClick={() => pickEpin(e)}
                    className={`text-left p-3 rounded-lg border-2 transition-all ${
                      pickedEpin?.id === e.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/40"
                    }`}>
                    <div className="font-mono text-sm font-semibold">{e.pin_code}</div>
                    <div className="text-xs text-muted-foreground flex gap-2 mt-0.5">
                      <Badge variant="outline" className="text-[10px]">{e.package_type}</Badge>
                      <span>₹{Number(e.package_amount).toLocaleString()}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
          {epins.length === 0 && (
            <p className="text-xs text-muted-foreground">No available E-PINs found. You can still enter one manually above.</p>
          )}
        </CardContent>
      </Card>

      {/* Sponsor & placement */}
      <Card>
        <CardHeader><CardTitle className="text-base">Sponsor & Placement</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Sponsor ID *</Label>
            <div className="flex gap-2">
              <Input value={sponsorInput}
                onChange={e => { setSponsorInput(e.target.value); setSponsorValid(null); setSponsorName(""); }}
                placeholder="e.g. NL123456151226" />
              <Button variant="outline" type="button" onClick={lookupSponsor} disabled={!sponsorInput.trim()}>
                <Search className="w-4 h-4" />
              </Button>
            </div>
            {sponsorValid === true && (
              <p className="text-xs text-emerald-600 font-medium">✓ {sponsorName} ({sponsorInput.toUpperCase()})</p>
            )}
            {sponsorValid === false && <p className="text-xs text-destructive">Sponsor not found.</p>}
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

      {/* Personal info */}
      <Card>
        <CardHeader><CardTitle className="text-base">Member Details</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5"><Label>Full Name *</Label>
            <Input value={fullName} onChange={e => setFullName(e.target.value)} maxLength={100} /></div>
          <div className="space-y-1.5"><Label>Mobile *</Label>
            <Input value={mobile} onChange={e => setMobile(e.target.value)} placeholder="98765 43210" maxLength={15} /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label>Email *</Label>
            <Input type="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={255} /></div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Password <Badge variant="outline" className="ml-2 text-[10px]">Optional</Badge></Label>
            <Input value={password} onChange={e => setPassword(e.target.value)}
              placeholder="Leave blank for auto-generated secure password" minLength={6} />
          </div>
          <p className="sm:col-span-2 text-xs text-muted-foreground">
            KYC, bank and address details can be added later from the member's dashboard.
          </p>
        </CardContent>
      </Card>

      {/* Terms */}
      <Card>
        <CardContent className="p-4 flex items-start gap-3">
          <Checkbox id="terms" checked={terms} onCheckedChange={v => setTerms(!!v)} className="mt-1" />
          <Label htmlFor="terms" className="text-sm leading-relaxed cursor-pointer">
            I confirm the above details are correct and I accept the{" "}
            <a href="/terms" target="_blank" className="text-primary underline">Terms & Conditions</a> and{" "}
            <a href="/privacy" target="_blank" className="text-primary underline">Privacy Policy</a> of NEWLIFE GLOBAL.
          </Label>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button variant="outline" onClick={() => navigate(backHref)} className="flex-1">Cancel</Button>
        <Button onClick={submit} disabled={loading || !terms || sponsorValid !== true || !pinCode} className="flex-1">
          {loading ? "Creating..." : "Create Member ID"}
        </Button>
      </div>
    </div>
  );
};

const Row = ({ label, value, mono, onCopy }: { label: string; value: string; mono?: boolean; onCopy: () => void }) => (
  <div className="flex items-center justify-between gap-3 border-b border-border/50 pb-2 last:border-0">
    <span className="text-muted-foreground">{label}</span>
    <span className={`flex-1 text-right ${mono ? "font-mono" : ""} break-all`}>{value}</span>
    <Button variant="ghost" size="icon" onClick={onCopy}><Copy className="w-3.5 h-3.5" /></Button>
  </div>
);

export default EpinCreateUserForm;
