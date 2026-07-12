import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import {
  CheckCircle2, Copy, MessageCircle, Mail, ShieldAlert,
  LogIn, HeadphonesIcon, UserCheck, ShoppingBag, GraduationCap,
  Rocket, ClipboardCheck, Sparkles, Eye, EyeOff
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import SEO from "@/components/SEO";
import logo from "@/assets/logo.png";

/**
 * Welcome / Account Activation page.
 * Reads details from either navigation state (preferred, from create flow)
 * or URL query params (for direct sharing).
 * Example: /welcome?member_name=Ravi&member_id=NL482917151226&email=x@y.com&password=Temp%40123&sponsor_id=NL136046200626
 */

const BRAND_PRIMARY = "#0B5ED7"; // Royal Blue
const BRAND_SECONDARY = "#198754"; // Emerald Green
const SUPPORT_WA = "919087843077";

const useActivationDetails = () => {
  const [params] = useSearchParams();
  const { state } = useLocation() as { state: Record<string, string> | null };

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const defaultLogin = `${origin}/auth`;

  return {
    member_name: state?.member_name || params.get("member_name") || "New Member",
    member_id:   state?.member_id   || params.get("member_id")   || "—",
    email:       state?.email       || params.get("email")       || "—",
    password:    state?.password    || params.get("password")    || "",
    login_url:   state?.login_url   || params.get("login_url")   || defaultLogin,
    sponsor_id:  state?.sponsor_id  || params.get("sponsor_id")  || "—",
  };
};

const NEXT_STEPS = [
  { icon: LogIn,          label: "Login to your account" },
  { icon: UserCheck,      label: "Complete your Profile" },
  { icon: ClipboardCheck, label: "Complete KYC Verification" },
  { icon: ShoppingBag,    label: "Browse Products" },
  { icon: GraduationCap,  label: "Attend Business Training" },
  { icon: Rocket,         label: "Start Your Business Journey" },
];

const CopyRow = ({ label, value, masked = false }: { label: string; value: string; masked?: boolean }) => {
  const [show, setShow] = useState(!masked);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch { toast.error("Copy failed"); }
  };
  const display = masked && !show ? "•".repeat(Math.max(6, value.length)) : value;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-white/70 dark:bg-white/5 backdrop-blur border border-black/5 dark:border-white/10 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</p>
        <p className="font-mono text-sm md:text-base font-bold text-foreground truncate mt-0.5">{display}</p>
      </div>
      <div className="flex items-center gap-1">
        {masked && (
          <button
            onClick={() => setShow((s) => !s)}
            className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-muted-foreground"
            aria-label={show ? "Hide" : "Show"}
          >
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
        <button
          onClick={copy}
          className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-muted-foreground"
          aria-label={`Copy ${label}`}
        >
          <Copy className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const WelcomeActivation = () => {
  const d = useActivationDetails();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(t);
  }, []);

  const waMessage = useMemo(() => {
    return encodeURIComponent(
`🎉 *Welcome to NEWLIFE GLOBAL!*

Dear ${d.member_name},

Congratulations! Your NEWLIFE account has been *successfully activated*.

👤 *Member ID:* ${d.member_id}
📧 *Email:* ${d.email}
🔑 *Password:* ${d.password}
🌐 *Login:* ${d.login_url}
🤝 *Sponsor ID:* ${d.sponsor_id}

✅ Login & complete your profile
✅ Complete KYC Verification
✅ Browse Products
✅ Attend Business Training
✅ Start Your Business Journey

⚠️ Keep your credentials confidential. Please change your password after first login.

_"Your Growth Is Our Mission"_
— NEWLIFE GLOBAL E-COMMERCE PVT LTD`
    );
  }, [d]);

  const mailtoHref = useMemo(() => {
    const subject = encodeURIComponent("Welcome to NEWLIFE GLOBAL — Your Account is Active");
    const body = decodeURIComponent(waMessage).replace(/\*/g, "");
    return `mailto:${d.email !== "—" ? d.email : ""}?subject=${subject}&body=${encodeURIComponent(body)}`;
  }, [waMessage, d.email]);

  const whatsappHref = `https://wa.me/?text=${waMessage}`;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#EEF4FF] via-white to-[#E8F7EF] dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full border-4 border-[#0B5ED7]/20 border-t-[#0B5ED7] animate-spin" />
          <p className="text-sm text-muted-foreground font-medium">Activating your NEWLIFE account…</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <SEO
        title="Welcome to NEWLIFE GLOBAL — Account Activated"
        description="Your NEWLIFE Global account is active. Login, complete KYC, and start your business journey."
        path="/welcome"
      />
      <main
        className="min-h-screen relative overflow-hidden bg-gradient-to-br from-[#EEF4FF] via-white to-[#E8F7EF] dark:from-slate-950 dark:via-slate-900 dark:to-slate-950"
      >
        {/* Decorative blobs */}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full opacity-20 blur-3xl" style={{ background: BRAND_PRIMARY }} />
          <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full opacity-20 blur-3xl" style={{ background: BRAND_SECONDARY }} />
        </div>

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 py-10 md:py-16">
          {/* Hero */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="text-center mb-8"
          >
            <div className="flex justify-center mb-4">
              <img src={logo} alt="NEWLIFE GLOBAL" className="h-14 md:h-16" />
            </div>
            <motion.div
              initial={{ scale: 0 }} animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 15 }}
              className="mx-auto w-20 h-20 md:w-24 md:h-24 rounded-full flex items-center justify-center mb-4 shadow-lg"
              style={{ background: `linear-gradient(135deg, ${BRAND_PRIMARY}, ${BRAND_SECONDARY})` }}
            >
              <motion.div
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ delay: 0.5, duration: 0.6 }}
              >
                <CheckCircle2 className="w-10 h-10 md:w-12 md:h-12 text-white" strokeWidth={2.5} />
              </motion.div>
            </motion.div>
            <h1 className="font-display text-3xl md:text-5xl font-extrabold text-foreground flex items-center justify-center gap-2 flex-wrap">
              <span>🎉</span>
              <span>Welcome to <span style={{ color: BRAND_PRIMARY }}>NEWLIFE</span> <span style={{ color: BRAND_SECONDARY }}>GLOBAL</span>!</span>
            </h1>
            <p className="text-muted-foreground mt-3 text-sm md:text-base">
              Dear <span className="font-semibold text-foreground">{d.member_name}</span>, congratulations!
              Your NEWLIFE account has been <span className="font-semibold" style={{ color: BRAND_SECONDARY }}>successfully activated</span>.
            </p>
            <p className="italic text-xs md:text-sm text-muted-foreground mt-1">"Your Growth Is Our Mission"</p>
          </motion.div>

          {/* Glassmorphism details card */}
          <motion.div
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.5 }}
          >
            <Card className="border-0 shadow-2xl overflow-hidden bg-white/60 dark:bg-white/5 backdrop-blur-xl ring-1 ring-black/5 dark:ring-white/10">
              <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${BRAND_PRIMARY}, ${BRAND_SECONDARY})` }} />
              <CardContent className="p-6 md:p-8 grid md:grid-cols-[1fr_auto] gap-6 items-start">
                <div className="space-y-3">
                  <CopyRow label="Member ID" value={d.member_id} />
                  <CopyRow label="Email" value={d.email} />
                  {d.password && <CopyRow label="Password" value={d.password} masked />}
                  <CopyRow label="Login Portal" value={d.login_url} />
                  <CopyRow label="Sponsor ID" value={d.sponsor_id} />
                </div>
                <div className="flex flex-col items-center gap-3 md:pt-2">
                  <div className="p-3 rounded-2xl bg-white shadow-md ring-1 ring-black/5">
                    <QRCodeSVG value={d.login_url} size={140} fgColor={BRAND_PRIMARY} />
                  </div>
                  <p className="text-[11px] text-muted-foreground text-center max-w-[160px]">
                    Scan to open the login portal on your phone
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Next Steps */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.5 }}
            className="mt-8"
          >
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5" style={{ color: BRAND_PRIMARY }} />
              <h2 className="font-display text-lg md:text-xl font-bold text-foreground">Next Steps</h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {NEXT_STEPS.map((s, i) => (
                <motion.div
                  key={s.label}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 + i * 0.05 }}
                  className="flex items-center gap-3 rounded-xl bg-white/70 dark:bg-white/5 backdrop-blur border border-black/5 dark:border-white/10 px-4 py-3 hover:shadow-md transition-all hover:-translate-y-0.5"
                >
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: `linear-gradient(135deg, ${BRAND_PRIMARY}22, ${BRAND_SECONDARY}22)` }}
                  >
                    <s.icon className="w-4 h-4" style={{ color: BRAND_PRIMARY }} />
                  </div>
                  <span className="text-sm font-medium text-foreground">{s.label}</span>
                  <CheckCircle2 className="w-4 h-4 ml-auto flex-shrink-0" style={{ color: BRAND_SECONDARY }} />
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Security notice */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}
            role="alert"
            className="mt-6 rounded-xl border border-yellow-300 dark:border-yellow-700/50 bg-yellow-50 dark:bg-yellow-500/10 p-4 flex items-start gap-3"
          >
            <ShieldAlert className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-yellow-900 dark:text-yellow-100">
              <span className="font-semibold">Security Notice: </span>
              Keep your login credentials confidential. After your first login, please change your password immediately for better security.
            </p>
          </motion.div>

          {/* Actions */}
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}
            className="mt-8 grid sm:grid-cols-2 gap-3"
          >
            <Button asChild size="lg" className="h-12 text-base font-semibold text-white shadow-lg" style={{ background: BRAND_PRIMARY }}>
              <a href={d.login_url}>
                <LogIn className="w-5 h-5 mr-2" /> Login Now
              </a>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 text-base font-semibold">
              <a href={`https://wa.me/${SUPPORT_WA}`} target="_blank" rel="noopener noreferrer">
                <HeadphonesIcon className="w-5 h-5 mr-2" /> Contact Support
              </a>
            </Button>
          </motion.div>

          {/* Share row */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}
            className="mt-4 flex flex-wrap justify-center gap-2"
          >
            <Button asChild variant="secondary" size="sm">
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="w-4 h-4 mr-2" /> Share on WhatsApp
              </a>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <a href={mailtoHref}>
                <Mail className="w-4 h-4 mr-2" /> Send by Email
              </a>
            </Button>
          </motion.div>

          {/* Footer */}
          <footer className="mt-12 text-center text-xs text-muted-foreground">
            <p className="font-display font-bold text-sm text-foreground">
              NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED
            </p>
            <p className="italic mt-1">"Your Growth Is Our Mission"</p>
            <p className="mt-3">
              <Link to="/" className="hover:underline">Home</Link>
              <span className="mx-2">·</span>
              <Link to="/privacy" className="hover:underline">Privacy</Link>
              <span className="mx-2">·</span>
              <Link to="/terms" className="hover:underline">Terms</Link>
            </p>
          </footer>
        </div>
      </main>
    </>
  );
};

export default WelcomeActivation;
