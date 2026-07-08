import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import {
  User, Plus, ZoomIn, ZoomOut, RotateCcw, Download, FileImage, FileText,
  Search, Calendar, Wallet, Package as PackageIcon,
  Network as NetworkIcon, ShieldOff, ShieldCheck, MapPin
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type TreeMember = {
  id: string;
  user_id: string;
  member_code: string | null;
  sponsor_id: string | null;
  placement_parent_id: string | null;
  position: string | null;
  // Deprecated BV fields (no longer rendered)
  total_left_bv?: number;
  total_right_bv?: number;
  carry_forward_left_bv?: number;
  carry_forward_right_bv?: number;
  rank: string;
  status: string;
  join_package: string | null;
  created_at: string;
  daily_income: number;
  total_pairs: number;
  today_pairs: number;
  // v2 member-count pair matching
  left_active_count?: number;
  right_active_count?: number;
  cf_left_count?: number;
  cf_right_count?: number;
  total_matched_pairs?: number;
  today_matched_pairs?: number;
  today_pair_commission?: number;
  total_pair_commission?: number;
  paid_commission?: number;
  pending_commission?: number;
};

export type TreeProfile = { full_name: string; mobile: string | null };

interface Props {
  members: TreeMember[];
  profiles: Record<string, TreeProfile>;
  rootId: string;                       // member.id of the root to render
  walletBalances?: Record<string, number>; // user_id -> balance
  isAdmin?: boolean;
  maxDepth?: number;                    // initial visible depth, lazy load deeper
  onBlockToggle?: (member: TreeMember) => void;
  onSetRoot?: (memberId: string) => void;
  onAddMember?: (parentMemberId: string, position: "left" | "right") => void;
}

const NODE_W = 180;
const NODE_H = 110;
const H_GAP = 24;   // horizontal gap between sibling subtrees
const V_GAP = 56;   // vertical gap between levels

type Laid = {
  node: TreeMember | null;
  parent: TreeMember | null;
  position: "left" | "right" | "root";
  depth: number;
  x: number;
  y: number;
  subtreeWidth: number;
};

const BinaryTreeView = ({
  members, profiles, rootId, walletBalances = {},
  isAdmin = false, maxDepth = 3,
  onBlockToggle, onSetRoot, onAddMember,
}: Props) => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const [zoom, setZoom] = useState(1);
  const [visibleDepth, setVisibleDepth] = useState(maxDepth);
  const [selected, setSelected] = useState<TreeMember | null>(null);
  const [search, setSearch] = useState("");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const byId = useMemo(() => {
    const m = new Map<string, TreeMember>();
    members.forEach(x => m.set(x.id, x));
    return m;
  }, [members]);

  const childrenOf = (parentId: string) =>
    members.filter(m => m.placement_parent_id === parentId);

  // Build laid-out tree (recursive bottom-up width calc, then assign x)
  const layout = useMemo(() => {
    const root = byId.get(rootId);
    if (!root) return { nodes: [] as Laid[], width: 0, height: 0 };

    const result: Laid[] = [];

    const computeWidth = (
      memberId: string | null,
      depth: number,
    ): number => {
      if (depth > visibleDepth) return NODE_W + H_GAP;
      if (!memberId) return NODE_W + H_GAP;
      const kids = childrenOf(memberId);
      const left = kids.find(k => k.position === "left");
      const right = kids.find(k => k.position === "right");
      if (!left && !right) return NODE_W + H_GAP;
      const lw = computeWidth(left?.id || null, depth + 1);
      const rw = computeWidth(right?.id || null, depth + 1);
      return Math.max(NODE_W + H_GAP, lw + rw);
    };

    const place = (
      member: TreeMember | null,
      parent: TreeMember | null,
      position: "left" | "right" | "root",
      depth: number,
      centerX: number,
    ) => {
      const subWidth = computeWidth(member?.id || null, depth);
      const y = depth * (NODE_H + V_GAP);
      result.push({
        node: member,
        parent,
        position,
        depth,
        x: centerX - NODE_W / 2,
        y,
        subtreeWidth: subWidth,
      });

      if (!member || depth >= visibleDepth) return;
      const kids = childrenOf(member.id);
      const left = kids.find(k => k.position === "left") || null;
      const right = kids.find(k => k.position === "right") || null;

      const lw = computeWidth(left?.id || null, depth + 1);
      const rw = computeWidth(right?.id || null, depth + 1);
      const total = lw + rw;
      const leftCenter = centerX - total / 2 + lw / 2;
      const rightCenter = centerX - total / 2 + lw + rw / 2;

      // Always render slots so admins/users can see empty positions
      place(left, member, "left", depth + 1, leftCenter);
      place(right, member, "right", depth + 1, rightCenter);
    };

    const totalWidth = computeWidth(rootId, 0);
    place(root, null, "root", 0, totalWidth / 2);

    const maxX = Math.max(...result.map(r => r.x + NODE_W), totalWidth);
    const maxY = Math.max(...result.map(r => r.y + NODE_H));
    return { nodes: result, width: maxX + 40, height: maxY + 40 };
  }, [rootId, members, visibleDepth, byId]);

  // Search jump
  const onSearch = () => {
    if (!search.trim()) return;
    const q = search.trim().toLowerCase();
    const found = members.find(m => {
      const code = (m.member_code || "").toLowerCase();
      const name = (profiles[m.user_id]?.full_name || "").toLowerCase();
      return code.includes(q) || name.includes(q);
    });
    if (found) {
      setHighlightedId(found.id);
      // If it's outside current root subtree, set as new root if admin allows
      if (onSetRoot) onSetRoot(found.id);
      setTimeout(() => {
        const el = document.getElementById(`mlm-node-${found.id}`);
        el?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
        setTimeout(() => setHighlightedId(null), 2500);
      }, 100);
    }
  };

  const exportPNG = async () => {
    if (!canvasRef.current) return;
    const canvas = await html2canvas(canvasRef.current, {
      backgroundColor: "#ffffff",
      scale: 2,
    });
    const link = document.createElement("a");
    link.download = `mlm-genealogy-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const exportPDF = async () => {
    if (!canvasRef.current) return;
    const canvas = await html2canvas(canvasRef.current, {
      backgroundColor: "#ffffff",
      scale: 2,
    });
    const img = canvas.toDataURL("image/png");
    const pdf = new jsPDF({
      orientation: canvas.width > canvas.height ? "landscape" : "portrait",
      unit: "px",
      format: [canvas.width, canvas.height],
    });
    pdf.addImage(img, "PNG", 0, 0, canvas.width, canvas.height);
    pdf.save(`mlm-genealogy-${Date.now()}.pdf`);
  };

  // Triggers loading another level
  const canLoadMore = useMemo(() => {
    // any node at visibleDepth has children?
    const root = byId.get(rootId);
    if (!root) return false;
    const stack: { id: string; d: number }[] = [{ id: root.id, d: 0 }];
    while (stack.length) {
      const { id, d } = stack.pop()!;
      const kids = childrenOf(id);
      if (d === visibleDepth && kids.length > 0) return true;
      kids.forEach(k => stack.push({ id: k.id, d: d + 1 }));
    }
    return false;
  }, [rootId, visibleDepth, members, byId]);

  // Pre-fill signup link for empty slot
  const handleAddSlot = (parent: TreeMember, position: "left" | "right") => {
    if (onAddMember) {
      onAddMember(parent.id, position);
      return;
    }
    const code = parent.member_code || "";
    navigate(`/login?tab=signup&ref=${encodeURIComponent(code)}&pos=${position}`);
  };

  const statusColor = (status: string) => {
    if (status === "active") return "border-green-500 bg-green-50/60 dark:bg-green-950/20";
    if (status === "blocked") return "border-muted-foreground bg-muted/40 opacity-70";
    return "border-red-500 bg-red-50/60 dark:bg-red-950/20"; // inactive
  };

  const statusBadgeVariant = (status: string): "default" | "secondary" | "destructive" => {
    if (status === "active") return "default";
    if (status === "blocked") return "secondary";
    return "destructive";
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by ID or name..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === "Enter" && onSearch()}
            className="pl-9 h-9"
          />
        </div>
        <Button variant="outline" size="sm" onClick={onSearch} className="h-9">Find</Button>
        <div className="flex items-center gap-1 ml-auto">
          <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => setZoom(z => Math.max(0.4, z - 0.1))} title="Zoom out">
            <ZoomOut className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground w-10 text-center">{Math.round(zoom * 100)}%</span>
          <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => setZoom(z => Math.min(2, z + 0.1))} title="Zoom in">
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => setZoom(1)} title="Reset zoom">
            <RotateCcw className="w-4 h-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 gap-1.5">
                <Download className="w-4 h-4" /> Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={exportPNG}>
                <FileImage className="w-4 h-4 mr-2" /> Download PNG
              </DropdownMenuItem>
              <DropdownMenuItem onClick={exportPDF}>
                <FileText className="w-4 h-4 mr-2" /> Download PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-green-500 bg-green-50" /> Active</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-red-500 bg-red-50" /> Inactive</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-muted-foreground bg-muted/40" /> Blocked</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-dashed border-primary/50" /> Empty Slot</span>
      </div>

      {/* Scroll container with zoom */}
      <div
        ref={containerRef}
        className="relative w-full overflow-auto rounded-xl border border-border bg-gradient-to-b from-background to-muted/20"
        style={{ maxHeight: "70vh" }}
      >
        <div
          ref={canvasRef}
          className="relative origin-top-left transition-transform duration-200"
          style={{
            width: layout.width,
            height: layout.height,
            transform: `scale(${zoom})`,
            transformOrigin: "top left",
          }}
        >
          {/* SVG connectors */}
          <svg
            className="absolute inset-0 pointer-events-none"
            width={layout.width}
            height={layout.height}
          >
            {layout.nodes.map((laid, i) => {
              if (!laid.parent) return null;
              const parentLaid = layout.nodes.find(n => n.node?.id === laid.parent!.id);
              if (!parentLaid) return null;
              const x1 = parentLaid.x + NODE_W / 2;
              const y1 = parentLaid.y + NODE_H;
              const x2 = laid.x + NODE_W / 2;
              const y2 = laid.y;
              const midY = y1 + (y2 - y1) / 2;
              const path = `M ${x1} ${y1} V ${midY} H ${x2} V ${y2}`;
              return (
                <path
                  key={i}
                  d={path}
                  fill="none"
                  stroke="hsl(var(--border))"
                  strokeWidth={1.5}
                />
              );
            })}
          </svg>

          {/* Nodes */}
          {layout.nodes.map((laid, i) => {
            const { node, parent, position, x, y } = laid;
            // Empty slot
            if (!node) {
              return (
                <div
                  key={`slot-${i}`}
                  className="absolute"
                  style={{ left: x, top: y, width: NODE_W, height: NODE_H }}
                >
                  <button
                    onClick={() => parent && handleAddSlot(parent, position as "left" | "right")}
                    className="w-full h-full rounded-xl border-2 border-dashed border-primary/40 bg-background/40 hover:bg-primary/5 hover:border-primary transition-all flex flex-col items-center justify-center gap-1 group"
                  >
                    <Plus className="w-5 h-5 text-primary/60 group-hover:text-primary" />
                    <span className="text-[10px] font-semibold text-primary/70 group-hover:text-primary uppercase">
                      Add {position}
                    </span>
                    <span className="text-[9px] text-muted-foreground">Empty Slot</span>
                  </button>
                </div>
              );
            }

            const profile = profiles[node.user_id];
            const leftCount  = Number(node.left_active_count ?? 0);
            const rightCount = Number(node.right_active_count ?? 0);
            const matched    = Number(node.total_matched_pairs ?? 0);
            const pv         = node.join_package; // displayed as PV label
            const isHighlighted = highlightedId === node.id;

            return (
              <div
                key={node.id}
                id={`mlm-node-${node.id}`}
                className="absolute"
                style={{ left: x, top: y, width: NODE_W, height: NODE_H }}
              >
                <button
                  onClick={() => setSelected(node)}
                  className={cn(
                    "w-full h-full rounded-xl border-2 p-2 text-left transition-all hover:shadow-lg hover:-translate-y-0.5 flex flex-col gap-1",
                    statusColor(node.status),
                    isHighlighted && "ring-4 ring-primary/40 animate-pulse",
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <div className="w-7 h-7 rounded-full bg-primary/15 flex items-center justify-center flex-shrink-0">
                      <User className="w-3.5 h-3.5 text-primary" />
                    </div>
                    {(() => {
                      const displayName =
                        (profile?.full_name && profile.full_name.trim()) ||
                        (profile?.mobile && profile.mobile.trim()) ||
                        node.member_code ||
                        node.user_id?.slice(0, 8) ||
                        "—";
                      return (
                        <div className="flex-1 min-w-0">
                          <p
                            className="text-[11px] font-bold text-foreground truncate leading-tight"
                            title={displayName}
                          >
                            {displayName}
                          </p>
                          <p className="text-[9px] font-mono text-primary truncate" title={node.member_code || ""}>
                            {node.member_code || "—"}
                          </p>
                        </div>
                      );
                    })()}
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9px] uppercase font-semibold text-muted-foreground">
                      {position === "root" ? "ROOT" : position}
                    </span>
                    <Badge variant={statusBadgeVariant(node.status)} className="text-[8px] px-1.5 py-0 h-4 capitalize">
                      {node.status}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-1 mt-auto">
                    <div className="text-center bg-background/50 rounded px-1 py-0.5">
                      <p className="text-[8px] text-muted-foreground leading-none">L</p>
                      <p className="text-[10px] font-bold text-foreground leading-tight">{leftCount}</p>
                    </div>
                    <div className="text-center bg-primary/10 rounded px-1 py-0.5">
                      <p className="text-[8px] text-muted-foreground leading-none">Pair</p>
                      <p className="text-[10px] font-bold text-primary leading-tight">{matched}</p>
                    </div>
                    <div className="text-center bg-background/50 rounded px-1 py-0.5">
                      <p className="text-[8px] text-muted-foreground leading-none">R</p>
                      <p className="text-[10px] font-bold text-foreground leading-tight">{rightCount}</p>
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lazy load more */}
      {canLoadMore && (
        <div className="text-center">
          <Button variant="outline" size="sm" onClick={() => setVisibleDepth(d => d + 2)}>
            Load more levels (+2)
          </Button>
        </div>
      )}

      {/* Member detail dialog */}
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              {selected && (profiles[selected.user_id]?.full_name || "Member")}
              <span className="text-sm font-mono text-primary">
                ({selected?.member_code || "—"})
              </span>
            </DialogTitle>
            <DialogDescription>Member details and pair-matching status</DialogDescription>
          </DialogHeader>
          {selected && (() => {
            const sponsor = selected.sponsor_id ? byId.get(selected.sponsor_id) : null;
            const leftCount  = Number(selected.left_active_count ?? 0);
            const rightCount = Number(selected.right_active_count ?? 0);
            const matched    = Number(selected.total_matched_pairs ?? 0);
            const cfL        = Number(selected.cf_left_count ?? 0);
            const cfR        = Number(selected.cf_right_count ?? 0);
            const todayPair  = Number(selected.today_matched_pairs ?? 0);
            const todayComm  = Number(selected.today_pair_commission ?? 0);
            const totalComm  = Number(selected.total_pair_commission ?? 0);
            const wallet = walletBalances[selected.user_id] ?? 0;
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <Stat icon={NetworkIcon} label="Sponsor ID" value={sponsor?.member_code || "—"} />
                  <Stat icon={MapPin} label="Position" value={(selected.position || "ROOT").toUpperCase()} />
                  <Stat icon={Calendar} label="Join Date" value={new Date(selected.created_at).toLocaleDateString()} />
                  <Stat icon={PackageIcon} label="Package PV" value={selected.join_package || "—"} />
                  <Stat icon={Wallet} label="Wallet Balance" value={`₹${wallet}`} />
                  <Stat icon={ShieldCheck} label="Rank" value={selected.rank} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 rounded-lg border-l-4 border-l-green-500 bg-muted/30">
                    <p className="text-[10px] text-muted-foreground">Left Members</p>
                    <p className="text-lg font-bold">{leftCount}</p>
                  </div>
                  <div className="p-3 rounded-lg border-l-4 border-l-primary bg-muted/30">
                    <p className="text-[10px] text-muted-foreground">Matched Pairs</p>
                    <p className="text-lg font-bold text-primary">{matched}</p>
                  </div>
                  <div className="p-3 rounded-lg border-l-4 border-l-blue-500 bg-muted/30">
                    <p className="text-[10px] text-muted-foreground">Right Members</p>
                    <p className="text-lg font-bold">{rightCount}</p>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2 bg-muted/30 rounded-lg">
                    <p className="text-[10px] text-muted-foreground">Carry L</p>
                    <p className="text-base font-bold">{cfL}</p>
                  </div>
                  <div className="p-2 bg-muted/30 rounded-lg">
                    <p className="text-[10px] text-muted-foreground">Carry R</p>
                    <p className="text-base font-bold">{cfR}</p>
                  </div>
                  <div className="p-2 bg-muted/30 rounded-lg">
                    <p className="text-[10px] text-muted-foreground">Today Pair</p>
                    <p className="text-base font-bold">{todayPair}</p>
                  </div>
                  <div className="p-2 bg-muted/30 rounded-lg">
                    <p className="text-[10px] text-muted-foreground">Today ₹</p>
                    <p className="text-base font-bold text-primary">₹{todayComm}</p>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 flex items-center justify-between">
                  <span className="text-sm font-semibold">Total Pair Commission</span>
                  <span className="text-lg font-bold text-primary">₹{totalComm}</span>
                </div>



                {isAdmin && (
                  <div className="flex gap-2 pt-2 border-t border-border">
                    {onSetRoot && (
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => { onSetRoot(selected.id); setSelected(null); }}>
                        <NetworkIcon className="w-3.5 h-3.5 mr-1.5" /> View Subtree
                      </Button>
                    )}
                    {onBlockToggle && (
                      <Button
                        variant={selected.status === "blocked" ? "default" : "destructive"}
                        size="sm"
                        className="flex-1"
                        onClick={() => { onBlockToggle(selected); setSelected(null); }}
                      >
                        {selected.status === "blocked" ? (
                          <><ShieldCheck className="w-3.5 h-3.5 mr-1.5" /> Unblock</>
                        ) : (
                          <><ShieldOff className="w-3.5 h-3.5 mr-1.5" /> Block</>
                        )}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
};

const Stat = ({ icon: Icon, label, value }: { icon: any; label: string; value: string }) => (
  <div className="p-2.5 rounded-lg bg-muted/30 flex items-start gap-2">
    <Icon className="w-3.5 h-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
    <div className="min-w-0">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold text-foreground truncate">{value}</p>
    </div>
  </div>
);

export default BinaryTreeView;
