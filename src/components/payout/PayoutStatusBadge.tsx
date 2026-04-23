import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Clock, ShieldCheck, Loader2, CheckCircle2, XCircle, Ban } from "lucide-react";

type Props = { status: string; className?: string };

const map: Record<string, { label: string; cls: string; Icon: any }> = {
  pending: {
    label: "Eligible",
    cls: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30",
    Icon: Clock,
  },
  manual_review: {
    label: "Pending Approval",
    cls: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
    Icon: ShieldCheck,
  },
  processing: {
    label: "Processing",
    cls: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/30",
    Icon: Loader2,
  },
  paid: {
    label: "Paid",
    cls: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30",
    Icon: CheckCircle2,
  },
  failed: {
    label: "Failed",
    cls: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30",
    Icon: XCircle,
  },
  rejected: {
    label: "Rejected",
    cls: "bg-muted text-muted-foreground border-border",
    Icon: Ban,
  },
};

const PayoutStatusBadge = ({ status, className }: Props) => {
  const cfg = map[status] || map.pending;
  const Icon = cfg.Icon;
  return (
    <Badge variant="outline" className={cn("gap-1 font-medium", cfg.cls, className)}>
      <Icon className={cn("w-3 h-3", status === "processing" && "animate-spin")} />
      {cfg.label}
    </Badge>
  );
};

export default PayoutStatusBadge;
