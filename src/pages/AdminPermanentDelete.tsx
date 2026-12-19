import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, ArrowLeft, Flame, Search, ShieldAlert } from "lucide-react";
import { confirmationMatches, confirmationText, normalizeDeleteCode, relatedLabel } from "@/lib/permanentDelete";

type Preview = {
  found: boolean;
  members?: { user_id: string; member_code: string | null; full_name: string | null; status: string | null }[];
  member_count?: number;
  group_token?: string;
  user_id?: string;
  member_code?: string | null;
  full_name?: string | null;
  mobile?: string | null;
  email?: string | null;
  status?: string | null;
  joined_at?: string | null;
  sponsor_code?: string | null;
  blockers?: string[];
  related?: Record<string, number>;
  kept_upline_pv_entries?: number;
  registration_epins?: number;
};

async function functionError(error: any): Promise<string> {
  try {
    const body = await error?.context?.json?.();
    if (typeof body?.error === "string") return body.error;
  } catch (_) { /* fall through */ }
  return error?.message || "Request failed";
}

const AdminPermanentDelete = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const member = normalizeDeleteCode(params.get("member") || "");
  const userParam = params.get("user") || "";
  const [draft, setDraft] = useState(member);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => { setDraft(member); }, [member]);

  const preview = useQuery({
    queryKey: ["permanent-delete-preview", member, userParam],
    enabled: !!member || !!userParam,
    retry: false,
    queryFn: async (): Promise<Preview> => {
      const { data, error } = await supabase.functions.invoke("admin-delete-user", {
        body: member ? { action: "preview", member_code: member } : { action: "preview", user_id: userParam },
      });
      if (error) throw new Error(await functionError(error));
      return data as Preview;
    },
  });

  const found = preview.data?.found ? preview.data : null;
  const blockers = found?.blockers || [];
  const mustType = confirmationText(found?.member_code);
  const related = Object.entries(found?.related || {});

  const remove = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("admin-delete-user", {
        body: { action: "delete", user_id: found!.user_id, confirm_member_code: typed, group_token: found!.group_token, reason },
      });
      if (error) throw new Error(await functionError(error));
      return data as { ok: boolean; warning?: string; member_code?: string | null };
    },
    onSuccess: (data) => {
      toast({
        title: `${data.member_code || "Account"} permanently deleted`,
        description: data.warning || "The member record was removed and cannot be restored.",
      });
      setOpen(false); setTyped(""); setReason("");
      queryClient.removeQueries({ queryKey: ["permanent-delete-preview"] });
      setParams(new URLSearchParams(), { replace: true });
    },
    onError: (e: Error) => {
      toast({ title: "Nothing was deleted", description: e.message, variant: "destructive" });
      preview.refetch();
    },
  });

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeDeleteCode(draft);
    setParams(code ? new URLSearchParams({ member: code }) : new URLSearchParams());
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-4 max-w-3xl mx-auto">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin/users")} aria-label="Back to users">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
              <Flame className="w-6 h-6 text-destructive" /> Permanent Delete
            </h1>
            <p className="text-sm text-muted-foreground">
              Remove an incorrectly created Member ID and its entire descendant group for good. This cannot be undone or restored.
            </p>
          </div>
        </div>

        <Card>
          <CardContent className="p-4">
            <form onSubmit={search} className="flex flex-col sm:flex-row gap-2 sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="delete-member-id">Member ID</Label>
                <Input
                  id="delete-member-id" value={draft} onChange={(e) => setDraft(e.target.value)}
                  placeholder="e.g. NL123456191226" autoComplete="off" className="font-mono"
                />
              </div>
              <Button type="submit" disabled={!draft.trim() || preview.isFetching}>
                <Search className="w-4 h-4 mr-1" /> {preview.isFetching ? "Checking…" : "Search"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {preview.isError && (
          <Card className="border-destructive/40">
            <CardContent className="p-4 text-sm text-destructive">
              Could not check this Member ID: {(preview.error as Error).message}
            </CardContent>
          </Card>
        )}

        {preview.data && !preview.data.found && !preview.isFetching && (
          <Card><CardContent className="p-6 text-center text-muted-foreground">Member not found.</CardContent></Card>
        )}

        {found && !preview.isFetching && (
          <Card>
            <CardContent className="p-4 space-y-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <p className="font-mono text-sm text-muted-foreground">{found.member_code || "No Member ID"}</p>
                  <p className="text-lg font-semibold text-foreground break-words">{found.full_name || "Unnamed account"}</p>
                </div>
                {found.status && <Badge variant="outline" className="capitalize">{found.status}</Badge>}
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <div><dt className="text-xs text-muted-foreground">Mobile</dt><dd>{found.mobile || "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Email</dt><dd className="break-all">{found.email || "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Sponsor ID</dt><dd className="font-mono">{found.sponsor_code || "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Joined</dt><dd>{found.joined_at ? new Date(found.joined_at).toLocaleDateString() : "—"}</dd></div>
              </dl>

              <div className="rounded-md border border-destructive/40 p-3 space-y-2">
                <p className="font-semibold text-destructive">Member IDs that will be permanently deleted ({found.member_count || 1})</p>
                <p className="text-sm text-muted-foreground">Includes all descendants through sponsor or binary placement links. Review every ID before confirming.</p>
                <ul className="max-h-72 overflow-y-auto text-sm space-y-1" aria-label="Affected Member IDs">
                  {(found.members || []).map((m) => <li key={m.user_id}><span className="font-mono">{m.member_code || "No Member ID"}</span> — {m.full_name || "Unnamed account"} ({m.status || "unknown"})</li>)}
                </ul>
              </div>
              {blockers.length > 0 ? (
                <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 space-y-2">
                  <p className="text-sm font-semibold text-destructive flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4" /> This Member ID cannot be deleted
                  </p>
                  <ul className="list-disc pl-5 text-sm text-foreground space-y-1">
                    {blockers.map((b) => <li key={b}>{b}</li>)}
                  </ul>
                  <p className="text-xs text-muted-foreground">
                    Deleting it would affect other members or remove money records that must be kept.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-foreground">Records that will be removed</p>
                    <ul className="text-sm text-muted-foreground grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                      <li>Sign-in account</li>
                      <li>Profile</li>
                      {found.member_code && <li>Team tree position</li>}
                      {related.map(([table, count]) => <li key={table}>{relatedLabel(table)} ({count})</li>)}
                    </ul>
                  </div>
                  <div className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm text-foreground space-y-1">
                    <p className="font-semibold flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-600" /> Not changed by this deletion</p>
                    <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                      <li>Only the listed group is removed. Members outside this list are not deleted.</li>
                      {(found.kept_upline_pv_entries || 0) > 0 && (
                        <li>PV this ID already added to its upline team ({found.kept_upline_pv_entries} entries) stays as it is.</li>
                      )}
                      {(found.registration_epins || 0) > 0 && <li>The E-PIN used to register this ID stays marked as used.</li>}
                    </ul>
                  </div>
                  <Button variant="destructive" onClick={() => { setTyped(""); setOpen(true); }}>
                    <Flame className="w-4 h-4 mr-1" /> Delete Permanently
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        )}

        <Dialog open={open} onOpenChange={(o) => { if (!remove.isPending) setOpen(o); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Permanently delete {mustType} and its group?</DialogTitle>
              <DialogDescription>
                {found?.full_name ? <><strong>{found.full_name}</strong> — </> : null}
                all {found?.member_count || 1} listed members and their sign-in accounts will be permanently removed. It cannot be restored.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="delete-confirm">Type <span className="font-mono font-semibold">{mustType}</span> to confirm</Label>
                <Input
                  id="delete-confirm" value={typed} onChange={(e) => setTyped(e.target.value)}
                  autoComplete="off" onPaste={(e) => e.preventDefault()} className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="delete-reason">Reason (saved in the activity log)</Label>
                <Textarea id="delete-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={2} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)} disabled={remove.isPending}>Cancel</Button>
              <Button
                variant="destructive" onClick={() => remove.mutate()}
                disabled={remove.isPending || !confirmationMatches(typed, found?.member_code)}
              >
                {remove.isPending ? "Deleting…" : "Delete Forever"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default AdminPermanentDelete;
