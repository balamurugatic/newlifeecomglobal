import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Clock, ShieldCheck, Loader2, CheckCircle2, XCircle, Ban } from "lucide-react";

type Props = { status: string; className?: string };

const map: Record<string, { label: string; cls: string; Icon: any; meaning: string; next: string }> = {
  pending: {
    label: "Eligible",
    cls: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30",
    Icon: Clock,
    meaning: "You meet all payout criteria (KYC verified & balance ≥ minimum).",
    next: "Awaiting the next Sunday 10:00 AM IST cycle to be processed.",
  },
  manual_review: {
    label: "Pending Approval",
    cls: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
    Icon: ShieldCheck,
    meaning: "First 2 payouts require admin verification before release.",
    next: "An admin will review and approve or reject this request shortly.",
  },
  processing: {
    label: "Processing",
    cls: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/30",
    Icon: Loader2,
    meaning: "Payout has been sent to the bank via Razorpay.",
    next: "Funds typically credit within a few minutes to a few hours.",
  },
  paid: {
    label: "Paid",
    cls: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30",
    Icon: CheckCircle2,
    meaning: "Amount has been credited to your registered bank account / UPI.",
    next: "Download or share the receipt for your records.",
  },
  failed: {
    label: "Failed",
    cls: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30",
    Icon: XCircle,
    meaning: "The bank transfer could not be completed and your wallet has been refunded.",
    next: "Verify your bank details — admin can retry from the dashboard.",
  },
  rejected: {
    label: "Rejected",
    cls: "bg-muted text-muted-foreground border-border",
    Icon: Ban,
    meaning: "Admin rejected this request and the amount was refunded to your wallet.",
    next: "Check admin notes, fix the issue, and request again next cycle.",
  },
};

const PayoutStatusBadge = ({ status, className }: Props) => {
  const cfg = map[status] || map.pending;
  const Icon = cfg.Icon;
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className={cn("gap-1 font-medium cursor-help", cfg.cls, className)}>
            <Icon className={cn("w-3 h-3", status === "processing" && "animate-spin")} />
            {cfg.label}
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          <p className="font-semibold mb-1">{cfg.label}</p>
          <p className="text-xs mb-1">{cfg.meaning}</p>
          <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Next:</span> {cfg.next}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default PayoutStatusBadge;

