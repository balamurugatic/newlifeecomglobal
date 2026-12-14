import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  ShieldCheck,
  ArrowLeft,
  Mail,
  Lock,
  Eye,
  EyeOff,
  TrendingUp,
  Coins,
  Network,
  BarChart3,
  Sparkles,
} from "lucide-react";
import logo from "@/assets/logo.png";
import heroImg from "@/assets/admin-login-hero.jpg";
import SEO from "@/components/SEO";

const AdminLogin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await signIn(email, password);
    if (!error) {
      // IP allowlist check runs with the signed-in session
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        const { data: ipRes } = await supabase.functions.invoke("admin-ip-check");
        if (ipRes && ipRes.allowed === false) {
          await supabase.auth.signOut();
          setLoading(false);
          toast({ title: "Access denied", description: "Your network is not on the admin allowlist.", variant: "destructive" });
          return;
        }
      } catch { /* fail-open */ }
    }
    setLoading(false);
    if (error) {
      toast({ title: "Login failed", description: error.message, variant: "destructive" });
    } else {
      sessionStorage.removeItem("admin_2fa_passed_at");
      navigate("/admin");
    }
  };

  return (
    <>
      <SEO
        title="Admin Login | NEWLIFE GLOBAL E-Commerce"
        description="Secure admin login portal for NEWLIFE GLOBAL E-Commerce. Sign in to manage orders, MLM, CRM, payouts and more."
        path="/admin/login"
      />
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-gradient-to-br from-[hsl(220,100%,98%)] via-white to-[hsl(260,100%,98%)] overflow-hidden">
      {/* LEFT SECTION (60%) */}
      <div className="relative hidden lg:flex lg:w-3/5 overflow-hidden bg-gradient-to-br from-[#1e3a8a] via-[#2563EB] to-[#7C3AED]">
        {/* Animated glow blobs */}
        <div className="absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full bg-[#7C3AED]/40 blur-3xl animate-pulse" />
        <div
          className="absolute bottom-0 right-0 w-[600px] h-[600px] rounded-full bg-[#2563EB]/40 blur-3xl animate-pulse"
          style={{ animationDelay: "1s" }}
        />
        <div
          className="absolute top-1/3 right-1/4 w-[300px] h-[300px] rounded-full bg-pink-500/20 blur-3xl animate-pulse"
          style={{ animationDelay: "2s" }}
        />

        {/* Subtle grid */}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        {/* Floating mini-cards */}
        <div className="absolute top-20 left-16 bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-4 py-3 shadow-2xl animate-[float_6s_ease-in-out_infinite] flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-[10px] text-white/70 leading-none">Revenue</p>
            <p className="text-white font-bold text-sm">+248%</p>
          </div>
        </div>

        <div
          className="absolute top-40 right-20 bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-4 py-3 shadow-2xl animate-[float_7s_ease-in-out_infinite] flex items-center gap-2"
          style={{ animationDelay: "1.5s" }}
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-yellow-400 to-amber-600 flex items-center justify-center">
            <Coins className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-[10px] text-white/70 leading-none">Earnings</p>
            <p className="text-white font-bold text-sm">₹ 1.2 Cr</p>
          </div>
        </div>

        <div
          className="absolute bottom-32 left-12 bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-4 py-3 shadow-2xl animate-[float_8s_ease-in-out_infinite] flex items-center gap-2"
          style={{ animationDelay: "0.7s" }}
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center">
            <Network className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-[10px] text-white/70 leading-none">Network</p>
            <p className="text-white font-bold text-sm">12,480</p>
          </div>
        </div>

        <div
          className="absolute bottom-44 right-16 bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl px-4 py-3 shadow-2xl animate-[float_5.5s_ease-in-out_infinite]"
          style={{ animationDelay: "2.2s" }}
        >
          <BarChart3 className="w-5 h-5 text-white" />
        </div>

        {/* Hero illustration */}
        <div className="relative z-10 flex items-center justify-center w-full h-full px-12">
          <div className="relative w-full max-w-lg">
            <div className="absolute inset-0 bg-white/10 rounded-full blur-3xl" />
            <img
              src={heroImg}
              alt="Secure admin dashboard illustration"
              width={1024}
              height={1024}
              className="relative w-full h-auto drop-shadow-2xl animate-[float_6s_ease-in-out_infinite]"
            />
          </div>
        </div>

        {/* Bottom text overlay */}
        <div className="absolute bottom-12 left-12 right-12 text-white z-10 animate-fade-in">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/20 rounded-full px-3 py-1 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
            <span className="text-xs font-medium">NEWLIFE Global E-Commerce</span>
          </div>
          <h1 className="font-display text-4xl xl:text-5xl font-bold leading-tight mb-2">
            Welcome to <span className="bg-gradient-to-r from-yellow-300 to-pink-300 bg-clip-text text-transparent">NEWLIFE</span>
          </h1>
          <p className="text-xl xl:text-2xl font-semibold text-white/90 mb-2">
            Your Growth Is Our Mission
          </p>
          <p className="text-sm text-white/70">Secure. Scalable. Successful.</p>
        </div>
      </div>

      {/* RIGHT SECTION (40%) */}
      <div className="relative flex-1 lg:w-2/5 flex items-center justify-center px-5 py-10 sm:px-8">
        {/* Mobile background blobs */}
        <div className="lg:hidden absolute -top-20 -right-20 w-72 h-72 rounded-full bg-[#7C3AED]/20 blur-3xl" />
        <div className="lg:hidden absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-[#2563EB]/20 blur-3xl" />

        <div className="w-full max-w-md animate-fade-in">
          {/* Logo */}
          <div className="text-center mb-6">
            <Link to="/" className="inline-block">
              <img src={logo} alt="NEWLIFE GLOBAL" className="h-14 mx-auto drop-shadow-md" />
            </Link>
          </div>

          {/* Glassmorphism card */}
          <div className="relative">
            <div className="absolute -inset-0.5 bg-gradient-to-r from-[#2563EB] to-[#7C3AED] rounded-3xl blur opacity-30" />
            <div className="relative bg-white/70 backdrop-blur-xl border border-white/60 rounded-3xl shadow-[0_20px_60px_-15px_rgba(37,99,235,0.25)] p-7 sm:p-8">
              {/* Header */}
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#7C3AED] shadow-lg shadow-blue-500/30 mb-3">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#111827]">Admin Login</h2>
                <p className="text-sm text-gray-500 mt-1">Access your dashboard securely</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Email */}
                <div className="space-y-1.5">
                  <Label htmlFor="admin-email" className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
                    Email Address
                  </Label>
                  <div className="relative group">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#2563EB] transition-colors" />
                    <Input
                      id="admin-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="admin@newlifeglobal.com"
                      className="pl-10 h-12 bg-white/80 border-gray-200 rounded-xl focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 focus-visible:border-[#2563EB] transition-all"
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <Label htmlFor="admin-password" className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
                    Password
                  </Label>
                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-[#2563EB] transition-colors" />
                    <Input
                      id="admin-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="pl-10 pr-11 h-12 bg-white/80 border-gray-200 rounded-xl focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 focus-visible:border-[#2563EB] transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#2563EB] transition-colors"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Remember + Forgot */}
                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <Checkbox
                      checked={remember}
                      onCheckedChange={(v) => setRemember(v === true)}
                      className="border-gray-300 data-[state=checked]:bg-[#2563EB] data-[state=checked]:border-[#2563EB]"
                    />
                    <span className="text-sm text-gray-600">Remember me</span>
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-sm font-medium text-[#2563EB] hover:text-[#7C3AED] transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>

                {/* Submit */}
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl text-sm font-semibold text-white border-0 bg-gradient-to-r from-[#2563EB] to-[#7C3AED] hover:shadow-[0_10px_30px_-5px_rgba(124,58,237,0.6)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                >
                  {loading ? "Signing in..." : "Sign In Securely"}
                </Button>

                {/* Trust */}
                <div className="flex items-center justify-center gap-2 pt-2">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-xs text-gray-500">Secure Login · 256-bit SSL</span>
                </div>
              </form>
            </div>
          </div>

          {/* Footer */}
          <div className="text-center mt-5 space-y-2">
            <p className="text-[11px] text-gray-400">
              🔒 Protected by advanced encryption
            </p>
            <Link
              to="/"
              className="text-sm text-gray-500 hover:text-[#2563EB] inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3 h-3" /> Back to website
            </Link>
          </div>
        </div>
      </div>

      {/* Local keyframes */}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-14px); }
        }
      `}</style>
    </div>
    </>
  );
};

export default AdminLogin;
