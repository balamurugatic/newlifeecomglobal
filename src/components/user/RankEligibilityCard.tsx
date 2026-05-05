import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Crown, Lock, CheckCircle2, Sparkles } from "lucide-react";

type Rank = {
  id: string;
  name: string;
  level: number;
  min_left_bv: number;
  min_right_bv: number;
  min_direct_referrals: number;
  reward: string | null;
  badge_color: string | null;
  description: string | null;
};

const RankEligibilityCard = () => {
  const { user } = useAuth();
  const [member, setMember] = useState<any>(null);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [directCount, setDirectCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: m }, { data: r }] = await Promise.all([
        supabase.from("mlm_members").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("ranks").select("*").eq("active", true).order("level"),
      ]);
      setMember(m);
      setRanks(r || []);
      if (m?.id) {
        const { count } = await supabase
          .from("mlm_members")
          .select("id", { count: "exact", head: true })
          .eq("sponsor_id", m.id);
        setDirectCount(count || 0);
      }
      setLoading(false);
    })();
  }, [user]);

  if (loading) return null;

  const leftBV = Number(member?.total_left_bv || 0) + Number(member?.carry_forward_left_bv || 0);
  const rightBV = Number(member?.total_right_bv || 0) + Number(member?.carry_forward_right_bv || 0);
  const currentRank = member?.rank || "Starter";
  const eligible = member?.eligible_rank;
  const status = (member?.rank_status || "locked") as "locked" | "eligible" | "achieved";

  const statusCfg = {
    locked: { label: "Locked", icon: Lock, cls: "bg-muted text-muted-foreground" },
    eligible: { label: "Eligible — Awaiting Admin", icon: Sparkles, cls: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400" },
    achieved: { label: "Achieved ✓", icon: CheckCircle2, cls: "bg-green-500/15 text-green-700 dark:text-green-400" },
  }[status];

  // Find next rank
  const currentLevel = ranks.find((r) => r.name === currentRank)?.level ?? 1;
  const nextRank = ranks.find((r) => r.level === currentLevel + 1) || ranks.find((r) => r.level > currentLevel);

  const pct = (have: number, need: number) => (need <= 0 ? 100 : Math.min(100, Math.round((have / need) * 100)));

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-yellow-500/20 to-yellow-700/10 flex items-center justify-center">
              <Crown className="w-6 h-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Current Rank</p>
              <p className="font-display font-bold text-lg text-foreground">{currentRank}</p>
            </div>
          </div>
          <Badge className={`gap-1.5 ${statusCfg.cls} border-0`}>
            <statusCfg.icon className="w-3 h-3" />
            {statusCfg.label}
          </Badge>
        </div>

        {eligible && status !== "achieved" && (
          <div className="text-xs bg-primary/5 border border-primary/20 rounded-lg p-3">
            Admin marked you eligible for <b>{eligible}</b>. Reward will be released after verification.
          </div>
        )}

        {member?.rank_admin_note && member?.rank_note_visible && status !== "locked" && (
          <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-3 flex gap-2">
            <Sparkles className="w-4 h-4 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-semibold text-yellow-700 dark:text-yellow-400 mb-0.5">Message from Admin</p>
              <p className="text-foreground/80 whitespace-pre-wrap">{member.rank_admin_note}</p>
            </div>
          </div>
        )}

        {nextRank && (() => {
          const remLeft = Math.max(0, nextRank.min_left_bv - leftBV);
          const remRight = Math.max(0, nextRank.min_right_bv - rightBV);
          const remRefs = Math.max(0, nextRank.min_direct_referrals - directCount);
          const overall = Math.round(
            (pct(leftBV, nextRank.min_left_bv) + pct(rightBV, nextRank.min_right_bv) + pct(directCount, nextRank.min_direct_referrals)) / 3
          );
          const rows = [
            { label: "Left BV", have: leftBV, need: nextRank.min_left_bv, rem: remLeft },
            { label: "Right BV", have: rightBV, need: nextRank.min_right_bv, rem: remRight },
            { label: "Direct Referrals", have: directCount, need: nextRank.min_direct_referrals, rem: remRefs },
          ];
          return (
            <div className="space-y-3 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Next: {nextRank.name}</p>
                {nextRank.reward && <span className="text-xs text-yellow-600 font-medium">🎁 {nextRank.reward}</span>}
              </div>

              <div className="rounded-lg bg-gradient-to-r from-yellow-500/10 to-primary/10 border border-yellow-500/20 p-3">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-foreground">Overall Progress</span>
                  <span className="text-sm font-bold text-yellow-600">{overall}%</span>
                </div>
                <Progress value={overall} className="h-2.5" />
                {overall >= 100 ? (
                  <p className="text-[11px] text-green-600 font-medium mt-2">🎉 You meet all targets — awaiting admin verification.</p>
                ) : (
                  <p className="text-[11px] text-muted-foreground mt-2">Keep going! Complete the targets below to unlock {nextRank.name}.</p>
                )}
              </div>

              <div className="space-y-2.5">
                {rows.map((r) => (
                  <div key={r.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-muted-foreground">{r.label}</span>
                      <span className="font-medium">
                        {r.have.toLocaleString()} / {r.need.toLocaleString()}
                        {r.rem > 0 && (
                          <span className="ml-2 text-yellow-600">· {r.rem.toLocaleString()} to go</span>
                        )}
                        {r.rem === 0 && r.need > 0 && (
                          <span className="ml-2 text-green-600">✓ Done</span>
                        )}
                      </span>
                    </div>
                    <Progress value={pct(r.have, r.need)} className="h-1.5" />
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </CardContent>
    </Card>
  );
};

export default RankEligibilityCard;
