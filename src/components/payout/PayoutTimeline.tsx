import { cn } from "@/lib/utils";
import { Clock, ShieldCheck, Loader2, CheckCircle2, XCircle, Ban, Circle } from "lucide-react";

type PayoutLike = {
  status: string;
  is_auto?: boolean;
  created_at: string;
  reviewed_at?: string | null;
  processed_at?: string | null;
  paid_at?: string | null;
  failure_reason?: string | null;
};

type Step = {
  key: string;
  label: string;
  Icon: any;
  at: string | null | undefined;
  state: "done" | "current" | "pending" | "skipped" | "failed";
  hint?: string;
};

const fmt = (d?: string | null) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

const buildSteps = (p: PayoutLike): Step[] => {
  const isFailed = p.status === "failed";
  const isRejected = p.status === "rejected";
  const isPaid = p.status === "paid";
  const isProcessing = p.status === "processing";
  const isReview = p.status === "manual_review";
  const isEligible = p.status === "pending";
  const needsReview = !p.is_auto || isReview;

  const steps: Step[] = [
    {
      key: "eligible",
      label: "Eligible",
      Icon: Clock,
      at: p.created_at,
      state: "done",
      hint: "Request created",
    },
  ];

  if (needsReview) {
    steps.push({
      key: "review",
      label: "Pending Approval",
      Icon: ShieldCheck,
      at: p.reviewed_at,
      state: isReview ? "current" : isRejected ? "failed" : p.reviewed_at ? "done" : isEligible ? "pending" : "done",
      hint: isRejected ? "Rejected by admin" : "Admin verification",
    });
  }

  if (!isRejected) {
    steps.push({
      key: "processing",
      label: "Processing",
      Icon: Loader2,
      at: p.processed_at,
      state: isProcessing ? "current" : isPaid || isFailed ? "done" : "pending",
      hint: "Sent to bank",
    });

    steps.push({
      key: "final",
      label: isFailed ? "Failed" : "Paid",
      Icon: isFailed ? XCircle : CheckCircle2,
      at: p.paid_at ?? (isFailed ? p.processed_at : null),
      state: isPaid ? "done" : isFailed ? "failed" : "pending",
      hint: isFailed ? p.failure_reason ?? "Bank declined" : "Credited to account",
    });
  } else {
    steps.push({
      key: "rejected",
      label: "Rejected",
      Icon: Ban,
      at: p.reviewed_at,
      state: "failed",
      hint: "Refunded to wallet",
    });
  }

  return steps;
};

const stateStyles: Record<Step["state"], { dot: string; ring: string; line: string; label: string }> = {
  done: {
    dot: "bg-green-500 text-white border-green-500",
    ring: "ring-green-500/20",
    line: "bg-green-500",
    label: "text-foreground",
  },
  current: {
    dot: "bg-purple-500 text-white border-purple-500",
    ring: "ring-purple-500/30",
    line: "bg-border",
    label: "text-foreground font-semibold",
  },
  pending: {
    dot: "bg-muted text-muted-foreground border-border",
    ring: "ring-transparent",
    line: "bg-border",
    label: "text-muted-foreground",
  },
  skipped: {
    dot: "bg-muted text-muted-foreground border-border",
    ring: "ring-transparent",
    line: "bg-border",
    label: "text-muted-foreground line-through",
  },
  failed: {
    dot: "bg-red-500 text-white border-red-500",
    ring: "ring-red-500/20",
    line: "bg-red-500",
    label: "text-foreground",
  },
};

const PayoutTimeline = ({ payout, className }: { payout: PayoutLike; className?: string }) => {
  const steps = buildSteps(payout);

  return (
    <div className={cn("w-full", className)}>
      <ol className="flex items-start justify-between gap-2">
        {steps.map((s, i) => {
          const style = stateStyles[s.state];
          const Icon = s.Icon;
          const next = steps[i + 1];
          const lineState = s.state === "done" || s.state === "failed" ? "bg-green-500" : "bg-border";
          return (
            <li key={s.key} className="flex-1 flex flex-col items-center text-center relative">
              <div className="flex items-center w-full">
                <div className={cn("flex-1 h-0.5", i === 0 ? "opacity-0" : style.line)} />
                <div
                  className={cn(
                    "w-8 h-8 rounded-full border-2 flex items-center justify-center ring-4 transition-colors",
                    style.dot,
                    style.ring,
                  )}
                >
                  <Icon
                    className={cn("w-4 h-4", s.state === "current" && s.key === "processing" && "animate-spin")}
                  />
                </div>
                <div
                  className={cn(
                    "flex-1 h-0.5",
                    i === steps.length - 1 ? "opacity-0" : next && (next.state === "done" || next.state === "failed") ? "bg-green-500" : lineState,
                  )}
                />
              </div>
              <div className="mt-2 px-1">
                <p className={cn("text-xs leading-tight", style.label)}>{s.label}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{fmt(s.at)}</p>
                {s.hint && s.state !== "pending" && (
                  <p className="text-[10px] text-muted-foreground italic mt-0.5">{s.hint}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default PayoutTimeline;
