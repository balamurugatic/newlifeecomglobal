import { useEffect, useMemo, useRef, useState } from "react";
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
  Loader2, XCircle, AlertCircle, Boxes,
} from "lucide-react";
import PackagePicker, { type PackageOption } from "@/components/registration/PackagePicker";
import { lookupRegistrationSponsor } from "@/lib/registrationSponsor";
import { findMatchingEpinPackage } from "@/lib/epinPackage";
import { finishSubmission, tryStartSubmission } from "@/lib/submissionGuard";
import { credentialWhatsappLinkFor } from "@/lib/memberNotifications";

type Epin = {
  id: string; pin_code: string; package_type: string; package_amount: number;
  status: string; locked: boolean; package_id: string | null; package_pv: number;
};

type ActivePackage = Pick<PackageOption, "id" | "name" | "total_pv" | "total_dp" | "invoice_amount">;

type Props = { source: "service-center" | "user" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^[6-9]\d{9}$/;

const EpinCreateUserForm = ({ source }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [epins, setEpins] = useState<Epin[]>([]);
  const [pinCode, setPinCode] = useState("");
  const [pickedEpin, setPickedEpin] = useState<Epin | null>(null);
  const [activePackages, setActivePackages] = useState<ActivePackage[]>([]);

  const [sponsorInput, setSponsorInput] = useState("");
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorCode, setSponsorCode] = useState("");
  const [sponsorMemberId, setSponsorMemberId] = useState<string | null>(null);
  const [sponsorValid, setSponsorValid] = useState<boolean | null>(null);
  const [sponsorChecking, setSponsorChecking] = useState(false);
  const [position, setPosition] = useState<"auto" | "left" | "right">("auto");
  const [positionAvail, setPositionAvail] = useState<{ left: boolean; right: boolean } | null>(null);

  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [emailTaken, setEmailTaken] = useState<boolean | null>(null);
  const [mobileTaken, setMobileTaken] = useState<boolean | null>(null);
  const [mobileCount, setMobileCount] = useState<number>(0);
  const [password, setPassword] = useState("");
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [terms, setTerms] = useState(false);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const submittingRef = useRef(false);

  // Fetch available E-PINs
  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        if (source === "service-center") {
          const { data: c } = await supabase.from("service_centers").select("id").eq("user_id", user.id).maybeSingle();
          if (!c) return;
          const { data } = await supabase.from("epins").select("id,pin_code,package_type,package_amount,status,locked,package_id,package_pv")
            .eq("assigned_to_center", c.id).eq("status", "transferred").eq("locked", false)
            .order("created_at", { ascending: false });
          setEpins(data || []);
        } else {
          const { data } = await supabase.from("epins").select("id,pin_code,package_type,package_amount,status,locked,package_id,package_pv")
            .eq("assigned_to_user", user.id).eq("locked", false).neq("status", "used")
            .order("created_at", { ascending: false });
          setEpins(data || []);
        }
      } catch (err) { console.error("[EpinCreateUser] epin load:", err); }
    })();
  }, [user, source]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("packages" as any)
        .select("id,name,total_pv,total_dp,invoice_amount")
        .eq("active", true);
      setActivePackages(((data as any) || []) as ActivePackage[]);
    })();
  }, []);

  useEffect(() => {
    const code = pinCode.trim().toUpperCase();
    if (!code) { setPickedEpin(null); return; }
    const match = epins.find((e) => e.pin_code.toUpperCase() === code);
    if (match && pickedEpin?.id !== match.id) setPickedEpin(match);
  }, [pinCode, epins, pickedEpin?.id]);

  // Debounced sponsor lookup
  useEffect(() => {
    const token = sponsorInput.trim().toUpperCase();
    let cancelled = false;
    setSponsorValid(null); setSponsorName(""); setSponsorCode(""); setSponsorMemberId(null); setPositionAvail(null);
    if (!token) { setSponsorChecking(false); return; }
    setSponsorChecking(true);
    const t = setTimeout(async () => {
      try {
        const sponsor = await lookupRegistrationSponsor(token);
        if (cancelled) return;
        if (!sponsor) {
          setSponsorValid(false);
        } else {
          setSponsorValid(true); setSponsorName(sponsor.name); setSponsorCode(sponsor.memberCode); setSponsorMemberId(sponsor.id);
          setPositionAvail(sponsor.positions);
        }
      } catch (err) {
        if (!cancelled) { setSponsorValid(false); console.error("[EpinCreateUser] sponsor:", err); }
      }
      finally { if (!cancelled) setSponsorChecking(false); }
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [sponsorInput]);

  // Debounced duplicate check (email + mobile) via security-definer RPC
  useEffect(() => {
    let cancelled = false;
    const e = email.trim().toLowerCase();
    const m = mobile.replace(/\D/g, "");
    const emailOk = EMAIL_RE.test(e);
    const mobileOk = MOBILE_RE.test(m);
    if (!emailOk && !mobileOk) { setEmailTaken(null); setMobileTaken(null); return; }
    const t = setTimeout(async () => {
      try {
        const { data, error } = await supabase.rpc("check_registration_duplicates", {
          p_email: emailOk ? e : null,
          p_mobile: mobileOk ? m : null,
          p_pan: null,
          p_aadhaar: null,
        });
        if (cancelled) return;
        if (error) {
          setEmailTaken(null);
          setMobileTaken(null);
          return;
        }
        const conflicts = ((data as any)?.conflicts || []) as Array<{ field: string }>;
        setEmailTaken(emailOk ? conflicts.some(c => c.field === "email") : null);
        setMobileTaken(mobileOk ? conflicts.some(c => c.field === "mobile") : null);
        setMobileCount(mobileOk ? Number((data as any)?.mobile_count || 0) : 0);
      } catch {
        if (!cancelled) { setEmailTaken(null); setMobileTaken(null); }
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [email, mobile]);


  const pickEpin = (e: Epin) => { setPickedEpin(e); setPinCode(e.pin_code); setSelectedPackageId(null); };

  const pickedEpinPackage = useMemo(() => {
    if (!pickedEpin) return null;
    if (pickedEpin.package_id) {
      const byId = activePackages.find((p) => p.id === pickedEpin.package_id);
      if (byId) return byId;
    }
    return activePackages.find((p) => p.name.toLowerCase() === pickedEpin.package_type.toLowerCase())
      || activePackages.find((p) => Number(p.invoice_amount || p.total_dp) === Number(pickedEpin.package_amount))
      || null;
  }, [activePackages, pickedEpin]);
  const pickedEpinPv = pickedEpin ? (Number(pickedEpin.package_pv) > 0 ? Math.round(Number(pickedEpin.package_pv)) : pickedEpinPackage ? Math.round(Number(pickedEpinPackage.total_pv)) : null) : null;
  const autoPickedPackage = useMemo(
    () => findMatchingEpinPackage(activePackages, pickedEpinPv, pickedEpinPackage),
    [activePackages, pickedEpinPv, pickedEpinPackage],
  );
  const pickedPackage = useMemo(
    () => source === "service-center"
      ? autoPickedPackage
      : selectedPackageId ? activePackages.find((pkg) => pkg.id === selectedPackageId) ?? null : null,
    [source, autoPickedPackage, activePackages, selectedPackageId],
  );

  // The member portal keeps its existing selector and auto-selection behavior.
  useEffect(() => {
    if (source === "service-center" || !pickedEpin || pickedPackage || pickedEpinPv == null || pickedEpinPv < 0) return;
    const match = findMatchingEpinPackage(activePackages, pickedEpinPv, pickedEpinPackage);
    if (match) setSelectedPackageId(match.id);
  }, [source, pickedEpin, pickedPackage, pickedEpinPv, pickedEpinPackage, activePackages]);

  // When the E-PIN carries no PV snapshot, the selected package's PV is authoritative.
  const packagePvMatchesPin = !!pickedPackage && (pickedEpinPv == null || pickedEpinPv <= 0 || Math.round(Number(pickedPackage.total_pv)) === pickedEpinPv);

  // Real-time checks
  const cleanMobile = mobile.replace(/\D/g, "");
  const checks = useMemo(() => {
    const positionOk = position === "auto"
      ? (positionAvail ? (positionAvail.left || positionAvail.right) : true)
      : (positionAvail ? positionAvail[position] : true);
    return [
      { key: "pin", label: "E-PIN selected", ok: !!pickedEpin, error: pinCode.trim() && !pickedEpin ? "Choose one of your available E-PINs" : undefined },
      { key: "pin_pv", label: "E-PIN PV detected", ok: !!pickedEpin && (pickedEpinPv != null || !!pickedPackage), error: pickedEpin && pickedEpinPv == null && !pickedPackage ? "Choose the PV package for this PIN" : undefined },
      { key: "sponsor", label: "Sponsor verified & active", ok: sponsorValid === true, error: sponsorValid === false ? "Sponsor ID not found or inactive" : undefined },
      { key: "position", label: `Position available (${position})`, ok: positionOk, error: !positionOk ? "Selected position already occupied" : undefined },
      { key: "package", label: "Package combo selected", ok: !!pickedPackage, error: !pickedPackage ? (source === "service-center" && pickedEpin ? "No active package matches this E-PIN PV" : "Choose the matching PV package") : undefined },
      { key: "package_match", label: "Package PV matches E-PIN PV", ok: packagePvMatchesPin, hide: !pickedPackage || pickedEpinPv == null, error: pickedPackage && pickedEpinPv != null ? `Select a ${pickedEpinPv.toLocaleString("en-IN")} PV package` : undefined },
      { key: "name", label: "Full name", ok: fullName.trim().length >= 2 },
      { key: "mobile", label: "Valid 10-digit mobile", ok: MOBILE_RE.test(cleanMobile), error: mobile && !MOBILE_RE.test(cleanMobile) ? "Enter a valid Indian mobile" : (mobileTaken ? "Maximum 3 IDs reached for this mobile" : undefined) },
      { key: "mobile_unique", label: "Mobile under 3-ID limit", ok: mobileTaken !== true, hide: !MOBILE_RE.test(cleanMobile) },
      { key: "email", label: "Valid email format", ok: EMAIL_RE.test(email.trim()) && emailTaken !== true, error: email && !EMAIL_RE.test(email.trim()) ? "Invalid email format" : (emailTaken ? "Email already registered" : undefined) },
      { key: "password", label: "Password (optional, min 6)", ok: !password || password.length >= 6, error: password && password.length < 6 ? "Password must be at least 6 chars" : undefined },
      { key: "terms", label: "Terms & Conditions accepted", ok: terms },
    ];
  }, [source, pickedEpin, pinCode, pickedEpinPv, sponsorValid, position, positionAvail, pickedPackage, packagePvMatchesPin, fullName, cleanMobile, mobile, mobileTaken, email, password, terms]);

  const allOk = checks.every(c => c.ok);
  const firstError = checks.find(c => !c.ok);

  const submit = async () => {
    if (submittingRef.current) return;
    if (!allOk) {
      toast({ title: "Cannot create member", description: firstError?.error || `Missing: ${firstError?.label}`, variant: "destructive" });
      return;
    }
    if (!tryStartSubmission(submittingRef)) return;
    setLoading(true);
    const payload = {
      pin_code: pinCode.trim().toUpperCase(),
      sponsor_id_input: sponsorInput.trim().toUpperCase(),
      position,
      package_id: pickedPackage?.id ?? null,
      full_name: fullName.trim(),
      email: email.trim().toLowerCase(),
      mobile: cleanMobile,
      password: password.trim() || undefined,
      terms_accepted: true,
    };
    console.log("[EpinCreateUser] submitting:", {
      ...payload,
      selected_package_pv: pickedPackage?.total_pv,
      epin_pv: pickedEpinPv,
      password: payload.password ? "***" : undefined,
    });
    try {
      const { data, error } = await supabase.functions.invoke("epin-create-user", { body: payload });
      console.log("[EpinCreateUser] response:", { data, error });
      if (error) {
        // FunctionsHttpError hides the response body — read it to surface the real reason
        let detail = error.message;
        try {
          const ctx = (error as any)?.context;
          const res = ctx && typeof ctx.clone === "function" ? ctx : ctx?.response;
          if (res && typeof res.clone === "function") {
            const text = await res.clone().text();
            try {
              const body = JSON.parse(text);
              if (body?.error) detail = typeof body.error === "string" ? body.error : JSON.stringify(body.error);
            } catch {
              if (text) detail = text;
            }
          }
        } catch { /* ignore */ }
        throw new Error(detail);
      }
      if (data?.error) throw new Error(data.error);
      setResult({ ...data, sponsor_code: sponsorCode, sponsor_name: sponsorName });
      toast({ title: "✅ Member created!", description: `Member ID: ${data.member_code}` });
    } catch (e: any) {
      console.error("[EpinCreateUser] submit failed:", e);
      toast({ title: "Failed to create member", description: e?.message || "Unknown error", variant: "destructive" });
    } finally {
      finishSubmission(submittingRef);
      setLoading(false);
    }
  };

  const copy = (t: string, l: string) => { navigator.clipboard.writeText(t); toast({ title: `${l} copied` }); };
  const backHref = source === "service-center" ? "/service-center/dashboard" : "/dashboard";

  if (result) {
    const credentialsWaLink = result.credentials_wa_link || credentialWhatsappLinkFor({
      mobile: cleanMobile,
      memberName: fullName.trim(),
      memberCode: result.member_code,
      temporaryPassword: result.password,
    });
    return (
      <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-6">
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardContent className="p-6 text-center space-y-3">
            <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
            <h2 className="text-2xl font-bold">User created successfully</h2>
            <p className="text-muted-foreground text-sm">
              Member created. Document and notification status can be checked from the dashboard.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Login Credentials</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Row label="Member ID" value={result.member_code} onCopy={() => copy(result.member_code, "Member ID")} />
            <Row label="Sponsor ID" value={result.sponsor_code} onCopy={() => copy(result.sponsor_code, "Sponsor ID")} />
            <Row label="Sponsor Name" value={result.sponsor_name} onCopy={() => copy(result.sponsor_name, "Sponsor Name")} />
            <Row label="Email" value={email} onCopy={() => copy(email, "Email")} />
            <Row label="Password" value={result.password} mono onCopy={() => copy(result.password, "Password")} />
          </CardContent>
        </Card>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href={result.wa_link} target="_blank" rel="noopener">
              <MessageCircle className="w-4 h-4 mr-1" /> Send Welcome via WhatsApp
            </a>
          </Button>
          <Button asChild>
            <a href={credentialsWaLink} target="_blank" rel="noopener">
              <MessageCircle className="w-4 h-4 mr-1" /> Send Credentials via WhatsApp
            </a>
          </Button>
          <Button variant="outline" onClick={() => {
            setResult(null); setFullName(""); setEmail(""); setMobile(""); setPassword("");
            setSponsorInput(""); setSponsorName(""); setSponsorCode(""); setSponsorValid(null); setSponsorMemberId(null);
            setPickedEpin(null); setPinCode(""); setTerms(false); setPositionAvail(null); setSelectedPackageId(null);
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
                      <span>{Number(e.package_pv || 0).toLocaleString("en-IN")} PV</span>
                      <span>₹{Number(e.package_amount).toLocaleString()}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
          {epins.length === 0 && (
            <p className="text-xs text-amber-600 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" /> No available E-PINs found. You can still enter one manually above.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Sponsor & placement */}
      <Card>
        <CardHeader><CardTitle className="text-base">Sponsor & Placement</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="registration-sponsor-id">Sponsor ID *</Label>
            <div className="relative">
              <Input id="registration-sponsor-id" value={sponsorInput}
                onChange={e => setSponsorInput(e.target.value.toUpperCase())}
                aria-describedby="registration-sponsor-help"
                placeholder="e.g. NL123456151226" className="pr-10" />
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                {sponsorChecking ? <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  : sponsorValid === true ? <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  : sponsorValid === false ? <XCircle className="w-4 h-4 text-destructive" />
                  : <Search className="w-4 h-4 text-muted-foreground" />}
              </div>
            </div>
            <p id="registration-sponsor-help" className="text-xs text-muted-foreground">
              Enter the active Member ID you choose as this new member's sponsor. You can change it before creating the member; check the verified sponsor name below. Receiving the E-PIN does not fix the sponsor.
            </p>
            {sponsorValid === true && (
              <dl className="grid gap-3 sm:grid-cols-2 border-l-2 border-primary pl-3 py-2 text-sm">
                <div><dt className="text-xs text-muted-foreground">Sponsor ID</dt><dd className="font-mono font-semibold text-foreground break-all">{sponsorCode}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Sponsor Name</dt><dd className="font-semibold text-foreground break-words">{sponsorName}</dd></div>
              </dl>
            )}
            {sponsorValid === false && <p className="text-xs text-destructive">Sponsor not found or inactive.</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Position</Label>
            <div className="flex gap-2">
              {(["auto", "left", "right"] as const).map(opt => {
                const taken = positionAvail && opt !== "auto" && !positionAvail[opt];
                return (
                  <button key={opt} type="button" onClick={() => setPosition(opt)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border-2 transition-all ${
                      position === opt ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/50"
                    } ${taken ? "opacity-50" : ""}`}>
                    {opt === "auto" ? "🤖 Auto" : opt === "left" ? "⬅ Left" : "Right ➡"}
                    {taken && <span className="block text-[9px] text-destructive mt-0.5">occupied</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* The member portal retains its package selector; Service Entry is automatic. */}
      {source === "user" && (
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Boxes className="w-4 h-4" /> Select Package</CardTitle></CardHeader>
          <CardContent>
            <PackagePicker
              value={selectedPackageId}
              onChange={(pkg) => setSelectedPackageId(pkg?.id ?? null)}
              allowedPv={pickedEpinPv}
              disabled={!pickedEpin || pickedEpinPv == null}
            />
            {!pickedEpin && <p className="mt-2 text-xs text-amber-600">Select an E-PIN first. Package options unlock after PIN PV is detected.</p>}
            {pickedPackage && (
              <div className="mt-3 text-xs text-muted-foreground">
                Selected: <span className="font-medium text-foreground">{pickedPackage.name}</span> ·{" "}
                ₹{Number(pickedPackage.invoice_amount || pickedPackage.total_dp).toLocaleString("en-IN")} ·{" "}
                {Number(pickedPackage.total_pv).toFixed(0)} PV
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Personal info */}
      <Card>
        <CardHeader><CardTitle className="text-base">Member Details</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5"><Label>Full Name *</Label>
            <Input value={fullName} onChange={e => setFullName(e.target.value)} maxLength={100} /></div>
          <div className="space-y-1.5"><Label>Mobile *</Label>
            <Input value={mobile} onChange={e => setMobile(e.target.value)} placeholder="9876543210" maxLength={15} />
            {mobile && !MOBILE_RE.test(cleanMobile) && <p className="text-xs text-destructive">Enter a valid 10-digit Indian mobile.</p>}
            {mobileTaken ? <p className="text-xs text-destructive">This mobile already has the maximum of 3 Business IDs.</p> : mobileCount > 0 ? <p className="text-xs text-muted-foreground">This mobile already has {mobileCount} of 3 IDs. You can create {3 - mobileCount} more.</p> : null}
          </div>
          <div className="space-y-1.5 sm:col-span-2"><Label>Email *</Label>
            <Input type="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={255} />
            {email && !EMAIL_RE.test(email.trim()) && <p className="text-xs text-destructive">Invalid email format.</p>}
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Password <Badge variant="outline" className="ml-2 text-[10px]">Optional</Badge></Label>
            <Input value={password} onChange={e => setPassword(e.target.value)}
              placeholder="Leave blank for auto-generated secure password" minLength={6} />
            {password && password.length < 6 && <p className="text-xs text-destructive">Password must be at least 6 characters.</p>}
          </div>
          <p className="sm:col-span-2 text-xs text-muted-foreground">
            KYC, bank and address details can be added later from the member's dashboard.
          </p>
        </CardContent>
      </Card>

      {/* Real-time validation checklist */}
      <Card>
        <CardHeader><CardTitle className="text-base">Validation Status</CardTitle></CardHeader>
        <CardContent className="space-y-1.5">
          {checks.filter(c => !(c as any).hide).map(c => (
            <div key={c.key} className="flex items-center gap-2 text-sm">
              {c.ok
                ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                : <XCircle className="w-4 h-4 text-muted-foreground shrink-0" />}
              <span className={c.ok ? "text-foreground" : "text-muted-foreground"}>{c.label}</span>
              {(c as any).error && <span className="text-xs text-destructive ml-auto">{(c as any).error}</span>}
            </div>
          ))}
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
        <Button variant="outline" onClick={() => navigate(backHref)} className="flex-1" disabled={loading}>Cancel</Button>
        <Button onClick={submit} disabled={loading} className="flex-1">
          {loading ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating Member...</>) : "Create Member ID"}
        </Button>
      </div>
      {!allOk && !loading && (
        <p className="text-center text-xs text-muted-foreground -mt-3">
          {firstError?.error || `Pending: ${firstError?.label}`}
        </p>
      )}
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
