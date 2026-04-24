import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { X, Sparkles, Sun, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface Quote {
  id: string;
  quote_text: string;
  tag: string;
}

interface Festival {
  id: string;
  name: string;
  theme: string;
  greeting_title: string;
  greeting_message: string;
  cta_text: string | null;
  cta_link: string | null;
}

const STORAGE_KEY = "newlife_popup_shown_date";

const themeStyles: Record<string, { bg: string; accent: string; emoji: string }> = {
  diwali: { bg: "from-amber-500 via-orange-500 to-yellow-400", accent: "text-amber-50", emoji: "🪔" },
  newyear: { bg: "from-indigo-600 via-purple-600 to-pink-500", accent: "text-white", emoji: "🎆" },
  ramzan: { bg: "from-emerald-600 via-teal-600 to-green-500", accent: "text-white", emoji: "🌙" },
  eid: { bg: "from-emerald-600 via-teal-600 to-green-500", accent: "text-white", emoji: "🌙" },
  pongal: { bg: "from-yellow-500 via-amber-500 to-orange-400", accent: "text-white", emoji: "🌾" },
  christmas: { bg: "from-red-600 via-rose-600 to-emerald-600", accent: "text-white", emoji: "🎄" },
  independence: { bg: "from-orange-500 via-white to-green-600", accent: "text-foreground", emoji: "🇮🇳" },
  default: { bg: "from-blue-600 via-purple-600 to-amber-400", accent: "text-white", emoji: "✨" },
};

const DailyPopup = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [festival, setFestival] = useState<Festival | null>(null);
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const lastShown = localStorage.getItem(STORAGE_KEY);
    if (lastShown === today) return;

    const load = async () => {
      // Check festival first
      const { data: fests } = await supabase
        .from("festival_greetings")
        .select("*")
        .eq("active", true)
        .lte("start_date", today)
        .gte("end_date", today)
        .limit(1);

      if (fests && fests.length > 0) {
        setFestival(fests[0] as Festival);
      } else {
        const { data: quotes } = await supabase
          .from("daily_quotes")
          .select("id, quote_text, tag")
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
  }, []);

  const handleClose = () => {
    setAnimate(false);
    setTimeout(() => setOpen(false), 300);
  };

  const handleCTA = () => {
    handleClose();
    if (festival?.cta_link) navigate(festival.cta_link);
    else navigate("/leads");
  };

  if (!open || (!quote && !festival)) return null;

  const theme = festival ? themeStyles[festival.theme] || themeStyles.default : themeStyles.default;
  const isFestival = !!festival;

  // Greeting tag based on time of day for quote popup
  const hour = new Date().getHours();
  const timeTag = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-300 ${
        animate ? "opacity-100" : "opacity-0"
      }`}
      style={{ backgroundColor: "hsl(0 0% 0% / 0.6)", backdropFilter: "blur(4px)" }}
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md rounded-3xl overflow-hidden shadow-2xl transition-all duration-500 ${
          animate ? "scale-100 translate-y-0" : "scale-90 translate-y-8"
        }`}
      >
        {/* Gradient background */}
        <div className={`bg-gradient-to-br ${theme.bg} p-8 pt-10 relative overflow-hidden`}>
          {/* Decorative blobs */}
          <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 -left-10 w-56 h-56 rounded-full bg-white/10 blur-3xl" />

          {/* Close */}
          <button
            onClick={handleClose}
            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur flex items-center justify-center transition"
            aria-label="Close"
          >
            <X className={`w-5 h-5 ${theme.accent}`} />
          </button>

          <div className="relative z-[1] text-center">
            {/* Tag */}
            <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/20 backdrop-blur-sm mb-5 ${theme.accent}`}>
              {isFestival ? (
                <Sparkles className="w-4 h-4" />
              ) : hour < 12 ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Heart className="w-4 h-4" />
              )}
              <span className="text-xs font-semibold tracking-wider uppercase">
                {isFestival ? festival.name : `${timeTag} • ${quote?.tag}`}
              </span>
            </div>

            {/* Festival emoji or sparkle */}
            <div className="text-6xl mb-4 animate-bounce-slow">{theme.emoji}</div>

            {/* Heading */}
            {isFestival ? (
              <>
                <h2 className={`text-3xl font-bold mb-3 leading-tight ${theme.accent}`} style={{ fontFamily: "var(--font-display)" }}>
                  {festival.greeting_title}
                </h2>
                <p className={`text-base leading-relaxed mb-6 ${theme.accent} opacity-95`}>
                  {festival.greeting_message}
                </p>
              </>
            ) : (
              <p className={`text-2xl font-bold leading-snug mb-6 ${theme.accent}`} style={{ fontFamily: "var(--font-display)" }}>
                "{quote?.quote_text}"
              </p>
            )}

            {/* CTA */}
            <Button
              onClick={handleCTA}
              size="lg"
              className="bg-white text-foreground hover:bg-white/90 font-semibold rounded-full px-7 shadow-lg hover:shadow-xl transition-all hover:scale-105"
            >
              {isFestival ? festival.cta_text || "Celebrate & Grow with Us" : "Start Your Growth Today"}
            </Button>

            {/* Brand */}
            <div className={`mt-6 pt-5 border-t border-white/20 ${theme.accent}`}>
              <div className="text-sm font-bold tracking-wide">NEWLIFE E-COMMERCE</div>
              <div className="text-xs opacity-80 italic mt-0.5">Your Growth Is Our Mission</div>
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
