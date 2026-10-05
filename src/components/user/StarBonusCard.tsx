import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Star, Trophy, CheckCircle2, XCircle } from "lucide-react";

type S = {
  rising_status: string; rising_amount: number; shining_status: string; shining_amount: number;
  left_star_member_id: string | null; right_star_member_id: string | null;
  week1_close: string; week2_close: string;
};

const label = (s?: string) => (s || "in_progress").replace("_", " ").toUpperCase();
const variant = (s?: string) => s === "credited" || s === "qualified" ? "default" : s === "expired" ? "destructive" : "secondary";

export default function StarBonusCard({ rising = 200, shining = 400 }: { rising?: number; shining?: number }) {
  const [s, setS] = useState<S | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    supabase.rpc("get_my_star_bonus" as any).then(({ data }) => { setS(data as any); setLoaded(true); });
  }, []);
  if (!loaded || !s) return null;

  const risingDone = s.rising_status === "credited";
  const left = !!s.left_star_member_id, right = !!s.right_star_member_id;
  const shiningDone = s.shining_status === "credited";
  const progress = shiningDone ? 100 : (risingDone ? 50 : 0) + (left ? 25 : 0) + (right ? 25 : 0) - (risingDone ? 0 : 0);
  const fmt = (d: string) => new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  const total = (risingDone ? Number(s.rising_amount) : 0) + (shiningDone ? Number(s.shining_amount) : 0);

  return (
    <Card>
      <CardContent className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold flex items-center gap-2"><Star className="w-5 h-5 text-primary" /> Star Bonus</h3>
          <span className="text-sm text-muted-foreground">Earned ₹{total} of ₹{rising + shining}</span>
        </div>
        <Progress value={Math.min(progress, 100)} />
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-border p-3 space-y-1">
            <p className="text-xs text-muted-foreground">STEP 1 · Become a Rising Star</p>
            <p className="font-bold text-lg">₹{rising}</p>
            <p className="text-xs text-muted-foreground">Complete your first 2:1 pair by {fmt(s.week1_close)}</p>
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
        <p className="text-sm flex items-center gap-2"><Trophy className="w-4 h-4 text-primary" /> Total Star Bonus: <b>₹{rising + shining}</b></p>
      </CardContent>
    </Card>
  );
}
