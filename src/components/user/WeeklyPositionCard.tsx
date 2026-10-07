import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Award, CheckCircle2, Circle, CircleDot, PartyPopper } from "lucide-react";

type Lvl = { level: number; name: string; min: number; max: number | null };
type Data = {
  week_start: string; week_end: string; weekly_pairs: number;
  auto_rank: string | null; auto_level: number | null;
  override_rank: string | null; override_level: number | null;
  upgraded: boolean; levels: Lvl[];
  history: { week_start: string; week_end: string; pairs: number; rank: string | null; manual: boolean }[];
};

const d = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function WeeklyPositionCard() {
  const [x, setX] = useState<Data | null>(null);
  useEffect(() => { supabase.rpc("get_my_weekly_rank" as any).then(({ data }) => setX(data as any)); }, []);
  if (!x) return null;

  const manual = !!x.override_rank;
  const rank = x.override_rank ?? x.auto_rank;
  const curLevel = x.override_level ?? x.auto_level ?? 0;
  const next = x.levels.find((l) => l.level > curLevel);
  const target = next?.min ?? x.weekly_pairs;
  const pct = next ? Math.min(100, (x.weekly_pairs / target) * 100) : 100;
  const seenKey = `wr-seen-${x.week_start}-${rank}`;
  const celebrate = x.upgraded && rank && !localStorage.getItem(seenKey);
  if (celebrate) setTimeout(() => localStorage.setItem(seenKey, "1"), 0);

  return (
    <Card>
      <CardContent className="p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-display font-bold flex items-center gap-2"><Award className="w-5 h-5 text-primary" /> My Weekly Position</h3>
          <span className="text-xs text-muted-foreground">Week {d(x.week_start)} – {d(x.week_end)}</span>
        </div>

        {celebrate && (
          <div className="rounded-lg border border-primary/40 bg-primary/10 p-3 flex items-center gap-3">
            <PartyPopper className="w-6 h-6 text-primary" />
            <div><p className="font-bold">Congratulations!</p><p className="text-sm">You have achieved: <b className="uppercase">{rank}</b></p></div>
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Current Position</p>
            <p className="font-bold">{rank ?? "Not ranked yet"}</p>
            {manual && <Badge variant="secondary" className="mt-1">Manual Override Active</Badge>}
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">This Week's Matched Pairs</p>
            <p className="font-bold">{x.weekly_pairs} Pairs</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Next Position</p>
            <p className="font-bold">{next?.name ?? "Top position reached"}</p>
            {next && <p className="text-xs text-muted-foreground">{Math.max(0, next.min - x.weekly_pairs)} more pairs</p>}
          </div>
        </div>
        <div>
          <div className="flex justify-between text-xs text-muted-foreground mb-1"><span>Progress</span><span>{x.weekly_pairs} / {target}</span></div>
          <Progress value={pct} />
        </div>

        <div>
          <p className="text-sm font-semibold mb-2">Position Journey</p>
          <ul className="grid sm:grid-cols-2 gap-1 text-sm">
            {x.levels.map((l) => {
              const done = l.level < curLevel, cur = l.level === curLevel;
              const Icon = done ? CheckCircle2 : cur ? CircleDot : Circle;
              return (
                <li key={l.level} className={`flex items-center gap-2 ${cur ? "font-bold text-primary" : done ? "" : "text-muted-foreground"}`}>
                  <Icon className="w-4 h-4" /> {l.name} <span className="text-xs text-muted-foreground">({l.min}{l.max ? `–${l.max}` : "+"})</span>
                </li>
              );
            })}
          </ul>
        </div>

        {x.history.length > 0 && (
          <div>
            <p className="text-sm font-semibold mb-2">Position History</p>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-muted-foreground text-xs"><th className="py-1">Week</th><th>Matched Pairs</th><th>Position</th></tr></thead>
              <tbody>
                {x.history.map((h) => (
                  <tr key={h.week_start} className="border-t border-border">
                    <td className="py-1">{d(h.week_start)} – {d(h.week_end)}</td><td>{h.pairs}</td>
                    <td>{h.rank ?? "—"}{h.manual && " (manual)"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
