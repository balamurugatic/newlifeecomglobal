import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Users, Search, ChevronDown, ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface TreePreview {
  sponsor_id: string;
  sponsor_user_id: string;
  sponsor_member_code: string;
  left_available: boolean;
  right_available: boolean;
  left_child: { name: string; package: string; status: string; member_code: string } | null;
  right_child: { name: string; package: string; status: string; member_code: string } | null;
  left_count: number;
  right_count: number;
}

interface Props {
  sponsorId: string;
  setSponsorId: (v: string) => void;
  sponsorName: string;
  setSponsorName: (v: string) => void;
  sponsorMemberCode: string;
  setSponsorMemberCode: (v: string) => void;
  sponsorMemberId: string;
  setSponsorMemberId: (v: string) => void;
  sponsorValid: boolean | null;
  setSponsorValid: (v: boolean | null) => void;
  position: "left" | "right" | "auto";
  setPosition: (v: "left" | "right" | "auto") => void;
  treePreview: TreePreview | null;
  setTreePreview: (v: TreePreview | null) => void;
  onNext: () => void;
  onBack: () => void;
}

const SignupStep2Sponsor = ({
  sponsorId, setSponsorId, sponsorName, setSponsorName,
  sponsorMemberCode, setSponsorMemberCode, sponsorMemberId, setSponsorMemberId,
  sponsorValid, setSponsorValid, position, setPosition,
  treePreview, setTreePreview, onNext, onBack
}: Props) => {
  const [sponsorLoading, setSponsorLoading] = useState(false);
  const [showTree, setShowTree] = useState(false);

  const lookupSponsor = async () => {
    if (!sponsorId.trim()) {
      setSponsorValid(null);
      setSponsorName("");
      setTreePreview(null);
      return;
    }
    setSponsorLoading(true);
    try {
      const trimmed = sponsorId.trim().toUpperCase();
      let member: any = null;

      const { data: byCode } = await supabase
        .from("mlm_members")
        .select("id, user_id, status, member_code")
        .eq("member_code", trimmed)
        .eq("status", "active")
        .maybeSingle();

      if (byCode) {
        member = byCode;
      } else {
        const { data: byUserId } = await supabase
          .from("mlm_members")
          .select("id, user_id, status, member_code")
          .eq("user_id", sponsorId.trim())
          .eq("status", "active")
          .maybeSingle();
        member = byUserId;
      }

      if (!member) {
        setSponsorValid(false);
        setSponsorName("");
        setSponsorMemberId("");
        setSponsorMemberCode("");
        setTreePreview(null);
        setSponsorLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", member.user_id)
        .maybeSingle();

      setSponsorValid(true);
      setSponsorName(profile?.full_name || "Sponsor");
      setSponsorMemberId(member.id);
      setSponsorMemberCode(member.member_code || "");

      const { data: preview } = await supabase.rpc("get_sponsor_tree_preview", {
        p_sponsor_member_id: member.id,
      });
      if (preview) {
        setTreePreview(preview as unknown as TreePreview);
        setShowTree(true);
      }
    } catch {
      setSponsorValid(false);
    }
    setSponsorLoading(false);
  };

  const canProceed = sponsorValid === true && position !== undefined;

  return (
    <div className="space-y-4">
      {/* Sponsor ID */}
      <div className="space-y-2">
        <Label className="text-sm font-medium">Sponsor ID * <span className="text-muted-foreground font-normal">(e.g. NL1000)</span></Label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={sponsorId}
              onChange={(e) => {
                setSponsorId(e.target.value);
                setSponsorValid(null);
                setTreePreview(null);
              }}
              placeholder="Enter Sponsor ID (NL1000)"
              className="pl-10"
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={lookupSponsor} disabled={sponsorLoading || !sponsorId.trim()} className="h-10 px-3">
            <Search className="w-4 h-4" />
          </Button>
        </div>
        {sponsorValid === true && (
          <p className="text-xs text-green-600 font-medium flex items-center gap-1">
            ✅ Sponsor: {sponsorName} ({sponsorMemberCode})
          </p>
        )}
        {sponsorValid === false && (
          <p className="text-xs text-destructive font-medium">❌ Invalid Sponsor ID. Please check and try again.</p>
        )}
      </div>

      {/* Tree Preview */}
      {treePreview && sponsorValid && (
        <div className="border border-border rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTree(!showTree)}
            className="w-full flex items-center justify-between px-4 py-2.5 bg-secondary/50 text-sm font-medium text-foreground"
          >
            <span>📊 Sponsor Tree Preview</span>
            {showTree ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showTree && (
            <div className="p-4 space-y-3">
              <div className="flex flex-col items-center gap-2">
                <div className="bg-primary/10 border border-primary/30 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary">
                  {sponsorName} ({sponsorMemberCode})
                </div>
                <div className="w-px h-4 bg-border" />
                <div className="flex gap-6 w-full">
                  {/* Left */}
                  <div className="flex-1 text-center">
                    <div
                      onClick={() => setPosition("left")}
                      className={`rounded-lg p-2.5 border-2 cursor-pointer transition-all ${
                        treePreview.left_available
                          ? position === "left"
                            ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                            : "border-green-500/50 bg-green-50 dark:bg-green-950/20 hover:border-green-500"
                          : position === "left"
                            ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                            : "border-red-500/50 bg-red-50 dark:bg-red-950/20"
                      }`}
                    >
                      <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">LEFT</p>
                      {treePreview.left_available ? (
                        <p className="text-xs text-green-600 font-medium">🟢 Available</p>
                      ) : (
                        <p className="text-xs text-red-600 font-medium">🔴 {treePreview.left_child?.name} ({treePreview.left_child?.member_code})</p>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1">Team: {treePreview.left_count}</p>
                  </div>
                  {/* Right */}
                  <div className="flex-1 text-center">
                    <div
                      onClick={() => setPosition("right")}
                      className={`rounded-lg p-2.5 border-2 cursor-pointer transition-all ${
                        treePreview.right_available
                          ? position === "right"
                            ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                            : "border-green-500/50 bg-green-50 dark:bg-green-950/20 hover:border-green-500"
                          : position === "right"
                            ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                            : "border-red-500/50 bg-red-50 dark:bg-red-950/20"
                      }`}
                    >
                      <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">RIGHT</p>
                      {treePreview.right_available ? (
                        <p className="text-xs text-green-600 font-medium">🟢 Available</p>
                      ) : (
                        <p className="text-xs text-red-600 font-medium">🔴 {treePreview.right_child?.name} ({treePreview.right_child?.member_code})</p>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1">Team: {treePreview.right_count}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Placement Mode */}
      {sponsorValid && (
        <div className="space-y-2">
          <Label className="text-sm font-medium">Placement Position *</Label>
          <div className="flex gap-2">
            {(["auto", "left", "right"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setPosition(opt)}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold border-2 transition-all ${
                  position === opt
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/50"
                }`}
              >
                {opt === "auto" ? "🤖 Auto" : opt === "left" ? "⬅️ Left" : "➡️ Right"}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-muted-foreground">
            {position === "auto"
              ? "System will place you in the best available position."
              : position === "left"
              ? treePreview?.left_available
                ? "You will be placed directly on the LEFT."
                : "Left is taken. Spillover will place you deeper in the left leg."
              : treePreview?.right_available
              ? "You will be placed directly on the RIGHT."
              : "Right is taken. Spillover will place you deeper in the right leg."}
          </p>
        </div>
      )}

      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={onBack} className="flex-1 rounded-xl h-11">
          ← Back
        </Button>
        <Button type="button" onClick={onNext} disabled={!canProceed} className="flex-1 btn-gold rounded-xl h-11 text-sm font-semibold">
          Next → Package
        </Button>
      </div>
    </div>
  );
};

export default SignupStep2Sponsor;
