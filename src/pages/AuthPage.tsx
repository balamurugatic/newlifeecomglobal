import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { LogIn, UserPlus, Mail, Lock, Eye, EyeOff, ArrowLeft, CheckCircle } from "lucide-react";
import logo from "@/assets/logo.png";
import SEO from "@/components/SEO";
import SignupStep1Personal from "@/components/signup/SignupStep1Personal";
import SignupStep2Sponsor from "@/components/signup/SignupStep2Sponsor";
import SignupStep3Package from "@/components/signup/SignupStep3Package";
import SignupStep4Payment from "@/components/signup/SignupStep4Payment";
import { withPlacementRetry } from "@/lib/placementRetry";

interface TreePreview {
  sponsor_id: string;
  sponsor_user_id: string;
  sponsor_member_code: string;
  left_available: boolean;
  right_available: boolean;
  left_child: { name: string; package: string; status: string; member_code: string } | null;
  right_child: { name: string; package: string; status: string; member_code: string } | null;
  left_count: number;
  right_count: number;
}

const steps = ["Personal Info", "Sponsor & Position", "Package", "Payment"];

const AuthPage = () => {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<"login" | "signup">((searchParams.get("tab") as "signup") || "login");

  // Login fields
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Signup multi-step
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");

  // Sponsor (pre-fill from ?ref=NL1000&pos=left when coming from "Add Member" slot)
  const refParam = searchParams.get("ref") || "";
  const posParam = searchParams.get("pos");
  const [sponsorId, setSponsorId] = useState(refParam);
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorMemberCode, setSponsorMemberCode] = useState("");
  const [sponsorMemberId, setSponsorMemberId] = useState("");
  const [sponsorValid, setSponsorValid] = useState<boolean | null>(null);
  const [position, setPosition] = useState<"left" | "right" | "auto">(
    posParam === "left" || posParam === "right" ? posParam : "auto"
  );
  const [treePreview, setTreePreview] = useState<TreePreview | null>(null);

  // Package
  const [selectedPackage, setSelectedPackage] = useState("");

  // Payment
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentFile, setPaymentFile] = useState<File | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Success
  const [signupSuccess, setSignupSuccess] = useState(false);

  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const identifier = loginEmail.trim();
    if (!identifier || !loginPassword) {
      setLoading(false);
      toast({ title: "Login failed", description: "Enter your User ID or Email and password", variant: "destructive" });
      return;
    }
    try {
      let emailToUse = identifier;
      const looksLikeEmail = identifier.includes("@");
      if (!looksLikeEmail) {
        const { data: resolved, error: resErr } = await supabase.rpc("resolve_login_identifier", { p_identifier: identifier });
        if (resErr || !resolved) {
          setLoading(false);
          toast({ title: "Login failed", description: "User ID not found. Check your User ID or use your Email.", variant: "destructive" });
          return;
        }
        emailToUse = resolved as string;
      }
      const { error } = await signIn(emailToUse, loginPassword);
      setLoading(false);
      if (error) {
        const msg = looksLikeEmail
          ? "Invalid Email or password. Please try again."
          : "Invalid password for this User ID. Please try again.";
        toast({ title: "Login failed", description: msg, variant: "destructive" });
      } else {
        navigate("/dashboard");
      }
    } catch (err: any) {
      setLoading(false);
      toast({ title: "Login failed", description: err?.message || "Unexpected error", variant: "destructive" });
    }
  };


  const handleSignup = async () => {
    setLoading(true);
    try {
      // 1. Sign up the user
      const { data: signupData, error: signupError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            mobile,
            sponsor_id: sponsorMemberId,
            preferred_position: position === "auto" ? null : position,
            selected_package: selectedPackage,
            payment_method: paymentMethod,
          },
          emailRedirectTo: window.location.origin,
        },
      });

      if (signupError) throw signupError;

      // 2. Upload payment screenshot
      if (paymentFile && signupData.user) {
        const fileExt = paymentFile.name.split(".").pop();
        const filePath = `${signupData.user.id}/${Date.now()}.${fileExt}`;
        await supabase.storage.from("payment-proofs").upload(filePath, paymentFile);
      }

      // 3. Auto-generate Welcome Letter + GST Invoice (fire-and-forget)
      if (signupData.user) {
        const uid = signupData.user.id;
        const amountMap: Record<string, number> = {
          "2490": 2490, Starter: 2490,
          "4990": 4990, "4999": 4999, Silver: 4990,
          "9999": 9999, Gold: 9999,
        };
        const amt = amountMap[selectedPackage] || 2490;

        // If no sponsor selected, fall back to admin root
        let effectiveSponsorId = sponsorMemberId;
        if (!effectiveSponsorId) {
          const { data: adminRoot } = await supabase.rpc("get_admin_root_member");
          const root: any = Array.isArray(adminRoot) ? adminRoot[0] : adminRoot;
          if (root?.id) effectiveSponsorId = root.id;
        }

        // Place into MLM tree under sponsor (or admin)
        if (effectiveSponsorId) {
          await withPlacementRetry(() => supabase.rpc("auto_place_member", {
            p_sponsor_id: effectiveSponsorId,
            p_user_id: uid,
            p_package: selectedPackage,
            p_preferred_position: position === "auto" ? null : position,
          }));
        }

        Promise.allSettled([
          supabase.functions.invoke("generate-user-document", {
            body: { user_id: uid, document_type: "welcome_letter" },
          }),
          supabase.functions.invoke("generate-user-document", {
            body: { user_id: uid, document_type: "gst_invoice", package_name: selectedPackage, amount: amt },
          }),
          supabase.functions.invoke("send-welcome-email", {
            body: { email, full_name: fullName, member_code: null, password, sponsor_id: sponsorMemberCode || sponsorId },
          }),
        ]).catch((e) => console.warn("post-signup automation:", e));
      }

      setSignupSuccess(true);
    } catch (err: any) {
      toast({ title: "Signup failed", description: err.message, variant: "destructive" });
    }
    setLoading(false);
  };

  if (signupSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-background flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md text-center">
          <div className="bg-card rounded-2xl border border-border shadow-[var(--shadow-elevated)] p-8">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground mb-2">🎉 Registration Submitted!</h2>
            <p className="text-sm text-muted-foreground mb-1">
              Your ID has been created under Sponsor <strong>{sponsorMemberCode || sponsorId}</strong>
            </p>
            <p className="text-sm text-muted-foreground mb-1">
              Position: <strong>{position === "auto" ? "AUTO" : position.toUpperCase()}</strong> | Package: <strong>{selectedPackage}</strong>
            </p>
            <div className="bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-500/30 rounded-lg p-3 mt-4 mb-4">
              <p className="text-xs font-medium text-yellow-700 dark:text-yellow-400">
                ⏳ Status: Pending Approval
              </p>
              <p className="text-[10px] text-yellow-600 dark:text-yellow-500 mt-1">
                Admin will verify your payment and approve your registration. Please check your email for verification.
              </p>
            </div>
            <Button onClick={() => { setTab("login"); setSignupSuccess(false); setStep(1); }} className="w-full btn-gold rounded-xl h-11">
              Go to Login
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-background flex items-center justify-center px-4 py-8">
      <SEO
        title="Sign In or Sign Up | NEWLIFE Distributor Login"
        description="Sign in to your NEWLIFE distributor account or register as a new member to start your wellness business journey."
        path="/login"
      />
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-6">
          <Link to="/" className="inline-block">
            <img src={logo} alt="NEWLIFE GLOBAL" className="h-14 mx-auto mb-2 drop-shadow-md" />
          </Link>
          <h1 className="font-display text-xl font-bold text-foreground">NewLife Global</h1>
          <p className="text-xs text-muted-foreground">E-Commerce Pvt Ltd</p>
        </div>

        {/* Card */}
        <div className="bg-card rounded-2xl border border-border shadow-[var(--shadow-elevated)] overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-border">
            <button
              onClick={() => { setTab("login"); setStep(1); }}
              className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                tab === "login" ? "text-primary border-b-2 border-primary bg-primary/5" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LogIn className="w-4 h-4" /> Login
            </button>
            <button
              onClick={() => setTab("signup")}
              className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                tab === "signup" ? "text-primary border-b-2 border-primary bg-primary/5" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <UserPlus className="w-4 h-4" /> Sign Up
            </button>
          </div>

          <div className="p-6">
            {tab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email" className="text-sm font-medium">User ID / Email ID</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="login-email" type="text" autoComplete="username" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required placeholder="Enter User ID or Email ID" className="pl-10" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password" className="text-sm font-medium">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="login-password" type={showPassword ? "text" : "password"} value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required placeholder="••••••••" className="pl-10 pr-10" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <Button type="submit" className="w-full btn-gold rounded-xl h-11 text-sm font-semibold" disabled={loading}>
                  {loading ? "Signing in..." : "Login"}
                </Button>
                <p className="text-center text-xs text-muted-foreground">Admin? Login with your admin credentials.</p>
              </form>
            ) : (
              <div>
                {/* Step Indicator */}
                <div className="flex items-center justify-between mb-6">
                  {steps.map((s, i) => (
                    <div key={s} className="flex items-center">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        i + 1 <= step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      }`}>
                        {i + 1}
                      </div>
                      {i < steps.length - 1 && (
                        <div className={`w-6 sm:w-10 h-0.5 mx-1 transition-all ${
                          i + 1 < step ? "bg-primary" : "bg-muted"
                        }`} />
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground text-center mb-4 font-medium">
                  Step {step}: {steps[step - 1]}
                </p>

                {step === 1 && (
                  <SignupStep1Personal
                    fullName={fullName} setFullName={setFullName}
                    mobile={mobile} setMobile={setMobile}
                    email={email} setEmail={setEmail}
                    password={password} setPassword={setPassword}
                    onNext={() => setStep(2)}
                  />
                )}
                {step === 2 && (
                  <SignupStep2Sponsor
                    sponsorId={sponsorId} setSponsorId={setSponsorId}
                    sponsorName={sponsorName} setSponsorName={setSponsorName}
                    sponsorMemberCode={sponsorMemberCode} setSponsorMemberCode={setSponsorMemberCode}
                    sponsorMemberId={sponsorMemberId} setSponsorMemberId={setSponsorMemberId}
                    sponsorValid={sponsorValid} setSponsorValid={setSponsorValid}
                    position={position} setPosition={setPosition}
                    treePreview={treePreview} setTreePreview={setTreePreview}
                    onNext={() => setStep(3)} onBack={() => setStep(1)}
                  />
                )}
                {step === 3 && (
                  <SignupStep3Package
                    selectedPackage={selectedPackage} setSelectedPackage={setSelectedPackage}
                    onNext={() => setStep(4)} onBack={() => setStep(2)}
                  />
                )}
                {step === 4 && (
                  <SignupStep4Payment
                    paymentMethod={paymentMethod} setPaymentMethod={setPaymentMethod}
                    paymentFile={paymentFile} setPaymentFile={setPaymentFile}
                    termsAccepted={termsAccepted} setTermsAccepted={setTermsAccepted}
                    selectedPackage={selectedPackage}
                    onBack={() => setStep(3)} onSubmit={handleSignup}
                    loading={loading}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        <div className="text-center mt-4">
          <Link to="/" className="text-sm text-muted-foreground hover:text-primary inline-flex items-center gap-1 transition-colors">
            <ArrowLeft className="w-3 h-3" /> Back to website
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
