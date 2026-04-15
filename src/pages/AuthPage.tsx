import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { LogIn, UserPlus, Mail, Lock, User, Phone, ArrowLeft, Eye, EyeOff, Users, ChevronDown, ChevronUp, Search } from "lucide-react";
import logo from "@/assets/logo.png";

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

const AuthPage = () => {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<"login" | "signup">((searchParams.get("tab") as "signup") || "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // MLM fields
  const [sponsorId, setSponsorId] = useState("");
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorMemberCode, setSponsorMemberCode] = useState("");
  const [sponsorMemberId, setSponsorMemberId] = useState("");
  const [sponsorLoading, setSponsorLoading] = useState(false);
  const [sponsorValid, setSponsorValid] = useState<boolean | null>(null);
  const [position, setPosition] = useState<"left" | "right" | "auto">("auto");
  const [treePreview, setTreePreview] = useState<TreePreview | null>(null);
  const [showTree, setShowTree] = useState(false);

  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Lookup sponsor by member_code (NL1000, NL1001...) or user_id
  const lookupSponsor = async () => {
    if (!sponsorId.trim()) {
      setSponsorValid(null);
      setSponsorName("");
      setTreePreview(null);
      return;
    }
    setSponsorLoading(true);
    try {
      const trimmed = sponsorId.trim().toUpperCase();
      
      // Try finding by member_code first (e.g. NL1000)
      let member: any = null;
      const { data: byCode } = await supabase
        .from("mlm_members")
        .select("id, user_id, status, member_code")
        .eq("member_code", trimmed)
        .eq("status", "active")
        .maybeSingle();
      
      if (byCode) {
        member = byCode;
      } else {
        // Fallback: try by user_id
        const { data: byUserId } = await supabase
          .from("mlm_members")
          .select("id, user_id, status, member_code")
          .eq("user_id", sponsorId.trim())
          .eq("status", "active")
          .maybeSingle();
        member = byUserId;
      }

      if (!member) {
        setSponsorValid(false);
        setSponsorName("");
        setSponsorMemberId("");
        setSponsorMemberCode("");
        setTreePreview(null);
        setSponsorLoading(false);
        return;
      }

      // Get sponsor name
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", member.user_id)
        .maybeSingle();

      setSponsorValid(true);
      setSponsorName(profile?.full_name || "Sponsor");
      setSponsorMemberId(member.id);
      setSponsorMemberCode(member.member_code || "");

      // Get tree preview
      const { data: preview } = await supabase.rpc("get_sponsor_tree_preview", {
        p_sponsor_member_id: member.id,
      });
      if (preview) {
        setTreePreview(preview as unknown as TreePreview);
        setShowTree(true);
      }
    } catch {
      setSponsorValid(false);
    }
    setSponsorLoading(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);
    if (error) {
      toast({ title: "Login failed", description: error.message, variant: "destructive" });
    } else {
      navigate("/dashboard");
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast({ title: "Weak password", description: "Password must be at least 6 characters.", variant: "destructive" });
      return;
    }
    if (!sponsorId.trim()) {
      toast({ title: "Sponsor ID required", description: "Please enter a valid Sponsor ID (e.g. NL1000).", variant: "destructive" });
      return;
    }
    if (!sponsorValid) {
      toast({ title: "Invalid Sponsor", description: "Please verify your Sponsor ID first.", variant: "destructive" });
      return;
    }

    if (position !== "auto" && treePreview) {
      if (position === "left" && !treePreview.left_available) {
        toast({
          title: "Left position already filled",
          description: "Direct left position is taken. The system will use spillover to place you in the left leg.",
        });
      }
      if (position === "right" && !treePreview.right_available) {
        toast({
          title: "Right position already filled",
          description: "Direct right position is taken. The system will use spillover to place you in the right leg.",
        });
      }
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          mobile,
          sponsor_id: sponsorMemberId,
          preferred_position: position === "auto" ? null : position,
        },
        emailRedirectTo: window.location.origin,
      },
    });
    setLoading(false);

    if (error) {
      toast({ title: "Signup failed", description: error.message, variant: "destructive" });
      return;
    }

    const placedPosition = position === "auto" ? "AUTO" : position.toUpperCase();
    toast({
      title: "🎉 ID Created Successfully!",
      description: `Created under Sponsor ${sponsorMemberCode || sponsorId}. Position: ${placedPosition}. Please check your email to verify.`,
    });
    setTab("login");
    setPassword("");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-background flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        {/* Logo & Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <img src={logo} alt="NEWLIFE GLOBAL" className="h-16 mx-auto mb-3 drop-shadow-md" />
          </Link>
          <h1 className="font-display text-2xl font-bold text-foreground">NewLife Global</h1>
          <p className="text-sm text-muted-foreground mt-1">E-Commerce Pvt Ltd</p>
          <p className="text-xs text-primary font-medium mt-1 italic">"Your Growth is Our Mission"</p>
        </div>

        {/* Card */}
        <div className="bg-card rounded-2xl border border-border shadow-[var(--shadow-elevated)] overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-border">
            <button
              onClick={() => setTab("login")}
              className={`flex-1 py-3.5 text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-300 ${
                tab === "login"
                  ? "text-primary border-b-2 border-primary bg-primary/5"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LogIn className="w-4 h-4" /> Login
            </button>
            <button
              onClick={() => setTab("signup")}
              className={`flex-1 py-3.5 text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-300 ${
                tab === "signup"
                  ? "text-primary border-b-2 border-primary bg-primary/5"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <UserPlus className="w-4 h-4" /> Sign Up
            </button>
          </div>

          {/* Forms */}
          <div className="p-6">
            {tab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email" className="text-sm font-medium">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" className="pl-10" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password" className="text-sm font-medium">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="login-password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" className="pl-10 pr-10" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <Button type="submit" className="w-full btn-gold rounded-xl h-11 text-sm font-semibold" disabled={loading}>
                  {loading ? "Signing in..." : "Login"}
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  Admin? Login with your admin credentials.
                </p>
              </form>
            ) : (
              <form onSubmit={handleSignup} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Full Name *</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Your full name" className="pl-10" maxLength={100} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Mobile Number</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+91 98765 43210" className="pl-10" maxLength={15} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Email *</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" className="pl-10" maxLength={255} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Password *</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Min 6 characters" className="pl-10 pr-10" minLength={6} />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Sponsor ID */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Sponsor ID * <span className="text-muted-foreground font-normal">(e.g. NL1000)</span></Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        type="text"
                        value={sponsorId}
                        onChange={(e) => {
                          setSponsorId(e.target.value);
                          setSponsorValid(null);
                          setTreePreview(null);
                        }}
                        required
                        placeholder="Enter Sponsor ID (NL1000)"
                        className="pl-10"
                      />
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={lookupSponsor} disabled={sponsorLoading || !sponsorId.trim()} className="h-10 px-3">
                      <Search className="w-4 h-4" />
                    </Button>
                  </div>
                  {sponsorValid === true && (
                    <p className="text-xs text-green-600 font-medium flex items-center gap-1">
                      ✅ Sponsor: {sponsorName} ({sponsorMemberCode})
                    </p>
                  )}
                  {sponsorValid === false && (
                    <p className="text-xs text-destructive font-medium">❌ Invalid Sponsor ID. Please check and try again.</p>
                  )}
                </div>

                {/* Tree Preview */}
                {treePreview && sponsorValid && (
                  <div className="border border-border rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowTree(!showTree)}
                      className="w-full flex items-center justify-between px-4 py-2.5 bg-secondary/50 text-sm font-medium text-foreground"
                    >
                      <span>📊 Sponsor Tree Preview</span>
                      {showTree ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {showTree && (
                      <div className="p-4 space-y-3">
                        <div className="flex flex-col items-center gap-2">
                          <div className="bg-primary/10 border border-primary/30 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary">
                            {sponsorName} ({sponsorMemberCode})
                          </div>
                          <div className="w-px h-4 bg-border" />
                          <div className="flex gap-6 w-full">
                            {/* Left */}
                            <div className="flex-1 text-center">
                              <div
                                onClick={() => position !== "auto" && setPosition("left")}
                                className={`rounded-lg p-2.5 border-2 cursor-pointer transition-all ${
                                  treePreview.left_available
                                    ? position === "left"
                                      ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                                      : "border-green-500/50 bg-green-50 dark:bg-green-950/20 hover:border-green-500"
                                    : "border-red-500/50 bg-red-50 dark:bg-red-950/20"
                                }`}
                              >
                                <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">LEFT</p>
                                {treePreview.left_available ? (
                                  <p className="text-xs text-green-600 font-medium">🟢 Available</p>
                                ) : (
                                  <p className="text-xs text-red-600 font-medium">🔴 {treePreview.left_child?.name} ({treePreview.left_child?.member_code})</p>
                                )}
                              </div>
                              <p className="text-[10px] text-muted-foreground mt-1">Team: {treePreview.left_count}</p>
                            </div>
                            {/* Right */}
                            <div className="flex-1 text-center">
                              <div
                                onClick={() => position !== "auto" && setPosition("right")}
                                className={`rounded-lg p-2.5 border-2 cursor-pointer transition-all ${
                                  treePreview.right_available
                                    ? position === "right"
                                      ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                                      : "border-green-500/50 bg-green-50 dark:bg-green-950/20 hover:border-green-500"
                                    : "border-red-500/50 bg-red-50 dark:bg-red-950/20"
                                }`}
                              >
                                <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">RIGHT</p>
                                {treePreview.right_available ? (
                                  <p className="text-xs text-green-600 font-medium">🟢 Available</p>
                                ) : (
                                  <p className="text-xs text-red-600 font-medium">🔴 {treePreview.right_child?.name} ({treePreview.right_child?.member_code})</p>
                                )}
                              </div>
                              <p className="text-[10px] text-muted-foreground mt-1">Team: {treePreview.right_count}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Placement Mode Toggle */}
                {sponsorValid && (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Placement Mode</Label>
                    <div className="flex gap-2">
                      {(["auto", "left", "right"] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setPosition(opt)}
                          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border-2 transition-all ${
                            position === opt
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/50"
                          }`}
                        >
                          {opt === "auto" ? "🤖 Auto" : opt === "left" ? "⬅️ Left" : "➡️ Right"}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {position === "auto"
                        ? "System will place you in the best available position."
                        : position === "left"
                        ? treePreview?.left_available
                          ? "You will be placed directly on the LEFT of your sponsor."
                          : "Left position is taken. Spillover will place you deeper in the left leg."
                        : treePreview?.right_available
                        ? "You will be placed directly on the RIGHT of your sponsor."
                        : "Right position is taken. Spillover will place you deeper in the right leg."}
                    </p>
                  </div>
                )}

                <Button type="submit" className="w-full btn-gold rounded-xl h-11 text-sm font-semibold" disabled={loading}>
                  {loading ? "Creating account..." : "Sign Up"}
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  By signing up you agree to our terms & conditions.
                </p>
              </form>
            )}
          </div>
        </div>

        {/* Back link */}
        <div className="text-center mt-6">
          <Link to="/" className="text-sm text-muted-foreground hover:text-primary inline-flex items-center gap-1 transition-colors">
            <ArrowLeft className="w-3 h-3" /> Back to website
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
