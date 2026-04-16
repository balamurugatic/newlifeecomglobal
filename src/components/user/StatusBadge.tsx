import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Props = { status: string; className?: string };

const StatusBadge = ({ status, className }: Props) => {
  const s = (status || "not_submitted").toLowerCase();
  const map: Record<string, { label: string; cls: string; dot: string }> = {
    not_submitted: { label: "Not Submitted", cls: "bg-muted text-muted-foreground border-border", dot: "bg-muted-foreground" },
    pending: { label: "Pending", cls: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/30", dot: "bg-yellow-500" },
    approved: { label: "Approved", cls: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30", dot: "bg-green-500" },
    rejected: { label: "Rejected", cls: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30", dot: "bg-red-500" },
    active: { label: "Active", cls: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/30", dot: "bg-green-500" },
    inactive: { label: "Inactive", cls: "bg-muted text-muted-foreground border-border", dot: "bg-muted-foreground" },
  };
  const cfg = map[s] || map.pending;
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", cfg.cls, className)}>
      <span className={cn("w-1.5 h-1.5 rounded-full", cfg.dot)} />
      {cfg.label}
    </Badge>
  );
};

export default StatusBadge;
