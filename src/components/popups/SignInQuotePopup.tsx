import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Quote {
  id: string;
  quote_text: string;
  quote_text_ta: string | null;
  tag: string;
  tag_ta: string | null;
}

const STORAGE_PREFIX = "newlife_signin_quote_shown:";
const keyFor = (userId: string) => `${STORAGE_PREFIX}${userId}`;

type LangPref = "en" | "ta" | "both";

const SignInQuotePopup = () => {
  const [open, setOpen] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [userName, setUserName] = useState("");
  const [langPref, setLangPref] = useState<LangPref>("both");

  // Cross-tab sync: if another tab marks ANY user's popup as shown, close it here too
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key || !e.key.startsWith(STORAGE_PREFIX)) return;
      if (e.newValue) {
        setAnimate(false);
        setTimeout(() => setOpen(false), 300);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      // On sign-out, clear only the current user's flag (other users' flags untouched)
      if (event === "SIGNED_OUT") {
        // We don't know which user signed out from this event payload reliably,
        // so clear all per-user flags for this device to be safe.
        Object.keys(localStorage)
          .filter((k) => k.startsWith(STORAGE_PREFIX))
          .forEach((k) => localStorage.removeItem(k));
        return;
      }
      // Only react to a real sign-in
      if (event !== "SIGNED_IN" || !session?.user) return;
      const userKey = keyFor(session.user.id);
      // Per-user suppression: each user has independent flag on this device
      if (localStorage.getItem(userKey)) return;
      // Mark immediately so other tabs receiving the same SIGNED_IN won't also open it
      localStorage.setItem(userKey, new Date().toISOString());

      // Fetch name + language preference in parallel
      const [{ data: prof }, { data: settings }] = await Promise.all([
        supabase.from("profiles").select("full_name").eq("user_id", session.user.id).maybeSingle(),
        supabase.from("user_settings" as any).select("popup_language").eq("user_id", session.user.id).maybeSingle(),
      ]);
      if (prof?.full_name) setUserName(prof.full_name.split(" ")[0]);
      const pref = ((settings as any)?.popup_language as LangPref) || "both";
      setLangPref(pref);

      // Fetch random active quote
      const { data: quotes } = await supabase
        .from("daily_quotes")
        .select("id, quote_text, quote_text_ta, tag, tag_ta")
        .eq("active", true);

      if (quotes && quotes.length > 0) {
        setQuote(quotes[Math.floor(Math.random() * quotes.length)] as Quote);
        setTimeout(() => {
          setOpen(true);
          setTimeout(() => setAnimate(true), 50);
        }, 600);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleClose = () => {
    setAnimate(false);
    setTimeout(() => setOpen(false), 300);
  };

  if (!open || !quote) return null;

  return (
    <div
      className={`fixed inset-0 z-[110] flex items-center justify-center p-4 transition-opacity duration-300 ${
        animate ? "opacity-100" : "opacity-0"
      }`}
      style={{ backgroundColor: "hsl(0 0% 0% / 0.55)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl transition-all duration-500 ${
          animate ? "scale-100 translate-y-0 opacity-100" : "scale-90 translate-y-8 opacity-0"
        }`}
      >
        <div className="bg-gradient-to-br from-blue-600 via-purple-600 to-amber-400 p-7 pt-9 relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/20 blur-2xl" />
          <div className="absolute -bottom-20 -left-10 w-56 h-56 rounded-full bg-white/15 blur-3xl" />

          <button
            onClick={handleClose}
            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md flex items-center justify-center transition"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-white" />
          </button>

          <div className="relative z-[1] text-center pt-4">
            {userName && (
              <div className="text-white/95 text-sm font-medium mb-2">
                {langPref === "ta"
                  ? `மீண்டும் வரவேற்கிறோம், ${userName} 👋`
                  : langPref === "en"
                  ? `Welcome back, ${userName} 👋`
                  : `Welcome back, ${userName} 👋 · மீண்டும் வரவேற்கிறோம்`}
              </div>
            )}

            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/25 backdrop-blur-md mb-4 text-white border border-white/30">
              <Sparkles className="w-4 h-4" />
              <span className="text-xs font-semibold tracking-wider uppercase">
                {langPref === "ta"
                  ? "நேர்மறையாக இருங்கள்"
                  : langPref === "en"
                  ? "Stay Positive"
                  : "Stay Positive · நேர்மறையாக இருங்கள்"}
              </span>
            </div>

            <div className="text-5xl mb-4 drop-shadow-lg">✨</div>

            {/* English quote */}
            {(langPref === "en" || langPref === "both") && (
              <p
                className="text-xl font-bold leading-snug mb-3 text-white drop-shadow"
                style={{ fontFamily: "var(--font-display)" }}
              >
                "{quote.quote_text}"
              </p>
            )}

            {/* Tamil quote */}
            {(langPref === "ta" || langPref === "both") && quote.quote_text_ta && (
              <>
                {langPref === "both" && <div className="my-3 h-px bg-white/30" />}
                <p
                  className="text-xl font-bold leading-snug mb-4 text-white/95 drop-shadow"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  "{quote.quote_text_ta}"
                </p>
              </>
            )}

            <Button
              onClick={handleClose}
              size="lg"
              className="bg-white text-foreground hover:bg-white/95 font-semibold rounded-full px-7 shadow-xl hover:shadow-2xl transition-all hover:scale-105 mt-2"
            >
              {langPref === "ta"
                ? "இன்றே தொடங்குங்கள்"
                : langPref === "en"
                ? "Start Your Growth Today"
                : "Start Your Growth Today · இன்றே தொடங்குங்கள்"}
            </Button>

            <div className="mt-6 pt-5 border-t border-white/25 text-white">
              <div className="text-sm font-bold tracking-wide">NEWLIFE E-COMMERCE</div>
              <div className="text-xs opacity-90 italic mt-0.5">
                Your Growth Is Our Mission · உங்கள் வளர்ச்சியே எங்கள் நோக்கம்
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignInQuotePopup;
