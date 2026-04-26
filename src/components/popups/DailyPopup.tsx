import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { X, Sparkles, Sun, Briefcase, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface Quote {
  id: string;
  quote_text: string;
  quote_text_ta: string | null;
  tag: string;
  tag_ta: string | null;
}

interface Festival {
  id: string;
  name: string;
  theme: string;
  greeting_title: string;
  greeting_title_ta: string | null;
  greeting_message: string;
  greeting_message_ta: string | null;
  cta_text: string | null;
  cta_text_ta: string | null;
  cta_link: string | null;
  start_date: string;
  end_date: string;
  icon: string | null;
  countdown_days: number;
}

const STORAGE_KEY = "newlife_popup_shown_date";
const LANG_KEY = "newlife_popup_lang";

const themeStyles: Record<string, { bg: string; emoji: string }> = {
  diwali: { bg: "from-amber-500 via-orange-500 to-yellow-400", emoji: "🪔" },
  newyear: { bg: "from-indigo-600 via-purple-600 to-pink-500", emoji: "🎆" },
  ramzan: { bg: "from-emerald-600 via-teal-600 to-green-500", emoji: "🌙" },
  eid: { bg: "from-emerald-600 via-teal-600 to-green-500", emoji: "🌙" },
  pongal: { bg: "from-yellow-500 via-amber-500 to-orange-400", emoji: "🌾" },
  christmas: { bg: "from-red-600 via-rose-600 to-emerald-600", emoji: "🎄" },
  independence: { bg: "from-orange-500 via-white to-green-600", emoji: "🇮🇳" },
  default: { bg: "from-blue-600 via-purple-600 to-amber-400", emoji: "✨" },
};

const i18n = {
  en: {
    cta_quote: "Start Your Growth Today",
    cta_festival: "Celebrate & Grow with Us",
    morning: "Good Morning ☀️",
    afternoon: "Keep Going 💼",
    night: "Finish Strong 🌙",
    hi: "Hi",
    daysAway: (n: number, name: string) => `${name} in ${n} ${n === 1 ? "day" : "days"} 🎆`,
  },
  ta: {
    cta_quote: "இன்றே வளர்ச்சியை தொடங்குங்கள்",
    cta_festival: "எங்களுடன் கொண்டாடுங்கள்",
    morning: "காலை வணக்கம் ☀️",
    afternoon: "தொடருங்கள் 💼",
    night: "வெற்றியுடன் முடியுங்கள் 🌙",
    hi: "வணக்கம்",
    daysAway: (n: number, name: string) => `${name} ${n} நாட்களில் 🎆`,
  },
};

const detectInitialLang = (): "en" | "ta" => {
  const saved = localStorage.getItem(LANG_KEY) as "en" | "ta" | null;
  if (saved === "en" || saved === "ta") return saved;
  const browser = (navigator.language || "").toLowerCase();
  return browser.startsWith("ta") ? "ta" : "en";
};

const sessionId = (() => {
  let s = sessionStorage.getItem("newlife_session");
  if (!s) {
    s = Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem("newlife_session", s);
  }
  return s;
})();

const DailyPopup = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [festival, setFestival] = useState<Festival | null>(null);
  const [festivalDaysAway, setFestivalDaysAway] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [lang, setLang] = useState<"en" | "ta">(detectInitialLang());
  const [userName, setUserName] = useState<string>("");

  // Track midnight reset
  useEffect(() => {
    const now = new Date();
    const msToMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
    const t = setTimeout(() => localStorage.removeItem(STORAGE_KEY), msToMidnight + 1000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const lastShown = localStorage.getItem(STORAGE_KEY);
    if (lastShown === today) return;

    const load = async () => {
      // Fetch user profile for name
      if (user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("user_id", user.id)
          .maybeSingle();
        if (prof?.full_name) setUserName(prof.full_name.split(" ")[0]);
      }

      // Find currently active OR upcoming-within-countdown festival
      const todayDate = new Date(today);
      const { data: fests } = await supabase
        .from("festival_greetings")
        .select("*")
        .eq("active", true)
        .order("start_date", { ascending: true });

      let selectedFest: Festival | null = null;
      let daysAway = 0;
      if (fests) {
        for (const f of fests as Festival[]) {
          const start = new Date(f.start_date);
          const end = new Date(f.end_date);
          const diffDays = Math.ceil((start.getTime() - todayDate.getTime()) / 86400000);
          if (todayDate >= start && todayDate <= end) {
            selectedFest = f;
            daysAway = 0;
            break;
          }
          if (diffDays > 0 && diffDays <= (f.countdown_days || 3)) {
            selectedFest = f;
            daysAway = diffDays;
            break;
          }
        }
      }

      if (selectedFest) {
        setFestival(selectedFest);
        setFestivalDaysAway(daysAway);
      } else {
        const { data: quotes } = await supabase
          .from("daily_quotes")
          .select("id, quote_text, quote_text_ta, tag, tag_ta")
          .eq("active", true);
        if (quotes && quotes.length > 0) {
          const random = quotes[Math.floor(Math.random() * quotes.length)];
          setQuote(random as Quote);
        }
      }

      setTimeout(() => {
        setOpen(true);
        setTimeout(() => setAnimate(true), 50);
        localStorage.setItem(STORAGE_KEY, today);
      }, 1200);
    };

    load();
  }, [user]);

  // Log view once popup is shown
  useEffect(() => {
    if (!open) return;
    const popupId = festival?.id || quote?.id;
    if (!popupId) return;
    supabase.from("popup_analytics").insert({
      popup_type: festival ? "festival" : "quote",
      popup_id: popupId,
      event_type: "view",
      language: lang,
      user_id: user?.id || null,
      session_id: sessionId,
    });
  }, [open]); // eslint-disable-line

  const handleClose = () => {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem(STORAGE_KEY, today);
    setAnimate(false);
    setTimeout(() => setOpen(false), 300);
  };

  const handleCTA = () => {
    const popupId = festival?.id || quote?.id;
    if (popupId) {
      supabase.from("popup_analytics").insert({
        popup_type: festival ? "festival" : "quote",
        popup_id: popupId,
        event_type: "click",
        language: lang,
        user_id: user?.id || null,
        session_id: sessionId,
      });
    }
    handleClose();
    navigate(festival?.cta_link || "/leads");
  };

  const switchLang = (l: "en" | "ta") => {
    setLang(l);
    localStorage.setItem(LANG_KEY, l);
  };

  if (!open || (!quote && !festival)) return null;

  const t = i18n[lang];
  const theme = festival ? themeStyles[festival.theme] || themeStyles.default : themeStyles.default;
  const isFestival = !!festival;
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? t.morning : hour < 17 ? t.afternoon : t.night;
  const TimeIcon = hour < 12 ? Sun : hour < 17 ? Briefcase : Moon;

  const festivalIcon = festival?.icon || theme.emoji;
  const festivalTitle = (lang === "ta" && festival?.greeting_title_ta) || festival?.greeting_title || "";
  const festivalMessage = (lang === "ta" && festival?.greeting_message_ta) || festival?.greeting_message || "";
  const festivalCta = (lang === "ta" && festival?.cta_text_ta) || festival?.cta_text || t.cta_festival;
  const quoteText = (lang === "ta" && quote?.quote_text_ta) || quote?.quote_text || "";
  const quoteTag = (lang === "ta" && quote?.tag_ta) || quote?.tag || "";

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-300 ${
        animate ? "opacity-100" : "opacity-0"
      }`}
      style={{ backgroundColor: "hsl(0 0% 0% / 0.5)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md rounded-3xl overflow-hidden shadow-2xl transition-all duration-500 ${
          animate ? "scale-100 translate-y-0 opacity-100" : "scale-90 translate-y-8 opacity-0"
        }`}
      >
        {/* Gradient background */}
        <div className={`bg-gradient-to-br ${theme.bg} p-7 pt-9 relative overflow-hidden`}>
          {/* Glassmorphism blobs */}
          <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/20 blur-2xl" />
          <div className="absolute -bottom-20 -left-10 w-56 h-56 rounded-full bg-white/15 blur-3xl" />

          {/* Top bar: lang toggle + close */}
          <div className="absolute top-3 left-3 right-3 flex justify-between z-10">
            <div className="flex gap-1 p-1 rounded-full bg-white/20 backdrop-blur-md">
              <button
                onClick={() => switchLang("en")}
                className={`px-3 py-0.5 rounded-full text-xs font-bold transition ${lang === "en" ? "bg-white text-foreground" : "text-white"}`}
              >
                EN
              </button>
              <button
                onClick={() => switchLang("ta")}
                className={`px-3 py-0.5 rounded-full text-xs font-bold transition ${lang === "ta" ? "bg-white text-foreground" : "text-white"}`}
              >
                தமிழ்
              </button>
            </div>
            <button
              onClick={handleClose}
              className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md flex items-center justify-center transition"
              aria-label="Close"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>

          <div className="relative z-[1] text-center pt-8">
            {/* Personal greeting */}
            {userName && (
              <div className="text-white/95 text-sm font-medium mb-2 animate-fade-in">
                {t.hi} {userName} 👋
              </div>
            )}

            {/* Tag pill */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/25 backdrop-blur-md mb-4 text-white border border-white/30">
              {isFestival ? <Sparkles className="w-4 h-4" /> : <TimeIcon className="w-4 h-4" />}
              <span className="text-xs font-semibold tracking-wider uppercase">
                {isFestival
                  ? festivalDaysAway > 0
                    ? t.daysAway(festivalDaysAway, festival!.name)
                    : festival!.name
                  : `${timeGreeting} • ${quoteTag}`}
              </span>
            </div>

            {/* Big icon */}
            <div className="text-6xl mb-4 animate-bounce-slow drop-shadow-lg">
              {isFestival ? festivalIcon : "✨"}
            </div>

            {/* Content */}
            {isFestival ? (
              <>
                <h2 className="text-3xl font-bold mb-3 leading-tight text-white drop-shadow" style={{ fontFamily: "var(--font-display)" }}>
                  {festivalTitle}
                </h2>
                <p className="text-base leading-relaxed mb-6 text-white/95">
                  {festivalMessage}
                </p>
              </>
            ) : (
              <p className="text-2xl font-bold leading-snug mb-6 text-white drop-shadow" style={{ fontFamily: "var(--font-display)" }}>
                "{quoteText}"
              </p>
            )}

            {/* CTA */}
            <Button
              onClick={handleCTA}
              size="lg"
              className="bg-white text-foreground hover:bg-white/95 font-semibold rounded-full px-7 shadow-xl hover:shadow-2xl transition-all hover:scale-105"
            >
              {isFestival ? festivalCta : t.cta_quote}
            </Button>

            {/* Brand */}
            <div className="mt-6 pt-5 border-t border-white/25 text-white">
              <div className="text-sm font-bold tracking-wide">NEWLIFE E-COMMERCE</div>
              <div className="text-xs opacity-90 italic mt-0.5">
                {lang === "ta" ? "உங்கள் வளர்ச்சியே எங்கள் நோக்கம்" : "Your Growth Is Our Mission"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes bounceSlow {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        .animate-bounce-slow { animation: bounceSlow 2.5s ease-in-out infinite; }
      `}</style>
    </div>
  );
};

export default DailyPopup;
