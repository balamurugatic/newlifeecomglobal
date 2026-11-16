import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Star, Trophy, CheckCircle2, XCircle, Receipt, Info } from "lucide-react";

type S = {
  rising_status: string; rising_amount: number; shining_status: string; shining_amount: number;
  left_star_member_id: string | null; right_star_member_id: string | null;
  week1_close: string; week2_close: string;
  first_pair_gross?: number; cfg_rising?: number; cfg_shining?: number;
  cfg_admin_pct?: number; cfg_tds_pct?: number; cfg_start?: string;
};

const label = (s?: string) => (s || "in_progress").replace("_", " ").toUpperCase();
const variant = (s?: string) => s === "credited" || s === "qualified" ? "default" : s === "expired" ? "destructive" : "secondary";
const r2 = (n: number) => Math.round(n * 100) / 100;

export default function StarBonusCard() {
  const [s, setS] = useState<S | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    supabase.rpc("get_my_star_bonus" as any).then(({ data }) => { setS(data as any); setLoaded(true); });
  }, []);
  if (!loaded || !s) return null;

  const rising = Number(s.cfg_rising ?? 200), shining = Number(s.cfg_shining ?? 400);
  const aPct = Number(s.cfg_admin_pct ?? 8), tPct = Number(s.cfg_tds_pct ?? 2);
  const risingDone = s.rising_status === "credited";
  const left = !!s.left_star_member_id, right = !!s.right_star_member_id;
  const shiningDone = s.shining_status === "credited";
  const progress = shiningDone ? 100 : (risingDone ? 50 : 0) + (left ? 25 : 0) + (right ? 25 : 0);
  const fmt = (d: string) => new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  const startTxt = s.cfg_start ? new Date(s.cfg_start).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "5 Oct 2026";

  const pair = Number(s.first_pair_gross || 0);
  const bonus = (risingDone ? Number(s.rising_amount) : 0) + (shiningDone ? Number(s.shining_amount) : 0);
  const gross = pair + bonus;
  const adm = r2((gross * aPct) / 100), tds = r2((gross * tPct) / 100);
  const net = r2(gross - adm - tds);

  return (
    <Card>
      <CardContent className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold flex items-center gap-2"><Star className="w-5 h-5 text-primary" /> Star Bonus</h3>
          <span className="text-sm text-muted-foreground">Earned ₹{bonus} of ₹{rising + shining}</span>
        </div>
        <Progress value={Math.min(progress, 100)} />
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-border p-3 space-y-1">
            <p className="text-xs text-muted-foreground">STEP 1 · Become a Rising Star</p>
            <p className="font-bold text-lg">₹{rising}</p>
            <p className="text-xs text-muted-foreground">Complete your first equal-PV pair by {fmt(s.week1_close)}</p>
            <Badge variant={variant(s.rising_status) as any}>{label(s.rising_status)}</Badge>
          </div>
          <div className="rounded-lg border border-border p-3 space-y-1">
            <p className="text-xs text-muted-foreground">STEP 2 · Build two Rising Stars → Shining Star</p>
            <p className="font-bold text-lg">₹{shining}</p>
            <p className="text-xs flex gap-3">
              <span className="flex items-center gap-1">Left {left ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <XCircle className="w-4 h-4 text-muted-foreground" />}</span>
              <span className="flex items-center gap-1">Right {right ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <XCircle className="w-4 h-4 text-muted-foreground" />}</span>
            </p>
            <p className="text-xs text-muted-foreground">By {fmt(s.week2_close)}</p>
            <Badge variant={variant(s.shining_status) as any}>{label(s.shining_status)}</Badge>
          </div>
        </div>

        {gross > 0 && (
          <div className="rounded-lg border border-border p-3 space-y-1 text-sm">
            <p className="font-semibold flex items-center gap-2"><Receipt className="w-4 h-4 text-primary" /> Bonus Receipt</p>
            <div className="flex justify-between"><span>First Pair Matching</span><span>₹{pair}</span></div>
            {risingDone && <div className="flex justify-between"><span>Rising Star Bonus</span><span>₹{s.rising_amount}</span></div>}
            {shiningDone && <div className="flex justify-between"><span>Shining Star Bonus</span><span>₹{s.shining_amount}</span></div>}
            <div className="flex justify-between font-semibold border-t border-border pt-1"><span>Gross Total</span><span>₹{gross}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Admin {aPct}%</span><span>−₹{adm}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>TDS {tPct}%</span><span>−₹{tds}</span></div>
            <div className="flex justify-between font-bold border-t border-border pt-1"><span>Net Amount</span><span>₹{net}</span></div>
          </div>
        )}

        <div className="rounded-lg bg-secondary/50 p-3 space-y-1 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground flex items-center gap-2"><Info className="w-4 h-4 text-primary" /> Rules / விதிமுறைகள்</p>
          <p>• Only members who joined on or after <b>{startTxt}</b> are eligible.</p>
          <p>• <b>Rising Star:</b> complete your first pair within your first week (before the first Saturday closing) and get ₹{rising}.</p>
          <p>• <b>Shining Star:</b> become a Rising Star yourself, then get one Rising Star in your left team and one in your right team within two weeks. You then get ₹{shining}.</p>
          <p>• The bonus is added to your first pair matching amount. Admin {aPct}% and TDS {tPct}% ({aPct + tPct}% in total) are deducted from that combined amount.</p>
          <p className="pt-1">• {startTxt} முதல் இணைந்தவர்கள் மட்டுமே தகுதி. முதல் வாரத்துக்குள் முதல் pair முடித்தால் Rising Star ₹{rising}. நீங்கள் Rising Star ஆன பிறகு, இரண்டு வாரத்துக்குள் இடது, வலது இரண்டிலும் ஒவ்வொரு Rising Star வந்தால் Shining Star ₹{shining}. Pair matching தொகையுடன் சேர்த்து Admin {aPct}% + TDS {tPct}% பிடித்தம் செய்யப்படும்.</p>
        </div>
        <p className="text-sm flex items-center gap-2"><Trophy className="w-4 h-4 text-primary" /> Total Star Bonus: <b>₹{rising + shining}</b></p>
      </CardContent>
    </Card>
  );
}
